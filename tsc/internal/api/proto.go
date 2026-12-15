package api

//go:generate npx hereby generate:api

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync/atomic"

	"github.com/microsoft/TypeScript/tsc/internal/api/requestfilesystem"
	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/checker"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/diagnosticwriter"
	"github.com/microsoft/TypeScript/tsc/internal/execute/tsc"
	"github.com/microsoft/TypeScript/tsc/internal/jsnum"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/locale"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsconv"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsutil"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/module"
	"github.com/microsoft/TypeScript/tsc/internal/packagejson"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

var (
	ErrInvalidRequest = errors.New("api: invalid request")
	ErrClientError    = errors.New("api: client error")
)

type Method string

type (
	SnapshotID          uint64
	ModuleResolverID    uint64
	SourceFileLeaseID   uint64
	BuildOrchestratorID uint64
	SymbolID            uint64
	TypeID              uint32
	SignatureID         uint64
	// NodeHandle identifies a node in an exact source-file AST. Requests use
	// "index.#sourceFileID"; responses use "index.kind.#sourceFileID.path".
	NodeHandle string
)

var nextBuildOrchestratorId atomic.Uint64

func NewBuildOrchestratorID() BuildOrchestratorID {
	return BuildOrchestratorID(nextBuildOrchestratorId.Add(1))
}

func SymbolHandle(symbol *ast.Symbol) SymbolID {
	return SymbolID(ast.GetSymbolId(symbol))
}

func TypeHandle(t *checker.Type) TypeID {
	return TypeID(t.Id())
}

func SignatureHandle(sig *checker.Signature) SignatureID {
	return SignatureID(sig.Id())
}

const (
	MethodRelease                Method = "release"
	MethodReleaseSourceFile      Method = "releaseSourceFile"
	MethodRetainSourceFile       Method = "retainSourceFile"
	MethodGetCachedSourceFile    Method = "getCachedSourceFile"
	MethodGetSymbolOfDeclaration Method = "getSymbolOfDeclaration"

	MethodBatchRequests                                  Method = "batchRequests"
	MethodInitialize                                     Method = "initialize"
	MethodGetDefaultFormatCodeSettings                   Method = "getDefaultFormatCodeSettings"
	MethodCreateSnapshot                                 Method = "createSnapshot"
	MethodUpdateSnapshot                                 Method = "updateSnapshot"
	MethodGetCurrentLanguageServerSnapshot               Method = "getCurrentLanguageServerSnapshot"
	MethodCreateBuildOrchestrator                        Method = "createBuildOrchestrator"
	MethodDisposeBuildOrchestrator                       Method = "disposeBuildOrchestrator"
	MethodBuild                                          Method = "build"
	MethodBuildReferences                                Method = "buildReferences"
	MethodCleanBuild                                     Method = "cleanBuild"
	MethodCleanReferences                                Method = "cleanReferences"
	MethodCreateModuleResolver                           Method = "createModuleResolver"
	MethodReleaseModuleResolver                          Method = "releaseModuleResolver"
	MethodResolveModuleName                              Method = "resolveModuleName"
	MethodResolveTypeReferenceDirective                  Method = "resolveTypeReferenceDirective"
	MethodGetEffectiveTypeRoots                          Method = "getEffectiveTypeRoots"
	MethodGetTsBuildInfoEmitOutputFilePath               Method = "getTsBuildInfoEmitOutputFilePath"
	MethodParseCommandLine                               Method = "parseCommandLine"
	MethodReadConfigFile                                 Method = "readConfigFile"
	MethodParseConfigFileTextToJson                      Method = "parseConfigFileTextToJson"
	MethodParseJsonConfigFile                            Method = "parseJsonConfigFileContent"
	MethodParseConfigFile                                Method = "parseConfigFile"
	MethodCreateSourceFile                               Method = "createSourceFile"
	MethodCreateSourceFileFromFile                       Method = "createSourceFileFromFile"
	MethodTranspileModule                                Method = "transpileModule"
	MethodTranspileModuleFromFile                        Method = "transpileModuleFromFile"
	MethodTranspileDeclaration                           Method = "transpileDeclaration"
	MethodTranspileDeclarationFromFile                   Method = "transpileDeclarationFromFile"
	MethodGetDefaultProjectForFile                       Method = "getDefaultProjectForFile"
	MethodGetSymbolAtPosition                            Method = "getSymbolAtPosition"
	MethodGetSymbolsAtPositions                          Method = "getSymbolsAtPositions"
	MethodGetSymbolAtLocation                            Method = "getSymbolAtLocation"
	MethodGetSymbolsAtLocations                          Method = "getSymbolsAtLocations"
	MethodGetSymbolOfSourceFile                          Method = "getSymbolOfSourceFile"
	MethodGetSymbolsOfSourceFiles                        Method = "getSymbolsOfSourceFiles"
	MethodGetTypeOfSymbol                                Method = "getTypeOfSymbol"
	MethodGetTypesOfSymbols                              Method = "getTypesOfSymbols"
	MethodGetDeclaredTypeOfSymbol                        Method = "getDeclaredTypeOfSymbol"
	MethodGetNonMissingTypeOfSymbol                      Method = "getNonMissingTypeOfSymbol"
	MethodGetSourceFile                                  Method = "getSourceFile"
	MethodGetSourceFileNames                             Method = "getSourceFileNames"
	MethodGetProgramStatistics                           Method = "getProgramStatistics"
	MethodGetSourceFileMetadata                          Method = "getSourceFileMetadata"
	MethodGetModeForUsageLocation                        Method = "getModeForUsageLocation"
	MethodGetModeForResolutionAtIndex                    Method = "getModeForResolutionAtIndex"
	MethodGetResolvedModule                              Method = "getResolvedModule"
	MethodGetResolvedModuleFromModuleSpecifier           Method = "getResolvedModuleFromModuleSpecifier"
	MethodGetResolvedTypeReferenceDirective              Method = "getResolvedTypeReferenceDirective"
	MethodGetResolvedTypeReferenceDirectiveFromReference Method = "getResolvedTypeReferenceDirectiveFromTypeReferenceDirective"
	MethodGetConfigFileNames                             Method = "getConfigFileNames"
	MethodGetConfigSourceFile                            Method = "getConfigSourceFile"
	MethodResolveName                                    Method = "resolveName"
	MethodGetSymbolsInScope                              Method = "getSymbolsInScope"
	MethodGetSignaturesOfType                            Method = "getSignaturesOfType"
	MethodGetResolvedSignature                           Method = "getResolvedSignature"
	MethodGetTypeAtLocation                              Method = "getTypeAtLocation"
	MethodGetTypeAtLocations                             Method = "getTypeAtLocations"
	MethodGetTypeAtPosition                              Method = "getTypeAtPosition"
	MethodGetTypesAtPositions                            Method = "getTypesAtPositions"

	// Symbol sub-property methods
	MethodGetParentOfSymbol       Method = "getParentOfSymbol"
	MethodGetMembersOfSymbol      Method = "getMembersOfSymbol"
	MethodGetExportsOfSymbol      Method = "getExportsOfSymbol"
	MethodGetExportSymbolOfSymbol Method = "getExportSymbolOfSymbol"

	// Type sub-property methods
	MethodGetSymbolOfType               Method = "getSymbolOfType"
	MethodGetTargetOfType               Method = "getTargetOfType"
	MethodGetFreshTypeOfType            Method = "getFreshTypeOfType"
	MethodGetRegularTypeOfType          Method = "getRegularTypeOfType"
	MethodGetOriginOfType               Method = "getOriginOfType"
	MethodGetTypesOfType                Method = "getTypesOfType"
	MethodGetTypeParametersOfType       Method = "getTypeParametersOfType"
	MethodGetOuterTypeParametersOfType  Method = "getOuterTypeParametersOfType"
	MethodGetLocalTypeParametersOfType  Method = "getLocalTypeParametersOfType"
	MethodGetThisTypeOfType             Method = "getThisTypeOfType"
	MethodGetAliasTypeArgumentsOfType   Method = "getAliasTypeArgumentsOfType"
	MethodGetAliasSymbolOfType          Method = "getAliasSymbolOfType"
	MethodGetObjectTypeOfType           Method = "getObjectTypeOfType"
	MethodGetIndexTypeOfType            Method = "getIndexTypeOfType"
	MethodGetCheckTypeOfType            Method = "getCheckTypeOfType"
	MethodGetExtendsTypeOfType          Method = "getExtendsTypeOfType"
	MethodGetBaseTypeOfType             Method = "getBaseTypeOfType"
	MethodGetConstraintOfType           Method = "getConstraintOfType"
	MethodGetTypeParameterOfMappedType  Method = "getTypeParameterOfMappedType"
	MethodGetConstraintTypeOfMappedType Method = "getConstraintTypeOfMappedType"
	MethodGetNameTypeOfMappedType       Method = "getNameTypeOfMappedType"
	MethodGetTemplateTypeOfMappedType   Method = "getTemplateTypeOfMappedType"

	MethodGetRootOfConditionalType Method = "getRootOfConditionalType"

	// Signature sub-property methods
	MethodGetTypeParametersOfSignature         Method = "getTypeParametersOfSignature"
	MethodGetTypeArgumentsForResolvedSignature Method = "getTypeArgumentsForResolvedSignature"
	MethodGetParametersOfSignature             Method = "getParametersOfSignature"
	MethodGetThisParameterOfSignature          Method = "getThisParameterOfSignature"
	MethodGetTargetOfSignature                 Method = "getTargetOfSignature"

	// Checker methods
	MethodIsOptionalParameter                        Method = "isOptionalParameter"
	MethodGetTypeOfAssignmentPattern                 Method = "getTypeOfAssignmentPattern"
	MethodIsValidPropertyAccess                      Method = "isValidPropertyAccess"
	MethodGetSymbolsOfParameterPropertyDeclaration   Method = "getSymbolsOfParameterPropertyDeclaration"
	MethodGetContextualType                          Method = "getContextualType"
	MethodGetContextualTypeForArgument               Method = "getContextualTypeForArgument"
	MethodGetAwaitedType                             Method = "getAwaitedType"
	MethodGetBaseTypeOfLiteralType                   Method = "getBaseTypeOfLiteralType"
	MethodGetNonNullableType                         Method = "getNonNullableType"
	MethodGetNullableType                            Method = "getNullableType"
	MethodGetStringLiteralType                       Method = "getStringLiteralType"
	MethodGetNumberLiteralType                       Method = "getNumberLiteralType"
	MethodGetBigIntLiteralType                       Method = "getBigIntLiteralType"
	MethodGetFalseType                               Method = "getFalseType"
	MethodGetTrueType                                Method = "getTrueType"
	MethodGetJsxIntrinsicTagNamesAt                  Method = "getJsxIntrinsicTagNamesAt"
	MethodGetPrivateIdentifierPropertyOfType         Method = "getPrivateIdentifierPropertyOfType"
	MethodGetTypeFromTypeNode                        Method = "getTypeFromTypeNode"
	MethodGetWidenedType                             Method = "getWidenedType"
	MethodGetParameterType                           Method = "getParameterType"
	MethodGetTypeParameterAtPosition                 Method = "getTypeParameterAtPosition"
	MethodIsArrayLikeType                            Method = "isArrayLikeType"
	MethodIsTypeAssignableTo                         Method = "isTypeAssignableTo"
	MethodGetShorthandAssignmentValueSymbol          Method = "getShorthandAssignmentValueSymbol"
	MethodGetTypeOfSymbolAtLocation                  Method = "getTypeOfSymbolAtLocation"
	MethodTypeToTypeNode                             Method = "typeToTypeNode"
	MethodSignatureToSignatureDeclaration            Method = "signatureToSignatureDeclaration"
	MethodTypeToString                               Method = "typeToString"
	MethodSymbolToString                             Method = "symbolToString"
	MethodSymbolToEntityName                         Method = "symbolToEntityName"
	MethodSymbolToExpression                         Method = "symbolToExpression"
	MethodSymbolToParameterDeclaration               Method = "symbolToParameterDeclaration"
	MethodSymbolToTypeParameterDeclarations          Method = "symbolToTypeParameterDeclarations"
	MethodTypeParameterToDeclaration                 Method = "typeParameterToDeclaration"
	MethodIndexInfoToIndexSignatureDeclaration       Method = "indexInfoToIndexSignatureDeclaration"
	MethodTypePredicateToString                      Method = "typePredicateToString"
	MethodSignatureToString                          Method = "signatureToString"
	MethodIsContextSensitive                         Method = "isContextSensitive"
	MethodGetReturnTypeOfSignature                   Method = "getReturnTypeOfSignature"
	MethodGetRestTypeOfSignature                     Method = "getRestTypeOfSignature"
	MethodGetTypePredicateOfSignature                Method = "getTypePredicateOfSignature"
	MethodGetBaseTypes                               Method = "getBaseTypes"
	MethodGetPropertiesOfType                        Method = "getPropertiesOfType"
	MethodGetApparentPropertiesOfType                Method = "getApparentPropertiesOfType"
	MethodGetApparentType                            Method = "getApparentType"
	MethodGetReducedType                             Method = "getReducedType"
	MethodGetPropertyOfType                          Method = "getPropertyOfType"
	MethodGetTypeOfPropertyOfType                    Method = "getTypeOfPropertyOfType"
	MethodGetIndexInfoOfType                         Method = "getIndexInfoOfType"
	MethodGetIndexInfosOfType                        Method = "getIndexInfosOfType"
	MethodGetConstraintOfTypeParameter               Method = "getConstraintOfTypeParameter"
	MethodGetDefaultFromTypeParameter                Method = "getDefaultFromTypeParameter"
	MethodGetBaseConstraintOfType                    Method = "getBaseConstraintOfType"
	MethodGetTypeArguments                           Method = "getTypeArguments"
	MethodGetImportAdderEdits                        Method = "getImportAdderEdits"
	MethodGetTrueTypeOfConditionalType               Method = "getTrueTypeOfConditionalType"
	MethodGetFalseTypeOfConditionalType              Method = "getFalseTypeOfConditionalType"
	MethodGetConstantValue                           Method = "getConstantValue"
	MethodGetSignatureFromDeclaration                Method = "getSignatureFromDeclaration"
	MethodGetExportSpecifierLocalTarget              Method = "getExportSpecifierLocalTargetSymbol"
	MethodGetAliasedSymbol                           Method = "getAliasedSymbol"
	MethodGetSymbolFlags                             Method = "getSymbolFlags"
	MethodGetImmediateAliasedSymbol                  Method = "getImmediateAliasedSymbol"
	MethodGetTargetSymbol                            Method = "getTargetSymbol"
	MethodGetMergedSymbol                            Method = "getMergedSymbol"
	MethodGetRootSymbols                             Method = "getRootSymbols"
	MethodGetSymbolOfNode                            Method = "getSymbolOfNode"
	MethodGetSymbolOfDeclarationForChecker           Method = "getSymbolOfDeclarationForChecker"
	MethodGetParentOfSymbolForChecker                Method = "getParentOfSymbolForChecker"
	MethodGetExportSymbolOfSymbolForChecker          Method = "getExportSymbolOfSymbolForChecker"
	MethodGetFullyQualifiedName                      Method = "getFullyQualifiedName"
	MethodGetExportsOfModule                         Method = "getExportsOfModule"
	MethodGetMemberInModuleExports                   Method = "getMemberInModuleExports"
	MethodGetJSDocTags                               Method = "getJsDocTags"
	MethodGetDocumentationComment                    Method = "getDocumentationComment"
	MethodIsArrayType                                Method = "isArrayType"
	MethodIsReadonlySymbol                           Method = "isReadonlySymbol"
	MethodIsImplementationOfOverload                 Method = "isImplementationOfOverload"
	MethodGetPropertySymbolOfDestructuringAssignment Method = "getPropertySymbolOfDestructuringAssignment"
	MethodGetAmbientModules                          Method = "getAmbientModules"

	// Reference methods
	MethodGetReferencesToSymbolInFile Method = "getReferencesToSymbolInFile"
	MethodGetReferencedSymbolsForNode Method = "getReferencedSymbolsForNode"
	MethodGetSignatureUsages          Method = "getSignatureUsages"

	// Language service methods
	MethodGetCompletionsAtPosition Method = "getCompletionsAtPosition"
	MethodFormatNodeForInsertion   Method = "formatNodeForInsertion"

	// Diagnostic methods
	MethodGetSyntacticDiagnostics         Method = "getSyntacticDiagnostics"
	MethodGetBindDiagnostics              Method = "getBindDiagnostics"
	MethodGetSemanticDiagnostics          Method = "getSemanticDiagnostics"
	MethodGetSuggestionDiagnostics        Method = "getSuggestionDiagnostics"
	MethodGetDeclarationDiagnostics       Method = "getDeclarationDiagnostics"
	MethodGetProgramDiagnostics           Method = "getProgramDiagnostics"
	MethodGetGlobalDiagnostics            Method = "getGlobalDiagnostics"
	MethodGetConfigFileParsingDiagnostics Method = "getConfigFileParsingDiagnostics"
	// Printer methods
	MethodPrintNode          Method = "printNode"
	MethodEmit               Method = "emit"
	MethodEmitToString       Method = "emitToString"
	MethodGetJavaScriptEmit  Method = "getJavaScriptEmit"
	MethodGetDeclarationEmit Method = "getDeclarationEmit"

	// Intrinsic type getters
	MethodGetAnyType          Method = "getAnyType"
	MethodGetStringType       Method = "getStringType"
	MethodGetNumberType       Method = "getNumberType"
	MethodGetBooleanType      Method = "getBooleanType"
	MethodGetVoidType         Method = "getVoidType"
	MethodGetUndefinedType    Method = "getUndefinedType"
	MethodGetNullType         Method = "getNullType"
	MethodGetNeverType        Method = "getNeverType"
	MethodGetUnknownType      Method = "getUnknownType"
	MethodGetBigIntType       Method = "getBigIntType"
	MethodGetESSymbolType     Method = "getESSymbolType"
	MethodGetNonPrimitiveType Method = "getNonPrimitiveType"

	// Well-known per-checker symbols
	MethodGetWellKnownSymbols Method = "getWellKnownSymbols"

	// Well-known per-checker signatures
	MethodGetWellKnownSignatures Method = "getWellKnownSignatures"

	// Profiling methods
	MethodStartCPUProfile Method = "startCPUProfile"
	MethodStopCPUProfile  Method = "stopCPUProfile"
	MethodSaveHeapProfile Method = "saveHeapProfile"
)

