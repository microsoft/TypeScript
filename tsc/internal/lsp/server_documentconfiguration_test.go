package lsp_test

import (
	"context"
	"io"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsconv"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsutil"
	"github.com/microsoft/TypeScript/tsc/internal/lsp"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/modulespecifiers"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/lsptestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func initDocumentConfigurationClient(t *testing.T, files map[string]string, documentPrefs map[lsproto.DocumentUri]*lsutil.UserPreferences, onInlayHintRefresh func()) *lsptestutil.LSPClient {
	t.Helper()

	fs := bundled.WrapFS(vfstest.FromMap(files, tspath.CaseInsensitive))

	onServerRequest := func(_ context.Context, req *lsproto.RequestMessage) *lsproto.ResponseMessage {
		switch req.Method {
		case lsproto.MethodWorkspaceConfiguration:
			params, err := req.UnmarshalParams[*lsproto.ConfigurationParams]()
			assert.NilError(t, err)
			results := make([]any, len(params.Items))
			for i, item := range params.Items {
				if *item.Section == "js/ts" && item.ScopeUri != nil {
					results[i] = documentPrefs[lsproto.DocumentUri(*item.ScopeUri)]
				}
			}
			return &lsproto.ResponseMessage{
				ID:      req.ID,
				JSONRPC: req.JSONRPC,
				Result:  results,
			}
		case lsproto.MethodWorkspaceInlayHintRefresh:
			onInlayHintRefresh()
			return &lsproto.ResponseMessage{
				ID:      req.ID,
				JSONRPC: req.JSONRPC,
				Result:  lsproto.Null{},
			}
		case lsproto.MethodClientRegisterCapability, lsproto.MethodClientUnregisterCapability:
			return &lsproto.ResponseMessage{
				ID:      req.ID,
				JSONRPC: req.JSONRPC,
				Result:  lsproto.Null{},
			}
		default:
			return nil
		}
	}

	client, closeClient := lsptestutil.NewLSPClient(t, lsp.ServerOptions{
		Err:                io.Discard,
		Cwd:                "/home/projects",
		FS:                 fs,
		DefaultLibraryPath: bundled.LibPath(),
	}, onServerRequest)
	t.Cleanup(func() { _ = closeClient() })

	initMsg, _, ok := client.SendRequest(t, lsproto.InitializeInfo, &lsproto.InitializeParams{
		Capabilities: &lsproto.ClientCapabilities{
			Workspace: &lsproto.WorkspaceClientCapabilities{
				Configuration: new(true),
				InlayHint:     &lsproto.InlayHintWorkspaceClientCapabilities{RefreshSupport: new(onInlayHintRefresh != nil)},
			},
		},
	})
	assert.Assert(t, ok && initMsg.AsResponse().Error == nil, "Initialize failed")
	client.SendNotification(t, lsproto.InitializedInfo, &lsproto.InitializedParams{})
	<-client.Server.InitComplete()

	return client
}

func TestDocumentConfigurationPerFile(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	text := "function f(x: number) {}\nf(1);"
	aURI := lsconv.FileNameToDocumentURI("/home/projects/a.ts")
	bURI := lsconv.FileNameToDocumentURI("/home/projects/b.ts")
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": "{}",
		"/home/projects/a.ts":          text,
		"/home/projects/b.ts":          text,
	}, map[lsproto.DocumentUri]*lsutil.UserPreferences{
		aURI: {IncludeInlayParameterNameHints: lsutil.IncludeInlayParameterNameHintsAll},
		bURI: {IncludeInlayParameterNameHints: lsutil.IncludeInlayParameterNameHintsNone},
	}, nil)

	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: aURI, LanguageId: "typescript", Text: text},
	})
	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: bURI, LanguageId: "typescript", Text: text},
	})

	msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentInlayHintInfo, &lsproto.InlayHintParams{
		TextDocument: lsproto.TextDocumentIdentifier{Uri: aURI},
		Range:        lsproto.Range{End: lsproto.Position{Line: 1, Character: 5}},
	})
	assert.Assert(t, ok, "expected a response")
	assert.Assert(t, msg.AsResponse().Error == nil)
	assert.Assert(t, resp.InlayHints != nil)
	assert.Equal(t, len(*resp.InlayHints), 1)

	msg, resp, ok = client.SendRequest(t, lsproto.TextDocumentInlayHintInfo, &lsproto.InlayHintParams{
		TextDocument: lsproto.TextDocumentIdentifier{Uri: bURI},
		Range:        lsproto.Range{End: lsproto.Position{Line: 1, Character: 5}},
	})
	assert.Assert(t, ok, "expected a response")
	assert.Assert(t, msg.AsResponse().Error == nil)
	assert.Assert(t, resp.InlayHints == nil || len(*resp.InlayHints) == 0)
}

