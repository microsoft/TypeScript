package lsp

import (
	"context"
	"errors"
	"fmt"
	"io"
	"iter"
	"maps"
	"math/rand/v2"
	"runtime/debug"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/api"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/fswatch"
	"github.com/microsoft/TypeScript/tsc/internal/ipc"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/jsonrpc"
	"github.com/microsoft/TypeScript/tsc/internal/locale"
	"github.com/microsoft/TypeScript/tsc/internal/ls"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsconv"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsutil"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lspwatcher"
	"github.com/microsoft/TypeScript/tsc/internal/pprof"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/project/ata"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"golang.org/x/sync/errgroup"
)

type ServerOptions struct {
	In  Reader
	Out Writer
	Err io.Writer

	Cwd                tspath.RootedDirectoryPath
	FS                 vfs.FS
	DefaultLibraryPath tspath.RootedDirectoryPath
	TypingsLocation    tspath.RootedDirectoryPath
	ParseCache         *project.ParseCache
	NpmInstall         func(ctx context.Context, cwd string, args []string) ([]byte, error)
	// Spawn launches a child process, returning its stdio as an io.ReadWriteCloser (Read is its stdout,
	// Write is its stdin). It is nil when the host cannot spawn processes. Currently used for content mappers.
	Spawn              func(command []string, dir string, stderr io.Writer) (io.ReadWriteCloser, error)
	ProgressDelay      time.Duration // delay before showing progress UI; 0 means no delay
	SetParentProcessID func(parentPID int)
	// RunExternalCode allows configured content mappers to launch external plugin processes,
	// as with the --runExternalCode command line flag. It is enabled if either this option or
	// the runExternalCode initialization option is set.
	RunExternalCode bool
}

func NewServer(opts *ServerOptions) *Server {
	if opts.Cwd == "" {
		panic("Cwd is required")
	}

	s := &Server{
		r:                     opts.In,
		w:                     opts.Out,
		stderr:                opts.Err,
		requestQueue:          newDynamicQueue[*lsproto.RequestMessage](),
		outgoingQueue:         newDynamicQueue[*lsproto.Message](),
		pendingClientRequests: make(map[jsonrpc.ID]pendingClientRequest),
		pendingServerRequests: make(map[jsonrpc.ID]chan *lsproto.ResponseMessage),
		documentConfigs:       make(map[lsproto.DocumentUri]*documentConfigState),
		cwd:                   opts.Cwd,
		fs:                    opts.FS,
		defaultLibraryPath:    opts.DefaultLibraryPath,
		typingsLocation:       opts.TypingsLocation,
		parseCache:            opts.ParseCache,
		npmInstall:            opts.NpmInstall,
		spawn:                 opts.Spawn,
		startWatchdog:         opts.SetParentProcessID,
		initComplete:          make(chan struct{}),
		progressDelay:         opts.ProgressDelay,
		runExternalCode:       opts.RunExternalCode,
	}
	s.logger = newLogger(s)

	return s
}

var (
	fileRenameFilters = []*lsproto.FileOperationFilter{
		{
			Scheme: new("file"),
			Pattern: &lsproto.FileOperationPattern{
				Glob: "**/*.{ts,tsx,js,jsx,cts,cjs,mts,mjs,json}",
			},
		},
	}
	_ ata.NpmExecutor = (*Server)(nil)
	_ project.Client  = (*Server)(nil)
)

type pendingClientRequest struct {
	req    *lsproto.RequestMessage
	cancel context.CancelFunc
}

type Reader interface {
	Read() (*lsproto.Message, error)
}

type Writer interface {
	Write(msg *lsproto.Message) error
}

type lspReader struct {
	r *lsproto.BaseReader
}

type lspWriter struct {
	w *lsproto.BaseWriter
}

type messageMarshalError struct {
	err error
}

func (e *messageMarshalError) Error() string { return "failed to marshal message: " + e.err.Error() }

func (e *messageMarshalError) Unwrap() []error {
	return []error{lsproto.ErrorCodeInternalError, e.err}
}

func (r *lspReader) Read() (*lsproto.Message, error) {
	data, err := r.r.Read()
	if err != nil {
		return nil, err
	}

	req := &lsproto.Message{}
	if err := json.Unmarshal(data, req); err != nil {
		if errors.Is(err, lsproto.ErrorCodeInvalidParams) {
			return req, fmt.Errorf("%w: %w", lsproto.ErrorCodeInvalidParams, err)
		}
		return nil, fmt.Errorf("%w: %w", lsproto.ErrorCodeInvalidRequest, err)
	}

	return req, nil
}

func ToReader(r io.Reader) Reader {
	return &lspReader{r: lsproto.NewBaseReader(r)}
}

func (w *lspWriter) Write(msg *lsproto.Message) error {
	data, err := json.Marshal(msg)
	if err != nil {
		return &messageMarshalError{err: err}
	}
	return w.w.Write(data)
}

func ToWriter(w io.Writer) Writer {
	return &lspWriter{w: lsproto.NewBaseWriter(w)}
}

var (
	_ Reader = (*lspReader)(nil)
	_ Writer = (*lspWriter)(nil)
)

type Server struct {
	r             Reader
	w             Writer
	backgroundCtx context.Context

	stderr io.Writer

	logger                  *logger
	initStarted             atomic.Bool
	clientSeq               atomic.Int32
	requestQueue            *dynamicQueue[*lsproto.RequestMessage]
	outgoingQueue           *dynamicQueue[*lsproto.Message]
	pendingClientRequests   map[jsonrpc.ID]pendingClientRequest
	pendingClientRequestsMu sync.Mutex
	pendingServerRequests   map[jsonrpc.ID]chan *lsproto.ResponseMessage
	pendingServerRequestsMu sync.Mutex
	// User preferences per file
	documentConfigs map[lsproto.DocumentUri]*documentConfigState

	cwd                tspath.RootedDirectoryPath
	fs                 vfs.FS
	defaultLibraryPath tspath.RootedDirectoryPath
	typingsLocation    tspath.RootedDirectoryPath
	runExternalCode    bool

	initializeParams      *lsproto.InitializeParams
	initializationOptions *lsproto.InitializationOptions
	clientCapabilities    lsproto.ResolvedClientCapabilities
	positionEncoding      lsproto.PositionEncodingKind
	localeMu              sync.RWMutex
	locale                locale.Locale
	// initLocale is the locale resolved from the initialize request; it is
	// used as the fallback when the user's locale preference is "auto".
	initLocale locale.Locale

	watchEnabled     bool
	telemetryEnabled bool
	watcherID        atomic.Uint32
	watchers         collections.SyncSet[project.WatcherID]

	// contentMapperRegistrationMu serializes RegisterContentMapperSelectors so the method is correctly
	// synchronized on its own rather than relying on callers to serialize it. It guards
	// contentMapperExtensionsRegistered and the ordered unregister/register requests the method sends.
	contentMapperRegistrationMu sync.Mutex
	// contentMapperExtensionsRegistered records whether a content mapper text document sync
	// registration is currently active with the client, so it can be replaced or removed.
	contentMapperExtensionsRegistered bool
	// builtinWatcher is non-nil when the server is running its own
	// in-process file watcher instead of using LSP-based watching. It
	// is enabled when the client lacks DynamicRegistration for
	// workspace/didChangeWatchedFiles and the builtin watcher backend
	// supports efficient recursive watching (Windows or FSEvents).
	builtinWatcher *lspwatcher.Watcher

	lastRequestTimeMs atomic.Int64

	session *project.Session

	// apiSessions holds active API sessions keyed by their ID
	apiSessions   map[string]*apiSessionState
	apiSessionsMu sync.Mutex

	// Test options for initializing session
	client project.Client

	// initComplete is closed when handleInitialized completes.
	// Used by tests to wait for full initialization.
	initComplete chan struct{}

	// !!! temporary; remove when we have `handleDidChangeConfiguration`/implicit project config support
	compilerOptionsForInferredProjects *core.CompilerOptions
	// parseCache can be passed in so separate tests can share ASTs
	parseCache *project.ParseCache

	npmInstall func(ctx context.Context, cwd string, args []string) ([]byte, error)
	spawn      func(command []string, dir string, stderr io.Writer) (io.ReadWriteCloser, error)

	cpuProfiler pprof.CPUProfiler

	progressDelay   time.Duration
	projectProgress *projectLoadingProgress

	startWatchdog func(parentPID int)

	flakeLogging lsproto.DiagnosticFlakeLogLevel
}

type documentConfigState struct {
	preferences *lsutil.UserPreferences
	done        chan struct{}
}

func (s *documentConfigState) wait(ctx context.Context) (*lsutil.UserPreferences, error) {
	if s == nil {
		return nil, nil
	}
	select {
	case <-ctx.Done():
		return nil, ctx.Err()
	case <-s.done:
		return s.preferences, nil
	}
}

func (s *documentConfigState) applyUserPreferences(ctx context.Context, languageService *ls.LanguageService) (*lsutil.UserPreferences, error) {
	preferences, err := s.wait(ctx)
	if err != nil {
		return nil, err
	}
	if preferences != nil {
		languageService.SetUserPreferences(*preferences)
	}
	return preferences, nil
}

type apiSessionState struct {
	session   *api.Session
	transport ipc.Transport
	cancel    context.CancelFunc
	done      chan struct{}

	mu         sync.Mutex
	connection io.ReadWriteCloser
	stopped    bool
}

func (s *apiSessionState) attachConnection(connection io.ReadWriteCloser) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.stopped {
		_ = connection.Close()
		return false
	}
	s.connection = connection
	return true
}

func (s *apiSessionState) stop() {
	s.mu.Lock()
	if !s.stopped {
		s.stopped = true
		s.cancel()
		_ = s.transport.Close()
		if s.connection != nil {
			_ = s.connection.Close()
		}
	}
	s.mu.Unlock()
	<-s.done
}

func (s *Server) Session() *project.Session { return s.session }

// InitComplete returns a channel that is closed when the server has finished
// processing the initialized notification, including the initial configuration
// exchange with the client.
func (s *Server) InitComplete() <-chan struct{} { return s.initComplete }

// WatchFiles implements project.Client.
func (s *Server) WatchFiles(ctx context.Context, id project.WatcherID, watchers []*lsproto.FileSystemWatcher) error {
	if s.builtinWatcher != nil {
		if err := s.builtinWatcher.WatchFiles(string(id), watchers); err != nil {
			return fmt.Errorf("failed to register file watcher: %w", err)
		}
		s.watchers.Add(id)
		return nil
	}
	_, err := s.sendClientRequest(ctx, lsproto.ClientRegisterCapabilityInfo, &lsproto.RegistrationParams{
		Registrations: []*lsproto.Registration{
			{
				Id: string(id),
				RegisterOptions: &lsproto.RegisterOptions{
					WorkspaceDidChangeWatchedFiles: &lsproto.DidChangeWatchedFilesRegistrationOptions{
						Watchers: watchers,
					},
				},
			},
		},
	})
	if err != nil {
		return fmt.Errorf("failed to register file watcher: %w", err)
	}

	s.watchers.Add(id)
	return nil
}

// UnwatchFiles implements project.Client.
func (s *Server) UnwatchFiles(ctx context.Context, id project.WatcherID) error {
	if s.builtinWatcher != nil {
		if !s.watchers.Has(id) {
			return fmt.Errorf("no file watcher exists with ID %s", id)
		}
		if err := s.builtinWatcher.UnwatchFiles(string(id)); err != nil {
			return fmt.Errorf("failed to unregister file watcher: %w", err)
		}
		s.watchers.Delete(id)
		return nil
	}
	if s.watchers.Has(id) {
		_, err := s.sendClientRequest(ctx, lsproto.ClientUnregisterCapabilityInfo, &lsproto.UnregistrationParams{
			Unregisterations: []*lsproto.Unregistration{
				{
					Id:     string(id),
					Method: string(lsproto.MethodWorkspaceDidChangeWatchedFiles),
				},
			},
		})
		if err != nil {
			return fmt.Errorf("failed to unregister file watcher: %w", err)
		}

		s.watchers.Delete(id)
		return nil
	}

	return fmt.Errorf("no file watcher exists with ID %s", id)
}

const (
	contentMapperDidOpenRegistrationID           = "content-mapper-did-open"
	contentMapperDidChangeRegistrationID         = "content-mapper-did-change"
	contentMapperDidCloseRegistrationID          = "content-mapper-did-close"
	contentMapperDiagnosticRegistrationID        = "content-mapper-diagnostic"
	contentMapperHoverRegistrationID             = "content-mapper-hover"
	contentMapperSignatureHelpRegistrationID     = "content-mapper-signature-help"
	contentMapperDefinitionRegistrationID        = "content-mapper-definition"
	contentMapperTypeDefinitionRegistrationID    = "content-mapper-type-definition"
	contentMapperImplementationRegistrationID    = "content-mapper-implementation"
	contentMapperReferencesRegistrationID        = "content-mapper-references"
	contentMapperDocumentHighlightRegistrationID = "content-mapper-document-highlight"
	contentMapperCompletionRegistrationID        = "content-mapper-completion"
	contentMapperRenameRegistrationID            = "content-mapper-rename"
	contentMapperSemanticTokensRegistrationID    = "content-mapper-semantic-tokens"
	contentMapperDocumentSymbolRegistrationID    = "content-mapper-document-symbol"
	contentMapperFoldingRangeRegistrationID      = "content-mapper-folding-range"
	contentMapperSelectionRangeRegistrationID    = "content-mapper-selection-range"
	contentMapperInlayHintRegistrationID         = "content-mapper-inlay-hint"
	contentMapperCodeLensRegistrationID          = "content-mapper-code-lens"
	contentMapperCodeActionRegistrationID        = "content-mapper-code-action"
	contentMapperFormattingRegistrationID        = "content-mapper-formatting"
	contentMapperRangeFormattingRegistrationID   = "content-mapper-range-formatting"
	contentMapperOnTypeFormattingRegistrationID  = "content-mapper-on-type-formatting"
	contentMapperLinkedEditingRegistrationID     = "content-mapper-linked-editing"
	contentMapperCallHierarchyRegistrationID     = "content-mapper-call-hierarchy"
	contentMapperWillRenameFilesRegistrationID   = "content-mapper-will-rename-files"
)

func supportedCodeActionKinds() []lsproto.CodeActionKind {
	return []lsproto.CodeActionKind{
		lsproto.CodeActionKindQuickFix,
		lsproto.CodeActionKindSourceOrganizeImportsTs,
		lsproto.CodeActionKindSourceRemoveUnusedImportsTs,
		lsproto.CodeActionKindSourceSortImportsTs,
		lsproto.CodeActionKindSourceFixAllTs,
	}
}

