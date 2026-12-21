package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	. "github.com/microsoft/TypeScript/tsc/internal/fourslash/tests/util"
	"github.com/microsoft/TypeScript/tsc/internal/ls"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsutil"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCompletionsObjectLiteralMethod3(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @newline: LF
// @strictNullChecks: true
// @Filename: a.ts
interface I1 {
    M(x: number): void;
}
interface I2 {
    M(x: number): void;
}
const u: I1 | I2 = {
    /*a*/
}
const i: I1 & I2 = {
    /*b*/
}
interface U1 {
    M(x: number): string;
}
interface U2 {
    M(x: string): number;
}
const o: U1 | U2 = {
    /*c*/
}
interface Op {
    M?(x: number): void;
    N: ((x: string) => void) | null | undefined;
    O?: () => void;
}
const op: Op = {
    /*d*/
}`
	f, done := fourslash.NewFourslash(t, fourslash.GetDefaultCapabilitiesWithOptions(&fourslash.ClientCapabilitiesOptions{
		CompletionItem: &lsproto.ClientCompletionItemOptions{
			LabelDetailsSupport: new(true),
		},
	}), content)
	defer done()
	f.VerifyCompletions(t, "a", &fourslash.CompletionsExpectedList{
		IsIncomplete: false,
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:    "M",
					SortText: new(string(ls.ObjectLiteralPropertySortText(ls.SortTextLocationPriority, "M"))),
				},
				&lsproto.CompletionItem{
					Label:      "M",
					InsertText: new("M(x) {\n},"),
					SortText:   new(string(ls.SortBelow(ls.ObjectLiteralPropertySortText(ls.SortTextLocationPriority, "M")))),
					Data: &lsproto.CompletionItemData{
						Source: "ObjectLiteralMethodSnippet/",
					},
					LabelDetails: &lsproto.CompletionItemLabelDetails{
						Detail: new("(x)"),
					},
				},
			},
		},
		UserPreferences: &lsutil.UserPreferences{IncludeCompletionsWithObjectLiteralMethodSnippets: core.TSTrue},
	})
	{
		f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
		defer done()
		f.VerifyCompletions(t, "b", &fourslash.CompletionsExpectedList{
			IsIncomplete: false,
			ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
				CommitCharacters: &DefaultCommitCharacters,
				EditRange:        Ignored,
			},
			Items: &fourslash.CompletionsExpectedItems{
				Includes: []fourslash.CompletionsExpectedItem{
					&lsproto.CompletionItem{
						Label:    "M",
						SortText: new(string(ls.ObjectLiteralPropertySortText(ls.SortTextLocationPriority, "M"))),
					},
				},
			},
			UserPreferences: &lsutil.UserPreferences{IncludeCompletionsWithObjectLiteralMethodSnippets: core.TSTrue},
		})
	}
	{
		f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
		defer done()
		f.VerifyCompletions(t, "c", &fourslash.CompletionsExpectedList{
			IsIncomplete: false,
			ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
				CommitCharacters: &DefaultCommitCharacters,
				EditRange:        Ignored,
			},
			Items: &fourslash.CompletionsExpectedItems{
				Exact: []fourslash.CompletionsExpectedItem{
					&lsproto.CompletionItem{
						Label:    "M",
						SortText: new(string(ls.ObjectLiteralPropertySortText(ls.SortTextLocationPriority, "M"))),
					},
				},
			},
			UserPreferences: &lsutil.UserPreferences{IncludeCompletionsWithObjectLiteralMethodSnippets: core.TSTrue},
		})
	}
	f.VerifyCompletions(t, "d", &fourslash.CompletionsExpectedList{
		IsIncomplete: false,
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:    "M",
					SortText: new(string(ls.ObjectLiteralPropertySortText(ls.SortTextOptionalMember, "M"))),
					LabelDetails: &lsproto.CompletionItemLabelDetails{
						Detail: new("?"),
					},
				},
				&lsproto.CompletionItem{
					Label:      "M",
					InsertText: new("M(x) {\n},"),
					SortText:   new(string(ls.SortBelow(ls.ObjectLiteralPropertySortText(ls.SortTextOptionalMember, "M")))),
					Data: &lsproto.CompletionItemData{
						Source: "ObjectLiteralMethodSnippet/",
					},
					LabelDetails: &lsproto.CompletionItemLabelDetails{
						Detail: new("?(x)"),
					},
				},
				&lsproto.CompletionItem{
					Label:    "N",
					SortText: new(string(ls.ObjectLiteralPropertySortText(ls.SortTextLocationPriority, "N"))),
				},
				&lsproto.CompletionItem{
					Label:      "N",
					InsertText: new("N(x) {\n},"),
					SortText:   new(string(ls.SortBelow(ls.ObjectLiteralPropertySortText(ls.SortTextLocationPriority, "N")))),
					Data: &lsproto.CompletionItemData{
						Source: "ObjectLiteralMethodSnippet/",
					},
					LabelDetails: &lsproto.CompletionItemLabelDetails{
						Detail: new("(x)"),
					},
				},
				&lsproto.CompletionItem{
					Label:    "O",
					SortText: new(string(ls.ObjectLiteralPropertySortText(ls.SortTextOptionalMember, "O"))),
					LabelDetails: &lsproto.CompletionItemLabelDetails{
						Detail: new("?"),
					},
				},
				&lsproto.CompletionItem{
					Label:      "O",
					InsertText: new("O() {\n},"),
					SortText:   new(string(ls.SortBelow(ls.ObjectLiteralPropertySortText(ls.SortTextOptionalMember, "O")))),
					Data: &lsproto.CompletionItemData{
						Source: "ObjectLiteralMethodSnippet/",
					},
					LabelDetails: &lsproto.CompletionItemLabelDetails{
						Detail: new("?()"),
					},
				},
			},
		},
		UserPreferences: &lsutil.UserPreferences{IncludeCompletionsWithObjectLiteralMethodSnippets: core.TSTrue},
	})
}