// InitializeResponse is returned by the initialize method.
type InitializeResponse struct {
	// CaseSensitivity determines how the host file system compares paths.
	CaseSensitivity tspath.CaseSensitivity `json:"caseSensitivity"`
	// CurrentDirectory is the server's current working directory.
	CurrentDirectory tspath.RootedDirectoryPath `json:"currentDirectory"`
}

// DocumentIdentifier identifies a document by either a file name (plain string) or a URI object.
// On the wire it is string | { uri: string }.
// URI inputs use the language server's URI normalization and validation.
//
// @example
//
// Using a file name:
//
//	project.program.getSourceFile("/path/to/file.ts");
//
// Using a URI:
//
//	project.program.getSourceFile({ uri: "file:///path/to/file.ts" });
type DocumentIdentifier struct {
	FileName string              `json:"fileName,omitempty"`
	URI      lsproto.DocumentUri `json:"uri,omitempty"`
}

var _ json.UnmarshalerFrom = (*DocumentIdentifier)(nil)

func (d *DocumentIdentifier) UnmarshalJSONFrom(dec *json.Decoder) error {
	*d = DocumentIdentifier{}
	// Try reading as a plain string first
	tok, err := dec.ReadToken()
	if err != nil {
		return err
	}
	switch tok.Kind() {
	case '"':
		if tok.String() == "" {
			return errors.New("DocumentIdentifier: file name must not be empty")
		}
		d.FileName = tok.String()
		return nil
	case '{':
		foundURI := false
		for dec.PeekKind() != '}' {
			key, err := dec.ReadToken()
			if err != nil {
				return err
			}
			if key.Kind() != '"' {
				return fmt.Errorf("DocumentIdentifier: expected object field name, got %v", key.Kind())
			}
			if key.String() == "uri" {
				if foundURI {
					return fmt.Errorf("DocumentIdentifier: duplicate field %q", key.String())
				}
				val, err := dec.ReadValue()
				if err != nil {
					return err
				}
				if val.Kind() != '"' || string(val) == `""` {
					return errors.New("DocumentIdentifier: uri must be a non-empty string")
				}
				if err := json.Unmarshal(val, &d.URI); err != nil {
					return err
				}
				foundURI = true
			} else if err := dec.SkipValue(); err != nil {
				return err
			}
		}
		// Consume the closing brace
		if _, err := dec.ReadToken(); err != nil {
			return err
		}
		if !foundURI {
			return errors.New("DocumentIdentifier: object must contain uri")
		}
		return nil
	default:
		return fmt.Errorf("DocumentIdentifier: expected string or object, got %v", tok.Kind())
	}
}

func (d DocumentIdentifier) ToFileName(cwd tspath.RootedDirectoryPath) tspath.RootedFilePath {
	if d.URI != "" {
		return d.URI.FileName()
	}
	return tspath.ToRootedFilePath(d.FileName, cwd)
}

// ToURI returns the document URI for this identifier. An explicitly provided URI
// is returned as-is; a file name is first normalized to an absolute path against
// cwd before being converted to a URI.
func (d DocumentIdentifier) ToURI(cwd tspath.RootedDirectoryPath) lsproto.DocumentUri {
	if d.URI != "" {
		return d.URI
	}
	return lsconv.FileNameToDocumentURI(d.ToFileName(cwd))
}

func (d DocumentIdentifier) String() string {
	if d.URI != "" {
		return string(d.URI)
	}
	return d.FileName
}

// FileNotifications describes changes to files that have occurred on the host
// file system, used to notify the session to reload cached files and reevaluate
// tsconfig.json `include` globs. Either InvalidateAll is true (discard all caches)
// or Changed/Created/Deleted list individual documents.
type FileNotifications struct {
	InvalidateAll bool                 `json:"invalidateAll,omitempty"`
	Changed       []DocumentIdentifier `json:"changed,omitempty"`
	Created       []DocumentIdentifier `json:"created,omitempty"`
	Deleted       []DocumentIdentifier `json:"deleted,omitempty"`
}

// SnapshotRequestChangesParams describes project, file, and program changes to apply
// while creating or updating a snapshot.
type SnapshotRequestChangesParams struct {
	// OpenProjects lists tsconfig.json files to open/load in the new snapshot.
	OpenProjects []DocumentIdentifier `json:"openProjects,omitempty"`
	// CloseProjects lists tsconfig.json files to release in the new snapshot.
	// A project is only unloaded once every API client that opened it closes it.
	CloseProjects []DocumentIdentifier `json:"closeProjects,omitempty"`
	// OpenFiles lists files to open in the new snapshot, mirroring LSP's
	// textDocument/didOpen. For each file, ancestor directories are searched for a
	// tsconfig that contains it; if found, that configured project is loaded and
	// becomes the file's default project. Otherwise the file is loaded into the
	// inferred project (e.g. a node_modules d.ts not in any project's import graph).
	// If a file cannot be loaded into any project, the request fails.
	OpenFiles []DocumentIdentifier `json:"openFiles,omitempty"`
	// CloseFiles lists files to release in the new snapshot. A file is only fully
	// closed once every API client that opened it closes it.
	CloseFiles []DocumentIdentifier `json:"closeFiles,omitempty"`
	// CreatePrograms describes synthetic programs to create in the snapshot.
	CreatePrograms []*CreateSnapshotProgramParams `json:"createPrograms,omitempty"`
	// ReconfigurePrograms replaces the configuration of existing synthetic programs.
	ReconfigurePrograms []*ReconfigureSnapshotProgramParams `json:"reconfigurePrograms,omitempty"`
	// RemovePrograms lists synthetic project handles to remove from the snapshot.
	RemovePrograms []project.SyntheticProjectID `json:"removePrograms,omitempty"`
	// EnsurePrograms identifies projects whose programs should be updated if dirty,
	// or all contained projects when true.
	EnsurePrograms *EnsurePrograms `json:"ensurePrograms,omitempty"`
}

type EnsurePrograms struct {
	All      bool
	Projects []project.ID
}

var _ json.UnmarshalerFrom = (*EnsurePrograms)(nil)

func (e *EnsurePrograms) UnmarshalJSONFrom(dec *json.Decoder) error {
	value, err := dec.ReadValue()
	if err != nil {
		return err
	}
	if string(value) == "true" {
		e.All = true
		return nil
	}
	if value.Kind() != '[' {
		return errors.New("ensurePrograms must be true or an array of project IDs")
	}
	return json.Unmarshal(value, &e.Projects)
}

// CreateSnapshotParams are the parameters for creating a new independent snapshot.
type CreateSnapshotParams struct {
	SnapshotRequestChangesParams
	// UserPreferences configures language service behavior in the new snapshot.
	UserPreferences *lsutil.UserPreferences `json:"userPreferences,omitempty"`
	// PrepareAutoImports identifies the file whose auto-import indexes should be ready in the new snapshot.
	PrepareAutoImports *DocumentIdentifier `json:"prepareAutoImports,omitempty"`
	// FileNotifications describes host file system changes to invalidate while creating the snapshot.
	FileNotifications *FileNotifications `json:"fileNotifications,omitempty"`
	// FileSystem supplies file contents and directory listings for the new snapshot.
	// A full filesystem is canonical and total. A filesystem layer is checked
	// before falling back to the base snapshot or host filesystem. A snapshot
	// filesystem overlays retained request entries from another active snapshot,
	// then applies an optional layer or full filesystem.
	FileSystem *requestfilesystem.RequestFileSystem `json:"fileSystem,omitempty"`
}

type CreateSnapshotProgramParams struct {
	RootFiles            []DocumentIdentifier          `json:"rootFiles"`
	CompilerOptions      core.CompilerOptions          `json:"-"`
	CompilerOptionsInput *tsoptions.RawCompilerOptions `json:"compilerOptions" nonnil:"true"`
	Options              *CreateProgramOptions         `json:"options,omitempty"`
}

type ReconfigureSnapshotProgramParams struct {
	Id                   project.SyntheticProjectID    `json:"id"`
	RootFiles            []DocumentIdentifier          `json:"rootFiles"`
	CompilerOptions      core.CompilerOptions          `json:"-"`
	CompilerOptionsInput *tsoptions.RawCompilerOptions `json:"compilerOptions" nonnil:"true"`
	Options              *CreateProgramOptions         `json:"options,omitempty"`
}

type UpdateSnapshotParams struct {
	Snapshot SnapshotID            `json:"snapshot"`
	Changes  *CreateSnapshotParams `json:"changes,omitempty"`
}

type GetCurrentLanguageServerSnapshotParams struct {
	BaseSnapshot SnapshotID                     `json:"baseSnapshot,omitempty"`
	Changes      *LanguageServerSnapshotChanges `json:"changes,omitempty"`
}

// LanguageServerSnapshotChanges describes API-driven changes to adopt into the
// language server's canonical state.
type LanguageServerSnapshotChanges struct {
	SnapshotRequestChangesParams
}

type CreateProgramOptions struct {
	ProjectReferences            []*core.ProjectReference `json:"projectReferences,omitempty"`
	ConfigFileParsingDiagnostics []*DiagnosticResponse    `json:"configFileParsingDiagnostics,omitempty"`
	ModuleResolver               ModuleResolverID         `json:"moduleResolver,omitempty"`
	ContentMappers               *ContentMappersConfig    `json:"contentMappers,omitempty"`
}

// ContentMappersConfig specifies content mapper entries and the directory from which
// their packages and relative include patterns resolve.
type ContentMappersConfig struct {
	Directory tspath.RootedDirectoryPath `json:"directory"`
	Entries   []*ContentMapperEntry      `json:"entries" nonnil:"true"`
}