func TestDocumentConfigurationAfterChange(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	text := "function f(x: number) {}\nf(1);"
	aURI := lsconv.FileNameToDocumentURI("/home/projects/a.ts")
	documentPrefs := map[lsproto.DocumentUri]*lsutil.UserPreferences{
		aURI: {IncludeInlayParameterNameHints: lsutil.IncludeInlayParameterNameHintsNone},
	}
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": "{}",
		"/home/projects/a.ts":          text,
	}, documentPrefs, nil)

	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: aURI, LanguageId: "typescript", Text: text},
	})

	inlayHintCount := func() int {
		msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentInlayHintInfo, &lsproto.InlayHintParams{
			TextDocument: lsproto.TextDocumentIdentifier{Uri: aURI},
			Range:        lsproto.Range{End: lsproto.Position{Line: 1, Character: 5}},
		})
		assert.Assert(t, ok, "expected a response")
		assert.Assert(t, msg.AsResponse().Error == nil)
		if resp.InlayHints == nil {
			return 0
		}
		return len(*resp.InlayHints)
	}

	assert.Equal(t, inlayHintCount(), 0)

	documentPrefs[aURI] = &lsutil.UserPreferences{
		IncludeInlayParameterNameHints: lsutil.IncludeInlayParameterNameHintsAll,
	}
	client.SendNotification(t, lsproto.WorkspaceDidChangeConfigurationInfo, &lsproto.DidChangeConfigurationParams{
		Settings: map[string]any{},
	})

	assert.Equal(t, inlayHintCount(), 1)
}

func TestDocumentConfigurationAfterReopen(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	text := "function f(x: number) {}\nf(1);"
	aURI := lsconv.FileNameToDocumentURI("/home/projects/a.ts")
	documentPrefs := map[lsproto.DocumentUri]*lsutil.UserPreferences{}
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": "{}",
		"/home/projects/a.ts":          text,
	}, documentPrefs, nil)

	// The client only applies the document's preferences while it is open
	openDocument := func() {
		documentPrefs[aURI] = &lsutil.UserPreferences{
			IncludeInlayParameterNameHints: lsutil.IncludeInlayParameterNameHintsAll,
		}
		client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
			TextDocument: &lsproto.TextDocumentItem{Uri: aURI, LanguageId: "typescript", Text: text},
		})
	}
	closeDocument := func() {
		delete(documentPrefs, aURI)
		client.SendNotification(t, lsproto.TextDocumentDidCloseInfo, &lsproto.DidCloseTextDocumentParams{
			TextDocument: lsproto.TextDocumentIdentifier{Uri: aURI},
		})
	}
	inlayHintCount := func() int {
		msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentInlayHintInfo, &lsproto.InlayHintParams{
			TextDocument: lsproto.TextDocumentIdentifier{Uri: aURI},
			Range:        lsproto.Range{End: lsproto.Position{Line: 1, Character: 5}},
		})
		assert.Assert(t, ok, "expected a response")
		assert.Assert(t, msg.AsResponse().Error == nil)
		if resp.InlayHints == nil {
			return 0
		}
		return len(*resp.InlayHints)
	}

	openDocument()
	closeDocument()
	assert.Equal(t, inlayHintCount(), 0)

	openDocument()
	assert.Equal(t, inlayHintCount(), 1)
}

