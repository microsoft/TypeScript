package lsp

import (
	"context"
	"errors"
	"io"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/jsonrpc"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

type shutdownTestReader struct{}

func (shutdownTestReader) Read() (*lsproto.Message, error) { return nil, io.EOF }

type shutdownTestWriter struct{}

func (shutdownTestWriter) Write(*lsproto.Message) error { return nil }

type cancelingTestWriter struct {
	writer   Writer
	cancel   context.CancelFunc
	messages []*lsproto.Message
}

func (w *cancelingTestWriter) Write(msg *lsproto.Message) error {
	if err := w.writer.Write(msg); err != nil {
		return err
	}
	w.messages = append(w.messages, msg)
	if len(w.messages) == 2 {
		w.cancel()
	}
	return nil
}

func TestGetContentMapperWorkspaceRoots(t *testing.T) {
	t.Parallel()

	t.Run("no workspace", func(t *testing.T) {
		t.Parallel()
		roots := getInitialWorkspaceRoots(&lsproto.InitializeParams{})
		assert.DeepEqual(t, roots, []tspath.RootedDirectoryPath{})
	})

	t.Run("all file workspace folders", func(t *testing.T) {
		t.Parallel()
		folders := []*lsproto.WorkspaceFolder{
			{Uri: "file:///home/first", Name: "first"},
			{Uri: "untitled:ignored", Name: "ignored"},
			{Uri: "file:///home/second", Name: "second"},
		}
		roots := getInitialWorkspaceRoots(&lsproto.InitializeParams{
			RootUri:          lsproto.DocumentUriOrNull{DocumentUri: new(lsproto.DocumentUri("file:///fallback"))},
			WorkspaceFolders: &lsproto.WorkspaceFoldersOrNull{WorkspaceFolders: &folders},
		})
		assert.DeepEqual(t, roots, []tspath.RootedDirectoryPath{"/home/first", "/home/second"})
	})

	t.Run("root URI fallback", func(t *testing.T) {
		t.Parallel()
		roots := getInitialWorkspaceRoots(&lsproto.InitializeParams{
			RootUri: lsproto.DocumentUriOrNull{DocumentUri: new(lsproto.DocumentUri("file:///home/root"))},
		})
		assert.DeepEqual(t, roots, []tspath.RootedDirectoryPath{"/home/root"})
	})
}

// TestServerShutdownNoDeadlock verifies that operations after shutdown
// don't block.
func TestServerShutdownNoDeadlock(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
		"/test/tsconfig.json": "{}",
		"/test/index.ts":      "const x = 1;",
	}, tspath.CaseInsensitive))

	server := NewServer(&ServerOptions{
		In:                 shutdownTestReader{},
		Out:                shutdownTestWriter{},
		Err:                io.Discard,
		Cwd:                "/test",
		FS:                 fs,
		DefaultLibraryPath: bundled.LibPath(),
	})

	ctx, cancel := context.WithCancel(context.Background())
	server.backgroundCtx = ctx

	// Start write loop to drain queue
	writeLoopDone := make(chan struct{})
	go func() {
		_ = server.writeLoop(ctx)
		close(writeLoopDone)
	}()

	// Create session with the server's lifecycle context
	server.initStarted.Store(true)
	server.session = project.NewSession(&project.SessionInit{
		BackgroundCtx: ctx,
		Options: &project.SessionOptions{
			CurrentDirectory:   "/test",
			DefaultLibraryPath: bundled.LibPath(),
			PositionEncoding:   lsproto.PositionEncodingKindUTF8,
			WatchEnabled:       false,
			LoggingEnabled:     true,
		},
		FS:     fs,
		Logger: server.logger,
	})

	// Open a file to establish a project
	server.session.DidOpenFile(ctx, "file:///test/index.ts", 1, "const x = 1;", lsproto.LanguageKindTypeScript)
	server.session.WaitForBackgroundTasks()

	// Shutdown (cancel context and wait for write loop to exit)
	cancel()
	<-writeLoopDone

	// Trigger operations that would log (these should not block)
	server.session.DidChangeFile(ctx, "file:///test/index.ts", 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
		{
			WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
				Text: "const x = 2;",
			},
		},
	})
	_, _ = server.session.GetLanguageService(ctx, "file:///test/index.ts")
	server.session.WaitForBackgroundTasks()

	server.session.Close()
}

func TestServerOutgoingQueueDoesNotBlockWithoutWriter(t *testing.T) {
	t.Parallel()

	server := NewServer(&ServerOptions{
		In:  shutdownTestReader{},
		Out: shutdownTestWriter{},
		Err: io.Discard,
		Cwd: "/test",
	})
	server.backgroundCtx = t.Context()

	msg := lsproto.WindowLogMessageInfo.NewNotificationMessage(&lsproto.LogMessageParams{
		Type:    lsproto.MessageTypeInfo,
		Message: "queued",
	}).Message()

	done := make(chan error, 1)
	go func() {
		for range 1000 {
			if err := server.send(msg); err != nil {
				done <- err
				return
			}
		}
		done <- nil
	}()

	select {
	case err := <-done:
		if err != nil {
			t.Fatal(err)
		}
	case <-t.Context().Done():
		t.Fatal("sending outgoing messages blocked without a writer")
	}
}

