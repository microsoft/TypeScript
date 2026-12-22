package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	. "github.com/microsoft/TypeScript/tsc/internal/fourslash/tests/util"
	"github.com/microsoft/TypeScript/tsc/internal/ls"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

// Case clauses use the enum as a value, so it must not be imported through a type-only re-export.
func TestExhaustiveCaseCompletionsTypeOnlyReexport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @newline: LF
// @verbatimModuleSyntax: true
// @module: esnext
// @moduleResolution: bundler
// @Filename: /e.ts
export enum E { A = "A", B = "B" }
// @Filename: /middle.ts
export type * from "./e";
// @Filename: /barrel.ts
export * from "./middle";
export declare const u: import("./e").E;
// @Filename: /main.ts
import { u } from "./barrel";
switch (u) {
    case/*1*/
}`
	f, done := fourslash.NewFourslash(t, fourslash.GetDefaultCapabilitiesWithOptions(&fourslash.ClientCapabilitiesOptions{
		CompletionItem: &lsproto.ClientCompletionItemOptions{
			SnippetSupport: new(true),
		},
	}), content)
	defer done()
	f.VerifyCompletions(t, "1", &fourslash.CompletionsExpectedList{
		IsIncomplete: false,
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:            "case E.A: ...",
					InsertText:       new("case E.A:$1\ncase E.B:$2"),
					InsertTextFormat: new(lsproto.InsertTextFormatSnippet),
					SortText:         new(string(ls.SortTextGlobalsOrKeywords)),
					AdditionalTextEdits: &[]*lsproto.TextEdit{
						{
							NewText: "import { E } from \"./e\";\n",
							Range:   lsproto.Range{Start: lsproto.Position{Line: 1, Character: 0}, End: lsproto.Position{Line: 1, Character: 0}},
						},
					},
				},
			},
		},
	})
}

func TestExhaustiveCaseCompletionsMixedTypeOnlyAndValueStarExports(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @newline: LF
// @verbatimModuleSyntax: true
// @module: esnext
// @moduleResolution: bundler
// @Filename: /types.ts
export enum T { A = "A", B = "B" }
// @Filename: /values.ts
export enum V { A = "A", B = "B" }
// @Filename: /barrel.ts
export type * from "./types";
export * from "./values";
export declare const u: import("./types").T;
export declare const v: import("./values").V;
// @Filename: /main.ts
import { u, v } from "./barrel";
switch (v) {
    case/*1*/
}`
	f, done := fourslash.NewFourslash(t, fourslash.GetDefaultCapabilitiesWithOptions(&fourslash.ClientCapabilitiesOptions{
		CompletionItem: &lsproto.ClientCompletionItemOptions{
			SnippetSupport: new(true),
		},
	}), content)
	defer done()
	f.VerifyApplyCodeActionFromCompletion(t, new("1"), &fourslash.ApplyCodeActionFromCompletionOptions{
		Name:   "case V.A: ...",
		Source: "SwitchCases/",
		NewFileContent: new(`import { u, V, v } from "./barrel";
switch (v) {
    case
}`),
	})
}