// ContentMapperEntry mirrors a tsconfig's top-level "contentMappers" element.
type ContentMapperEntry struct {
	Package          string                        `json:"package"`
	Extensions       []string                      `json:"extensions,omitzero"`
	Include          []string                      `json:"include,omitzero"`
	OutputExtensions ContentMapperOutputExtensions `json:"outputExtensions,omitzero"`
	Options          ContentMapperOptions          `json:"options,omitzero"`
}

// ContentMapperOutputExtensions distinguishes an omitted outputExtensions field
// (inheriting manifest defaults) from an explicit null or object map.
type ContentMapperOutputExtensions struct {
	Set    bool
	Values map[string]string
}

var (
	_ json.UnmarshalerFrom = (*ContentMapperOutputExtensions)(nil)
	_ json.MarshalerTo     = ContentMapperOutputExtensions{}
)

func (o ContentMapperOutputExtensions) IsZero() bool {
	return !o.Set
}

func (o *ContentMapperOutputExtensions) UnmarshalJSONFrom(dec *json.Decoder) error {
	value, err := dec.ReadValue()
	if err != nil {
		return err
	}
	if value.Kind() == 'n' {
		*o = ContentMapperOutputExtensions{Set: true}
		return nil
	}
	if value.Kind() != '{' {
		return errors.New("contentMappers outputExtensions must be an object or null")
	}
	var raw map[string]*string
	if err := json.Unmarshal(value, &raw); err != nil {
		return err
	}
	values := make(map[string]string, len(raw))
	for k, v := range raw {
		if v == nil {
			return errors.New("contentMappers outputExtensions values must be strings")
		}
		values[k] = *v
	}
	*o = ContentMapperOutputExtensions{Set: true, Values: values}
	return nil
}

func (o ContentMapperOutputExtensions) MarshalJSONTo(enc *json.Encoder) error {
	if !o.Set || o.Values == nil {
		return enc.WriteToken(json.Null)
	}
	return json.MarshalEncode(enc, o.Values, json.Deterministic(true))
}

// ContentMapperOptions is a JSON object passed to a content mapper's openProject request.
type ContentMapperOptions json.Value

var (
	_ json.UnmarshalerFrom = (*ContentMapperOptions)(nil)
	_ json.MarshalerTo     = ContentMapperOptions(nil)
)

func (o ContentMapperOptions) IsZero() bool {
	return len(o) == 0
}

func (o *ContentMapperOptions) UnmarshalJSONFrom(dec *json.Decoder) error {
	value, err := dec.ReadValue()
	if err != nil {
		return err
	}
	if value.Kind() != '{' {
		return errors.New("contentMappers options must be a JSON object")
	}
	compacted := value.Clone()
	if err := compacted.Compact(); err != nil {
		return err
	}
	*o = ContentMapperOptions(compacted)
	return nil
}

func (o ContentMapperOptions) MarshalJSONTo(enc *json.Encoder) error {
	if len(o) == 0 {
		return enc.WriteToken(json.Null)
	}
	return enc.WriteValue(json.Value(o))
}

type (
	ModuleResolutionFallback string
	ResolutionMode           core.ModuleKind
)

const (
	ModuleResolutionFallbackResolve    ModuleResolutionFallback = "resolve"
	ModuleResolutionFallbackUnresolved ModuleResolutionFallback = "unresolved"
)

type ModuleResolutionSpec struct {
	Fallback ModuleResolutionFallback `json:"fallback"`
	Entries  []*ModuleResolutionEntry `json:"entries" nonnil:"true"`
}

type ModuleResolutionEntry struct {
	ModuleName          string                  `json:"moduleName"`
	ContainingDirectory *DocumentIdentifier     `json:"containingDirectory,omitempty"`
	ResolutionMode      *ResolutionMode         `json:"resolutionMode,omitempty"`
	Result              *StaticModuleResolution `json:"result" nonnil:"true"`
}

type StaticModuleResolution struct {
	ResolvedFileName *DocumentIdentifier `json:"resolvedFileName,omitempty"`
	OriginalPath     *DocumentIdentifier `json:"originalPath,omitempty"`
	PackageID        *PackageId          `json:"packageId,omitempty"`
}

type CreateModuleResolverParams struct {
	CompilerOptions           core.CompilerOptions  `json:"compilerOptions"`
	ModuleResolutions         *ModuleResolutionSpec `json:"moduleResolutions,omitempty"`
	ResolveModuleNameCallback string                `json:"resolveModuleNameCallback,omitempty"`
}

type CompilerOptionsParams struct {
	CompilerOptions core.CompilerOptions `json:"compilerOptions"`
}

type ReleaseModuleResolverParams struct {
	Resolver ModuleResolverID `json:"resolver"`
}

type ResolveModuleNameParams struct {
	Snapshot            SnapshotID         `json:"snapshot,omitempty"`
	InProgressSnapshot  uint64             `json:"inProgressSnapshot,omitempty"`
	Resolver            ModuleResolverID   `json:"resolver"`
	ModuleName          string             `json:"moduleName"`
	ContainingDirectory DocumentIdentifier `json:"containingDirectory"`
	ResolutionMode      *ResolutionMode    `json:"resolutionMode,omitempty"`
}

type ResolveTypeReferenceDirectiveParams struct {
	Snapshot                   SnapshotID         `json:"snapshot,omitempty"`
	InProgressSnapshot         uint64             `json:"inProgressSnapshot,omitempty"`
	Resolver                   ModuleResolverID   `json:"resolver"`
	TypeReferenceDirectiveName string             `json:"typeReferenceDirectiveName"`
	ContainingFile             DocumentIdentifier `json:"containingFile"`
	ResolutionMode             *ResolutionMode    `json:"resolutionMode,omitempty"`
}

type ResolveTypeReferenceDirectiveResult struct {
	ResolvedTypeReferenceDirective *ResolvedTypeReferenceDirective `json:"resolvedTypeReferenceDirective,omitempty"`
	// Trace is provided when compilerOptions.traceResolution is true.
	Trace []string `json:"trace,omitempty"`
}

type ResolveModuleNameCallbackParams struct {
	ModuleName          string          `json:"moduleName"`
	ContainingDirectory string          `json:"containingDirectory"`
	ResolutionMode      *ResolutionMode `json:"resolutionMode,omitempty"`
	Snapshot            *SnapshotID     `json:"snapshot,omitempty"`
	InProgressSnapshot  *uint64         `json:"inProgressSnapshot,omitempty"`
}

type ResolveModuleNameResult struct {
	ResolvedModule *ResolvedModule `json:"resolvedModule,omitempty"`
	// Trace is provided when compilerOptions.traceResolution is true.
	Trace []string `json:"trace,omitempty"`
}

// ProjectFileChanges describes what source files changed within a single project.
type ProjectFileChanges struct {
	// ChangedFiles lists source file paths whose content differs.
	ChangedFiles []tspath.PathKey `json:"changedFiles,omitempty"`
	// DeletedFiles lists source file paths removed from the project's program.
	DeletedFiles []tspath.PathKey `json:"deletedFiles,omitempty"`
}

// SnapshotChanges describes what changed between a response base and a new
// snapshot. Changes are reported per-project so clients
// can track cache refs at the (snapshot, project) level.
type SnapshotChanges struct {
	// ChangedProjects maps project handles to the file changes within that project.
	// Projects not listed here (and not in RemovedProjects) are unchanged.
	ChangedProjects map[project.ID]*ProjectFileChanges `json:"changedProjects,omitempty"`
	// RemovedProjects lists project handles that were present in the previous
	// snapshot but absent from the new one.
	RemovedProjects []project.ID `json:"removedProjects,omitempty"`
}

// CreateSnapshotResponse is returned by createSnapshot.
type CreateSnapshotResponse struct {
	// Snapshot is the handle for the newly created snapshot.
	Snapshot SnapshotID `json:"snapshot"`
	// Projects contains all projects when no response base was supplied, or only
	// projects added or replaced relative to that base.
	Projects []*ProjectResponse `json:"projects" nonnil:"true"`
	// Changes describes source file differences from the response base.
	Changes *SnapshotChanges `json:"changes,omitempty"`
	// Operation describes results correlated with the request that produced the snapshot.
	Operation *SnapshotOperationResponse `json:"operation" nonnil:"true"`
}

type SnapshotOperationResponse struct {
	CreatedPrograms *[]project.SyntheticProjectID `json:"createdPrograms,omitzero"`
	OpenedFiles     *[]*OpenedFileOperationResult `json:"openedFiles,omitzero"`
}

type OpenedFileOperationResult struct {
	Project project.ID `json:"project"`
}