func (s *Server) supportsContentMapperRegistration(id string) bool {
	switch id {
	case contentMapperDidOpenRegistrationID, contentMapperDidChangeRegistrationID, contentMapperDidCloseRegistrationID:
		return s.clientCapabilities.TextDocument.Synchronization.DynamicRegistration
	case contentMapperDiagnosticRegistrationID:
		return s.clientCapabilities.TextDocument.Diagnostic.DynamicRegistration
	case contentMapperHoverRegistrationID:
		return s.clientCapabilities.TextDocument.Hover.DynamicRegistration
	case contentMapperSignatureHelpRegistrationID:
		return s.clientCapabilities.TextDocument.SignatureHelp.DynamicRegistration
	case contentMapperDefinitionRegistrationID:
		return s.clientCapabilities.TextDocument.Definition.DynamicRegistration
	case contentMapperTypeDefinitionRegistrationID:
		return s.clientCapabilities.TextDocument.TypeDefinition.DynamicRegistration
	case contentMapperImplementationRegistrationID:
		return s.clientCapabilities.TextDocument.Implementation.DynamicRegistration
	case contentMapperReferencesRegistrationID:
		return s.clientCapabilities.TextDocument.References.DynamicRegistration
	case contentMapperDocumentHighlightRegistrationID:
		return s.clientCapabilities.TextDocument.DocumentHighlight.DynamicRegistration
	case contentMapperCompletionRegistrationID:
		return s.clientCapabilities.TextDocument.Completion.DynamicRegistration
	case contentMapperRenameRegistrationID:
		return s.clientCapabilities.TextDocument.Rename.DynamicRegistration
	case contentMapperSemanticTokensRegistrationID:
		return s.clientCapabilities.TextDocument.SemanticTokens.DynamicRegistration
	case contentMapperDocumentSymbolRegistrationID:
		return s.clientCapabilities.TextDocument.DocumentSymbol.DynamicRegistration
	case contentMapperFoldingRangeRegistrationID:
		return s.clientCapabilities.TextDocument.FoldingRange.DynamicRegistration
	case contentMapperSelectionRangeRegistrationID:
		return s.clientCapabilities.TextDocument.SelectionRange.DynamicRegistration
	case contentMapperInlayHintRegistrationID:
		return s.clientCapabilities.TextDocument.InlayHint.DynamicRegistration
	case contentMapperCodeLensRegistrationID:
		return s.clientCapabilities.TextDocument.CodeLens.DynamicRegistration
	case contentMapperCodeActionRegistrationID:
		return s.clientCapabilities.TextDocument.CodeAction.DynamicRegistration
	case contentMapperFormattingRegistrationID:
		return s.clientCapabilities.TextDocument.Formatting.DynamicRegistration
	case contentMapperRangeFormattingRegistrationID:
		return s.clientCapabilities.TextDocument.RangeFormatting.DynamicRegistration
	case contentMapperOnTypeFormattingRegistrationID:
		return s.clientCapabilities.TextDocument.OnTypeFormatting.DynamicRegistration
	case contentMapperLinkedEditingRegistrationID:
		return s.clientCapabilities.TextDocument.LinkedEditingRange.DynamicRegistration
	case contentMapperCallHierarchyRegistrationID:
		return s.clientCapabilities.TextDocument.CallHierarchy.DynamicRegistration
	case contentMapperWillRenameFilesRegistrationID:
		return s.clientCapabilities.Workspace.FileOperations.DynamicRegistration &&
			s.clientCapabilities.Workspace.FileOperations.WillRename
	default:
		return false
	}
}

func contentMapperDocumentPattern(selector project.ContentMapperSelector, relativePatternSupport bool) lsproto.PatternOrRelativePattern {
	if selector.Base == "" {
		return lsproto.PatternOrRelativePattern{Pattern: new(selector.Pattern)}
	}
	if !relativePatternSupport {
		return lsproto.PatternOrRelativePattern{Pattern: new(tspath.CombinePaths(selector.Base.AsString(), selector.Pattern))}
	}
	baseURI := lsproto.URI(lsconv.FileNameToDocumentURI(tspath.RootedFilePathFromPath(selector.Base.AsPath())))
	return lsproto.PatternOrRelativePattern{
		RelativePattern: &lsproto.RelativePattern{
			BaseUri: lsproto.WorkspaceFolderOrURI{URI: &baseURI},
			Pattern: selector.Pattern,
		},
	}
}

// RegisterContentMapperSelectors replaces the client registrations; an empty slice removes them.
func (s *Server) RegisterContentMapperSelectors(ctx context.Context, selectors []project.ContentMapperSelector) error {
	if !s.clientCapabilities.TextDocument.Synchronization.DynamicRegistration {
		return nil
	}

	s.contentMapperRegistrationMu.Lock()
	defer s.contentMapperRegistrationMu.Unlock()

	if s.contentMapperExtensionsRegistered {
		unregistrations := []*lsproto.Unregistration{
			{Id: contentMapperDidOpenRegistrationID, Method: string(lsproto.MethodTextDocumentDidOpen)},
			{Id: contentMapperDidChangeRegistrationID, Method: string(lsproto.MethodTextDocumentDidChange)},
			{Id: contentMapperDidCloseRegistrationID, Method: string(lsproto.MethodTextDocumentDidClose)},
			{Id: contentMapperDiagnosticRegistrationID, Method: string(lsproto.MethodTextDocumentDiagnostic)},
			{Id: contentMapperHoverRegistrationID, Method: string(lsproto.MethodTextDocumentHover)},
			{Id: contentMapperSignatureHelpRegistrationID, Method: string(lsproto.MethodTextDocumentSignatureHelp)},
			{Id: contentMapperDefinitionRegistrationID, Method: string(lsproto.MethodTextDocumentDefinition)},
			{Id: contentMapperTypeDefinitionRegistrationID, Method: string(lsproto.MethodTextDocumentTypeDefinition)},
			{Id: contentMapperImplementationRegistrationID, Method: string(lsproto.MethodTextDocumentImplementation)},
			{Id: contentMapperReferencesRegistrationID, Method: string(lsproto.MethodTextDocumentReferences)},
			{Id: contentMapperDocumentHighlightRegistrationID, Method: string(lsproto.MethodTextDocumentDocumentHighlight)},
			{Id: contentMapperCompletionRegistrationID, Method: string(lsproto.MethodTextDocumentCompletion)},
			{Id: contentMapperRenameRegistrationID, Method: string(lsproto.MethodTextDocumentRename)},
			{Id: contentMapperSemanticTokensRegistrationID, Method: string(lsproto.MethodTextDocumentSemanticTokens)},
			{Id: contentMapperDocumentSymbolRegistrationID, Method: string(lsproto.MethodTextDocumentDocumentSymbol)},
			{Id: contentMapperFoldingRangeRegistrationID, Method: string(lsproto.MethodTextDocumentFoldingRange)},
			{Id: contentMapperSelectionRangeRegistrationID, Method: string(lsproto.MethodTextDocumentSelectionRange)},
			{Id: contentMapperInlayHintRegistrationID, Method: string(lsproto.MethodTextDocumentInlayHint)},
			{Id: contentMapperCodeLensRegistrationID, Method: string(lsproto.MethodTextDocumentCodeLens)},
			{Id: contentMapperCodeActionRegistrationID, Method: string(lsproto.MethodTextDocumentCodeAction)},
			{Id: contentMapperFormattingRegistrationID, Method: string(lsproto.MethodTextDocumentFormatting)},
			{Id: contentMapperRangeFormattingRegistrationID, Method: string(lsproto.MethodTextDocumentRangeFormatting)},
			{Id: contentMapperOnTypeFormattingRegistrationID, Method: string(lsproto.MethodTextDocumentOnTypeFormatting)},
			{Id: contentMapperLinkedEditingRegistrationID, Method: string(lsproto.MethodTextDocumentLinkedEditingRange)},
			{Id: contentMapperCallHierarchyRegistrationID, Method: string(lsproto.MethodTextDocumentPrepareCallHierarchy)},
			{Id: contentMapperWillRenameFilesRegistrationID, Method: string(lsproto.MethodWorkspaceWillRenameFiles)},
		}
		unregistrations = slices.DeleteFunc(unregistrations, func(registration *lsproto.Unregistration) bool {
			return !s.supportsContentMapperRegistration(registration.Id)
		})
		if _, err := s.sendClientRequest(ctx, lsproto.ClientUnregisterCapabilityInfo, &lsproto.UnregistrationParams{
			Unregisterations: unregistrations,
		}); err != nil {
			return fmt.Errorf("failed to unregister content mapper text document sync: %w", err)
		}
		s.contentMapperExtensionsRegistered = false
	}

	if len(selectors) == 0 {
		return nil
	}

	filters := make([]lsproto.TextDocumentFilterLanguageOrSchemeOrPattern, 0, len(selectors))
	for _, selector := range selectors {
		filters = append(filters, lsproto.TextDocumentFilterLanguageOrSchemeOrPattern{
			Pattern: &lsproto.TextDocumentFilterPattern{
				Pattern: contentMapperDocumentPattern(selector, s.clientCapabilities.TextDocument.Filters.RelativePatternSupport),
			},
		})
	}
	selector := lsproto.DocumentSelectorOrNull{DocumentSelector: &filters}
	contentMapperFileRenameFilters := make([]*lsproto.FileOperationFilter, 0, len(selectors))
	var seenExtensions collections.Set[string]
	for _, selector := range selectors {
		if !seenExtensions.AddIfAbsent(selector.Extension) {
			continue
		}
		contentMapperFileRenameFilters = append(contentMapperFileRenameFilters, &lsproto.FileOperationFilter{
			Scheme: new("file"),
			Pattern: &lsproto.FileOperationPattern{
				Glob: project.ContentMapperExtensionPattern(selector.Extension),
			},
		})
	}

	registrations := []*lsproto.Registration{
		{
			Id: contentMapperDidOpenRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDidOpen: &lsproto.TextDocumentRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperDidChangeRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDidChange: &lsproto.TextDocumentChangeRegistrationOptions{
					DocumentSelector: selector,
					SyncKind:         lsproto.TextDocumentSyncKindIncremental,
				},
			},
		},
		{
			Id: contentMapperDidCloseRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDidClose: &lsproto.TextDocumentRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperDiagnosticRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDiagnostic: &lsproto.DiagnosticRegistrationOptions{
					DocumentSelector:      selector,
					Identifier:            new("typescript"),
					InterFileDependencies: true,
				},
			},
		},
		{
			Id: contentMapperHoverRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentHover: &lsproto.HoverRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperSignatureHelpRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentSignatureHelp: &lsproto.SignatureHelpRegistrationOptions{
					DocumentSelector:    selector,
					TriggerCharacters:   &ls.SignatureHelpTriggerCharacters,
					RetriggerCharacters: &ls.SignatureHelpRetriggerCharacters,
				},
			},
		},
		{
			Id: contentMapperDefinitionRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDefinition: &lsproto.DefinitionRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperTypeDefinitionRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentTypeDefinition: &lsproto.TypeDefinitionRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperImplementationRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentImplementation: &lsproto.ImplementationRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperReferencesRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentReferences: &lsproto.ReferenceRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperDocumentHighlightRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDocumentHighlight: &lsproto.DocumentHighlightRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperCompletionRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentCompletion: &lsproto.CompletionRegistrationOptions{
					DocumentSelector:  selector,
					TriggerCharacters: &ls.CompletionTriggerCharacters,
					ResolveProvider:   new(true),
					CompletionItem: &lsproto.ServerCompletionItemOptions{
						LabelDetailsSupport: new(true),
					},
				},
			},
		},
		{
			Id: contentMapperRenameRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentRename: &lsproto.RenameRegistrationOptions{
					DocumentSelector: selector,
					PrepareProvider:  new(true),
				},
			},
		},
		{
			Id: contentMapperSemanticTokensRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentSemanticTokens: &lsproto.SemanticTokensRegistrationOptions{
					DocumentSelector: selector,
					Legend:           ls.SemanticTokensLegend(s.clientCapabilities.TextDocument.SemanticTokens),
					Full: &lsproto.BooleanOrSemanticTokensFullDelta{
						Boolean: new(true),
					},
					Range: &lsproto.BooleanOrEmptyObject{
						Boolean: new(true),
					},
				},
			},
		},
		{
			Id: contentMapperDocumentSymbolRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentDocumentSymbol: &lsproto.DocumentSymbolRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperFoldingRangeRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentFoldingRange: &lsproto.FoldingRangeRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperSelectionRangeRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentSelectionRange: &lsproto.SelectionRangeRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperInlayHintRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentInlayHint: &lsproto.InlayHintRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperCodeLensRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentCodeLens: &lsproto.CodeLensRegistrationOptions{
					DocumentSelector: selector,
					ResolveProvider:  new(true),
				},
			},
		},
		{
			Id: contentMapperCodeActionRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentCodeAction: &lsproto.CodeActionRegistrationOptions{
					DocumentSelector: selector,
					CodeActionKinds:  new(supportedCodeActionKinds()),
				},
			},
		},
		{
			Id: contentMapperFormattingRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentFormatting: &lsproto.DocumentFormattingRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperRangeFormattingRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentRangeFormatting: &lsproto.DocumentRangeFormattingRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperOnTypeFormattingRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentOnTypeFormatting: &lsproto.DocumentOnTypeFormattingRegistrationOptions{
					DocumentSelector:      selector,
					FirstTriggerCharacter: "{",
					MoreTriggerCharacter:  &[]string{"}", ";", "\n"},
				},
			},
		},
		{
			Id: contentMapperLinkedEditingRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentLinkedEditingRange: &lsproto.LinkedEditingRangeRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperCallHierarchyRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				TextDocumentPrepareCallHierarchy: &lsproto.CallHierarchyRegistrationOptions{DocumentSelector: selector},
			},
		},
		{
			Id: contentMapperWillRenameFilesRegistrationID,
			RegisterOptions: &lsproto.RegisterOptions{
				WorkspaceWillRenameFiles: &lsproto.FileOperationRegistrationOptions{Filters: contentMapperFileRenameFilters},
			},
		},
	}
	registrations = slices.DeleteFunc(registrations, func(registration *lsproto.Registration) bool {
		return !s.supportsContentMapperRegistration(registration.Id)
	})
	if _, err := s.sendClientRequest(ctx, lsproto.ClientRegisterCapabilityInfo, &lsproto.RegistrationParams{
		Registrations: registrations,
	}); err != nil {
		return fmt.Errorf("failed to register content mapper text document sync: %w", err)
	}

	s.contentMapperExtensionsRegistered = true
	return nil
}

