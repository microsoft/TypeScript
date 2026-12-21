package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	. "github.com/microsoft/TypeScript/tsc/internal/fourslash/tests/util"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCompletionsOptionalKindModifier(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { a?: number; method?(): number; };
function f(x: A) {
x./*a*/;
x.me/*b*/;
}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCompletions(t, "a", &fourslash.CompletionsExpectedList{
		IsIncomplete: false,
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Exact: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:      "a?",
					InsertText: new("a"),
					FilterText: new("a"),
					Kind:       new(lsproto.CompletionItemKindField),
				},
				&lsproto.CompletionItem{
					Label:      "method?",
					InsertText: new("method"),
					FilterText: new("method"),
					Kind:       new(lsproto.CompletionItemKindMethod),
				},
			},
		},
	})

	for _, marker := range []string{"a", "b"} {
		f, done := fourslash.NewFourslash(t, fourslash.GetDefaultCapabilitiesWithOptions(&fourslash.ClientCapabilitiesOptions{
			CompletionItem: &lsproto.ClientCompletionItemOptions{
				LabelDetailsSupport: new(true),
			},
		}), content)
		defer done()
		f.VerifyCompletions(t, marker, &fourslash.CompletionsExpectedList{
			IsIncomplete: false,
			ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
				CommitCharacters: &DefaultCommitCharacters,
				EditRange:        Ignored,
			},
			Items: &fourslash.CompletionsExpectedItems{
				Exact: []fourslash.CompletionsExpectedItem{
					&lsproto.CompletionItem{
						Label:        "a",
						LabelDetails: &lsproto.CompletionItemLabelDetails{Detail: new("?")},
						Kind:         new(lsproto.CompletionItemKindField),
					},
					&lsproto.CompletionItem{
						Label:        "method",
						LabelDetails: &lsproto.CompletionItemLabelDetails{Detail: new("?")},
						Kind:         new(lsproto.CompletionItemKindMethod),
					},
				},
			},
		})
	}
}