var unmarshalers = map[Method]func([]byte) (any, error){
	MethodBatchRequests:                                  unmarshallerFor[BatchRequestsParams],
	MethodRelease:                                        unmarshallerFor[ReleaseParams],
	MethodReleaseSourceFile:                              unmarshallerFor[ReleaseSourceFileParams],
	MethodRetainSourceFile:                               unmarshallerFor[RetainSourceFileParams],
	MethodGetCachedSourceFile:                            unmarshallerFor[GetCachedSourceFileParams],
	MethodGetSymbolOfDeclaration:                         unmarshallerFor[GetSymbolOfDeclarationParams],
	MethodInitialize:                                     noParams,
	MethodGetDefaultFormatCodeSettings:                   noParams,
	MethodCreateSnapshot:                                 unmarshallerFor[CreateSnapshotParams],
	MethodUpdateSnapshot:                                 unmarshallerFor[UpdateSnapshotParams],
	MethodGetCurrentLanguageServerSnapshot:               unmarshallerFor[GetCurrentLanguageServerSnapshotParams],
	MethodCreateBuildOrchestrator:                        unmarshallerFor[CreateBuildOrchestratorParams],
	MethodDisposeBuildOrchestrator:                       unmarshallerFor[DisposeBuildOrchestratorParams],
	MethodBuild:                                          unmarshallerFor[BuildParams],
	MethodBuildReferences:                                unmarshallerFor[BuildParams],
	MethodCleanBuild:                                     unmarshallerFor[CleanBuildParams],
	MethodCleanReferences:                                unmarshallerFor[CleanBuildParams],
	MethodCreateModuleResolver:                           unmarshallerFor[CreateModuleResolverParams],
	MethodReleaseModuleResolver:                          unmarshallerFor[ReleaseModuleResolverParams],
	MethodResolveModuleName:                              unmarshallerFor[ResolveModuleNameParams],
	MethodResolveTypeReferenceDirective:                  unmarshallerFor[ResolveTypeReferenceDirectiveParams],
	MethodGetEffectiveTypeRoots:                          unmarshallerFor[CompilerOptionsParams],
	MethodGetTsBuildInfoEmitOutputFilePath:               unmarshallerFor[CompilerOptionsParams],
	MethodParseCommandLine:                               unmarshallerFor[ParseCommandLineParams],
	MethodReadConfigFile:                                 unmarshallerFor[ReadConfigFileParams],
	MethodParseConfigFileTextToJson:                      unmarshallerFor[ParseConfigFileTextToJsonParams],
	MethodParseJsonConfigFile:                            unmarshallerFor[ParseJsonConfigFileContentParams],
	MethodParseConfigFile:                                unmarshallerFor[ParseConfigFileParams],
	MethodCreateSourceFile:                               unmarshallerFor[CreateSourceFileParams],
	MethodCreateSourceFileFromFile:                       unmarshallerFor[CreateSourceFileFromFileParams],
	MethodTranspileModule:                                unmarshallerFor[TranspileParams],
	MethodTranspileModuleFromFile:                        unmarshallerFor[TranspileFromFileParams],
	MethodTranspileDeclaration:                           unmarshallerFor[TranspileParams],
	MethodTranspileDeclarationFromFile:                   unmarshallerFor[TranspileFromFileParams],
	MethodGetDefaultProjectForFile:                       unmarshallerFor[GetDefaultProjectForFileParams],
	MethodGetSourceFile:                                  unmarshallerFor[GetSourceFileParams],
	MethodGetSourceFileNames:                             unmarshallerFor[GetSourceFileNamesParams],
	MethodGetSourceFileMetadata:                          unmarshallerFor[GetSourceFileParams],
	MethodGetModeForUsageLocation:                        unmarshallerFor[GetModeForUsageLocationParams],
	MethodGetModeForResolutionAtIndex:                    unmarshallerFor[GetModeForResolutionAtIndexParams],
	MethodGetResolvedModule:                              unmarshallerFor[GetResolvedModuleParams],
	MethodGetResolvedModuleFromModuleSpecifier:           unmarshallerFor[GetResolvedModuleFromModuleSpecifierParams],
	MethodGetResolvedTypeReferenceDirective:              unmarshallerFor[GetResolvedTypeReferenceDirectiveParams],
	MethodGetResolvedTypeReferenceDirectiveFromReference: unmarshallerFor[GetResolvedTypeReferenceDirectiveFromReferenceParams],
	MethodGetConfigFileNames:                             unmarshallerFor[GetProjectDiagnosticsParams],
	MethodGetConfigSourceFile:                            unmarshallerFor[GetSourceFileParams],
	MethodGetSymbolAtPosition:                            unmarshallerFor[GetSymbolAtPositionParams],
	MethodGetSymbolsAtPositions:                          unmarshallerFor[GetSymbolsAtPositionsParams],
	MethodGetSymbolAtLocation:                            unmarshallerFor[GetSymbolAtLocationParams],
	MethodGetSymbolsAtLocations:                          unmarshallerFor[GetSymbolsAtLocationsParams],
	MethodGetSymbolOfSourceFile:                          unmarshallerFor[GetSymbolOfSourceFileParams],
	MethodGetSymbolsOfSourceFiles:                        unmarshallerFor[GetSymbolsOfSourceFilesParams],
	MethodGetTypeOfSymbol:                                unmarshallerFor[GetTypeOfSymbolParams],
	MethodGetTypesOfSymbols:                              unmarshallerFor[GetTypesOfSymbolsParams],
	MethodGetDeclaredTypeOfSymbol:                        unmarshallerFor[GetTypeOfSymbolParams],
	MethodGetNonMissingTypeOfSymbol:                      unmarshallerFor[GetTypeOfSymbolParams],
	MethodResolveName:                                    unmarshallerFor[ResolveNameParams],
	MethodGetSymbolsInScope:                              unmarshallerFor[GetSymbolsInScopeParams],
	MethodGetSignaturesOfType:                            unmarshallerFor[GetSignaturesOfTypeParams],
	MethodGetResolvedSignature:                           unmarshallerFor[GetResolvedSignatureParams],
	MethodGetTypeAtLocation:                              unmarshallerFor[GetTypeAtLocationParams],
	MethodGetTypeAtLocations:                             unmarshallerFor[GetTypeAtLocationsParams],
	MethodGetTypeAtPosition:                              unmarshallerFor[GetTypeAtPositionParams],
	MethodGetTypesAtPositions:                            unmarshallerFor[GetTypesAtPositionsParams],

	MethodGetParentOfSymbol:       unmarshallerFor[GetSymbolPropertyParams],
	MethodGetMembersOfSymbol:      unmarshallerFor[GetSymbolPropertyParams],
	MethodGetExportsOfSymbol:      unmarshallerFor[GetSymbolPropertyParams],
	MethodGetExportSymbolOfSymbol: unmarshallerFor[GetSymbolPropertyParams],

	MethodGetSymbolOfType:               unmarshallerFor[GetTypePropertyParams],
	MethodGetTargetOfType:               unmarshallerFor[GetTypePropertyParams],
	MethodGetFreshTypeOfType:            unmarshallerFor[GetTypePropertyParams],
	MethodGetRegularTypeOfType:          unmarshallerFor[GetTypePropertyParams],
	MethodGetOriginOfType:               unmarshallerFor[GetTypePropertyParams],
	MethodGetTypesOfType:                unmarshallerFor[GetTypePropertyParams],
	MethodGetTypeParametersOfType:       unmarshallerFor[GetTypePropertyParams],
	MethodGetOuterTypeParametersOfType:  unmarshallerFor[GetTypePropertyParams],
	MethodGetLocalTypeParametersOfType:  unmarshallerFor[GetTypePropertyParams],
	MethodGetThisTypeOfType:             unmarshallerFor[GetTypePropertyParams],
	MethodGetAliasTypeArgumentsOfType:   unmarshallerFor[GetTypePropertyParams],
	MethodGetAliasSymbolOfType:          unmarshallerFor[GetTypePropertyParams],
	MethodGetObjectTypeOfType:           unmarshallerFor[GetTypePropertyParams],
	MethodGetIndexTypeOfType:            unmarshallerFor[GetTypePropertyParams],
	MethodGetCheckTypeOfType:            unmarshallerFor[GetTypePropertyParams],
	MethodGetExtendsTypeOfType:          unmarshallerFor[GetTypePropertyParams],
	MethodGetBaseTypeOfType:             unmarshallerFor[GetTypePropertyParams],
	MethodGetConstraintOfType:           unmarshallerFor[GetTypePropertyParams],
	MethodGetTypeParameterOfMappedType:  unmarshallerFor[GetTypePropertyParams],
	MethodGetConstraintTypeOfMappedType: unmarshallerFor[GetTypePropertyParams],
	MethodGetNameTypeOfMappedType:       unmarshallerFor[GetTypePropertyParams],
	MethodGetTemplateTypeOfMappedType:   unmarshallerFor[GetTypePropertyParams],
	MethodGetTrueTypeOfConditionalType:  unmarshallerFor[GetTypePropertyParams],
	MethodGetFalseTypeOfConditionalType: unmarshallerFor[GetTypePropertyParams],

	MethodGetRootOfConditionalType: unmarshallerFor[GetTypePropertyParams],

	MethodGetTypeParametersOfSignature:         unmarshallerFor[GetSignaturePropertyParams],
	MethodGetTypeArgumentsForResolvedSignature: unmarshallerFor[GetSignaturePropertyParams],
	MethodGetParametersOfSignature:             unmarshallerFor[GetSignaturePropertyParams],
	MethodGetThisParameterOfSignature:          unmarshallerFor[GetSignaturePropertyParams],
	MethodGetTargetOfSignature:                 unmarshallerFor[GetSignaturePropertyParams],

	MethodGetContextualType:                          unmarshallerFor[GetContextualTypeParams],
	MethodIsOptionalParameter:                        unmarshallerFor[CheckerNodeParams],
	MethodGetTypeOfAssignmentPattern:                 unmarshallerFor[CheckerNodeParams],
	MethodIsValidPropertyAccess:                      unmarshallerFor[IsValidPropertyAccessParams],
	MethodGetSymbolsOfParameterPropertyDeclaration:   unmarshallerFor[CheckerNodeParams],
	MethodGetContextualTypeForArgument:               unmarshallerFor[GetContextualTypeForArgumentParams],
	MethodGetAwaitedType:                             unmarshallerFor[CheckerTypeParams],
	MethodGetBaseTypeOfLiteralType:                   unmarshallerFor[GetBaseTypeOfLiteralTypeParams],
	MethodGetNonNullableType:                         unmarshallerFor[GetTypePropertyParams],
	MethodGetNullableType:                            unmarshallerFor[GetNullableTypeParams],
	MethodGetStringLiteralType:                       unmarshallerFor[GetStringLiteralTypeParams],
	MethodGetNumberLiteralType:                       unmarshallerFor[GetNumberLiteralTypeParams],
	MethodGetBigIntLiteralType:                       unmarshallerFor[GetBigIntLiteralTypeParams],
	MethodGetFalseType:                               unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetTrueType:                                unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetJsxIntrinsicTagNamesAt:                  unmarshallerFor[CheckerNodeParams],
	MethodGetPrivateIdentifierPropertyOfType:         unmarshallerFor[GetPrivateIdentifierPropertyOfTypeParams],
	MethodGetTypeFromTypeNode:                        unmarshallerFor[GetTypeFromTypeNodeParams],
	MethodGetWidenedType:                             unmarshallerFor[GetWidenedTypeParams],
	MethodGetParameterType:                           unmarshallerFor[GetParameterTypeParams],
	MethodGetTypeParameterAtPosition:                 unmarshallerFor[GetParameterTypeParams],
	MethodIsArrayLikeType:                            unmarshallerFor[IsArrayLikeTypeParams],
	MethodIsTypeAssignableTo:                         unmarshallerFor[IsTypeAssignableToParams],
	MethodGetShorthandAssignmentValueSymbol:          unmarshallerFor[GetTypeAtLocationParams],
	MethodGetTypeOfSymbolAtLocation:                  unmarshallerFor[GetTypeOfSymbolAtLocationParams],
	MethodTypeToTypeNode:                             unmarshallerFor[TypeToTypeNodeParams],
	MethodSignatureToSignatureDeclaration:            unmarshallerFor[SignatureToSignatureDeclarationParams],
	MethodTypeToString:                               unmarshallerFor[TypeToTypeNodeParams],
	MethodSymbolToString:                             unmarshallerFor[SymbolToStringParams],
	MethodSymbolToEntityName:                         unmarshallerFor[SymbolToNodeParams],
	MethodSymbolToExpression:                         unmarshallerFor[SymbolToNodeParams],
	MethodSymbolToParameterDeclaration:               unmarshallerFor[SymbolToDeclarationParams],
	MethodSymbolToTypeParameterDeclarations:          unmarshallerFor[SymbolToDeclarationParams],
	MethodTypeParameterToDeclaration:                 unmarshallerFor[TypeToTypeNodeParams],
	MethodIndexInfoToIndexSignatureDeclaration:       unmarshallerFor[IndexInfoToIndexSignatureDeclarationParams],
	MethodTypePredicateToString:                      unmarshallerFor[TypePredicateToStringParams],
	MethodSignatureToString:                          unmarshallerFor[SignatureToStringParams],
	MethodIsContextSensitive:                         unmarshallerFor[GetContextualTypeParams],
	MethodGetReturnTypeOfSignature:                   unmarshallerFor[GetSignaturePropertyParams],
	MethodGetRestTypeOfSignature:                     unmarshallerFor[CheckerSignatureParams],
	MethodGetTypePredicateOfSignature:                unmarshallerFor[CheckerSignatureParams],
	MethodGetBaseTypes:                               unmarshallerFor[CheckerTypeParams],
	MethodGetPropertiesOfType:                        unmarshallerFor[CheckerTypeParams],
	MethodGetApparentPropertiesOfType:                unmarshallerFor[GetTypePropertyParams],
	MethodGetApparentType:                            unmarshallerFor[GetTypePropertyParams],
	MethodGetReducedType:                             unmarshallerFor[GetTypePropertyParams],
	MethodGetPropertyOfType:                          unmarshallerFor[GetPropertyOfTypeParams],
	MethodGetTypeOfPropertyOfType:                    unmarshallerFor[GetPropertyOfTypeParams],
	MethodGetIndexInfoOfType:                         unmarshallerFor[GetIndexInfoOfTypeParams],
	MethodGetIndexInfosOfType:                        unmarshallerFor[CheckerTypeParams],
	MethodGetConstraintOfTypeParameter:               unmarshallerFor[GetTypePropertyParams],
	MethodGetBaseConstraintOfType:                    unmarshallerFor[CheckerTypeParams],
	MethodGetDefaultFromTypeParameter:                unmarshallerFor[GetTypePropertyParams],
	MethodGetTypeArguments:                           unmarshallerFor[CheckerTypeParams],
	MethodGetImportAdderEdits:                        unmarshallerFor[GetImportAdderEditsParams],
	MethodGetConstantValue:                           unmarshallerFor[CheckerNodeParams],
	MethodGetSignatureFromDeclaration:                unmarshallerFor[CheckerNodeParams],
	MethodGetExportSpecifierLocalTarget:              unmarshallerFor[CheckerNodeParams],
	MethodGetAliasedSymbol:                           unmarshallerFor[CheckerSymbolParams],
	MethodGetSymbolFlags:                             unmarshallerFor[GetSymbolFlagsParams],
	MethodGetImmediateAliasedSymbol:                  unmarshallerFor[CheckerSymbolParams],
	MethodGetTargetSymbol:                            unmarshallerFor[CheckerSymbolParams],
	MethodGetMergedSymbol:                            unmarshallerFor[CheckerSymbolParams],
	MethodGetRootSymbols:                             unmarshallerFor[CheckerSymbolParams],
	MethodGetSymbolOfNode:                            unmarshallerFor[CheckerNodeParams],
	MethodGetSymbolOfDeclarationForChecker:           unmarshallerFor[CheckerNodeParams],
	MethodGetParentOfSymbolForChecker:                unmarshallerFor[CheckerSymbolParams],
	MethodGetExportSymbolOfSymbolForChecker:          unmarshallerFor[CheckerSymbolParams],
	MethodGetFullyQualifiedName:                      unmarshallerFor[CheckerSymbolParams],
	MethodGetExportsOfModule:                         unmarshallerFor[CheckerSymbolParams],
	MethodGetMemberInModuleExports:                   unmarshallerFor[GetMemberInModuleExportsParams],
	MethodGetJSDocTags:                               unmarshallerFor[CheckerSymbolParams],
	MethodGetDocumentationComment:                    unmarshallerFor[CheckerSymbolParams],
	MethodIsArrayType:                                unmarshallerFor[CheckerTypeParams],
	MethodIsReadonlySymbol:                           unmarshallerFor[CheckerSymbolParams],
	MethodIsImplementationOfOverload:                 unmarshallerFor[CheckerNodeParams],
	MethodGetPropertySymbolOfDestructuringAssignment: unmarshallerFor[CheckerNodeParams],
	MethodGetAmbientModules:                          unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetReferencesToSymbolInFile:                unmarshallerFor[GetReferencesToSymbolInFileParams],
	MethodGetReferencedSymbolsForNode:                unmarshallerFor[GetReferencedSymbolsForNodeParams],
	MethodGetSignatureUsages:                         unmarshallerFor[GetSignatureUsagesParams],
	MethodGetCompletionsAtPosition:                   unmarshallerFor[GetCompletionsAtPositionParams],
	MethodPrintNode:                                  unmarshallerFor[PrintNodeParams],
	MethodFormatNodeForInsertion:                     unmarshallerFor[FormatNodeForInsertionParams],
	MethodEmit:                                       unmarshallerFor[EmitParams],
	MethodEmitToString:                               unmarshallerFor[EmitParams],
	MethodGetJavaScriptEmit:                          unmarshallerFor[SelectedFilesEmitParams],
	MethodGetDeclarationEmit:                         unmarshallerFor[SelectedFilesEmitParams],
	MethodGetAnyType:                                 unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetStringType:                              unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetNumberType:                              unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetBooleanType:                             unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetVoidType:                                unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetUndefinedType:                           unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetNullType:                                unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetNeverType:                               unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetUnknownType:                             unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetBigIntType:                              unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetESSymbolType:                            unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetNonPrimitiveType:                        unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetWellKnownSymbols:                        unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetWellKnownSignatures:                     unmarshallerFor[GetIntrinsicTypeParams],
	MethodGetSyntacticDiagnostics:                    unmarshallerFor[GetDiagnosticsParams],
	MethodGetBindDiagnostics:                         unmarshallerFor[GetDiagnosticsParams],
	MethodGetSemanticDiagnostics:                     unmarshallerFor[GetDiagnosticsParams],
	MethodGetSuggestionDiagnostics:                   unmarshallerFor[GetDiagnosticsParams],
	MethodGetDeclarationDiagnostics:                  unmarshallerFor[GetDiagnosticsParams],
	MethodGetProgramDiagnostics:                      unmarshallerFor[GetProjectDiagnosticsParams],
	MethodGetProgramStatistics:                       unmarshallerFor[GetProjectDiagnosticsParams],
	MethodGetGlobalDiagnostics:                       unmarshallerFor[GetProjectDiagnosticsParams],
	MethodGetConfigFileParsingDiagnostics:            unmarshallerFor[GetProjectDiagnosticsParams],
	MethodStartCPUProfile:                            unmarshallerFor[ProfileParams],
	MethodStopCPUProfile:                             noParams,
	MethodSaveHeapProfile:                            unmarshallerFor[ProfileParams],
}