// RefreshDiagnostics implements project.Client.
func (s *Server) RefreshDiagnostics(ctx context.Context) error {
	if !s.clientCapabilities.Workspace.Diagnostics.RefreshSupport {
		return nil
	}

	if err := ctx.Err(); err != nil {
		return err
	}

	// Fire-and-forget: the client always returns null, and waiting for the response
	// can cause the server to hang if the client is slow or unresponsive.
	// Any response from the client will be silently ignored by the read loop.
	if err := s.sendClientRequestFireAndForget(lsproto.WorkspaceDiagnosticRefreshInfo, lsproto.NoParams{}); err != nil {
		return fmt.Errorf("failed to refresh diagnostics: %w", err)
	}

	return nil
}

// PublishDiagnostics implements project.Client.
func (s *Server) PublishDiagnostics(ctx context.Context, params *lsproto.PublishDiagnosticsParams) error {
	return s.sendNotification(lsproto.TextDocumentPublishDiagnosticsInfo, params)
}

// SendTelemetry implements project.Client.
func (s *Server) SendTelemetry(ctx context.Context, telemetry lsproto.TelemetryEvent) error {
	if !s.telemetryEnabled {
		panic("SendTelemetry called with telemetry disabled")
	}
	return s.sendNotification(lsproto.TelemetryEventInfo, telemetry)
}

// IsActive implements project.Client.
func (s *Server) IsActive() bool {
	last := s.lastRequestTimeMs.Load()
	return last == 0 || time.Since(time.UnixMilli(last)) <= time.Minute
}

func (s *Server) RefreshInlayHints(ctx context.Context) error {
	if !s.clientCapabilities.Workspace.InlayHint.RefreshSupport {
		return nil
	}

	if err := s.sendClientRequestFireAndForget(lsproto.WorkspaceInlayHintRefreshInfo, lsproto.NoParams{}); err != nil {
		return fmt.Errorf("failed to refresh inlay hints: %w", err)
	}
	return nil
}

func (s *Server) RefreshCodeLens(ctx context.Context) error {
	if !s.clientCapabilities.Workspace.CodeLens.RefreshSupport {
		return nil
	}

	if err := s.sendClientRequestFireAndForget(lsproto.WorkspaceCodeLensRefreshInfo, lsproto.NoParams{}); err != nil {
		return fmt.Errorf("failed to refresh code lens: %w", err)
	}
	return nil
}

// ProgressStart implements project.Client.
func (s *Server) ProgressStart(message *diagnostics.Message, args ...any) {
	if s.projectProgress != nil {
		s.projectProgress.start(message, args...)
	}
}

// ProgressFinish implements project.Client.
func (s *Server) ProgressFinish(message *diagnostics.Message, args ...any) {
	if s.projectProgress != nil {
		s.projectProgress.finish(message, args...)
	}
}

// GetLocale implements project.Client.
func (s *Server) GetLocale() locale.Locale {
	s.localeMu.RLock()
	defer s.localeMu.RUnlock()
	return s.locale
}

// SetLocale implements project.Client.
func (s *Server) SetLocale(localeString string) {
	newLocale := s.initLocale
	if localeString != "auto" {
		parsed, ok := locale.Parse(localeString)
		if !ok {
			return
		}
		newLocale = parsed
	}
	s.localeMu.Lock()
	s.locale = newLocale
	s.localeMu.Unlock()
}

func (s *Server) RequestConfiguration(ctx context.Context, scopeUri *lsproto.URI) (lsutil.UserPreferences, error) {
	caps := lsproto.GetClientCapabilities(ctx)
	if !caps.Workspace.Configuration {
		if opts := s.initializationOptions; opts.UserPreferences != nil {
			userPrefs := *opts.UserPreferences
			s.logger.Logf(
				"received formatting options from initialization: %T\n%+v",
				userPrefs,
				userPrefs,
			)
			if config, ok := userPrefs.(map[string]any); ok {
				return lsutil.ParseUserPreferences(map[string]any{"js/ts": config}), nil
			}
		}
		return lsutil.NewDefaultUserPreferences(), nil
	}
	configs, err := s.sendClientRequest(ctx, lsproto.WorkspaceConfigurationInfo, &lsproto.ConfigurationParams{
		Items: []*lsproto.ConfigurationItem{
			{
				ScopeUri: scopeUri,
				Section:  new("js/ts"),
			},
			{
				ScopeUri: scopeUri,
				Section:  new("typescript"),
			},
			{
				ScopeUri: scopeUri,
				Section:  new("javascript"),
			},
			{
				ScopeUri: scopeUri,
				Section:  new("editor"),
			},
		},
	})
	if err != nil {
		return lsutil.UserPreferences{}, fmt.Errorf("configure request failed: %w", err)
	}
	configMap := map[string]any{}
	for i, config := range configs {
		switch i {
		case 0:
			configMap["js/ts"] = config
		case 1:
			configMap["typescript"] = config
		case 2:
			configMap["javascript"] = config
		case 3:
			configMap["editor"] = config
		}
	}
	s.logger.Logf(
		"received options from workspace/configuration request:\njs/ts: %+v\n\ntypescript: %+v\n\njavascript: %+v\n\neditor: %+v\n",
		configMap["js/ts"],
		configMap["typescript"],
		configMap["javascript"],
		configMap["editor"],
	)
	return lsutil.ParseUserPreferences(configMap), nil
}

func (s *Server) getOrRequestDocumentConfig(uri lsproto.DocumentUri) *documentConfigState {
	if state, ok := s.documentConfigs[uri]; ok {
		return state
	}
	return s.requestDocumentConfig(uri)
}

func (s *Server) requestDocumentConfig(uri lsproto.DocumentUri) *documentConfigState {
	if !s.clientCapabilities.Workspace.Configuration {
		return nil
	}
	state := &documentConfigState{done: make(chan struct{})}
	s.documentConfigs[uri] = state
	ctx := lsproto.WithClientCapabilities(s.backgroundCtx, &s.clientCapabilities)
	go func() {
		defer close(state.done)
		scopeUri := lsproto.URI(uri)
		preferences, err := s.RequestConfiguration(ctx, &scopeUri)
		if err != nil {
			s.logger.Errorf("failed to request configuration for %s: %v", uri, err)
			return
		}
		state.preferences = &preferences
	}()
	return state
}

func (s *Server) Run(ctx context.Context) error {
	g, ctx := errgroup.WithContext(ctx)
	s.backgroundCtx = ctx
	g.Go(func() error { return s.dispatchLoop(ctx) })
	g.Go(func() error { return s.writeLoop(ctx) })

	// Don't run readLoop in the group, as it blocks on stdin read and cannot be cancelled.
	readLoopErr := make(chan error, 1)
	g.Go(func() error {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case err := <-readLoopErr:
			return err
		}
	})
	go func() { readLoopErr <- s.readLoop(ctx) }()

	if err := g.Wait(); err != nil && !errors.Is(err, io.EOF) && ctx.Err() != nil {
		return err
	}
	return nil
}

func (s *Server) readLoop(ctx context.Context) error {
	for {
		if err := ctx.Err(); err != nil {
			return err
		}
		msg, err := s.read()
		if err != nil {
			if errors.Is(err, lsproto.ErrorCodeInvalidRequest) || errors.Is(err, lsproto.ErrorCodeInvalidParams) {
				var id *jsonrpc.ID
				if errors.Is(err, lsproto.ErrorCodeInvalidParams) {
					if msg != nil && msg.Kind == jsonrpc.MessageKindRequest {
						id = msg.AsRequest().ID
					}
				}
				if err := s.sendError(id, err); err != nil {
					return err
				}
				continue
			}
			return err
		}

		if s.initializeParams == nil && msg.Kind == jsonrpc.MessageKindRequest {
			req := msg.AsRequest()
			if req.Method == lsproto.MethodInitialize {
				params, err := req.UnmarshalParams[*lsproto.InitializeParams]()
				if err != nil {
					if err := s.sendError(req.ID, err); err != nil {
						return err
					}
					continue
				}
				resp, err := s.handleInitialize(ctx, params, req)
				if err != nil {
					return err
				}
				if err := s.sendResult(req.ID, resp); err != nil {
					return err
				}
			} else {
				if err := s.sendError(req.ID, lsproto.ErrorCodeServerNotInitialized); err != nil {
					return err
				}
			}
			continue
		}

		if msg.Kind == jsonrpc.MessageKindResponse {
			resp := msg.AsResponse()
			s.pendingServerRequestsMu.Lock()
			if respChan, ok := s.pendingServerRequests[*resp.ID]; ok {
				respChan <- resp
				close(respChan)
				delete(s.pendingServerRequests, *resp.ID)
			}
			s.pendingServerRequestsMu.Unlock()
		} else {
			req := msg.AsRequest()
			if req.Method == lsproto.MethodCancelRequest {
				if params, err := req.UnmarshalParams[*lsproto.CancelParams](); err == nil && params != nil {
					s.cancelRequest(params.Id)
				}
			} else {
				if err := s.requestQueue.Put(ctx, req); err != nil {
					return err
				}
			}
		}
	}
}

func (s *Server) cancelRequest(rawID lsproto.IntegerOrString) {
	id := lsproto.NewID(rawID)
	s.pendingClientRequestsMu.Lock()
	defer s.pendingClientRequestsMu.Unlock()
	if pendingReq, ok := s.pendingClientRequests[*id]; ok {
		pendingReq.cancel()
		delete(s.pendingClientRequests, *id)
	}
}

func (s *Server) read() (*lsproto.Message, error) {
	return s.r.Read()
}

func (s *Server) dispatchLoop(ctx context.Context) error {
	ctx, lspExit := context.WithCancelCause(ctx)
	defer lspExit(nil)
	for {
		req, err := s.requestQueue.Get(ctx)
		if err != nil {
			return err
		}

		s.lastRequestTimeMs.Store(time.Now().UnixMilli())
		requestCtx := locale.WithLocale(ctx, s.GetLocale())
		var cancel context.CancelFunc
		if req.ID != nil {
			requestCtx, cancel = context.WithCancel(core.WithRequestID(requestCtx, req.ID.String()))
			s.pendingClientRequestsMu.Lock()
			s.pendingClientRequests[*req.ID] = pendingClientRequest{
				req:    req,
				cancel: cancel,
			}
			s.pendingClientRequestsMu.Unlock()
		}

		handleError := func(err error) {
			if errors.Is(err, context.Canceled) {
				if err := s.sendError(req.ID, lsproto.ErrorCodeRequestCancelled); err != nil {
					lspExit(err)
				}
			} else if errors.Is(err, io.EOF) {
				lspExit(nil)
			} else {
				if err := s.sendError(req.ID, err); err != nil {
					lspExit(err)
				}
			}
		}

		removeRequest := func() {
			if req.ID != nil {
				defer cancel()
				s.pendingClientRequestsMu.Lock()
				defer s.pendingClientRequestsMu.Unlock()
				delete(s.pendingClientRequests, *req.ID)
			}
		}

		if doAsyncWork, err := s.handleRequestOrNotification(requestCtx, req); err != nil {
			handleError(err)
			removeRequest()
		} else if doAsyncWork != nil {
			go func() {
				if lsError := doAsyncWork(); lsError != nil {
					handleError(lsError)
				}
				removeRequest()
			}()
		} else {
			removeRequest()
		}
	}
}

func (s *Server) writeLoop(ctx context.Context) error {
	for {
		msg, err := s.outgoingQueue.Get(ctx)
		if err != nil {
			return err
		}
		if err := s.w.Write(msg); err != nil {
			var marshalErr *messageMarshalError
			if errors.As(err, &marshalErr) && msg.Kind == jsonrpc.MessageKindResponse {
				if resp := msg.AsResponse(); resp.ID != nil && resp.Error == nil {
					s.logger.Errorf("failed to marshal response for request %s: %v", resp.ID, marshalErr)
					if sendErr := s.sendError(resp.ID, marshalErr); sendErr != nil {
						return sendErr
					}
					continue
				}
			}
			return fmt.Errorf("failed to write message: %w", err)
		}
	}
}

// WARNING: this should only be called in the async portion of a request handler,
// otherwise a deadlock can occur.
func (s *Server) sendClientRequest[Req, Resp any](ctx context.Context, info lsproto.RequestInfo[Req, Resp], params Req) (Resp, error) {
	id := jsonrpc.NewIDString(fmt.Sprintf("ts%d", s.clientSeq.Add(1)))
	req := info.NewRequestMessage(id, params)

	responseChan := make(chan *lsproto.ResponseMessage, 1)
	s.pendingServerRequestsMu.Lock()
	s.pendingServerRequests[*id] = responseChan
	s.pendingServerRequestsMu.Unlock()

	defer func() {
		s.pendingServerRequestsMu.Lock()
		defer s.pendingServerRequestsMu.Unlock()
		if respChan, ok := s.pendingServerRequests[*id]; ok {
			close(respChan)
			delete(s.pendingServerRequests, *id)
		}
	}()

	if err := s.send(req.Message()); err != nil {
		return *new(Resp), err
	}

	select {
	case <-ctx.Done():
		return *new(Resp), ctx.Err()
	case resp := <-responseChan:
		if resp.Error != nil {
			return *new(Resp), fmt.Errorf("request failed: %s", resp.Error.String())
		}
		return info.UnmarshalResult(resp.Result)
	}
}

// sendClientRequestFireAndForget sends a request to the client without waiting for a response.
// The response, if any, will be silently ignored by the read loop since no pending channel is registered.
// This means any error returned by the client will not be observed. Use only for requests where the
// response value is not needed (e.g., the client always returns null).
func (s *Server) sendClientRequestFireAndForget[Req, Resp any](info lsproto.RequestInfo[Req, Resp], params Req) error {
	id := jsonrpc.NewIDString(fmt.Sprintf("ts%d", s.clientSeq.Add(1)))
	req := info.NewRequestMessage(id, params)
	return s.send(req.Message())
}

func (s *Server) sendResult(id *jsonrpc.ID, result any) error {
	return s.sendResponse(&lsproto.ResponseMessage{
		ID:     id,
		Result: result,
	})
}

type userFacingRequestFailedError string

func (e userFacingRequestFailedError) Error() string { return string(e) }
func (e userFacingRequestFailedError) Unwrap() error { return lsproto.ErrorCodeRequestFailed }

