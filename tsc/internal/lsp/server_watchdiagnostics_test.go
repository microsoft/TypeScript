package lsp_test

import (
	"context"
	"fmt"
	"io"
	"testing"
	"testing/synctest"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/lsp"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/lsptestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func TestDiagnosticsAfterDependencyOpenCloseWithWatchEvents(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	for _, eventCount := range []int{0, 999, 1000, 1001} {
		for _, action := range []string{"open", "close"} {
			t.Run(fmt.Sprintf("%s/%d", action, eventCount), func(t *testing.T) {
				t.Parallel()
				synctest.Test(t, func(t *testing.T) {
					files := map[string]string{
						"/src/tsconfig.json": `{"compilerOptions":{"strict":true,"module":"preserve"},"files":["main.ts"]}`,
						"/src/main.ts":       "import { value } from './dep';\nexport const count: number = value;\nexport const unrelated: string = 1;",
						"/src/dep.ts":        `export const value: string = "disk";`,
					}
					client, closeClient := lsptestutil.NewLSPClient(t, lsp.ServerOptions{
						Err:                io.Discard,
						Cwd:                "/src",
						FS:                 bundled.WrapFS(vfstest.FromMap(files, tspath.CaseInsensitive)),
						DefaultLibraryPath: bundled.LibPath(),
					}, func(_ context.Context, req *lsproto.RequestMessage) *lsproto.ResponseMessage {
						switch req.Method {
						case lsproto.MethodClientRegisterCapability, lsproto.MethodClientUnregisterCapability:
							return &lsproto.ResponseMessage{ID: req.ID, JSONRPC: req.JSONRPC, Result: lsproto.Null{}}
						default:
							return nil
						}
					})
					defer func() { assert.NilError(t, closeClient()) }()

					initializeMessage, _, initialized := client.SendRequest(t, lsproto.InitializeInfo, &lsproto.InitializeParams{
						Capabilities: &lsproto.ClientCapabilities{
							Workspace: &lsproto.WorkspaceClientCapabilities{
								DidChangeWatchedFiles: &lsproto.DidChangeWatchedFilesClientCapabilities{DynamicRegistration: new(true)},
							},
							TextDocument: &lsproto.TextDocumentClientCapabilities{Diagnostic: &lsproto.DiagnosticClientCapabilities{}},
						},
					})
					assert.Assert(t, initialized && initializeMessage.AsResponse().Error == nil, "initialize failed")
					client.SendNotification(t, lsproto.InitializedInfo, &lsproto.InitializedParams{})
					<-client.Server.InitComplete()

					open := func(uri lsproto.DocumentUri, text string) {
						client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
							TextDocument: &lsproto.TextDocumentItem{Uri: uri, LanguageId: lsproto.LanguageKindTypeScript, Version: 1, Text: text},
						})
					}
					checkDiagnostics := func(lines ...uint32) {
						t.Helper()
						msg, report, ok := client.SendRequest(t, lsproto.TextDocumentDiagnosticInfo, &lsproto.DocumentDiagnosticParams{
							TextDocument: lsproto.TextDocumentIdentifier{Uri: "file:///src/main.ts"},
						})
						assert.Assert(t, ok && msg.AsResponse().Error == nil, "diagnostics request failed")
						assert.Assert(t, report.FullDocumentDiagnosticReport != nil)
						items := report.FullDocumentDiagnosticReport.Items
						assert.Equal(t, len(items), len(lines))
						for i, line := range lines {
							assert.Equal(t, items[i].Range.Start.Line, line)
							assert.Assert(t, items[i].Code != nil && items[i].Code.Integer != nil)
							assert.Equal(t, *items[i].Code.Integer, int32(2322))
						}
					}

					const unsaved = "export const value: number = 1;"
					open("file:///src/main.ts", files["/src/main.ts"])
					if action == "close" {
						open("file:///src/dep.ts", unsaved)
						checkDiagnostics(2)
					} else {
						checkDiagnostics(1, 2)
					}

					changes := make([]*lsproto.FileEvent, eventCount)
					for i := range changes {
						changes[i] = &lsproto.FileEvent{Uri: lsproto.DocumentUri(fmt.Sprintf("file:///src/generated/%d.d.ts", i)), Type: lsproto.FileChangeTypeChanged}
					}
					client.SendNotification(t, lsproto.WorkspaceDidChangeWatchedFilesInfo, &lsproto.DidChangeWatchedFilesParams{Changes: changes})
					if action == "close" {
						client.SendNotification(t, lsproto.TextDocumentDidCloseInfo, &lsproto.DidCloseTextDocumentParams{
							TextDocument: lsproto.TextDocumentIdentifier{Uri: "file:///src/dep.ts"},
						})
						checkDiagnostics(1, 2)
					} else {
						open("file:///src/dep.ts", unsaved)
						checkDiagnostics(2)
					}
				})
			})
		}
	}
}