type ParseConfigFileParams struct {
	File DocumentIdentifier `json:"file"`
}

type ParseCommandLineParams struct {
	CommandLine []string `json:"commandLine"`
}

type ReadConfigFileParams struct {
	File DocumentIdentifier `json:"file"`
}

type ParseConfigFileTextToJsonParams struct {
	FileName string `json:"fileName"`
	JSONText string `json:"jsonText"`
}

type ParseJsonConfigFileContentParams struct {
	JSON            packagejson.JSONValue `json:"json"`
	ConfigDirectory *string               `json:"configDirectory,omitempty"`
	ConfigFileName  *DocumentIdentifier   `json:"configFileName,omitempty"`
}

func jsonValueToAny(value packagejson.JSONValue) any {
	switch value.Type {
	case packagejson.JSONValueTypeNotPresent, packagejson.JSONValueTypeNull:
		return nil
	case packagejson.JSONValueTypeString, packagejson.JSONValueTypeNumber, packagejson.JSONValueTypeBoolean:
		return value.Value
	case packagejson.JSONValueTypeArray:
		array := value.AsArray()
		result := make([]any, len(array))
		for i, child := range array {
			result[i] = jsonValueToAny(child)
		}
		return result
	case packagejson.JSONValueTypeObject:
		object := value.AsObject()
		result := collections.NewOrderedMapWithSizeHint[string, any](object.Size())
		for key, child := range object.Entries() {
			result.Set(key, jsonValueToAny(child))
		}
		return result
	default:
		panic(fmt.Sprintf("unexpected JSON value type %v", value.Type))
	}
}

type TranspileOptions struct {
	CompilerOptions      *core.CompilerOptions         `json:"-"`
	CompilerOptionsInput *tsoptions.RawCompilerOptions `json:"compilerOptions,omitempty"`
	FileName             string                        `json:"fileName,omitempty"`
	ReportDiagnostics    bool                          `json:"reportDiagnostics,omitempty"`
}

type CreateSourceFileOptions struct {
	ScriptKind core.ScriptKind `json:"scriptKind,omitempty"`
}

type CreateSourceFileParams struct {
	FileName   string                  `json:"fileName"`
	SourceText string                  `json:"sourceText"`
	Options    CreateSourceFileOptions `json:"options"`
}

type CreateSourceFileFromFileParams struct {
	FileName string                  `json:"fileName"`
	Options  CreateSourceFileOptions `json:"options"`
}

type TranspileParams struct {
	Input   string           `json:"input"`
	Options TranspileOptions `json:"options"`
}

type TranspileFromFileParams struct {
	FileName string           `json:"fileName"`
	Options  TranspileOptions `json:"options"`
}

type TranspileOutputResponse struct {
	OutputText    string                `json:"outputText"`
	Diagnostics   []*DiagnosticResponse `json:"diagnostics,omitempty"`
	SourceMapText string                `json:"sourceMapText,omitempty"`
}

type BatchRequestsParams struct {
	Requests                []BatchRequest `json:"requests"`
	ContinuationToken       string         `json:"continuationToken,omitempty"`
	MaxResponseBytesPerPage int            `json:"maxResponseBytesPerPage,omitempty"`
}

type BatchRequest struct {
	Method Method     `json:"method"`
	Params json.Value `json:"params,omitempty"`
}

type BatchRequestsResponse struct {
	Responses         []BatchResponse `json:"responses" nonnil:"true"`
	ContinuationToken string          `json:"continuationToken,omitempty"`
	encodedResponses  []json.Value
}

var _ json.MarshalerTo = (*BatchRequestsResponse)(nil)

func (r *BatchRequestsResponse) MarshalJSONTo(enc *json.Encoder) error {
	if err := enc.WriteToken(json.BeginObject); err != nil {
		return err
	}
	if err := enc.WriteValue(json.Value(`"responses"`)); err != nil {
		return err
	}
	if err := enc.WriteToken(json.BeginArray); err != nil {
		return err
	}
	if r.encodedResponses != nil {
		for _, response := range r.encodedResponses {
			if err := enc.WriteValue(response); err != nil {
				return err
			}
		}
	} else {
		for i := range r.Responses {
			if err := json.MarshalEncode(enc, &r.Responses[i]); err != nil {
				return err
			}
		}
	}
	if err := enc.WriteToken(json.EndArray); err != nil {
		return err
	}
	if r.ContinuationToken != "" {
		if err := enc.WriteValue(json.Value(`"continuationToken"`)); err != nil {
			return err
		}
		if err := json.MarshalEncode(enc, r.ContinuationToken); err != nil {
			return err
		}
	}
	return enc.WriteToken(json.EndObject)
}

type BatchResponse struct {
	Method Method `json:"method"`
	Result any    `json:"result"`
	Error  string `json:"error,omitempty"`
}

// ReleaseParams are the parameters for the release method.
type ReleaseParams struct {
	Snapshot SnapshotID `json:"snapshot"`
}

type ReleaseSourceFileParams struct {
	Lease SourceFileLeaseID `json:"lease"`
}

type SourceFileDescriptor struct {
	FileName        tspath.RootedFilePath `json:"fileName"`
	Path            tspath.PathKey        `json:"path"`
	ContentHash     string                `json:"contentHash"`
	ParseOptionsKey string                `json:"parseOptionsKey"`
	ScriptKind      core.ScriptKind       `json:"scriptKind"`
	NodeID          string                `json:"nodeId"`
}

type RetainSourceFileParams struct {
	File SourceFileDescriptor `json:"file"`
}

type RetainSourceFileResponse struct {
	Lease SourceFileLeaseID `json:"lease"`
}

// GetCachedSourceFileParams address an ordinary cached source file by its complete identity,
// independent of any snapshot or lease.
type GetCachedSourceFileParams struct {
	File SourceFileDescriptor `json:"file"`
}

type GetSymbolOfDeclarationParams struct {
	File  SourceFileDescriptor `json:"file"`
	Index uint32               `json:"index"`
}

type ProfileParams struct {
	Dir string `json:"dir"`
}

type ProfileResult struct {
	File tspath.RootedFilePath `json:"file"`
}

type CreateBuildOrchestratorParams struct {
	RootNames []string                   `json:"rootNames"`
	Cwd       tspath.RootedDirectoryPath `json:"cwd,omitempty"`
	// Only a subset of these options are exposed  the API
	*core.BuildOptions    `json:"buildOptions,omitempty"`
	*core.CompilerOptions `json:"compilerOptions,omitempty"`
}

type CreateBuildOrchestratorResponse struct {
	BuildOrchestratorID BuildOrchestratorID `json:"buildOrchestratorID"`
}

type DisposeBuildOrchestratorParams struct {
	BuildOrchestratorID BuildOrchestratorID `json:"buildOrchestratorID"`
}

type BuildParams struct {
	BuildOrchestratorID BuildOrchestratorID `json:"buildOrchestratorID"`
	Project             string              `json:"project,omitempty"`
}

type BuildResponse struct {
	Status      tsc.ExitStatus        `json:"status"`
	Diagnostics []*DiagnosticResponse `json:"diagnostics,omitempty"`
	Statistics  tsc.Statistics        `json:"statistics"`
}

type CleanBuildParams struct {
	BuildOrchestratorID BuildOrchestratorID `json:"buildOrchestratorID"`
	Project             string              `json:"project,omitempty"`
}

type CleanBuildResponse struct {
	Status       tsc.ExitStatus          `json:"status"`
	Diagnostics  []*DiagnosticResponse   `json:"diagnostics,omitempty"`
	Statistics   tsc.Statistics          `json:"statistics"`
	FilesDeleted []tspath.RootedFilePath `json:"filesDeleted,omitempty"`
}

type BuildOrchestrator struct {
	Build           func(project string) tsc.ExitStatus
	BuildReferences func(project string) tsc.ExitStatus
	CleanReferences func(project string) tsc.ExitStatus
}

type ConfigFileResponse struct {
	FileNames         []tspath.RootedFilePath  `json:"fileNames" nonnil:"true"`
	Options           *core.CompilerOptions    `json:"options" nonnil:"true"`
	BuildOptions      *core.BuildOptions       `json:"buildOptions,omitempty"`
	ProjectReferences []*core.ProjectReference `json:"projectReferences,omitzero"`
	TypeAcquisition   *core.TypeAcquisition    `json:"typeAcquisition,omitempty"`
	ContentMappers    *ContentMappersConfig    `json:"contentMappers,omitempty"`
	CompileOnSave     *bool                    `json:"compileOnSave,omitempty"`
	Raw               any                      `json:"raw,omitempty"`
	Errors            []*DiagnosticResponse    `json:"errors" nonnil:"true"`
}

type ProgramStatisticsResponse struct {
	NodeCount          int                        `json:"nodeCount"`
	IdentifierCount    int                        `json:"identifierCount"`
	SymbolCount        int                        `json:"symbolCount"`
	TypeCount          uint32                     `json:"typeCount"`
	InstantiationCount uint32                     `json:"instantiationCount"`
	RelationCacheSizes checker.RelationCacheSizes `json:"relationCacheSizes"`
}

type ReadConfigFileResponse struct {
	Config any                 `json:"config"`
	Error  *DiagnosticResponse `json:"error,omitempty"`
}

type GetDefaultProjectForFileParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	File     DocumentIdentifier `json:"file"`
}

type ProjectResponse struct {
	Id project.ID `json:"id"`
	// Handle identifies this project's lifetime across snapshots; Id is its logical name.
	Handle            project.Handle             `json:"handle"`
	ConfigFileName    *tspath.RootedFilePath     `json:"configFileName,omitempty"`
	CurrentDirectory  tspath.RootedDirectoryPath `json:"currentDirectory"`
	Dirty             bool                       `json:"dirty"`
	ParsedCommandLine *ConfigFileResponse        `json:"parsedCommandLine" nonnil:"true"`
}

func NewConfigFileResponse(parsedCommandLine *tsoptions.ParsedCommandLine) *ConfigFileResponse {
	if parsedCommandLine == nil {
		return nil
	}
	compileOnSave := parsedCommandLine.CompileOnSave
	if compileOnSave == nil {
		if rawConfig, ok := parsedCommandLine.Raw.(*collections.OrderedMap[string, any]); ok {
			if value, ok := rawConfig.GetOrZero("compileOnSave").(bool); ok {
				compileOnSave = &value
			}
		}
	}
	compilerOptions := parsedCommandLine.CompilerOptions()
	errors := NewDiagnosticResponses(parsedCommandLine.Errors)
	if errors == nil {
		errors = []*DiagnosticResponse{}
	}
	return &ConfigFileResponse{
		FileNames:         parsedCommandLine.FileNames(),
		Options:           compilerOptions,
		ProjectReferences: parsedCommandLine.ProjectReferences(),
		TypeAcquisition:   parsedCommandLine.TypeAcquisition(),
		ContentMappers:    newContentMappersConfig(parsedCommandLine),
		CompileOnSave:     compileOnSave,
		Raw:               parsedCommandLine.Raw,
		Errors:            errors,
	}
}

func newContentMappersConfig(parsedCommandLine *tsoptions.ParsedCommandLine) *ContentMappersConfig {
	mappers := parsedCommandLine.ContentMappers()
	if len(mappers) == 0 {
		return nil
	}
	directory := parsedCommandLine.ContentMappersDirectory()
	includeDirectory := parsedCommandLine.ContentMappersIncludeDirectory()
	canonical := parsedCommandLine.CaseSensitivity().Canonicalize
	entries := make([]*ContentMapperEntry, 0, len(mappers))
	for _, mapper := range mappers {
		if mapper == nil || mapper.Package == "" {
			continue
		}
		var include []string
		if mapper.Include != nil {
			include = make([]string, len(mapper.Include))
			for i, spec := range mapper.Include {
				if includeDirectory != "" && includeDirectory != directory && tspath.GetRootLength(spec) == 0 {
					include[i] = resolveContentMapperIncludeSpec(spec, includeDirectory)
				} else {
					include[i] = spec
				}
			}
		}
		var outputExtensions ContentMapperOutputExtensions
		if len(mapper.Definition.OutputExtensions) > 0 {
			filtered := make(map[string]string, len(mapper.Definition.Extensions))
			for _, ext := range mapper.Definition.Extensions {
				canonicalExt := canonical(ext)
				for source, target := range mapper.Definition.OutputExtensions {
					if canonical(source) == canonicalExt {
						filtered[ext] = target
						break
					}
				}
			}
			if len(filtered) > 0 {
				outputExtensions = ContentMapperOutputExtensions{Set: true, Values: filtered}
			} else if len(mapper.Manifest.DefaultOutputExtensions) > 0 {
				outputExtensions = ContentMapperOutputExtensions{Set: true, Values: nil}
			}
		} else if len(mapper.Manifest.DefaultOutputExtensions) > 0 {
			if mapper.Definition.OutputExtensions != nil {
				outputExtensions = ContentMapperOutputExtensions{Set: true, Values: map[string]string{}}
			} else {
				outputExtensions = ContentMapperOutputExtensions{Set: true, Values: nil}
			}
		}
		var options ContentMapperOptions
		if len(mapper.Options) > 0 {
			options = ContentMapperOptions(slices.Clone(mapper.Options))
		}
		entries = append(entries, &ContentMapperEntry{
			Package:          mapper.Package,
			Extensions:       slices.Clone(mapper.Extensions),
			Include:          include,
			OutputExtensions: outputExtensions,
			Options:          options,
		})
	}
	if len(entries) == 0 {
		return nil
	}
	return &ContentMappersConfig{
		Directory: directory,
		Entries:   entries,
	}
}

func resolveContentMapperIncludeSpec(spec string, includeDirectory tspath.RootedDirectoryPath) string {
	if tspath.GetRootLength(spec) != 0 {
		return spec
	}
	if wildcard := strings.IndexAny(spec, "*?"); wildcard >= 0 && strings.Contains(spec[wildcard:], "..") {
		return tspath.CombinePaths(includeDirectory.AsString(), spec)
	}
	return tspath.GetNormalizedAbsolutePath(spec, includeDirectory)
}