func TestDocumentConfigurationWithAutoImportFileExcludePatterns(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	bURI := lsconv.FileNameToDocumentURI("/home/projects/b.ts")
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": `{"compilerOptions": {"module": "esnext", "target": "esnext"}}`,
		"/home/projects/a.ts":          "export const someVar = 10;",
		"/home/projects/b.ts":          "s",
	}, map[lsproto.DocumentUri]*lsutil.UserPreferences{
		bURI: {
			IncludeCompletionsForModuleExports:    core.TSTrue,
			IncludeCompletionsForImportStatements: core.TSTrue,
			AutoImportFileExcludePatterns:         []string{"/home/projects/excluded/**"},
		},
	}, nil)

	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: bURI, LanguageId: "typescript", Text: "s"},
	})

	msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentCompletionInfo, &lsproto.CompletionParams{
		TextDocument: lsproto.TextDocumentIdentifier{Uri: bURI},
		Position:     lsproto.Position{Line: 0, Character: 1},
		Context:      &lsproto.CompletionContext{},
	})
	assert.Assert(t, ok, "expected a response")
	assert.Assert(t, msg.AsResponse().Error == nil)
	item := findCompletionItem(completionItems(resp), "someVar")
	assert.Assert(t, item != nil)
	assert.Assert(t, item.Data != nil && item.Data.AutoImport != nil)
	assert.Equal(t, item.Data.AutoImport.ModuleSpecifier, "./a")
}