func (s *Server) sendError(id *jsonrpc.ID, err error) error {
	// Do not send error response for notifications,
	// except for parse errors which may occur before determining if the message is a request or notification.
	if id == nil && !errors.Is(err, lsproto.ErrorCodeInvalidRequest) {
		s.logger.Errorf("error handling notification: %s", err)
		return nil
	}
	code := lsproto.ErrorCodeInternalError
	if errCode, ok := errors.AsType[lsproto.ErrorCode](err); ok {
		code = errCode
	}
	// TODO(jakebailey): error data
	return s.sendResponse(&lsproto.ResponseMessage{
		ID: id,
		Error: &jsonrpc.ResponseError{
			Code:    int32(code),
			Message: err.Error(),
		},
	})
}

func (s *Server) sendNotification[Params any](info lsproto.NotificationInfo[Params], params Params) error {
	return s.send(info.NewNotificationMessage(params).Message())
}

func (s *Server) sendResponse(resp *lsproto.ResponseMessage) error {
	return s.send(resp.Message())
}

// send writes a message to the outgoing queue, respecting context cancellation.
func (s *Server) send(msg *lsproto.Message) error {
	return s.outgoingQueue.Put(s.backgroundCtx, msg)
}

// handleRequestOrNotification looks up the handler for the given request or notification, executes its synchronous work
// and returns any asynchronous work as a function to be executed by the caller.
func (s *Server) handleRequestOrNotification(ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
	ctx = lsproto.WithClientCapabilities(ctx, &s.clientCapabilities)

	if handler := handlers()[req.Method]; handler != nil {
		start := time.Now()
		doAsyncWork, err := handler(s, ctx, req)
		idStr := ""
		if req.ID != nil {
			idStr = " (" + req.ID.String() + ")"
		}
		if err != nil {
			if resp, ok := contentMapperFallbackResponse(req.Method, req.Params, err); ok {
				if !s.logger.IsTracing() {
					s.logger.Info("handled method '", req.Method, "'", idStr, " in ", time.Since(start))
				}
				return nil, s.sendResult(req.ID, resp)
			}
			if _, ok := errors.AsType[userFacingRequestFailedError](err); !ok {
				s.logger.Error("error handling method '", req.Method, "'", idStr, ": ", err)
			} else if !s.logger.IsTracing() {
				s.logger.Info("handled method '", req.Method, "'", idStr, " in ", time.Since(start))
			}
			return nil, err
		}
		if doAsyncWork != nil {
			return func() error {
				// note: ctx.Err() has to be checked in the async work to allow async handlers to cleanup resources correctly
				asyncWorkErr := doAsyncWork()
				_, isUserFacing := errors.AsType[userFacingRequestFailedError](asyncWorkErr)
				isRealError := asyncWorkErr != nil && !isUserFacing
				if isRealError {
					s.logger.Info("error handling method '", req.Method, "'", idStr, " in ", time.Since(start))
				} else if !s.logger.IsTracing() {
					s.logger.Info("handled method '", req.Method, "'", idStr, " in ", time.Since(start))
				}
				return asyncWorkErr
			}, nil
		}
		if !s.logger.IsTracing() {
			s.logger.Info("handled method '", req.Method, "'", idStr, " in ", time.Since(start))
		}
		return nil, nil
	}
	s.logger.Warn("unknown method '", req.Method, "'")
	if req.ID != nil {
		return nil, s.sendError(req.ID, lsproto.ErrorCodeInvalidRequest)
	}
	return nil, nil
}

// contentMapperFallbackResponse returns an empty response for requests made for
// unknown file types not handled by any content mapper. This typically serves a
// short window in time between when the server has unregistered content mapper
// extensions and when the client has stopped sending requests for those file types.
func contentMapperFallbackResponse(method lsproto.Method, params any, err error) (any, bool) {
	if !errors.Is(err, project.ErrNoProjectForUnknownScriptKind) {
		return nil, false
	}
	switch method {
	case lsproto.MethodTextDocumentDiagnostic:
		return lsproto.DocumentDiagnosticResponse{
			FullDocumentDiagnosticReport: &lsproto.RelatedFullDocumentDiagnosticReport{
				Items: []*lsproto.Diagnostic{},
			},
		}, true
	case lsproto.MethodCompletionItemResolve:
		return params, true
	case lsproto.MethodTextDocumentHover,
		lsproto.MethodTextDocumentSignatureHelp,
		lsproto.MethodTextDocumentDefinition,
		lsproto.MethodTextDocumentTypeDefinition,
		lsproto.MethodTextDocumentImplementation,
		lsproto.MethodTextDocumentReferences,
		lsproto.MethodTextDocumentDocumentHighlight,
		lsproto.MethodTextDocumentCompletion,
		lsproto.MethodTextDocumentRename,
		lsproto.MethodTextDocumentCodeAction,
		lsproto.MethodTextDocumentSemanticTokensFull,
		lsproto.MethodTextDocumentSemanticTokensRange,
		lsproto.MethodTextDocumentDocumentSymbol,
		lsproto.MethodTextDocumentFoldingRange,
		lsproto.MethodTextDocumentSelectionRange,
		lsproto.MethodTextDocumentInlayHint,
		lsproto.MethodTextDocumentCodeLens,
		lsproto.MethodTextDocumentFormatting,
		lsproto.MethodTextDocumentRangeFormatting,
		lsproto.MethodTextDocumentOnTypeFormatting,
		lsproto.MethodTextDocumentLinkedEditingRange,
		lsproto.MethodTextDocumentPrepareCallHierarchy,
		lsproto.MethodTextDocumentPrepareRename,
		lsproto.MethodCallHierarchyIncomingCalls,
		lsproto.MethodCallHierarchyOutgoingCalls:
		return lsproto.Null{}, true
	default:
		return nil, false
	}
}

// handlerMap maps LSP method to a handler function. The handler function executes any work that must be done synchronously
// before other requests/notifications can be processed, and returns any additional work as a function to be executed
// asynchronously after the synchronous work is complete.
type handlerMap map[lsproto.Method]func(*Server, context.Context, *lsproto.RequestMessage) (func() error, error)

var handlers = sync.OnceValue(func() handlerMap {
	handlers := make(handlerMap)

	handlers.registerRequestHandler(lsproto.InitializeInfo, (*Server).handleInitialize)
	handlers.registerNotificationHandler(lsproto.InitializedInfo, (*Server).handleInitialized)
	handlers.registerRequestHandler(lsproto.ShutdownInfo, (*Server).handleShutdown)
	handlers.registerNotificationHandler(lsproto.ExitInfo, (*Server).handleExit)

	handlers.registerNotificationHandler(lsproto.WorkspaceDidChangeConfigurationInfo, (*Server).handleDidChangeWorkspaceConfiguration)
	handlers.registerNotificationHandler(lsproto.TextDocumentDidOpenInfo, (*Server).handleDidOpen)
	handlers.registerNotificationHandler(lsproto.TextDocumentDidChangeInfo, (*Server).handleDidChange)
	handlers.registerNotificationHandler(lsproto.TextDocumentDidSaveInfo, (*Server).handleDidSave)
	handlers.registerNotificationHandler(lsproto.TextDocumentDidCloseInfo, (*Server).handleDidClose)
	handlers.registerNotificationHandler(lsproto.WorkspaceDidChangeWatchedFilesInfo, (*Server).handleDidChangeWatchedFiles)
	handlers.registerNotificationHandler(lsproto.SetTraceInfo, (*Server).handleSetTrace)
	handlers.registerNotificationHandler(lsproto.CustomSetLogVerbosityInfo, (*Server).handleSetLogVerbosity)
	handlers.registerRequestHandler(lsproto.WorkspaceWillRenameFilesInfo, (*Server).handleWillRenameFiles)

	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentDiagnosticInfo, (*Server).handleDocumentDiagnostic)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentHoverInfo, (*Server).handleHover)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentDefinitionInfo, (*Server).handleDefinition)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.CustomTextDocumentSourceDefinitionInfo, (*Server).handleSourceDefinition)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentTypeDefinitionInfo, (*Server).handleTypeDefinition)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentSignatureHelpInfo, (*Server).handleSignatureHelp)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentFormattingInfo, (*Server).handleDocumentFormat)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentRangeFormattingInfo, (*Server).handleDocumentRangeFormat)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentOnTypeFormattingInfo, (*Server).handleDocumentOnTypeFormat)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentDocumentSymbolInfo, (*Server).handleDocumentSymbol)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentDocumentHighlightInfo, (*Server).handleDocumentHighlight)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.CustomTextDocumentMultiDocumentHighlightInfo, (*Server).handleMultiDocumentHighlight)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentSelectionRangeInfo, (*Server).handleSelectionRange)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentInlayHintInfo, (*Server).handleInlayHint)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentCodeLensInfo, (*Server).handleCodeLens)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentCodeActionInfo, (*Server).handleCodeAction)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentPrepareCallHierarchyInfo, (*Server).handlePrepareCallHierarchy)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentFoldingRangeInfo, (*Server).handleFoldingRange)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentPrepareRenameInfo, (*Server).handlePrepareRename)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentLinkedEditingRangeInfo, (*Server).handleLinkedEditingRange)

	handlers.registerLanguageServiceWithAutoImportsRequestHandler(lsproto.TextDocumentCompletionInfo, (*Server).handleCompletion)
	handlers.registerLanguageServiceWithAutoImportsRequestHandler(lsproto.TextDocumentCodeActionInfo, (*Server).handleCodeAction)

	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentVSOnAutoInsertInfo, (*Server).handleVSOnAutoInsert)

	handlers.registerMultiProjectReferenceRequestHandler(lsproto.TextDocumentReferencesInfo, (*ls.LanguageService).ProvideReferences)
	handlers.registerMultiProjectReferenceRequestHandler(lsproto.TextDocumentVSReferencesInfo, (*ls.LanguageService).ProvideVSReferences)
	handlers.registerAsyncRequestHandler(lsproto.TextDocumentRenameInfo, (*Server).handleRename)
	handlers.registerMultiProjectReferenceRequestHandler(lsproto.TextDocumentImplementationInfo, (*ls.LanguageService).ProvideImplementations)

	handlers.registerRequestHandler(lsproto.CallHierarchyIncomingCallsInfo, (*Server).handleCallHierarchyIncomingCalls)
	handlers.registerRequestHandler(lsproto.CallHierarchyOutgoingCallsInfo, (*Server).handleCallHierarchyOutgoingCalls)

	handlers.registerRequestHandler(lsproto.WorkspaceSymbolInfo, (*Server).handleWorkspaceSymbol)
	handlers.registerAsyncRequestHandler(lsproto.CompletionItemResolveInfo, (*Server).handleCompletionItemResolve)
	handlers.registerRequestHandler(lsproto.CodeLensResolveInfo, (*Server).handleCodeLensResolve)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentSemanticTokensFullInfo, (*Server).handleSemanticTokensFull)
	handlers.registerLanguageServiceDocumentRequestHandler(lsproto.TextDocumentSemanticTokensRangeInfo, (*Server).handleSemanticTokensRange)

	// Developer/debugging commands
	handlers.registerRequestHandler(lsproto.CustomRunGCInfo, (*Server).handleRunGC)
	handlers.registerRequestHandler(lsproto.CustomSaveHeapProfileInfo, (*Server).handleSaveHeapProfile)
	handlers.registerRequestHandler(lsproto.CustomSaveAllocProfileInfo, (*Server).handleSaveAllocProfile)
	handlers.registerRequestHandler(lsproto.CustomStartCPUProfileInfo, (*Server).handleStartCPUProfile)
	handlers.registerRequestHandler(lsproto.CustomStopCPUProfileInfo, (*Server).handleStopCPUProfile)

	handlers.registerRequestHandler(lsproto.CustomInitializeAPISessionInfo, (*Server).handleInitializeAPISession)
	handlers.registerRequestHandler(lsproto.CustomProjectInfoInfo, (*Server).handleProjectInfo)
	handlers.registerRequestHandler(lsproto.CustomSetContentMapperContributionsInfo, (*Server).handleSetContentMapperContributions)
	return handlers
})

func (handlers handlerMap) registerNotificationHandler[Req any](info lsproto.NotificationInfo[Req], fn func(*Server, context.Context, Req) error) {
	handlers[info.Method] = func(s *Server, ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
		if s.session == nil && req.Method != lsproto.MethodInitialized {
			return nil, lsproto.ErrorCodeServerNotInitialized
		}

		params, err := req.UnmarshalParams[Req]()
		if err != nil {
			return nil, err
		}
		if err := fn(s, ctx, params); err != nil {
			return nil, err
		}
		return nil, ctx.Err()
	}
}

func (handlers handlerMap) registerRequestHandler[Req, Resp any](
	info lsproto.RequestInfo[Req, Resp],
	fn func(*Server, context.Context, Req, *lsproto.RequestMessage) (Resp, error),
) {
	handlers[info.Method] = func(s *Server, ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
		if s.session == nil && req.Method != lsproto.MethodInitialize {
			return nil, lsproto.ErrorCodeServerNotInitialized
		}

		params, err := req.UnmarshalParams[Req]()
		if err != nil {
			return nil, err
		}
		resp, err := fn(s, ctx, params, req)
		if err != nil {
			return nil, err
		}
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		return nil, s.sendResult(req.ID, resp)
	}
}

func (handlers handlerMap) registerAsyncRequestHandler[Req, Resp any](
	info lsproto.RequestInfo[Req, Resp],
	fn func(*Server, context.Context, Req, *lsproto.RequestMessage) (func() (Resp, error), error),
) {
	handlers[info.Method] = func(s *Server, ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
		if s.session == nil {
			return nil, lsproto.ErrorCodeServerNotInitialized
		}

		params, err := req.UnmarshalParams[Req]()
		if err != nil {
			return nil, err
		}
		doAsyncWork, err := fn(s, ctx, params, req)
		if err != nil {
			return nil, err
		}
		return func() error {
			defer s.recover(req)
			resp, asyncWorkErr := doAsyncWork()
			if asyncWorkErr != nil {
				return asyncWorkErr
			}
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return s.sendResult(req.ID, resp)
		}, nil
	}
}