func NewProjectResponse(p *project.Project) *ProjectResponse {
	if p == nil || p.CommandLine == nil {
		panic("NewProjectResponse called with unloaded project")
	}
	var configFileName *tspath.RootedFilePath
	if p.Kind == project.KindConfigured {
		value := p.ConfigFileName()
		configFileName = &value
	}
	return &ProjectResponse{
		Id:                p.ID(),
		Handle:            p.Handle(),
		ConfigFileName:    configFileName,
		CurrentDirectory:  p.CurrentDirectory(),
		Dirty:             p.IsDirty(),
		ParsedCommandLine: NewConfigFileResponse(p.CommandLine),
	}
}

type GetSymbolAtPositionParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
	Position uint32             `json:"position"`
}

type GetSymbolsAtPositionsParams struct {
	Snapshot  SnapshotID         `json:"snapshot"`
	Project   project.Handle     `json:"project"`
	File      DocumentIdentifier `json:"file"`
	Positions []uint32           `json:"positions"`
}

type GetSymbolOfSourceFileParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
}

type GetSymbolsOfSourceFilesParams struct {
	Snapshot SnapshotID           `json:"snapshot"`
	Project  project.Handle       `json:"project"`
	Files    []DocumentIdentifier `json:"files"`
}

type GetSymbolAtLocationParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
}

type GetSymbolsAtLocationsParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Locations []NodeHandle   `json:"locations"`
}

type SymbolResponse struct {
	Reference        SymbolReference         `json:"reference"`
	Name             string                  `json:"name"`
	Flags            uint32                  `json:"flags"`
	CheckFlags       uint32                  `json:"checkFlags,omitzero"`
	Declarations     []NodeHandle            `json:"declarations,omitempty"`
	ValueDeclaration NodeHandle              `json:"valueDeclaration,omitempty"`
	Parent           *CompactSymbolReference `json:"parent,omitempty"`
	ExportSymbol     *CompactSymbolReference `json:"exportSymbol,omitempty"`
}

type SymbolOwnerKind uint32

const (
	SymbolOwnerKindFile SymbolOwnerKind = iota
	SymbolOwnerKindSnapshot
)

type SymbolOwner struct {
	Kind     SymbolOwnerKind       `json:"kind"`
	File     *SourceFileDescriptor `json:"file,omitempty"`
	Snapshot SnapshotID            `json:"snapshot,omitzero"`
	Project  project.Handle        `json:"project,omitzero"`
}

// SymbolReference identifies a symbol and its server-resolvable owner.
type SymbolReference struct {
	SymbolOwner
	Id SymbolID `json:"id"`
}

// CompactSymbolReference is embedded in other responses. It identifies a cached
// symbol without repeating its owning file's full descriptor: File is the owning source file's
// node ID, or empty for a symbol owned by the response's snapshot. When the client has not cached
// the symbol, it fetches a full SymbolResponse through the corresponding property method.
type CompactSymbolReference struct {
	Id   SymbolID `json:"id"`
	File string   `json:"file,omitempty"`
}

type GetTypeOfSymbolParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
}

type GetTypesOfSymbolsParams struct {
	Snapshot SnapshotID        `json:"snapshot"`
	Project  project.Handle    `json:"project"`
	Symbols  []SymbolReference `json:"symbols"`
}

type ConditionalTypeRootResponse struct {
	CheckType           TypeResponse       `json:"checkType"`
	ExtendsType         TypeResponse       `json:"extendsType"`
	IsDistributive      bool               `json:"isDistributive"`
	InferTypeParameters []*TypeResponse    `json:"inferTypeParameters,omitempty"`
	OuterTypeParameters []*TypeResponse    `json:"outerTypeParameters,omitempty"`
	Alias               *TypeAliasResponse `json:"alias,omitempty"`
}

type TypeAliasResponse struct {
	Symbol        SymbolResponse  `json:"symbol"`
	TypeArguments []*TypeResponse `json:"typeArguments,omitempty"`
}

type TypeResponse struct {
	Id          TypeID `json:"id"`
	Flags       uint32 `json:"flags"`
	ObjectFlags uint32 `json:"objectFlags,omitzero"`
	IsTupleType bool   `json:"isTupleType,omitzero"`

	// Value is literal type data. BigInt literals are encoded as signed decimal
	// strings because JSON cannot represent bigint; absent values are omitted.
	Value any `json:"value,omitzero"`

	// UniqueESSymbolType data
	EscapedName string `json:"escapedName,omitempty"`

	// UnionType data
	Origin TypeID `json:"origin,omitzero"`

	// ObjectType / TypeReference / StringMappingType / IndexType target
	Target TypeID `json:"target,omitzero"`

	// InterfaceType type parameters
	TypeParameters      []TypeID `json:"typeParameters,omitempty"`
	OuterTypeParameters []TypeID `json:"outerTypeParameters,omitempty"`
	LocalTypeParameters []TypeID `json:"localTypeParameters,omitempty"`

	// TupleType data
	ElementFlags               []checker.ElementFlags `json:"elementFlags,omitempty"`
	FixedLength                *int                   `json:"fixedLength,omitempty"`
	TupleReadonly              *bool                  `json:"readonly,omitempty"`
	LabeledElementDeclarations []NodeHandle           `json:"labeledElementDeclarations,omitempty"`

	// IndexedAccessType data
	ObjectType TypeID `json:"objectType,omitzero"`
	IndexType  TypeID `json:"indexType,omitzero"`

	// ConditionalType data
	CheckType           TypeID     `json:"checkType,omitzero"`
	ExtendsType         TypeID     `json:"extendsType,omitzero"`
	ConditionalRootNode NodeHandle `json:"conditionalRootNode,omitempty"`

	// SubstitutionType data
	BaseType        TypeID `json:"baseType,omitzero"`
	SubstConstraint TypeID `json:"substConstraint,omitzero"`

	// MappedType data
	TypeParameter  TypeID `json:"typeParameter,omitzero"`
	ConstraintType TypeID `json:"constraintType,omitzero"`
	NameType       TypeID `json:"nameType,omitzero"`
	TemplateType   TypeID `json:"templateType,omitzero"`

	// TemplateLiteralType text segments
	Texts []string `json:"texts,omitempty"`

	// FreshableType data (LiteralType and computed enum types)
	FreshType   TypeID `json:"freshType,omitzero"`
	RegularType TypeID `json:"regularType,omitzero"`

	// TypeParameter data
	IsThisType bool `json:"isThisType,omitzero"`

	// InterfaceType data
	ThisType TypeID `json:"thisType,omitzero"`

	// IntrinsicType data
	IntrinsicName string `json:"intrinsicName,omitempty"`

	// TypeAlias data
	AliasTypeArguments []TypeID                `json:"aliasTypeArguments,omitempty"`
	AliasSymbol        *CompactSymbolReference `json:"aliasSymbol,omitempty"`

	// Symbol associated with structured types
	Symbol *CompactSymbolReference `json:"symbol,omitempty"`
}

func newTypeResponse(t *checker.Type, id TypeID) *TypeResponse {
	resp := &TypeResponse{
		Id:    id,
		Flags: uint32(t.Flags()),
	}

	if t.Alias() != nil {
		resp.AliasTypeArguments = typeHandles(t.Alias().TypeArguments())
	}

	switch flags := t.Flags(); {
	case flags&checker.TypeFlagsFreshable != 0:
		lit := t.AsLiteralType()
		if flags&checker.TypeFlagsLiteral != 0 {
			resp.Value = literalValueToJSON(lit.Value())
		}
		if lit.FreshType() != nil {
			resp.FreshType = TypeHandle(lit.FreshType())
		}
		if lit.RegularType() != nil {
			resp.RegularType = TypeHandle(lit.RegularType())
		}
	case flags&checker.TypeFlagsObject != 0:
		resp.ObjectFlags = uint32(t.ObjectFlags())
		resp.IsTupleType = checker.IsTupleType(t)
		objectFlags := t.ObjectFlags()
		if objectFlags&checker.ObjectFlagsReference != 0 {
			ref := t.AsTypeReference()
			if checker.IsTupleTypeTarget(t) {
				tuple := t.AsTupleType()
				resp.ElementFlags = tuple.ElementFlags()
				fixedLen := tuple.FixedLength()
				resp.FixedLength = &fixedLen
				isReadonly := tuple.IsReadonly()
				resp.TupleReadonly = &isReadonly
			}
			if ref.Target() != nil {
				resp.Target = TypeHandle(ref.Target())
			}
		}
		if objectFlags&checker.ObjectFlagsClassOrInterface != 0 {
			iface := t.AsInterfaceType()
			resp.TypeParameters = typeHandles(iface.TypeParameters())
			resp.OuterTypeParameters = typeHandles(iface.OuterTypeParameters())
			resp.LocalTypeParameters = typeHandles(iface.LocalTypeParameters())
			if iface.ThisType() != nil {
				resp.ThisType = TypeHandle(iface.ThisType())
			}
		}
	case flags&checker.TypeFlagsUniqueESSymbol != 0:
		resp.EscapedName = ast.EscapeAllInternalSymbolNames(t.AsUniqueESSymbolType().Name())
	case flags&checker.TypeFlagsUnionOrIntersection != 0:
		if flags&checker.TypeFlagsUnion != 0 {
			if origin := t.AsUnionType().Origin(); origin != nil {
				resp.Origin = TypeHandle(origin)
			}
		}
		// types omitted; fetched via separate request
	case flags&checker.TypeFlagsIndex != 0:
		resp.Target = TypeHandle(t.AsIndexType().Target())
	case flags&checker.TypeFlagsIndexedAccess != 0:
		data := t.AsIndexedAccessType()
		resp.ObjectType = TypeHandle(data.ObjectType())
		resp.IndexType = TypeHandle(data.IndexType())
	case flags&checker.TypeFlagsConditional != 0:
		data := t.AsConditionalType()
		resp.CheckType = TypeHandle(data.CheckType())
		resp.ExtendsType = TypeHandle(data.ExtendsType())
	case flags&checker.TypeFlagsSubstitution != 0:
		data := t.AsSubstitutionType()
		resp.BaseType = TypeHandle(data.BaseType())
		resp.SubstConstraint = TypeHandle(data.SubstConstraint())
	case flags&checker.TypeFlagsTemplateLiteral != 0:
		tl := t.AsTemplateLiteralType()
		resp.Texts = tl.Texts()
		// types omitted; fetched via separate request
	case flags&checker.TypeFlagsStringMapping != 0:
		resp.Target = TypeHandle(t.AsStringMappingType().Target())
	case flags&checker.TypeFlagsTypeParameter != 0:
		resp.IsThisType = t.AsTypeParameter().IsThisType()
	case flags&checker.TypeFlagsIntrinsic != 0:
		resp.IntrinsicName = t.AsIntrinsicType().IntrinsicName()
	}

	return resp
}

func typeHandles(types []*checker.Type) []TypeID {
	if len(types) == 0 {
		return nil
	}
	handles := make([]TypeID, len(types))
	for i, t := range types {
		handles[i] = TypeHandle(t)
	}
	return handles
}

func literalValueToJSON(value any) any {
	switch v := value.(type) {
	case string:
		return v
	case jsnum.Number:
		if v.IsInf() {
			if v > 0 {
				return "+Infinity"
			}
			return "-Infinity"
		}
		if v.IsNaN() {
			return "NaN"
		}
		return float64(v)
	case bool:
		return v
	case jsnum.PseudoBigInt:
		// Encode bigint literals as a signed decimal string (e.g. "-123"); the
		// API client decodes this back into a real bigint. JSON has no bigint.
		return v.String()
	default:
		return nil
	}
}

// numberLiteralValueFromJSON decodes a request-direction number literal value
// encoded by the API client, reversing literalValueToJSON's NaN/Infinity string
// encoding for the number case (JSON itself cannot represent those values).
func numberLiteralValueFromJSON(value any) (jsnum.Number, error) {
	switch v := value.(type) {
	case float64:
		return jsnum.Number(v), nil
	case string:
		switch v {
		case "+Infinity":
			return jsnum.Inf(1), nil
		case "-Infinity":
			return jsnum.Inf(-1), nil
		case "NaN":
			return jsnum.NaN(), nil
		default:
			return 0, fmt.Errorf("%w: invalid number literal value %q", ErrInvalidRequest, v)
		}
	default:
		return 0, fmt.Errorf("%w: invalid number literal value %v", ErrInvalidRequest, value)
	}
}

type ConstantValueResponse struct {
	IsNumber bool `json:"isNumber"`
	Value    any  `json:"value"`
}

type SignatureResponse struct {
	Id             SignatureID              `json:"id"`
	Flags          uint32                   `json:"flags,omitzero"`
	Declaration    NodeHandle               `json:"declaration,omitempty"`
	TypeParameters []TypeID                 `json:"typeParameters,omitempty"`
	Parameters     []CompactSymbolReference `json:"parameters,omitempty"`
	ThisParameter  *CompactSymbolReference  `json:"thisParameter,omitempty"`
	Target         SignatureID              `json:"target,omitzero"`
}

type GetSourceFileParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
}

type GetSourceFileNamesParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
}

type GetModeForUsageLocationParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
	Usage    NodeHandle         `json:"usage"`
}

type GetModeForResolutionAtIndexParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
	Index    int                `json:"index"`
}

type GetResolvedModuleParams struct {
	Snapshot   SnapshotID          `json:"snapshot"`
	Project    project.Handle      `json:"project"`
	File       DocumentIdentifier  `json:"file"`
	ModuleName string              `json:"moduleName"`
	Mode       core.ResolutionMode `json:"mode"`
}

type GetResolvedModuleFromModuleSpecifierParams struct {
	Snapshot        SnapshotID          `json:"snapshot"`
	Project         project.Handle      `json:"project"`
	ModuleSpecifier NodeHandle          `json:"moduleSpecifier"`
	SourceFile      *DocumentIdentifier `json:"sourceFile,omitempty"`
}