func TestDocumentConfigurationAfterModuleSpecifierPreferenceChange(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	bURI := lsconv.FileNameToDocumentURI("/home/projects/src/b.ts")
	documentPrefs := map[lsproto.DocumentUri]*lsutil.UserPreferences{
		bURI: {
			IncludeCompletionsForModuleExports:    core.TSTrue,
			IncludeCompletionsForImportStatements: core.TSTrue,
			ImportModuleSpecifierPreference:       modulespecifiers.ImportModuleSpecifierPreferenceRelative,
		},
	}
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": `{"compilerOptions": {"module": "esnext", "target": "esnext", "paths": {"~/*": ["./src/*"]}}}`,
		"/home/projects/src/a.ts":      "export const someVar = 10;",
		"/home/projects/src/b.ts":      "s",
	}, documentPrefs, nil)

	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: bURI, LanguageId: "typescript", Text: "s"},
	})

	moduleSpecifier := func() string {
		msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentCompletionInfo, &lsproto.CompletionParams{
			TextDocument: lsproto.TextDocumentIdentifier{Uri: bURI},
			Position:     lsproto.Position{Line: 0, Character: 1},
			Context:      &lsproto.CompletionContext{},
		})
		assert.Assert(t, ok, "expected a response")
		assert.Assert(t, msg.AsResponse().Error == nil)
		item := findCompletionItem(completionItems(resp), "someVar")
		assert.Assert(t, item != nil)
		assert.Assert(t, item.Data != nil && item.Data.AutoImport != nil)
		return item.Data.AutoImport.ModuleSpecifier
	}

	assert.Equal(t, moduleSpecifier(), "./a")

	nonRelative := *documentPrefs[bURI]
	nonRelative.ImportModuleSpecifierPreference = modulespecifiers.ImportModuleSpecifierPreferenceNonRelative
	documentPrefs[bURI] = &nonRelative
	client.SendNotification(t, lsproto.WorkspaceDidChangeConfigurationInfo, &lsproto.DidChangeConfigurationParams{
		Settings: map[string]any{},
	})

	assert.Equal(t, moduleSpecifier(), "~/a")
}

func TestDocumentConfigurationChangeRefreshesInlayHints(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	refreshed := make(chan struct{}, 1)
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": "{}",
	}, nil, func() { refreshed <- struct{}{} })

	client.SendNotification(t, lsproto.WorkspaceDidChangeConfigurationInfo, &lsproto.DidChangeConfigurationParams{
		Settings: map[string]any{},
	})

	<-refreshed
}

func TestDocumentConfigurationForCompletionItemResolve(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	bURI := lsconv.FileNameToDocumentURI("/home/projects/b.ts")
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json": `{"compilerOptions": {"module": "esnext", "target": "esnext"}}`,
		"/home/projects/a.ts":          "export const someVar = 10;",
		"/home/projects/b.ts":          "s",
	}, map[lsproto.DocumentUri]*lsutil.UserPreferences{
		bURI: {
			IncludeCompletionsForModuleExports:    core.TSTrue,
			IncludeCompletionsForImportStatements: core.TSTrue,
			QuotePreference:                       lsutil.QuotePreferenceSingle,
		},
	}, nil)

	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: bURI, LanguageId: "typescript", Text: "s"},
	})

	msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentCompletionInfo, &lsproto.CompletionParams{
		TextDocument: lsproto.TextDocumentIdentifier{Uri: bURI},
		Position:     lsproto.Position{Line: 0, Character: 1},
		Context:      &lsproto.CompletionContext{},
	})
	assert.Assert(t, ok, "expected a response")
	assert.Assert(t, msg.AsResponse().Error == nil)
	item := findCompletionItem(completionItems(resp), "someVar")
	assert.Assert(t, item != nil)

	msg, resolved, ok := client.SendRequest(t, lsproto.CompletionItemResolveInfo, item)
	assert.Assert(t, ok, "expected a response")
	assert.Assert(t, msg.AsResponse().Error == nil)
	assert.Assert(t, resolved.AdditionalTextEdits != nil)
	assert.Equal(t, (*resolved.AdditionalTextEdits)[0].NewText, "import { someVar } from './a';\n\n")
}

func TestDocumentConfigurationForRenameAcrossProjects(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	bText := "import { foo } from \"../a/index\";\nfoo;"
	aURI := lsconv.FileNameToDocumentURI("/home/projects/a/index.ts")
	bURI := lsconv.FileNameToDocumentURI("/home/projects/b/index.ts")
	cURI := lsconv.FileNameToDocumentURI("/home/projects/c/index.ts")
	client := initDocumentConfigurationClient(t, map[string]string{
		"/home/projects/tsconfig.json":   `{"files": [], "references": [{"path": "a"}, {"path": "b"}, {"path": "c"}]}`,
		"/home/projects/a/tsconfig.json": `{"compilerOptions": {"composite": true}}`,
		"/home/projects/a/index.ts":      "export const foo = 10;",
		"/home/projects/b/tsconfig.json": `{"compilerOptions": {"composite": true}, "references": [{"path": "../a"}]}`,
		"/home/projects/b/index.ts":      bText,
		"/home/projects/c/tsconfig.json": `{"compilerOptions": {"composite": true}, "references": [{"path": "../a"}]}`,
		"/home/projects/c/index.ts":      "import { foo } from \"../a/index\";\nexport { foo };",
	}, map[lsproto.DocumentUri]*lsutil.UserPreferences{
		bURI: {ProvidePrefixAndSuffixTextForRename: core.TSFalse},
	}, nil)

	client.SendNotification(t, lsproto.TextDocumentDidOpenInfo, &lsproto.DidOpenTextDocumentParams{
		TextDocument: &lsproto.TextDocumentItem{Uri: bURI, LanguageId: "typescript", Text: bText},
	})

	msg, resp, ok := client.SendRequest(t, lsproto.TextDocumentRenameInfo, &lsproto.RenameParams{
		TextDocument: lsproto.TextDocumentIdentifier{Uri: bURI},
		Position:     lsproto.Position{Line: 1, Character: 0},
		NewName:      "bar",
	})
	assert.Assert(t, ok, "expected a response")
	assert.Assert(t, msg.AsResponse().Error == nil)
	assert.Assert(t, resp.WorkspaceEdit != nil && resp.WorkspaceEdit.Changes != nil)

	newTexts := func(uri lsproto.DocumentUri) []string {
		var texts []string
		for _, edit := range (*resp.WorkspaceEdit.Changes)[uri] {
			texts = append(texts, edit.NewText)
		}
		return texts
	}
	assert.DeepEqual(t, newTexts(aURI), []string{"bar"})
	assert.DeepEqual(t, newTexts(bURI), []string{"bar", "bar"})
	assert.DeepEqual(t, newTexts(cURI), []string{"bar", "bar"})
}
