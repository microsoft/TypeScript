package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	. "github.com/microsoft/TypeScript/tsc/internal/fourslash/tests/util"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCompletionDetailsBeforeCallExpression(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @strict: true
interface Callable {
	/** Call A */
	(x: number): string;
}
interface Foo {
	a: Callable;
	bar: { y: string };
	fn: () => string;
	maybe: number | Callable;
	nullable: Callable | null;
	prop: { x: number };
	overloaded(x: number): number;
	overloaded(x: string): string;
}
declare const foo: Foo;
declare function bar(): void;

foo./*1*/
bar();
foo./*2*/a(1);
new foo./*3*/a(1);
if (typeof foo.maybe === "function") {
	foo./*4*/maybe(1);
}
foo./*5*/nullable?.(1);`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCompletions(t, "1", &fourslash.CompletionsExpectedList{
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Exact: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{Label: "a", Detail: new("(property) Foo.a: Callable")},
				&lsproto.CompletionItem{Label: "bar", Detail: new("(property) Foo.bar: {\n    y: string;\n}")},
				&lsproto.CompletionItem{Label: "fn", Detail: new("(property) Foo.fn: () => string")},
				&lsproto.CompletionItem{Label: "maybe", Detail: new("(property) Foo.maybe: number | Callable")},
				&lsproto.CompletionItem{Label: "nullable", Detail: new("(property) Foo.nullable: Callable | null")},
				&lsproto.CompletionItem{Label: "overloaded", Detail: new("(method) Foo.overloaded(x: number): number\n(method) Foo.overloaded(x: string): string")},
				&lsproto.CompletionItem{Label: "prop", Detail: new("(property) Foo.prop: {\n    x: number;\n}")},
			},
		},
	})
	f.VerifyCompletions(t, "2", &fourslash.CompletionsExpectedList{
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{
					Label:  "a",
					Detail: new("(property) Foo.a: (x: number) => string"),
					Documentation: &lsproto.StringOrMarkupContent{
						MarkupContent: &lsproto.MarkupContent{Kind: lsproto.MarkupKindMarkdown, Value: "Call A"},
					},
				},
				&lsproto.CompletionItem{Label: "prop", Detail: new("(property) Foo.prop: {\n    x: number;\n}")},
			},
		},
	})
	f.VerifyCompletions(t, "3", &fourslash.CompletionsExpectedList{
		ItemDefaults: &fourslash.CompletionsExpectedItemDefaults{
			CommitCharacters: &DefaultCommitCharacters,
			EditRange:        Ignored,
		},
		Items: &fourslash.CompletionsExpectedItems{
			Includes: []fourslash.CompletionsExpectedItem{
				&lsproto.CompletionItem{Label: "a", Detail: new("(property) Foo.a: Callable")},
				&lsproto.CompletionItem{Label: "prop", Detail: new("(property) Foo.prop: {\n    x: number;\n}")},
			},
		},
	})
	f.VerifyQuickInfoAt(t, "4", "(property) Foo.maybe: (x: number) => string", "Call A")
	f.VerifyQuickInfoAt(t, "5", "(property) Foo.nullable: (x: number) => string | undefined", "Call A")
}