func (handlers handlerMap) registerLanguageServiceDocumentRequestHandler[Req lsproto.HasTextDocumentURI, Resp any](info lsproto.RequestInfo[Req, Resp], fn func(*Server, context.Context, *ls.LanguageService, Req) (Resp, error)) {
	handlers[info.Method] = func(s *Server, ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
		params, err := req.UnmarshalParams[Req]()
		if err != nil {
			return nil, err
		}
		state := s.getOrRequestDocumentConfig(params.TextDocumentURI())
		ls, err := s.session.GetLanguageService(ctx, params.TextDocumentURI())
		if err != nil {
			return nil, err
		}
		return func() error {
			defer s.recover(req)
			if _, prefsErr := state.applyUserPreferences(ctx, ls); prefsErr != nil {
				return prefsErr
			}
			resp, lsErr := fn(s, ctx, ls, params)
			// After any language service request, check if new global diagnostics were
			// discovered during checking and push updated tsconfig diagnostics if so.
			s.session.EnqueuePublishGlobalDiagnostics()
			if lsErr != nil {
				return lsErr
			}
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return s.sendResult(req.ID, resp)
		}, nil
	}
}

func (handlers handlerMap) registerLanguageServiceWithAutoImportsRequestHandler[Req lsproto.HasTextDocumentURI, Resp any](info lsproto.RequestInfo[Req, Resp], fn func(*Server, context.Context, *ls.LanguageService, Req) (Resp, error)) {
	handlers[info.Method] = func(s *Server, ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
		params, err := req.UnmarshalParams[Req]()
		if err != nil {
			return nil, err
		}
		state := s.getOrRequestDocumentConfig(params.TextDocumentURI())
		return s.session.WithLanguageServiceAndSnapshot(ctx, params.TextDocumentURI(), func(languageService *ls.LanguageService, snapshot *project.Snapshot) (func() error, error) {
			return func() error {
				defer s.recover(req)
				if _, prefsErr := state.applyUserPreferences(ctx, languageService); prefsErr != nil {
					return prefsErr
				}
				resp, lsErr := fn(s, ctx, languageService, params)
				if errors.Is(lsErr, ls.ErrNeedsAutoImports) {
					languageService, lsErr = s.session.GetLanguageServiceWithAutoImports(ctx, snapshot, params.TextDocumentURI())
					if lsErr != nil {
						return lsErr
					}
					if ctx.Err() != nil {
						return ctx.Err()
					}
					if _, prefsErr := state.applyUserPreferences(ctx, languageService); prefsErr != nil {
						return prefsErr
					}
					resp, lsErr = fn(s, ctx, languageService, params)
					if errors.Is(lsErr, ls.ErrNeedsAutoImports) {
						panic(info.Method + " returned ErrNeedsAutoImports even after enabling auto imports")
					}
				}
				if lsErr != nil {
					return lsErr
				}
				if ctx.Err() != nil {
					return ctx.Err()
				}
				return s.sendResult(req.ID, resp)
			}, nil
		})
	}
}

func (handlers handlerMap) registerMultiProjectReferenceRequestHandler[Req lsproto.HasTextDocumentPosition, Resp any](
	info lsproto.RequestInfo[Req, Resp],
	fn func(*ls.LanguageService, context.Context, Req, ls.CrossProjectOrchestrator) (Resp, error),
) {
	handlers[info.Method] = func(s *Server, ctx context.Context, req *lsproto.RequestMessage) (func() error, error) {
		params, err := req.UnmarshalParams[Req]()
		if err != nil {
			return nil, err
		}
		// !!! sheetal: multiple projects that contain the file through symlinks
		defaultLs, orchestrator, err := s.getLanguageServiceAndCrossProjectOrchestrator(ctx, params.TextDocumentURI(), req)
		if err != nil {
			return nil, err
		}
		return func() error {
			defer s.recover(req)
			resp, lsErr := fn(defaultLs, ctx, params, orchestrator)
			if lsErr != nil {
				return lsErr
			}
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return s.sendResult(req.ID, resp)
		}, nil
	}
}

type crossProjectOrchestrator struct {
	server         *Server
	req            *lsproto.RequestMessage
	defaultProject *project.Project
	allProjects    []ls.Project
}

var _ ls.CrossProjectOrchestrator = (*crossProjectOrchestrator)(nil)

func (c *crossProjectOrchestrator) GetDefaultProject() ls.Project {
	return c.defaultProject
}

func (c *crossProjectOrchestrator) GetAllProjectsForInitialRequest() []ls.Project {
	return c.allProjects
}

func (c *crossProjectOrchestrator) GetLanguageServiceForProjectWithFile(ctx context.Context, p ls.Project, uri lsproto.DocumentUri) *ls.LanguageService {
	return c.server.session.GetLanguageServiceForProjectWithFile(ctx, p.(*project.Project), uri)
}

func (c *crossProjectOrchestrator) GetProjectsForFile(ctx context.Context, uri lsproto.DocumentUri) ([]ls.Project, error) {
	return c.server.session.GetProjectsForFile(ctx, uri)
}

func (c *crossProjectOrchestrator) GetProjectsLoadingProjectTree(ctx context.Context, requestedProjectTrees *collections.Set[tspath.PathKey]) iter.Seq[ls.Project] {
	return func(yield func(ls.Project) bool) {
		c.server.session.WithSnapshotLoadingProjectTree(ctx, requestedProjectTrees, func(snapshot *project.Snapshot) {
			for _, p := range snapshot.ProjectCollection.LanguageServiceProjects() {
				if !yield(p) {
					return
				}
			}
		})
	}
}

type renameOrchestrator struct {
	ls.CrossProjectOrchestrator
	state *documentConfigState
}

func (o *renameOrchestrator) GetLanguageServiceForProjectWithFile(ctx context.Context, p ls.Project, uri lsproto.DocumentUri) *ls.LanguageService {
	languageService := o.CrossProjectOrchestrator.GetLanguageServiceForProjectWithFile(ctx, p, uri)
	if languageService == nil {
		return nil
	}
	if _, err := o.state.applyUserPreferences(ctx, languageService); err != nil {
		return nil
	}
	return languageService
}

func (s *Server) getLanguageServiceAndCrossProjectOrchestrator(ctx context.Context, uri lsproto.DocumentUri, req *lsproto.RequestMessage) (*ls.LanguageService, ls.CrossProjectOrchestrator, error) {
	defaultProject, defaultLs, allProjects, err := s.session.GetLanguageServiceAndProjectsForFile(ctx, uri)
	var orchestrator ls.CrossProjectOrchestrator
	if err == nil {
		orchestrator = &crossProjectOrchestrator{s, req, defaultProject, allProjects}
	}
	return defaultLs, orchestrator, err
}

func (s *Server) recover(req *lsproto.RequestMessage) {
	if r := recover(); r != nil {
		stack := debug.Stack()
		s.logger.Errorf("panic handling request %s: %v\n%s", req.Method, r, string(stack))
		if req.ID != nil {
			_ = s.sendError(req.ID, fmt.Errorf("%w: panic handling request %s: %v", lsproto.ErrorCodeInternalError, req.Method, r))
		} else {
			s.logger.Error("unhandled panic in notification", req.Method, r)
		}

		if s.telemetryEnabled {
			_ = s.sendNotification(lsproto.TelemetryEventInfo, lsproto.TelemetryEvent{
				RequestFailureTelemetryEvent: &lsproto.RequestFailureTelemetryEvent{
					Properties: &lsproto.RequestFailureTelemetryProperties{
						ErrorCode:     lsproto.ErrorCodeInternalError.String(),
						RequestMethod: strings.ReplaceAll(string(req.Method), "/", "."),
						Stack:         sanitizeStackTrace(string(stack)),
					},
				},
			})
		}
	}
}

func (s *Server) handleInitialize(ctx context.Context, params *lsproto.InitializeParams, _ *lsproto.RequestMessage) (lsproto.InitializeResponse, error) {
	if s.initializeParams != nil {
		return nil, lsproto.ErrorCodeInvalidRequest
	}

	s.initStarted.Store(true)

	s.initializeParams = params
	// The spec types initializationOptions as nullable; treat both null and an
	// absent value as empty options so the rest of the server can read fields
	// off s.initializationOptions without nil-checking the container.
	if params.InitializationOptions != nil && params.InitializationOptions.InitializationOptions != nil {
		s.initializationOptions = params.InitializationOptions.InitializationOptions
	} else {
		s.initializationOptions = &lsproto.InitializationOptions{}
	}
	if s.initializationOptions.LogVerbosity != nil {
		if v := *s.initializationOptions.LogVerbosity; isValidLogVerbosity(v) {
			s.logger.SetVerbosity(v)
		}
	}
	if s.initializationOptions.TrackFlakyDiagnostics != nil {
		s.flakeLogging = *s.initializationOptions.TrackFlakyDiagnostics
	}
	s.clientCapabilities = params.Capabilities.Resolve()
	if s.clientCapabilities.Window.WorkDoneProgress {
		s.projectProgress = newProjectLoadingProgress(s, s.progressDelay)
	}

	capabilitiesJSON, err := json.MarshalIndent(&s.clientCapabilities, "", "\t")
	if err != nil {
		return nil, err
	}
	s.logger.Info("Resolved client capabilities: " + string(capabilitiesJSON))

	s.positionEncoding = lsproto.PositionEncodingKindUTF16
	if slices.Contains(s.clientCapabilities.General.PositionEncodings, lsproto.PositionEncodingKindUTF8) {
		s.positionEncoding = lsproto.PositionEncodingKindUTF8
	}

	if s.initializeParams.Locale != nil {
		s.locale, _ = locale.Parse(*s.initializeParams.Locale)
	}
	s.initLocale = s.locale

	if s.startWatchdog != nil && params.ProcessId.Integer != nil {
		s.startWatchdog(int(*params.ProcessId.Integer))
	}

	response := &lsproto.InitializeResult{
		ServerInfo: &lsproto.ServerInfo{
			Name:    "typescript",
			Version: new(core.Version()),
		},
		Capabilities: &lsproto.ServerCapabilities{
			PositionEncoding: new(s.positionEncoding),
			TextDocumentSync: &lsproto.TextDocumentSyncOptionsOrKind{
				Options: &lsproto.TextDocumentSyncOptions{
					OpenClose: new(true),
					Change:    new(lsproto.TextDocumentSyncKindIncremental),
					Save: &lsproto.BooleanOrSaveOptions{
						Boolean: new(true),
					},
				},
			},
			HoverProvider: &lsproto.BooleanOrHoverOptions{
				Boolean: new(true),
			},
			DefinitionProvider: &lsproto.BooleanOrDefinitionOptions{
				Boolean: new(true),
			},
			TypeDefinitionProvider: &lsproto.BooleanOrTypeDefinitionOptionsOrTypeDefinitionRegistrationOptions{
				Boolean: new(true),
			},
			ReferencesProvider: &lsproto.BooleanOrReferenceOptions{
				Boolean: new(true),
			},
			ImplementationProvider: &lsproto.BooleanOrImplementationOptionsOrImplementationRegistrationOptions{
				Boolean: new(true),
			},
			DiagnosticProvider: &lsproto.DiagnosticOptionsOrRegistrationOptions{
				Options: &lsproto.DiagnosticOptions{
					Identifier:            new("typescript"),
					InterFileDependencies: true,
				},
			},
			CompletionProvider: &lsproto.CompletionOptions{
				TriggerCharacters: &ls.CompletionTriggerCharacters,
				ResolveProvider:   new(true),
				CompletionItem: &lsproto.ServerCompletionItemOptions{
					LabelDetailsSupport: new(true),
				},
			},
			SignatureHelpProvider: &lsproto.SignatureHelpOptions{
				TriggerCharacters:   &ls.SignatureHelpTriggerCharacters,
				RetriggerCharacters: &ls.SignatureHelpRetriggerCharacters,
			},
			DocumentFormattingProvider: &lsproto.BooleanOrDocumentFormattingOptions{
				Boolean: new(true),
			},
			DocumentRangeFormattingProvider: &lsproto.BooleanOrDocumentRangeFormattingOptions{
				Boolean: new(true),
			},
			DocumentOnTypeFormattingProvider: &lsproto.DocumentOnTypeFormattingOptions{
				FirstTriggerCharacter: "{",
				MoreTriggerCharacter:  &[]string{"}", ";", "\n"},
			},
			WorkspaceSymbolProvider: &lsproto.BooleanOrWorkspaceSymbolOptions{
				Boolean: new(true),
			},
			DocumentSymbolProvider: &lsproto.BooleanOrDocumentSymbolOptions{
				Boolean: new(true),
			},
			FoldingRangeProvider: &lsproto.BooleanOrFoldingRangeOptionsOrFoldingRangeRegistrationOptions{
				Boolean: new(true),
			},
			RenameProvider: &lsproto.BooleanOrRenameOptions{
				RenameOptions: &lsproto.RenameOptions{
					PrepareProvider: new(true),
				},
			},
			DocumentHighlightProvider: &lsproto.BooleanOrDocumentHighlightOptions{
				Boolean: new(true),
			},
			SelectionRangeProvider: &lsproto.BooleanOrSelectionRangeOptionsOrSelectionRangeRegistrationOptions{
				Boolean: new(true),
			},
			LinkedEditingRangeProvider: &lsproto.BooleanOrLinkedEditingRangeOptionsOrLinkedEditingRangeRegistrationOptions{
				Boolean: new(true),
			},
			InlayHintProvider: &lsproto.BooleanOrInlayHintOptionsOrInlayHintRegistrationOptions{
				Boolean: new(true),
			},
			CodeLensProvider: &lsproto.CodeLensOptions{
				ResolveProvider: new(true),
			},
			CodeActionProvider: &lsproto.BooleanOrCodeActionOptions{
				CodeActionOptions: &lsproto.CodeActionOptions{
					CodeActionKinds: new(supportedCodeActionKinds()),
				},
			},
			CallHierarchyProvider: &lsproto.BooleanOrCallHierarchyOptionsOrCallHierarchyRegistrationOptions{
				Boolean: new(true),
			},
			Experimental: &lsproto.ExperimentalServerCapabilities{
				CustomSourceDefinitionProvider:       new(true),
				CustomMultiDocumentHighlightProvider: new(true),
			},
			VSReferencesProvider: new(true),
			VSOnAutoInsertProvider: &lsproto.VSOnAutoInsertOptions{
				VSTriggerCharacters: []string{">"},
			},
			Workspace: &lsproto.WorkspaceOptions{
				FileOperations: &lsproto.FileOperationOptions{
					WillRename: &lsproto.FileOperationRegistrationOptions{
						Filters: fileRenameFilters,
					},
				},
			},
			SemanticTokensProvider: &lsproto.SemanticTokensOptionsOrRegistrationOptions{
				Options: &lsproto.SemanticTokensOptions{
					Legend: ls.SemanticTokensLegend(s.clientCapabilities.TextDocument.SemanticTokens),
					Full: &lsproto.BooleanOrSemanticTokensFullDelta{
						Boolean: new(true),
					},
					Range: &lsproto.BooleanOrEmptyObject{
						Boolean: new(true),
					},
				},
			},
		},
	}

	return response, nil
}

