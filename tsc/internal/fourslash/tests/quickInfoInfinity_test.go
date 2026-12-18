package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	. "github.com/microsoft/TypeScript/tsc/internal/fourslash/tests/util"
	"github.com/microsoft/TypeScript/tsc/internal/ls"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestQuickInfoInfinity(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `const /*pos*/a = Infinity;
const /*neg*/b = -Infinity;
const /*bigPos*/c = 1e999;
const /*bigNeg*/d = -1e999;
let /*widened*/e = Infinity;
const /*numPos*/f = Number.POSITIVE_INFINITY;
const /*numNeg*/g = Number.NEGATIVE_INFINITY;
enum E {
    /*enumPos*/Pos = 1e999,
    /*enumNeg*/Neg = -1e999,
}
declare const x: Infinity | -Infinity | 0;
switch (x) {
    case/*switchCompletion*/
}`
	f, done := fourslash.NewFourslash(t, fourslash.GetDefaultCapabilitiesWithOptions(&fourslash.ClientCapabilitiesOptions{
		CompletionItem: &lsproto.ClientCompletionItemOptions{
			SnippetSupport: new(true),
		},
	}), content)
	defer done()
	f.VerifyQuickInfoAt(t, "pos", "const a: Infinity", "")
	f.VerifyQuickInfoAt(t, "neg", "const b: -Infinity", "")
	f.VerifyQuickInfoAt(t, "bigPos", "const c: Infinity", "")
	f.VerifyQuickInfoAt(t, "bigNeg", "const d: -Infinity", "")
	f.VerifyQuickInfoAt(t, "widened", "let e: number", "")
	f.VerifyQuickInfoAt(t, "numPos", "const f: Infinity", "")
	f.VerifyQuickInfoAt(t, "numNeg", "const g: -Infinity", "")
	f.VerifyQuickInfoAt(t, "enumPos", "(enum member) E.Pos = Infinity", "")
	f.VerifyQuickInfoAt(t, "enumNeg", "(enum member) E.Neg = -Infinity", "")
	f.VerifyCompletions(t, "switchCompletion", &fourslash.CompletionsExpectedList{
		IsIncomplete: false,
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:            "case -Infinity: ...",
					InsertText:       new("case -Infinity:$1\ncase 0:$2\ncase Infinity:$3"),
					SortText:         new(string(ls.SortTextGlobalsOrKeywords)),
					InsertTextFormat: new(lsproto.InsertTextFormatSnippet),
				},
			},
		},
	})
}

func TestQuickInfoInfinityShadowed(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `type Infinity = string;
const /*pos*/a = Infinity;
const /*neg*/b = -Infinity;
const /*numPos*/c = Number.POSITIVE_INFINITY;
function f() {
    const Infinity = "oops";
    declare const x: 1e999 | -Infinity | 0;
    switch (x) {
        case/*switchCompletion*/
    }
}`
	f, done := fourslash.NewFourslash(t, fourslash.GetDefaultCapabilitiesWithOptions(&fourslash.ClientCapabilitiesOptions{
		CompletionItem: &lsproto.ClientCompletionItemOptions{
			SnippetSupport: new(true),
		},
	}), content)
	defer done()
	f.VerifyQuickInfoAt(t, "pos", "const a: 1e999", "")
	f.VerifyQuickInfoAt(t, "neg", "const b: -Infinity", "")
	f.VerifyQuickInfoAt(t, "numPos", "const c: 1e999", "")
	f.VerifyCompletions(t, "switchCompletion", &fourslash.CompletionsExpectedList{
		IsIncomplete: false,
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:            "case -1e999: ...",
					InsertText:       new("case -1e999:$1\ncase 0:$2\ncase 1e999:$3"),
					SortText:         new(string(ls.SortTextGlobalsOrKeywords)),
					InsertTextFormat: new(lsproto.InsertTextFormatSnippet),
				},
			},
		},
	})
}