type GetResolvedTypeReferenceDirectiveParams struct {
	Snapshot          SnapshotID          `json:"snapshot"`
	Project           project.Handle      `json:"project"`
	File              DocumentIdentifier  `json:"file"`
	TypeDirectiveName string              `json:"typeDirectiveName"`
	Mode              core.ResolutionMode `json:"mode"`
}

type GetResolvedTypeReferenceDirectiveFromReferenceParams struct {
	Snapshot          SnapshotID          `json:"snapshot"`
	Project           project.Handle      `json:"project"`
	SourceFile        DocumentIdentifier  `json:"sourceFile"`
	TypeDirectiveName string              `json:"typeDirectiveName"`
	ResolutionMode    core.ResolutionMode `json:"resolutionMode"`
}

type PackageId struct {
	Name             string `json:"name"`
	SubModuleName    string `json:"subModuleName"`
	Version          string `json:"version"`
	PeerDependencies string `json:"peerDependencies"`
}

func NewPackageId(packageID module.PackageId) *PackageId {
	if packageID.Name == "" {
		return nil
	}
	return &PackageId{
		Name:             packageID.Name,
		SubModuleName:    packageID.SubModuleName,
		Version:          packageID.Version,
		PeerDependencies: packageID.PeerDependencies,
	}
}

type ResolvedModule struct {
	ResolvedFileName             string     `json:"resolvedFileName"`
	OriginalPath                 string     `json:"originalPath,omitempty"`
	Extension                    string     `json:"extension"`
	ResolvedUsingTsExtension     bool       `json:"resolvedUsingTsExtension,omitempty"`
	ResolvedUsingExtraExtensions bool       `json:"resolvedUsingExtraExtensions,omitempty"`
	PackageId                    *PackageId `json:"packageId,omitempty"`
	IsExternalLibraryImport      bool       `json:"isExternalLibraryImport,omitempty"`
	AlternateResult              string     `json:"alternateResult,omitempty"`
}

type ResolvedTypeReferenceDirective struct {
	Primary                 bool       `json:"primary"`
	ResolvedFileName        string     `json:"resolvedFileName"`
	OriginalPath            string     `json:"originalPath,omitempty"`
	PackageId               *PackageId `json:"packageId,omitempty"`
	IsExternalLibraryImport bool       `json:"isExternalLibraryImport,omitempty"`
}

// SourceFileMetadata carries program-stored metadata about a single source file.
type SourceFileMetadata struct {
	IsDefaultLibrary      bool                       `json:"isDefaultLibrary"`
	IsFromExternalLibrary bool                       `json:"isFromExternalLibrary"`
	PackageJsonType       string                     `json:"packageJsonType"`
	PackageJsonDirectory  tspath.RootedDirectoryPath `json:"packageJsonDirectory"`
	ImpliedNodeFormat     core.ResolutionMode        `json:"impliedNodeFormat"`
}

type ResolveNameParams struct {
	Snapshot       SnapshotID          `json:"snapshot"`
	Project        project.Handle      `json:"project"`
	Name           string              `json:"name"`
	Location       NodeHandle          `json:"location,omitempty"`       // Optional: node handle for location context
	File           *DocumentIdentifier `json:"file,omitempty"`           // Optional: file for location context (alternative to Location)
	Position       *uint32             `json:"position,omitempty"`       // Optional: position in file for location context (with File)
	Meaning        uint32              `json:"meaning"`                  // SymbolFlags for what kind of symbol to find
	ExcludeGlobals bool                `json:"excludeGlobals,omitempty"` // Whether to exclude global symbols
}

// GetSymbolsInScopeParams are parameters for getSymbolsInScope, which returns
// all symbols visible at a given location.
type GetSymbolsInScopeParams struct {
	Snapshot SnapshotID          `json:"snapshot"`
	Project  project.Handle      `json:"project"`
	Location NodeHandle          `json:"location,omitempty"` // Optional: node handle for location context
	File     *DocumentIdentifier `json:"file,omitempty"`     // Optional: file for location context (alternative to Location)
	Position *uint32             `json:"position,omitempty"` // Optional: position in file for location context (with File)
	Meaning  uint32              `json:"meaning"`            // SymbolFlags for what kind of symbols to find
}

// GetTypePropertyParams is used for all type sub-property endpoints.
type GetTypePropertyParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"objectId"`
}

// GetSymbolPropertyParams is used for all symbol sub-property endpoints.
type GetSymbolPropertyParams struct {
	Symbol SymbolReference `json:"symbol"`
}

// GetSignaturePropertyParams is used for all signature sub-property endpoints.
type GetSignaturePropertyParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Signature SignatureID    `json:"objectId"`
}

// GetContextualTypeParams returns the contextual type for a node.
type GetContextualTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
}

type GetContextualTypeForArgumentParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
	Index    int32          `json:"index"`
}

// GetTypeOfSymbolAtLocationParams returns the narrowed type of a symbol at a specific location.
type GetTypeOfSymbolAtLocationParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
	Location NodeHandle      `json:"location"`
}

// GetReferencesToSymbolInFileParams are the parameters for the getReferencesToSymbolInFile method.
type GetReferencesToSymbolInFileParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
	Symbol   SymbolReference    `json:"symbol"`
}

// GetReferencedSymbolsForNodeParams are the parameters for the getReferencedSymbolsForNode method.
type GetReferencedSymbolsForNodeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Node     NodeHandle     `json:"node"`
	Position int            `json:"position"`
}

// ReferencedSymbolEntry represents a symbol definition and its references.
type ReferencedSymbolEntry struct {
	Definition NodeHandle      `json:"definition"`
	Symbol     *SymbolResponse `json:"symbol,omitempty"`
	References []NodeHandle    `json:"references" nonnil:"true"`
}

// GetSignatureUsagesParams are the parameters for the getSignatureUsages method.
type GetSignatureUsagesParams struct {
	Snapshot      SnapshotID     `json:"snapshot"`
	Project       project.Handle `json:"project"`
	SignatureDecl NodeHandle     `json:"signatureDecl"`
}

// SignatureUsageResponse represents a single usage of a signature as a name-call pair.
type SignatureUsageResponse struct {
	Name NodeHandle `json:"name"`
	Call NodeHandle `json:"call,omitempty"`
}

// GetCompletionsAtPositionParams are the parameters for the getCompletionsAtPosition method.
type GetCompletionsAtPositionParams struct {
	Snapshot         SnapshotID         `json:"snapshot"`
	Project          project.Handle     `json:"project"`
	File             DocumentIdentifier `json:"file"`
	Position         uint32             `json:"position"`
	TriggerCharacter *string            `json:"triggerCharacter,omitempty"`
	IncludeSymbol    bool               `json:"includeSymbol,omitempty"`
}

// FormatNodeForInsertionParams are the parameters for the formatNodeForInsertion method.
type FormatNodeForInsertionParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`     // target file where the node will be inserted
	Position uint32             `json:"position"` // UTF-16 code-unit offset of the insertion position in the target file
	Data     string             `json:"data"`     // base64-encoded binary AST data for the synthesized node
}

// CompletionEntryLabelDetailsResponse holds additional label display text for a completion entry.
type CompletionEntryLabelDetailsResponse struct {
	Detail      *string `json:"detail,omitempty"`
	Description *string `json:"description,omitempty"`
}

// CompletionEntryResponse represents a single completion item.
type CompletionEntryResponse struct {
	Name         string                               `json:"name"`
	Kind         uint32                               `json:"kind,omitempty"`
	SortText     *string                              `json:"sortText,omitempty"`
	InsertText   *string                              `json:"insertText,omitempty"`
	FilterText   *string                              `json:"filterText,omitempty"`
	Detail       *string                              `json:"detail,omitempty"`
	LabelDetails *CompletionEntryLabelDetailsResponse `json:"labelDetails,omitempty"`
	Symbol       *SymbolResponse                      `json:"symbol,omitempty"`
}

// CompletionInfoResponse wraps a list of completion entries.
type CompletionInfoResponse struct {
	IsIncomplete bool                       `json:"isIncomplete"`
	Entries      []*CompletionEntryResponse `json:"entries" nonnil:"true"`
}

// GetIntrinsicTypeParams is used for intrinsic type getters (anyType, stringType, etc.).
type GetIntrinsicTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
}

// WellKnownSymbolsResponse carries the handle ids of the per-checker singleton
// symbols (unknown, undefined, arguments) so the client can identify them by id
// without a round-trip on every check.
type WellKnownSymbolsResponse struct {
	Unknown   SymbolID `json:"unknown"`
	Undefined SymbolID `json:"undefined"`
	Arguments SymbolID `json:"arguments"`
}

// WellKnownSignaturesResponse carries the handle id of the per-checker singleton
// unknown signature (the signature the checker yields when a call cannot be
// resolved) so the client can identify it by id without a round-trip on every check.
type WellKnownSignaturesResponse struct {
	Unknown SignatureID `json:"unknown"`
}

// GetBaseTypeOfLiteralTypeParams returns the base type of a literal type.
type GetBaseTypeOfLiteralTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
}

// GetNonNullableTypeParams are the parameters for the getNonNullableType method.
type GetNonNullableTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
}

type GetNullableTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
	Flags    int32          `json:"flags"`
}

type GetStringLiteralTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Value    string         `json:"value"`
}

type GetNumberLiteralTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	// Value is a JSON number, except JSON cannot represent NaN/Infinity/-Infinity,
	// so the client encodes those as the strings "NaN"/"+Infinity"/"-Infinity"
	// (mirroring literalValueToJSON's response-direction encoding).
	Value any `json:"value"`
}

// Base10Value is the absolute value in base 10 with no leading zeros (empty for zero).
type GetBigIntLiteralTypeParams struct {
	Snapshot    SnapshotID     `json:"snapshot"`
	Project     project.Handle `json:"project"`
	Negative    bool           `json:"negative,omitempty"`
	Base10Value string         `json:"base10Value,omitempty"`
}

type GetPrivateIdentifierPropertyOfTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
	Name     string         `json:"name"`
	Location NodeHandle     `json:"location"`
}

type GetTypeFromTypeNodeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
}

type GetWidenedTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
}

type GetParameterTypeParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Signature SignatureID    `json:"signature"`
	Index     int32          `json:"index"`
}

type IsArrayLikeTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
}

type IsTypeAssignableToParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Source   TypeID         `json:"source"`
	Target   TypeID         `json:"target"`
}

type GetSignaturesOfTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
	Kind     int32          `json:"kind"`
}

type GetResolvedSignatureParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
}

type GetTypeAtLocationParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
}

type GetTypeAtLocationsParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Locations []NodeHandle   `json:"locations"`
}

type GetTypeAtPositionParams struct {
	Snapshot SnapshotID         `json:"snapshot"`
	Project  project.Handle     `json:"project"`
	File     DocumentIdentifier `json:"file"`
	Position uint32             `json:"position"`
}

type GetTypesAtPositionsParams struct {
	Snapshot  SnapshotID         `json:"snapshot"`
	Project   project.Handle     `json:"project"`
	File      DocumentIdentifier `json:"file"`
	Positions []uint32           `json:"positions"`
}

type ImportAdderActionKind string

const (
	ImportAdderActionKindImportSymbol ImportAdderActionKind = "importSymbol"
)

type ImportAdderAction struct {
	Kind                   ImportAdderActionKind `json:"kind"`
	Symbol                 *SymbolReference      `json:"symbol,omitempty"`
	IsValidTypeOnlyUseSite *bool                 `json:"isValidTypeOnlyUseSite,omitempty"`
}

type GetImportAdderEditsParams struct {
	Snapshot SnapshotID          `json:"snapshot"`
	Project  project.Handle      `json:"project"`
	File     DocumentIdentifier  `json:"file"`
	Actions  []ImportAdderAction `json:"actions"`
}

type TextEdit struct {
	Pos     int    `json:"pos"`
	End     int    `json:"end"`
	NewText string `json:"newText"`
}

// TypeToTypeNodeParams are the parameters for the typeToTypeNode method.
type TypeToTypeNodeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
	Location NodeHandle     `json:"location,omitempty"`
	Flags    int32          `json:"flags,omitempty"`
}

type SymbolToStringParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
	Location NodeHandle      `json:"location,omitempty"`
	Meaning  *uint32         `json:"meaning,omitempty"`
	Flags    *uint32         `json:"flags,omitempty"`
}

type SymbolToNodeParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
	Meaning  uint32          `json:"meaning"`
	Location NodeHandle      `json:"location,omitempty"`
	Flags    uint32          `json:"flags,omitempty"`
}

type SignatureToStringParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Signature SignatureID    `json:"signature"`
	Location  NodeHandle     `json:"location,omitempty"`
	Flags     uint32         `json:"flags,omitempty"`
}

type SymbolToDeclarationParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
	Location NodeHandle      `json:"location,omitempty"`
	Flags    uint32          `json:"flags,omitempty"`
}

type IndexInfoToIndexSignatureDeclarationParams struct {
	Snapshot    SnapshotID     `json:"snapshot"`
	Project     project.Handle `json:"project"`
	KeyType     TypeID         `json:"keyType"`
	ValueType   TypeID         `json:"valueType"`
	IsReadonly  bool           `json:"isReadonly,omitempty"`
	Declaration NodeHandle     `json:"declaration,omitempty"`
	Location    NodeHandle     `json:"location,omitempty"`
	Flags       uint32         `json:"flags,omitempty"`
}

type TypePredicateToStringParams struct {
	Snapshot       SnapshotID     `json:"snapshot"`
	Project        project.Handle `json:"project"`
	Kind           int32          `json:"kind"`
	ParameterName  string         `json:"parameterName,omitempty"`
	ParameterIndex int32          `json:"parameterIndex,omitempty"`
	Type           TypeID         `json:"type,omitempty"`
	Location       NodeHandle     `json:"location,omitempty"`
	Flags          *uint32        `json:"flags,omitempty"`
}

// SignatureToSignatureDeclarationParams are the parameters for the signatureToSignatureDeclaration method.
type SignatureToSignatureDeclarationParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Signature SignatureID    `json:"signature"`
	Kind      int32          `json:"kind"`
	Location  NodeHandle     `json:"location,omitempty"`
	Flags     int32          `json:"flags,omitempty"`
}