func (s *Server) handleInitialized(ctx context.Context, params *lsproto.InitializedParams) error {
	var disablePushDiagnostics bool
	var enableTelemetry bool
	if s.initializationOptions.DisablePushDiagnostics != nil {
		disablePushDiagnostics = *s.initializationOptions.DisablePushDiagnostics
	}
	if s.initializationOptions.EnableTelemetry != nil {
		enableTelemetry = *s.initializationOptions.EnableTelemetry
	}
	runExternalCode := s.runExternalCode
	if s.initializationOptions.RunExternalCode != nil && *s.initializationOptions.RunExternalCode {
		runExternalCode = true
	}
	hasDynamicWatchRegistration := s.clientCapabilities.Workspace.DidChangeWatchedFiles.DynamicRegistration
	if hasDynamicWatchRegistration {
		s.logger.Logf("file watching: using LSP client-side watching (client supports dynamic registration)")
		s.watchEnabled = true
	} else if fswatch.Default().HasFastRecursiveBackend() {
		// The client cannot watch files itself, but the builtin watcher has a
		// backend with efficient recursive watching (Windows or FSEvents), so
		// fall back to watching files in-process.
		s.logger.Logf("file watching: using builtin in-process watcher (client lacks dynamic watch registration)")
		s.watchEnabled = true
		s.builtinWatcher = lspwatcher.New(s.fs, func(changes []*lsproto.FileEvent) {
			if s.session != nil {
				s.session.DidChangeWatchedFiles(s.backgroundCtx, changes)
			}
		}, s.logger)
	} else {
		// The client cannot watch files and the builtin watcher backend lacks
		// efficient recursive watching, so file watching is disabled.
		s.logger.Logf("file watching: disabled (client lacks dynamic watch registration and builtin watcher backend is not fast-recursive)")
	}

	workspaceRoots := getInitialWorkspaceRoots(s.initializeParams)
	var workspaceFolders []ls.WorkspaceFolder
	if s.initializeParams.WorkspaceFolders != nil && s.initializeParams.WorkspaceFolders.WorkspaceFolders != nil {
		for _, folder := range *s.initializeParams.WorkspaceFolders.WorkspaceFolders {
			workspaceFolders = append(workspaceFolders, ls.WorkspaceFolder{
				Path: tspath.RootedDirectoryPathFromPath(lsproto.DocumentUri(folder.Uri).Path()),
				Name: folder.Name,
			})
		}
	} else {
		for _, root := range workspaceRoots {
			workspaceFolders = append(workspaceFolders, ls.WorkspaceFolder{
				Path: root,
				Name: root.BaseName(),
			})
		}
	}

	cwd := s.cwd
	if s.clientCapabilities.Workspace.WorkspaceFolders &&
		s.initializeParams.WorkspaceFolders != nil &&
		s.initializeParams.WorkspaceFolders.WorkspaceFolders != nil &&
		len(*s.initializeParams.WorkspaceFolders.WorkspaceFolders) == 1 {
		if fileName := lsproto.DocumentUri((*s.initializeParams.WorkspaceFolders.WorkspaceFolders)[0].Uri).FileName(); fileName != "" {
			cwd = tspath.RootedDirectoryPathFromPath(tspath.RootedPath(fileName))
		}
	} else if s.initializeParams.RootUri.DocumentUri != nil {
		if fileName := s.initializeParams.RootUri.DocumentUri.FileName(); fileName != "" {
			cwd = tspath.RootedDirectoryPathFromPath(tspath.RootedPath(fileName))
		}
	} else if s.initializeParams.RootPath != nil && s.initializeParams.RootPath.String != nil {
		if rootPath := *s.initializeParams.RootPath.String; tspath.PathIsAbsolute(rootPath) {
			cwd = tspath.RootedDirectoryPathFromAbsolute(rootPath)
		}
	}

	s.telemetryEnabled = enableTelemetry

	s.session = project.NewSession(&project.SessionInit{
		BackgroundCtx: lsproto.WithClientCapabilities(s.backgroundCtx, &s.clientCapabilities),
		Options: &project.SessionOptions{
			CurrentDirectory:        cwd,
			DefaultLibraryPath:      s.defaultLibraryPath,
			TypingsLocation:         s.typingsLocation,
			PositionEncoding:        s.positionEncoding,
			WatchEnabled:            s.watchEnabled,
			LoggingEnabled:          true,
			TelemetryEnabled:        enableTelemetry,
			DebounceDelay:           500 * time.Millisecond,
			PushDiagnosticsEnabled:  !disablePushDiagnostics,
			RunExternalCode:         runExternalCode,
			InitialWorkspaceRoots:   workspaceRoots,
			InitialWorkspaceFolders: workspaceFolders,
		},
		FS:                  s.fs,
		Logger:              s.logger,
		Client:              s,
		NpmExecutor:         s,
		Spawner:             s.contentMapperSpawner(),
		ContentMapperLogger: s.contentMapperLogger(),
		ParseCache:          s.parseCache,
	})

	userPreferences, err := s.RequestConfiguration(ctx, nil)
	if err != nil {
		return err
	}
	s.session.InitializeWithUserConfig(userPreferences)

	_, err = s.sendClientRequest(ctx, lsproto.ClientRegisterCapabilityInfo, &lsproto.RegistrationParams{
		Registrations: []*lsproto.Registration{
			{
				Id: "typescript-config-watch-id",
				RegisterOptions: &lsproto.RegisterOptions{
					WorkspaceDidChangeConfiguration: &lsproto.DidChangeConfigurationRegistrationOptions{
						Section: &lsproto.StringOrStrings{
							Strings: &[]string{"js/ts", "typescript", "javascript", "editor"},
						},
					},
				},
			},
		},
	})
	if err != nil {
		return fmt.Errorf("failed to register configuration change watcher: %w", err)
	}

	// !!! temporary.
	// Remove when we have `handleDidChangeConfiguration`/implicit project config support
	// derived from 'js/ts.implicitProjectConfig.*'.
	if s.compilerOptionsForInferredProjects != nil {
		s.session.DidChangeCompilerOptionsForInferredProjects(ctx, s.compilerOptionsForInferredProjects)
	}

	s.session.StartPerformanceTelemetry()

	close(s.initComplete)
	return nil
}

func (s *Server) handleShutdown(ctx context.Context, _ lsproto.NoParams, _ *lsproto.RequestMessage) (lsproto.ShutdownResponse, error) {
	if s.builtinWatcher != nil {
		s.builtinWatcher.Close()
	}
	s.closeAPISessions()
	s.session.Close()
	return lsproto.ShutdownResponse{}, nil
}

func (s *Server) handleExit(ctx context.Context, _ lsproto.NoParams) error {
	return io.EOF
}

func getInitialWorkspaceRoots(params *lsproto.InitializeParams) []tspath.RootedDirectoryPath {
	workspaceRoots := []tspath.RootedDirectoryPath{}
	if params.WorkspaceFolders != nil && params.WorkspaceFolders.WorkspaceFolders != nil {
		for _, folder := range *params.WorkspaceFolders.WorkspaceFolders {
			uri := lsproto.DocumentUri(folder.Uri)
			if strings.HasPrefix(string(uri), "file://") {
				workspaceRoots = append(workspaceRoots, tspath.RootedDirectoryPathFromPath(uri.Path()))
			}
		}
	} else if params.RootUri.DocumentUri != nil && strings.HasPrefix(string(*params.RootUri.DocumentUri), "file://") {
		workspaceRoots = append(workspaceRoots, tspath.RootedDirectoryPathFromPath(params.RootUri.DocumentUri.Path()))
	} else if params.RootPath != nil && params.RootPath.String != nil && tspath.PathIsAbsolute(*params.RootPath.String) {
		workspaceRoots = append(workspaceRoots, tspath.RootedDirectoryPathFromAbsolute(*params.RootPath.String))
	}
	return workspaceRoots
}

func (s *Server) handleDidChangeWorkspaceConfiguration(ctx context.Context, params *lsproto.DidChangeConfigurationParams) error {
	clear(s.documentConfigs)
	if settings, ok := params.Settings.(map[string]any); ok {
		s.session.Configure(lsutil.ParseUserPreferences(settings))
	}
	s.session.ScheduleDiagnosticsRefresh()
	if err := s.RefreshInlayHints(ctx); err != nil {
		return err
	}
	if err := s.RefreshCodeLens(ctx); err != nil {
		return err
	}
	return nil
}

func (s *Server) handleDidOpen(ctx context.Context, params *lsproto.DidOpenTextDocumentParams) error {
	s.session.DidOpenFile(ctx, params.TextDocument.Uri, params.TextDocument.Version, params.TextDocument.Text, params.TextDocument.LanguageId)
	// The client may not be able to apply the correct language-specific settings to a closed document,
	// so discard any configuration received while it was closed.
	delete(s.documentConfigs, params.TextDocument.Uri)
	return nil
}

func (s *Server) handleDidChange(ctx context.Context, params *lsproto.DidChangeTextDocumentParams) error {
	s.session.DidChangeFile(ctx, params.TextDocument.Uri, params.TextDocument.Version, params.ContentChanges)
	return nil
}

func (s *Server) handleDidSave(ctx context.Context, params *lsproto.DidSaveTextDocumentParams) error {
	s.session.DidSaveFile(ctx, params.TextDocument.Uri)
	return nil
}

func (s *Server) handleDidClose(ctx context.Context, params *lsproto.DidCloseTextDocumentParams) error {
	s.session.DidCloseFile(ctx, params.TextDocument.Uri)
	delete(s.documentConfigs, params.TextDocument.Uri)
	return nil
}

func (s *Server) handleDidChangeWatchedFiles(ctx context.Context, params *lsproto.DidChangeWatchedFilesParams) error {
	s.session.DidChangeWatchedFiles(ctx, params.Changes)
	return nil
}

func (s *Server) handleSetTrace(_ context.Context, _ *lsproto.SetTraceParams) error {
	// $/setTrace is sent by vscode-languageclient when trace settings change.
	// Server log verbosity is controlled separately by custom/setLogVerbosity,
	// so this handler is intentionally a no-op.
	return nil
}

func (s *Server) handleSetLogVerbosity(_ context.Context, params *lsproto.SetLogVerbosityParams) error {
	if !isValidLogVerbosity(params.Verbosity) {
		return fmt.Errorf("%w: invalid log verbosity %d", lsproto.ErrorCodeInvalidParams, params.Verbosity)
	}
	s.logger.SetVerbosity(params.Verbosity)
	return nil
}

func (s *Server) handleDocumentDiagnostic(ctx context.Context, languageService *ls.LanguageService, params *lsproto.DocumentDiagnosticParams) (lsproto.DocumentDiagnosticResponse, error) {
	ctx = core.WithCheckerLifetime(ctx, core.CheckerLifetimeDiagnostics)
	if s.flakeLogging == lsproto.DiagnosticFlakeLogLevelOff {
		return languageService.ProvideDiagnostics(ctx, params.TextDocument.Uri)
	}
	direct, err := languageService.ProvideDiagnostics(ctx, params.TextDocument.Uri)
	if err != nil {
		return direct, err
	}
	languageService.GetProgram().Emit(ctx, compiler.EmitOptions{
		WriteFile: func(fileName tspath.RootedFilePath, text string, data *compiler.WriteFileData) error {
			// do nothing
			return nil
		},
	})
	secondary, err2 := languageService.ProvideDiagnostics(ctx, params.TextDocument.Uri)
	if err2 != nil {
		return direct, err
	}
	missingFromPre, missingFromPost := lsproto.CompareDiagnostics(direct.FullDocumentDiagnosticReport.Items, secondary.FullDocumentDiagnosticReport.Items)
	if len(missingFromPre) == 0 && len(missingFromPost) == 0 {
		return direct, err
	}

	diff := generateDiagnosticDiffString(missingFromPre, missingFromPost, (*lsproto.Diagnostic).AsString)

	s.logger.Error(diff)

	if s.telemetryEnabled {
		sanitizedDiff := generateDiagnosticDiffString(missingFromPre, missingFromPost, (*lsproto.Diagnostic).CodeAsString)
		_ = s.sendNotification(lsproto.TelemetryEventInfo, lsproto.TelemetryEvent{
			RequestFailureTelemetryEvent: &lsproto.RequestFailureTelemetryEvent{
				Properties: &lsproto.RequestFailureTelemetryProperties{
					ErrorCode:     lsproto.ErrorCodeInternalError.String(),
					RequestMethod: "textDocument.diagnostic.flakeLog",
					Stack:         sanitizedDiff,
				},
			},
		})
	}

	if s.flakeLogging == lsproto.DiagnosticFlakeLogLevelPanic {
		panic("flaky diagnostic(s) logged:\n" + diff)
	}
	return direct, err
}

func generateDiagnosticDiffString(missingFromPre []*lsproto.Diagnostic, missingFromPost []*lsproto.Diagnostic, stringifier func(*lsproto.Diagnostic) string) string {
	var b strings.Builder
	for _, elem := range missingFromPre {
		b.WriteString(fmt.Sprintf("Diagnostic %v was present after emit but not before emit\n", stringifier(elem)))
	}
	for _, elem := range missingFromPost {
		b.WriteString(fmt.Sprintf("Diagnostic %v was present before emit but not after emit\n", stringifier(elem)))
	}
	return b.String()
}

func (s *Server) handleHover(ctx context.Context, ls *ls.LanguageService, params *lsproto.HoverParams) (lsproto.HoverResponse, error) {
	return ls.ProvideHover(ctx, params)
}

func (s *Server) handlePrepareRename(ctx context.Context, languageService *ls.LanguageService, params *lsproto.PrepareRenameParams) (lsproto.PrepareRenameResponse, error) {
	info := languageService.GetRenameInfo(ctx, "" /*newName*/, params.TextDocument.Uri, params.Position)
	if !info.CanRename {
		return lsproto.PrepareRenameResponse{}, userFacingRequestFailedError(info.LocalizedErrorMessage)
	}
	return lsproto.PrepareRenameResponse{
		PrepareRenamePlaceholder: &lsproto.PrepareRenamePlaceholder{
			Range:       info.TriggerSpan,
			Placeholder: info.DisplayName,
		},
	}, nil
}