// A response that exceeds the JSON encoder's nesting limit must fail only its
// request. The write loop must remain available to deliver subsequent responses.
func TestWriteLoopRecoversFromUnserializableResponse(t *testing.T) {
	t.Parallel()

	ctx, cancel := context.WithCancel(t.Context())
	writer := &cancelingTestWriter{
		writer: ToWriter(io.Discard),
		cancel: cancel,
	}
	server := NewServer(&ServerOptions{
		In:  shutdownTestReader{},
		Out: writer,
		Err: io.Discard,
		Cwd: "/test",
	})

	defer cancel()
	server.backgroundCtx = ctx

	// A selection range whose parent chain is far deeper than the JSON encoder's nesting limit.
	var deep *lsproto.SelectionRange
	for range 20000 {
		deep = &lsproto.SelectionRange{Parent: deep}
	}
	badResult := []*lsproto.SelectionRange{deep}
	badID := jsonrpc.NewIDString("bad")
	if err := server.send((&lsproto.ResponseMessage{ID: badID, Result: &badResult}).Message()); err != nil {
		t.Fatalf("failed to enqueue bad response: %v", err)
	}

	// A subsequent well-formed response must still be delivered.
	goodID := jsonrpc.NewIDString("good")
	if err := server.send((&lsproto.ResponseMessage{ID: goodID, Result: &lsproto.SelectionRangesOrNull{}}).Message()); err != nil {
		t.Fatalf("failed to enqueue good response: %v", err)
	}

	if err := server.writeLoop(ctx); !errors.Is(err, context.Canceled) {
		t.Fatalf("write loop exited unexpectedly: %v", err)
	}

	sawError := false
	sawGood := false
	for _, msg := range writer.messages {
		resp := msg.AsResponse()
		switch {
		case resp.ID != nil && *resp.ID == *badID:
			if resp.Error == nil {
				t.Errorf("expected an error response for the unserializable request, got a result")
			} else if resp.Error.Code != int32(lsproto.ErrorCodeInternalError) {
				t.Errorf("error response code = %d, want %d", resp.Error.Code, lsproto.ErrorCodeInternalError)
			}
			sawError = true
		case resp.ID != nil && *resp.ID == *goodID:
			if resp.Error != nil {
				t.Errorf("expected a successful response for the good request, got error: %v", resp.Error)
			}
			sawGood = true
		default:
			t.Errorf("unexpected response id: %v", resp.ID)
		}
	}

	if !sawError {
		t.Errorf("did not receive an error response for the unserializable request")
	}
	if !sawGood {
		t.Errorf("did not receive the subsequent well-formed response (write loop likely died)")
	}
}

func TestDispatchDoesNotWaitForDocumentConfiguration(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	requests := map[lsproto.Method]any{
		lsproto.MethodTextDocumentRename: &lsproto.RenameParams{
			TextDocument: lsproto.TextDocumentIdentifier{Uri: "file:///test/index.ts"},
			Position:     lsproto.Position{Line: 0, Character: 6},
			NewName:      "y",
		},
		lsproto.MethodCompletionItemResolve: &lsproto.CompletionItem{
			Label: "x",
			Data:  &lsproto.CompletionItemData{FileName: "/test/index.ts", Name: "x"},
		},
	}

	for method, params := range requests {
		t.Run(string(method), func(t *testing.T) {
			t.Parallel()

			fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
				"/test/tsconfig.json": "{}",
				"/test/index.ts":      "const x = 1;",
			}, tspath.CaseInsensitive))
			// Nothing reads the outgoing queue, so the configuration request is never answered.
			server := NewServer(&ServerOptions{
				In:                 shutdownTestReader{},
				Out:                shutdownTestWriter{},
				Err:                io.Discard,
				Cwd:                "/test",
				FS:                 fs,
				DefaultLibraryPath: bundled.LibPath(),
			})
			server.backgroundCtx = t.Context()
			server.clientCapabilities.Workspace.Configuration = true
			server.session = project.NewSession(&project.SessionInit{
				BackgroundCtx: t.Context(),
				Options: &project.SessionOptions{
					CurrentDirectory:   "/test",
					DefaultLibraryPath: bundled.LibPath(),
					PositionEncoding:   lsproto.PositionEncodingKindUTF8,
				},
				FS:     fs,
				Logger: server.logger,
			})
			defer server.session.Close()
			server.session.DidOpenFile(t.Context(), "file:///test/index.ts", 1, "const x = 1;", lsproto.LanguageKindTypeScript)

			rawParams, err := json.Marshal(params)
			assert.NilError(t, err)
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			doAsyncWork, err := server.handleRequestOrNotification(ctx, &lsproto.RequestMessage{
				ID:     lsproto.NewID(lsproto.IntegerOrString{Integer: new(int32(1))}),
				Method: method,
				Params: json.Value(rawParams),
			})
			assert.NilError(t, err)
			assert.Assert(t, doAsyncWork != nil)

			cancel()
			assert.ErrorIs(t, doAsyncWork(), context.Canceled)
		})
	}
}