// PrintEmitNode carries the EmitFlags and synthetic comments a client attaches to a
// specific node (by index) via EmitContext before printing.
type PrintEmitNode struct {
	EmitFlags        uint32                    `json:"emitFlags,omitempty"`
	LeadingComments  []PrintSynthesizedComment `json:"leadingComments,omitempty"`
	TrailingComments []PrintSynthesizedComment `json:"trailingComments,omitempty"`
}

// PrintSynthesizedComment is a synthetic comment attached to a node via EmitContext
type PrintSynthesizedComment struct {
	Kind               int32  `json:"kind"`
	Text               string `json:"text"`
	HasTrailingNewLine bool   `json:"hasTrailingNewLine,omitempty"`
	HasLeadingNewLine  bool   `json:"hasLeadingNewLine,omitempty"`
}

// PrintNodeParams are the parameters for the printNode method.
type PrintNodeParams struct {
	Data                          string                 `json:"data"` // base64-encoded binary AST data
	PreserveSourceNewlines        bool                   `json:"preserveSourceNewlines,omitempty"`
	NeverAsciiEscape              bool                   `json:"neverAsciiEscape,omitempty"`
	TerminateUnterminatedLiterals bool                   `json:"terminateUnterminatedLiterals,omitempty"`
	EmitNodes                     map[int]*PrintEmitNode `json:"emitNodes,omitempty"`
	// OriginalFiles are the source files containing the nodes referenced by OriginalNodes.
	OriginalFiles []SourceFileDescriptor `json:"originalFiles,omitempty"`
	// OriginalNodes maps encoded node indices to the parsed nodes they were created from.
	OriginalNodes map[int]*PrintOriginalNode `json:"originalNodes,omitempty"`
}

// PrintOriginalNode identifies a parsed node by the index of its source file in
// PrintNodeParams.OriginalFiles and its index within that file.
type PrintOriginalNode struct {
	File  uint32 `json:"file"`
	Index uint32 `json:"index"`
}

type EmitParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	EmitOnly *uint32        `json:"emitOnly,omitempty"`
}

type SelectedFilesEmitParams struct {
	Snapshot SnapshotID           `json:"snapshot"`
	Project  project.Handle       `json:"project"`
	Files    []DocumentIdentifier `json:"files"`
}

type EmitResponse struct {
	EmitSkipped  bool                    `json:"emitSkipped"`
	Diagnostics  []*DiagnosticResponse   `json:"diagnostics" nonnil:"true"`
	EmittedFiles []tspath.RootedFilePath `json:"emittedFiles" nonnil:"true"`
	// EmittedFilesContents contains contents parallel to EmittedFiles when the
	// source snapshot uses a full filesystem. It is empty for write-through emits.
	EmittedFilesContents []string `json:"emittedFilesContents" nonnil:"true"`
}

type EmitOutputFile struct {
	FileName       tspath.RootedFilePath  `json:"fileName"`
	Text           string                 `json:"text"`
	SourceFileName *tspath.RootedFilePath `json:"sourceFileName,omitempty"`
}

type EmitOutputResponse struct {
	EmitSkipped bool                  `json:"emitSkipped"`
	Diagnostics []*DiagnosticResponse `json:"diagnostics" nonnil:"true"`
	OutputFiles []*EmitOutputFile     `json:"outputFiles" nonnil:"true"`
}

// CheckerTypeParams are parameters for checker methods that operate on a type.
type CheckerTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
}

// GetPropertyOfTypeParams are parameters for getPropertyOfType (a named property of a type).
type GetPropertyOfTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
	Name     string         `json:"name"`
}

type GetIndexInfoOfTypeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Type     TypeID         `json:"type"`
	Kind     int32          `json:"kind"`
}

// GetMemberInModuleExportsParams are parameters for getMemberInModuleExports.
type GetMemberInModuleExportsParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
	Name     string          `json:"name"`
}

// CheckerNodeParams are parameters for checker methods that operate on a node location.
type CheckerNodeParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
	Location NodeHandle     `json:"location"`
}

type IsValidPropertyAccessParams struct {
	Snapshot     SnapshotID     `json:"snapshot"`
	Project      project.Handle `json:"project"`
	Location     NodeHandle     `json:"location"`
	PropertyName string         `json:"propertyName"`
}

type ParameterPropertySymbolsResponse struct {
	Parameter *SymbolResponse `json:"parameter" nonnil:"true"`
	Property  *SymbolResponse `json:"property" nonnil:"true"`
}

// CheckerSymbolParams are parameters for checker methods that operate on a symbol.
type CheckerSymbolParams struct {
	Snapshot SnapshotID      `json:"snapshot"`
	Project  project.Handle  `json:"project"`
	Symbol   SymbolReference `json:"symbol"`
}

type GetSymbolFlagsParams struct {
	Snapshot                SnapshotID      `json:"snapshot"`
	Project                 project.Handle  `json:"project"`
	Symbol                  SymbolReference `json:"symbol"`
	ExcludeTypeOnlyMeanings bool            `json:"excludeTypeOnlyMeanings,omitempty"`
}

// JSDocTagInfo is a single JSDoc tag, mirroring Strada's JSDocTagInfo but with the tag text
// rendered as a plain string rather than SymbolDisplayPart[].
type JSDocTagInfo struct {
	Name string `json:"name"`
	Text string `json:"text,omitempty"`
}

// CheckerSignatureParams are parameters for checker methods that operate on a signature.
type CheckerSignatureParams struct {
	Snapshot  SnapshotID     `json:"snapshot"`
	Project   project.Handle `json:"project"`
	Signature SignatureID    `json:"signature"`
}

// TypePredicateResponse is the response for getTypePredicateOfSignature.
type TypePredicateResponse struct {
	Kind           int32         `json:"kind"`
	ParameterIndex int32         `json:"parameterIndex"`
	ParameterName  string        `json:"parameterName,omitempty"`
	Type           *TypeResponse `json:"type,omitempty"`
}

// IndexInfoResponse represents a single index signature.
type IndexInfoResponse struct {
	KeyType     TypeResponse `json:"keyType"`
	ValueType   TypeResponse `json:"valueType"`
	IsReadonly  bool         `json:"isReadonly,omitempty"`
	Declaration NodeHandle   `json:"declaration,omitempty"`
}

// SourceFileResponse contains the binary-encoded AST data for a source file.
// The Data field is base64-encoded binary data in the encoder's format.
type SourceFileResponse struct {
	// Data is the base64-encoded binary AST data in the encoder's format.
	Data string `json:"data"`
}

// GetDiagnosticsParams are parameters for per-file diagnostic methods.
type GetDiagnosticsParams struct {
	Snapshot SnapshotID           `json:"snapshot"`
	Project  project.Handle       `json:"project"`
	Files    []DocumentIdentifier `json:"files,omitempty"`
}

// GetProjectDiagnosticsParams are parameters for project-wide diagnostic methods.
type GetProjectDiagnosticsParams struct {
	Snapshot SnapshotID     `json:"snapshot"`
	Project  project.Handle `json:"project"`
}

// DiagnosticResponse is the API response for a single diagnostic.
type DiagnosticResponse struct {
	// The file name of the file this diagnostic belongs to, if any.
	FileName tspath.RootedFilePath `json:"fileName,omitempty"`
	// Pos is the start position of the diagnostic in the source file.
	Pos int `json:"pos"`
	// End is the end position of the diagnostic in the source file.
	End int `json:"end"`
	// StartPosition is the zero-based line and UTF-16 character position of Pos.
	StartPosition *DiagnosticPositionResponse `json:"startPosition,omitempty"`
	// EndPosition is the zero-based line and UTF-16 character position of End.
	EndPosition *DiagnosticPositionResponse `json:"endPosition,omitempty"`
	// SourceLines contains the source lines needed to render this diagnostic with context.
	SourceLines []*DiagnosticSourceLineResponse `json:"sourceLines,omitempty"`
	// Code is the diagnostic error code.
	Code int32 `json:"code"`
	// Category is the diagnostic category (error, warning, suggestion, message).
	Category diagnostics.Category `json:"category"`
	// Source is a custom diagnostic-code prefix. An empty value uses the default "TS".
	Source string `json:"source,omitempty"`
	// Text is the localized diagnostic message text.
	Text string `json:"text"`
	// ReportsUnnecessary indicates this diagnostic highlights unnecessary code.
	ReportsUnnecessary bool `json:"reportsUnnecessary,omitzero"`
	// ReportsDeprecated indicates this diagnostic highlights deprecated code.
	ReportsDeprecated bool `json:"reportsDeprecated,omitzero"`
	// MessageChain contains chained diagnostic messages, if any.
	MessageChain []*DiagnosticResponse `json:"messageChain,omitempty"`
	// RelatedInformation contains related diagnostic information, if any.
	RelatedInformation []*DiagnosticResponse `json:"relatedInformation,omitempty"`
}

type DiagnosticPositionResponse struct {
	Line      int              `json:"line"`
	Character core.UTF16Offset `json:"character"`
}

type DiagnosticSourceLineResponse struct {
	Line int    `json:"line"`
	Text string `json:"text"`
}

func diagnosticSourceLines(file diagnosticwriter.FileLike, firstLine int, lastLine int) []*DiagnosticSourceLineResponse {
	lineMap := file.ECMALineMap()
	if len(lineMap) == 0 {
		return nil
	}

	lines := make([]int, 0, min(lastLine-firstLine+1, 4))
	if lastLine-firstLine >= 4 {
		lines = append(lines, firstLine, firstLine+1, lastLine-1, lastLine)
	} else {
		for line := firstLine; line <= lastLine; line++ {
			lines = append(lines, line)
		}
	}

	text := file.Text()
	result := make([]*DiagnosticSourceLineResponse, 0, len(lines))
	for _, line := range lines {
		start := int(lineMap[line])
		end := len(text)
		if line+1 < len(lineMap) {
			end = int(lineMap[line+1])
		}
		result = append(result, &DiagnosticSourceLineResponse{Line: line, Text: text[start:end]})
	}
	return result
}

// NewDiagnosticResponse converts an ast.Diagnostic to a DiagnosticResponse.
func NewDiagnosticResponse(d *ast.Diagnostic) *DiagnosticResponse {
	return newDiagnosticResponse(diagnosticwriter.WrapASTDiagnostic(d))
}

func newDiagnosticResponse(d *diagnosticwriter.ASTDiagnostic) *DiagnosticResponse {
	file := d.File()
	pos, end := d.Pos(), d.End()
	if file != nil {
		pos = max(0, min(pos, len(file.Text())))
		end = max(pos, min(end, len(file.Text())))
	}
	resp := &DiagnosticResponse{
		Pos:                pos,
		End:                end,
		Code:               d.Code(),
		Category:           d.Category(),
		Source:             d.Source(),
		Text:               d.Localize(locale.Default),
		ReportsUnnecessary: d.Diagnostic.ReportsUnnecessary(),
		ReportsDeprecated:  d.Diagnostic.ReportsDeprecated(),
	}

	if file != nil {
		resp.FileName = file.FileName()
		if sourceFile, ok := file.(*ast.SourceFile); ok {
			positionMap := sourceFile.GetPositionMap()
			resp.Pos = positionMap.UTF8ToUTF16(pos)
			resp.End = positionMap.UTF8ToUTF16(end)
		} else {
			resp.Pos = int(core.UTF16Len(file.Text()[:pos]))
			resp.End = int(core.UTF16Len(file.Text()[:end]))
		}
		startLine, startCharacter := scanner.GetECMALineAndUTF16CharacterOfPosition(file, pos)
		endLine, endCharacter := scanner.GetECMALineAndUTF16CharacterOfPosition(file, end)
		resp.StartPosition = &DiagnosticPositionResponse{Line: startLine, Character: startCharacter}
		resp.EndPosition = &DiagnosticPositionResponse{Line: endLine, Character: endCharacter}
		resp.SourceLines = diagnosticSourceLines(file, startLine, endLine)
	}

	if chain := d.MessageChain(); len(chain) > 0 {
		resp.MessageChain = make([]*DiagnosticResponse, len(chain))
		for i, c := range chain {
			resp.MessageChain[i] = newDiagnosticResponse(c.(*diagnosticwriter.ASTDiagnostic))
		}
	}

	if related := d.RelatedInformation(); len(related) > 0 {
		resp.RelatedInformation = make([]*DiagnosticResponse, len(related))
		for i, r := range related {
			resp.RelatedInformation[i] = newDiagnosticResponse(r.(*diagnosticwriter.ASTDiagnostic))
		}
	}

	return resp
}

func (d *DiagnosticResponse) ToDiagnostic() *ast.Diagnostic {
	return ast.NewDiagnosticFromText(
		nil,
		core.NewTextRange(d.Pos, d.End),
		d.Code,
		d.Category,
		d.Text,
		core.Map(d.MessageChain, func(d *DiagnosticResponse) *ast.Diagnostic { return d.ToDiagnostic() }),
		core.Map(d.RelatedInformation, func(d *DiagnosticResponse) *ast.Diagnostic { return d.ToDiagnostic() }),
		d.ReportsUnnecessary,
		d.ReportsDeprecated,
	)
}

// NewDiagnosticResponses converts a slice of ast.Diagnostics to DiagnosticResponses.
func NewDiagnosticResponses(diags []*ast.Diagnostic) []*DiagnosticResponse {
	if len(diags) == 0 {
		return nil
	}
	result := make([]*DiagnosticResponse, len(diags))
	for i, d := range diags {
		result[i] = NewDiagnosticResponse(d)
	}
	return result
}

func unmarshalPayload(method string, payload json.Value) (any, error) {
	unmarshaler, ok := unmarshalers[Method(method)]
	if !ok {
		return nil, fmt.Errorf("unknown API method %q", method)
	}
	return unmarshaler(payload)
}

func unmarshallerFor[T any](data []byte) (any, error) {
	var v T
	if err := json.Unmarshal(data, &v); err != nil {
		return nil, fmt.Errorf("failed to unmarshal %T: %w", (*T)(nil), err)
	}
	return &v, nil
}

func noParams(data []byte) (any, error) {
	return nil, nil
}