func (s *Server) handleRename(ctx context.Context, params *lsproto.RenameParams, req *lsproto.RequestMessage) (func() (lsproto.RenameResponse, error), error) {
	state := s.getOrRequestDocumentConfig(params.TextDocument.Uri)
	defaultLs, orchestrator, err := s.getLanguageServiceAndCrossProjectOrchestrator(ctx, params.TextDocument.Uri, req)
	if err != nil {
		return nil, err
	}
	return func() (lsproto.RenameResponse, error) {
		if _, prefsErr := state.applyUserPreferences(ctx, defaultLs); prefsErr != nil {
			return lsproto.RenameResponse{}, prefsErr
		}
		info := defaultLs.GetRenameInfo(ctx, params.NewName, params.TextDocument.Uri, params.Position)
		if info.CanRename && info.FileToRename != "" {
			// We send a `willRenameFiles` request if the client allows;
			// otherwise we directly compute the edits for renaming the file.
			if ls.ClientSupportsWillRenameFiles(ctx) {
				documentChanges := []lsproto.TextDocumentEditOrCreateFileOrRenameFileOrDeleteFile{
					{
						RenameFile: &lsproto.RenameFile{
							Kind:   lsproto.StringLiteralRename{},
							OldUri: lsconv.PathToDocumentURI(info.FileToRename),
							NewUri: lsconv.PathToDocumentURI(info.NewFileName),
						},
					},
				}
				return lsproto.WorkspaceEditOrNull{
					WorkspaceEdit: &lsproto.WorkspaceEdit{
						DocumentChanges: &documentChanges,
					},
				}, nil
			}
			renameFilesParams := &lsproto.RenameFilesParams{
				Files: []*lsproto.FileRename{{
					OldUri: lsconv.PathToDocumentURI(info.FileToRename),
					NewUri: lsconv.PathToDocumentURI(info.NewFileName),
				}},
			}
			return s.handleWillRenameFilesWorker(ctx, renameFilesParams, req, true /*sendRenameFile*/)
		}

		return defaultLs.ProvideRename(ctx, params, &renameOrchestrator{orchestrator, state})
	}, nil
}

func (s *Server) handleWillRenameFiles(ctx context.Context, params *lsproto.RenameFilesParams, msg *lsproto.RequestMessage) (lsproto.WillRenameFilesResponse, error) {
	return s.handleWillRenameFilesWorker(ctx, params, msg, false /*sendRenameFile*/)
}

// If `sendRenameFile` is true, the original `willRenameFiles` request is being handled as part of a rename operation
// where the client doesn't support `willRenameFiles`,
// so we should include the file rename in the edits we return
func (s *Server) handleWillRenameFilesWorker(ctx context.Context, params *lsproto.RenameFilesParams, _ *lsproto.RequestMessage, sendRenameFile bool) (lsproto.WillRenameFilesResponse, error) {
	if len(params.Files) == 0 {
		return lsproto.WillRenameFilesResponse{}, nil
	}

	uris := make([]lsproto.DocumentUri, 0, len(params.Files))
	for _, file := range params.Files {
		uris = append(uris, file.OldUri)
	}

	if len(uris) == 0 {
		return lsproto.WillRenameFilesResponse{}, nil
	}

	services := s.session.GetLanguageServicesForDocumentsLoadingProjectTree(ctx, uris)

	type editKey struct {
		uri    lsproto.DocumentUri
		range_ lsproto.Range
	}
	seenEdits := make(map[editKey]string)
	seenRenames := make(map[lsproto.DocumentUri]bool)
	var documentChanges []lsproto.TextDocumentEditOrCreateFileOrRenameFileOrDeleteFile

	for _, languageService := range services {
		for _, file := range params.Files {
			changes := languageService.GetEditsForFileRename(ctx, file.OldUri, file.NewUri)
			for _, change := range changes {
				if change.RenameFile != nil {
					if !seenRenames[change.RenameFile.OldUri] {
						seenRenames[change.RenameFile.OldUri] = true
						documentChanges = append(documentChanges, change)
					}
				} else if change.TextDocumentEdit != nil {
					uri := change.TextDocumentEdit.TextDocument.Uri
					var deduped []lsproto.TextEditOrAnnotatedTextEditOrSnippetTextEdit
					for _, edit := range change.TextDocumentEdit.Edits {
						if edit.TextEdit != nil {
							key := editKey{uri: uri, range_: edit.TextEdit.Range}
							if prev, ok := seenEdits[key]; ok && prev == edit.TextEdit.NewText {
								continue
							}
							seenEdits[key] = edit.TextEdit.NewText
						}
						deduped = append(deduped, edit)
					}
					if len(deduped) > 0 {
						documentChanges = append(documentChanges, lsproto.TextDocumentEditOrCreateFileOrRenameFileOrDeleteFile{
							TextDocumentEdit: &lsproto.TextDocumentEdit{
								TextDocument: change.TextDocumentEdit.TextDocument,
								Edits:        deduped,
							},
						})
					}
				}
			}
		}
	}

	if sendRenameFile {
		for _, file := range params.Files {
			documentChanges = append(documentChanges, lsproto.TextDocumentEditOrCreateFileOrRenameFileOrDeleteFile{
				RenameFile: &lsproto.RenameFile{
					Kind:   lsproto.StringLiteralRename{},
					OldUri: file.OldUri,
					NewUri: file.NewUri,
				},
			})
		}
	}

	if len(documentChanges) == 0 {
		return lsproto.WillRenameFilesResponse{}, nil
	}

	if ls.ClientSupportsDocumentChanges(ctx) {
		return lsproto.WillRenameFilesResponse{
			WorkspaceEdit: &lsproto.WorkspaceEdit{
				DocumentChanges: &documentChanges,
			},
		}, nil
	}

	changes := make(map[lsproto.DocumentUri][]*lsproto.TextEdit)
	for _, change := range documentChanges {
		if change.TextDocumentEdit != nil {
			uri := change.TextDocumentEdit.TextDocument.Uri
			for _, edit := range change.TextDocumentEdit.Edits {
				if edit.TextEdit != nil {
					changes[uri] = append(changes[uri], edit.TextEdit)
				}
			}
		}
	}

	return lsproto.WillRenameFilesResponse{
		WorkspaceEdit: &lsproto.WorkspaceEdit{
			Changes: new(changes),
		},
	}, nil
}

func (s *Server) handleSignatureHelp(ctx context.Context, languageService *ls.LanguageService, params *lsproto.SignatureHelpParams) (lsproto.SignatureHelpResponse, error) {
	return languageService.ProvideSignatureHelp(
		ctx,
		params.TextDocument.Uri,
		params.Position,
		params.Context,
	)
}

func (s *Server) handleFoldingRange(ctx context.Context, ls *ls.LanguageService, params *lsproto.FoldingRangeParams) (lsproto.FoldingRangeResponse, error) {
	return ls.ProvideFoldingRange(ctx, params.TextDocument.Uri)
}

func (s *Server) handleVSOnAutoInsert(ctx context.Context, ls *ls.LanguageService, params *lsproto.VSOnAutoInsertParams) (lsproto.VSOnAutoInsertResponse, error) {
	return ls.ProvideOnAutoInsert(ctx, params)
}

func (s *Server) handleLinkedEditingRange(ctx context.Context, ls *ls.LanguageService, params *lsproto.LinkedEditingRangeParams) (lsproto.LinkedEditingRangeResponse, error) {
	return ls.ProvideLinkedEditingRange(ctx, params)
}

func (s *Server) handleDefinition(ctx context.Context, ls *ls.LanguageService, params *lsproto.DefinitionParams) (lsproto.DefinitionResponse, error) {
	return ls.ProvideDefinition(ctx, params.TextDocument.Uri, params.Position)
}

func (s *Server) handleSourceDefinition(ctx context.Context, ls *ls.LanguageService, params *lsproto.TextDocumentPositionParams) (lsproto.CustomTextDocumentSourceDefinitionResponse, error) {
	resp, err := ls.ProvideSourceDefinition(ctx, params.TextDocument.Uri, params.Position)
	if err != nil {
		return nil, err
	}
	return &resp, nil
}

func (s *Server) handleTypeDefinition(ctx context.Context, ls *ls.LanguageService, params *lsproto.TypeDefinitionParams) (lsproto.TypeDefinitionResponse, error) {
	return ls.ProvideTypeDefinition(ctx, params.TextDocument.Uri, params.Position)
}

func (s *Server) handleCompletion(ctx context.Context, languageService *ls.LanguageService, params *lsproto.CompletionParams) (lsproto.CompletionResponse, error) {
	return languageService.ProvideCompletion(
		ctx,
		params.TextDocument.Uri,
		params.Position,
		params.Context,
	)
}

func (s *Server) handleCompletionItemResolve(ctx context.Context, params *lsproto.CompletionItem, _ *lsproto.RequestMessage) (func() (lsproto.CompletionResolveResponse, error), error) {
	data := params.Data
	if data == nil {
		return nil, errors.New("completion item data is nil")
	}
	fileName, ok := tspath.TryRootedFilePathFromAbsolute(data.FileName)
	if !ok {
		return nil, errors.New("completion item data fileName must be absolute")
	}
	var uri lsproto.DocumentUri
	if fileName.IsDynamic() {
		uri, ok = lsproto.TryDynamicFileNameToDocumentUri(fileName.AsPath())
		if !ok {
			return nil, errors.New("completion item data fileName must be a valid dynamic path")
		}
	} else {
		uri = lsconv.FileNameToDocumentURI(fileName)
	}
	state := s.getOrRequestDocumentConfig(uri)
	languageService, err := s.session.GetLanguageService(ctx, uri)
	if err != nil {
		return nil, err
	}
	return func() (lsproto.CompletionResolveResponse, error) {
		if _, prefsErr := state.applyUserPreferences(ctx, languageService); prefsErr != nil {
			return nil, prefsErr
		}
		return languageService.ResolveCompletionItem(ctx, params, data, fileName)
	}, nil
}

func (s *Server) handleDocumentFormat(ctx context.Context, ls *ls.LanguageService, params *lsproto.DocumentFormattingParams) (lsproto.DocumentFormattingResponse, error) {
	return ls.ProvideFormatDocument(
		ctx,
		params.TextDocument.Uri,
		params.Options,
	)
}

func (s *Server) handleDocumentRangeFormat(ctx context.Context, ls *ls.LanguageService, params *lsproto.DocumentRangeFormattingParams) (lsproto.DocumentRangeFormattingResponse, error) {
	return ls.ProvideFormatDocumentRange(
		ctx,
		params.TextDocument.Uri,
		params.Options,
		params.Range,
	)
}

func (s *Server) handleDocumentOnTypeFormat(ctx context.Context, ls *ls.LanguageService, params *lsproto.DocumentOnTypeFormattingParams) (lsproto.DocumentOnTypeFormattingResponse, error) {
	return ls.ProvideFormatDocumentOnType(
		ctx,
		params.TextDocument.Uri,
		params.Options,
		params.Position,
		params.Ch,
	)
}

func (s *Server) handleWorkspaceSymbol(ctx context.Context, params *lsproto.WorkspaceSymbolParams, reqMsg *lsproto.RequestMessage) (lsproto.WorkspaceSymbolResponse, error) {
	var resp lsproto.WorkspaceSymbolResponse
	var lsErr error
	provideSymbols := func(snapshot *project.Snapshot, programs []*compiler.Program) {
		defer s.recover(reqMsg)
		resp, lsErr = ls.ProvideWorkspaceSymbols(
			ctx,
			programs,
			snapshot.Converters(),
			snapshot.UserPreferences(),
			params.Query,
		)
	}
	if params.TextDocument != nil && s.session.Config().WorkspaceSymbolsScope == lsutil.WorkspaceSymbolsScopeCurrentProject {
		uri := params.TextDocument.Uri
		s.session.WithSnapshotForDocument(ctx, uri, func(snapshot *project.Snapshot) {
			programs := core.Map(snapshot.GetLanguageServiceProjectsContainingFile(uri), ls.Project.GetProgram)
			provideSymbols(snapshot, programs)
		})
	} else {
		s.session.WithSnapshotLoadingProjectTree(ctx, nil, func(snapshot *project.Snapshot) {
			programs := core.Map(snapshot.ProjectCollection.LanguageServiceProjects(), (*project.Project).GetProgram)
			provideSymbols(snapshot, programs)
		})
	}
	return resp, lsErr
}

func (s *Server) handleDocumentSymbol(ctx context.Context, ls *ls.LanguageService, params *lsproto.DocumentSymbolParams) (lsproto.DocumentSymbolResponse, error) {
	return ls.ProvideDocumentSymbols(ctx, params.TextDocument.Uri)
}

func (s *Server) handleDocumentHighlight(ctx context.Context, ls *ls.LanguageService, params *lsproto.DocumentHighlightParams) (lsproto.DocumentHighlightResponse, error) {
	return ls.ProvideDocumentHighlights(ctx, params.TextDocument.Uri, params.Position)
}

func (s *Server) handleMultiDocumentHighlight(ctx context.Context, ls *ls.LanguageService, params *lsproto.MultiDocumentHighlightParams) (lsproto.CustomMultiDocumentHighlightResponse, error) {
	return ls.ProvideMultiDocumentHighlights(ctx, params.TextDocument.Uri, params.Position, params.FilesToSearch)
}

func (s *Server) handleSelectionRange(ctx context.Context, ls *ls.LanguageService, params *lsproto.SelectionRangeParams) (lsproto.SelectionRangeResponse, error) {
	return ls.ProvideSelectionRanges(ctx, params)
}

func (s *Server) handleCodeAction(ctx context.Context, ls *ls.LanguageService, params *lsproto.CodeActionParams) (lsproto.CodeActionResponse, error) {
	return ls.ProvideCodeActions(ctx, params)
}

func (s *Server) handleInlayHint(
	ctx context.Context,
	languageService *ls.LanguageService,
	params *lsproto.InlayHintParams,
) (lsproto.InlayHintResponse, error) {
	return languageService.ProvideInlayHint(ctx, params)
}

func (s *Server) handleCodeLens(ctx context.Context, ls *ls.LanguageService, params *lsproto.CodeLensParams) (lsproto.CodeLensResponse, error) {
	return ls.ProvideCodeLenses(ctx, params.TextDocument.Uri)
}

func (s *Server) handleCodeLensResolve(ctx context.Context, codeLens *lsproto.CodeLens, reqMsg *lsproto.RequestMessage) (*lsproto.CodeLens, error) {
	defaultLs, orchestrator, err := s.getLanguageServiceAndCrossProjectOrchestrator(ctx, codeLens.Data.Uri, reqMsg)
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if err != nil {
		// This can happen if a codeLens/resolve request comes in after a program change.
		// While it's true that handlers should latch onto a specific snapshot
		// while processing requests, we just set `Data.Uri` based on
		// some older snapshot's contents. The content could have been modified,
		// or the file itself could have been removed from the session entirely.
		// Note this won't bail out on every change, but will prevent crashing
		// based on non-existent files and line maps from shortened files.
		return codeLens, lsproto.ErrorCodeContentModified
	}
	defer s.recover(reqMsg)
	return defaultLs.ResolveCodeLens(
		ctx,
		codeLens,
		s.initializationOptions.CodeLensShowLocationsCommandName,
		orchestrator,
	)
}

func (s *Server) handlePrepareCallHierarchy(
	ctx context.Context,
	languageService *ls.LanguageService,
	params *lsproto.CallHierarchyPrepareParams,
) (lsproto.CallHierarchyPrepareResponse, error) {
	return languageService.ProvidePrepareCallHierarchy(ctx, params.TextDocument.Uri, params.Position)
}

func (s *Server) handleCallHierarchyIncomingCalls(
	ctx context.Context,
	params *lsproto.CallHierarchyIncomingCallsParams,
	reqMsg *lsproto.RequestMessage,
) (lsproto.CallHierarchyIncomingCallsResponse, error) {
	defaultLs, orchestrator, err := s.getLanguageServiceAndCrossProjectOrchestrator(ctx, params.Item.Uri, reqMsg)
	if err != nil {
		return lsproto.CallHierarchyIncomingCallsOrNull{}, err
	}
	return defaultLs.ProvideCallHierarchyIncomingCalls(ctx, params.Item, orchestrator)
}

func (s *Server) handleCallHierarchyOutgoingCalls(
	ctx context.Context,
	params *lsproto.CallHierarchyOutgoingCallsParams,
	_ *lsproto.RequestMessage,
) (lsproto.CallHierarchyOutgoingCallsResponse, error) {
	languageService, err := s.session.GetLanguageService(ctx, params.Item.Uri)
	if err != nil {
		return lsproto.CallHierarchyOutgoingCallsOrNull{}, err
	}
	return languageService.ProvideCallHierarchyOutgoingCalls(ctx, params.Item)
}

func (s *Server) handleSemanticTokensFull(ctx context.Context, ls *ls.LanguageService, params *lsproto.SemanticTokensParams) (lsproto.SemanticTokensResponse, error) {
	return ls.ProvideSemanticTokens(ctx, params.TextDocument.Uri)
}

func (s *Server) handleSemanticTokensRange(ctx context.Context, ls *ls.LanguageService, params *lsproto.SemanticTokensRangeParams) (lsproto.SemanticTokensRangeResponse, error) {
	return ls.ProvideSemanticTokensRange(ctx, params.TextDocument.Uri, params.Range)
}

func (s *Server) handleInitializeAPISession(ctx context.Context, params *lsproto.InitializeAPISessionParams, _ *lsproto.RequestMessage) (lsproto.CustomInitializeAPISessionResponse, error) {
	s.apiSessionsMu.Lock()
	defer s.apiSessionsMu.Unlock()

	if s.apiSessions == nil {
		s.apiSessions = make(map[string]*apiSessionState)
	}

	apiSession := api.NewLSPSession(s.session, nil)

	var transport *ipc.PipeTransport
	var err error
	if params.Pipe != nil && *params.Pipe != "" {
		transport, err = ipc.NewPipeTransport(*params.Pipe)
	} else {
		transport, err = ipc.NewPrivatePipeTransport(s.generateAPIPipeName())
	}
	if err != nil {
		return nil, fmt.Errorf("failed to create API transport: %w", err)
	}

	apiCtx, apiCancel := context.WithCancel(s.backgroundCtx)
	state := &apiSessionState{
		session:   apiSession,
		transport: transport,
		cancel:    apiCancel,
		done:      make(chan struct{}),
	}
	s.apiSessions[apiSession.ID()] = state

	// Start accepting connections in the background
	go func() {
		defer close(state.done)
		defer apiCancel()
		defer func() {
			apiSession.Close()
			s.removeAPISession(apiSession.ID())
		}()

		rwc, acceptErr := transport.Accept()
		_ = transport.Close()
		if acceptErr != nil {
			s.logger.Errorf("API session %s: failed to accept connection: %v", apiSession.ID(), acceptErr)
			return
		}
		if !state.attachConnection(rwc) {
			return
		}
		defer rwc.Close()

		// Run the connection with panic recovery
		defer func() {
			if r := recover(); r != nil {
				stack := debug.Stack()
				s.logger.Errorf("API session %s: panic: %v\n%s", apiSession.ID(), r, string(stack))
				// Cancel the context to shut down the connection
				apiCancel()
				// Close the underlying connection
				rwc.Close()
			}
		}()

		conn := ipc.NewAsyncConn(rwc, apiSession)
		apiSession.SetConnection(conn)
		if apiErr := conn.Run(apiCtx); apiErr != nil {
			s.logger.Errorf("API session %s: %v", apiSession.ID(), apiErr)
		}
	}()

	return &lsproto.InitializeAPISessionResult{
		SessionId: apiSession.ID(),
		Pipe:      transport.Path(),
	}, nil
}

func (s *Server) generateAPIPipeName() string {
	now := time.Now().UnixNano()
	rnd := rand.Uint64()
	return fmt.Sprintf("typescript-api-%x-%x", now, rnd)
}

func (s *Server) removeAPISession(id string) {
	s.apiSessionsMu.Lock()
	defer s.apiSessionsMu.Unlock()
	delete(s.apiSessions, id)
}

func (s *Server) closeAPISessions() {
	s.apiSessionsMu.Lock()
	apiSessions := make([]*apiSessionState, 0, len(s.apiSessions))
	for id, state := range s.apiSessions {
		apiSessions = append(apiSessions, state)
		delete(s.apiSessions, id)
	}
	s.apiSessionsMu.Unlock()

	for _, state := range apiSessions {
		state.stop()
	}
}

// !!! temporary; remove when we have `handleDidChangeConfiguration`/implicit project config support
func (s *Server) SetCompilerOptionsForInferredProjects(ctx context.Context, options *core.CompilerOptions) {
	s.compilerOptionsForInferredProjects = options
	if s.session != nil {
		s.session.DidChangeCompilerOptionsForInferredProjects(ctx, options)
	}
}

// NpmInstall implements ata.NpmExecutor
func (s *Server) NpmInstall(ctx context.Context, cwd tspath.RootedDirectoryPath, args []string) ([]byte, error) {
	return s.npmInstall(ctx, cwd.AsString(), args)
}

// contentMapperSpawner adapts the server's spawn callback to a content mapper spawner, or returns nil when
// the server cannot spawn processes.
func (s *Server) contentMapperSpawner() contentmapper.Spawner {
	if s.spawn == nil {
		return nil
	}
	return contentmapper.SpawnerFunc(func(command []string, dir string, stderr io.Writer) (io.ReadWriteCloser, error) {
		if nodePath := s.initializationOptions.NodeExecutablePath; nodePath != nil && *nodePath != "" && command[0] == "node" {
			command = slices.Concat([]string{*nodePath}, command[1:])
		}
		return s.spawn(command, dir, stderr)
	})
}

func (s *Server) contentMapperLogger() contentmapper.Logger {
	return func(message string) {
		if s.logger.IsTracing() {
			s.logger.Info(message)
		}
	}
}

// Developer/debugging command handlers

func (s *Server) handleRunGC(_ context.Context, _ lsproto.NoParams, _ *lsproto.RequestMessage) (lsproto.RunGCResponse, error) {
	pprof.RunGC()
	s.logger.Info("GC triggered")
	return lsproto.Null{}, nil
}

func (s *Server) handleSaveHeapProfile(_ context.Context, params *lsproto.ProfileParams, _ *lsproto.RequestMessage) (*lsproto.ProfileResult, error) {
	filePath, err := pprof.SaveHeapProfile(params.Dir)
	if err != nil {
		return nil, err
	}
	s.logger.Info("Heap profile saved to: ", filePath)
	return &lsproto.ProfileResult{File: filePath}, nil
}

func (s *Server) handleSaveAllocProfile(_ context.Context, params *lsproto.ProfileParams, _ *lsproto.RequestMessage) (*lsproto.ProfileResult, error) {
	filePath, err := pprof.SaveAllocProfile(params.Dir)
	if err != nil {
		return nil, err
	}
	s.logger.Info("Allocation profile saved to: ", filePath)
	return &lsproto.ProfileResult{File: filePath}, nil
}

func (s *Server) handleStartCPUProfile(_ context.Context, params *lsproto.ProfileParams, _ *lsproto.RequestMessage) (lsproto.StartCPUProfileResponse, error) {
	err := s.cpuProfiler.StartCPUProfile(params.Dir)
	if err != nil {
		return lsproto.Null{}, err
	}
	s.logger.Info("CPU profiling started, will save to: ", params.Dir)
	return lsproto.Null{}, nil
}

func (s *Server) handleStopCPUProfile(_ context.Context, _ lsproto.NoParams, _ *lsproto.RequestMessage) (*lsproto.ProfileResult, error) {
	filePath, err := s.cpuProfiler.StopCPUProfile()
	if err != nil {
		return nil, err
	}
	s.logger.Info("CPU profile saved to: ", filePath)
	return &lsproto.ProfileResult{File: filePath}, nil
}

func (s *Server) handleProjectInfo(ctx context.Context, params *lsproto.ProjectInfoParams, _ *lsproto.RequestMessage) (lsproto.CustomProjectInfoResponse, error) {
	uri := params.TextDocument.Uri
	defaultProject, _, _, err := s.session.GetLanguageServiceAndProjectsForFile(ctx, uri)
	if err != nil {
		return nil, err
	}
	configFilePath := ""
	if defaultProject != nil && defaultProject.Kind == project.KindConfigured {
		configFilePath = defaultProject.ConfigFileName().AsString()
	}
	return &lsproto.ProjectInfoResult{
		ConfigFilePath: configFilePath,
	}, nil
}

func (s *Server) handleSetContentMapperContributions(ctx context.Context, params *lsproto.SetContentMapperContributionsParams, _ *lsproto.RequestMessage) (lsproto.CustomSetContentMapperContributionsResponse, error) {
	contributions, err := parseContentMapperContributions(params.Contributions)
	if err != nil {
		return lsproto.Null{}, err
	}
	documents := core.Map(params.OpenDocuments, func(document lsproto.TextDocumentIdentifier) lsproto.DocumentUri { return document.Uri })
	s.session.SetContentMapperContributions(ctx, contributions, documents)
	return lsproto.Null{}, nil
}

func parseContentMapperContributions(values []*lsproto.ContentMapperContribution) (project.ContentMapperContributions, error) {
	var result project.ContentMapperContributions
	var claimedExtensions collections.Set[string]
	for index, value := range values {
		if value == nil || value.ContributorId == "" {
			return result, errors.New("content mapper contribution requires a contributorId")
		}
		identity := fmt.Sprintf("%s[%d]", value.ContributorId, index)
		extensions := valueOrZero(value.Extensions)
		if len(extensions) == 0 && value.InferredProjectContribution != nil && value.InferredProjectContribution.Manifest != nil {
			extensions = valueOrZero(value.InferredProjectContribution.Manifest.Extensions)
		}
		validExtensions := make([]string, 0, len(extensions))
		for _, extension := range extensions {
			if !isValidContributedContentMapperExtension(extension) {
				return result, fmt.Errorf("content mapper contribution %q has invalid extension %q", identity, extension)
			}
			validExtensions = append(validExtensions, extension)
		}
		if value.InferredProjectContribution == nil {
			continue
		}
		inferredProject := value.InferredProjectContribution
		manifest := inferredProject.Manifest
		if manifest.Name == "" || len(manifest.Exec) == 0 {
			return result, fmt.Errorf("content mapper contribution %q requires a manifest name and exec", identity)
		}
		for _, option := range valueOrZero(manifest.CompilerOptions) {
			if tsoptions.CommandLineCompilerOptionsMap.Get(option) == nil {
				return result, fmt.Errorf("content mapper contribution %q requests unknown compiler option %q", identity, option)
			}
		}
		for source, output := range valueOrZero(manifest.OutputExtensions) {
			if !contentmapper.IsValidExtension(source) || !contentmapper.IsValidExtension(output) {
				return result, fmt.Errorf("content mapper contribution %q has invalid output extension mapping from %q to %q", identity, source, output)
			}
		}
		for _, extension := range validExtensions {
			if !claimedExtensions.AddIfAbsent(strings.ToLower(extension)) {
				return result, fmt.Errorf("content mapper contributions both claim extension %q", extension)
			}
			result.Extensions = append(result.Extensions, extension)
		}
		options := []byte("{}")
		if inferredProject.Options != nil {
			var err error
			options, err = json.Marshal(*inferredProject.Options)
			if err != nil {
				return result, fmt.Errorf("content mapper contribution %q has invalid options", identity)
			}
		}
		mapper := &contentmapper.Mapper{
			Package: identity, Extensions: validExtensions, Options: options,
			Name:            manifest.Name,
			Version:         valueOrZero(manifest.Version),
			Exec:            slices.Clone(manifest.Exec),
			CompilerOptions: slices.Clone(valueOrZero(manifest.CompilerOptions)),
			DynamicConfig:   valueOrZero(manifest.DynamicConfig),
			ContributionID:  identity,
		}
		mapper.Manifest.DefaultExtensions = slices.Clone(valueOrZero(manifest.Extensions))
		mapper.Manifest.DefaultOutputExtensions = maps.Clone(valueOrZero(manifest.OutputExtensions))
		mapper.Definition.OutputExtensions = maps.Clone(mapper.Manifest.DefaultOutputExtensions)
		if manifest.Cwd != nil {
			if !tspath.PathIsAbsolute(*manifest.Cwd) {
				return result, fmt.Errorf("content mapper contribution %q has non-absolute cwd", identity)
			}
			mapper.PackageDirectory = tspath.RootedDirectoryPathFromAbsolute(*manifest.Cwd)
		}
		result.Mappers = append(result.Mappers, mapper)
	}
	slices.Sort(result.Extensions)
	return result, nil
}

func isValidContributedContentMapperExtension(extension string) bool {
	if !contentmapper.IsValidExtension(extension) {
		return false
	}
	return !contentmapper.HasReservedSourceExtension(extension)
}

func valueOrZero[T any](value *T) T {
	if value == nil {
		var zero T
		return zero
	}
	return *value
}
