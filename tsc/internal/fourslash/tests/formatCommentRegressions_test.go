package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestFormatCommentRegressions(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `class C {
    /**
     *
    */
/*async*/    async x() {}
}
foo
    .bar()
    // A second call
    .baz();`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.FormatDocument(t, "")
	f.FormatDocument(t, "")
	f.GoToMarker(t, "async")
	f.VerifyCurrentLineContent(t, `    async x() { }`)
	f.VerifyCurrentFileContent(t, `class C {
    /**
     *
    */
    async x() { }
}
foo
    .bar()
    // A second call
    .baz();`)
}

func TestFormatSelectionEndingInsideBlockComment(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `/*begin*/const test/* comment/*end*/ */=5;`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	opts := f.GetOptions()
	opts.FormatCodeSettings.InsertSpaceBeforeAndAfterBinaryOperators = core.TSFalse
	f.Configure(t, opts)
	f.FormatSelection(t, "begin", "end")
	f.VerifyCurrentFileContent(t, `const test/* comment */=5;`)
}

func TestFormatSelectionStartingInsideBlockComment(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `const test/* /*begin*/comment */=5;/*end*/`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	opts := f.GetOptions()
	opts.FormatCodeSettings.InsertSpaceBeforeAndAfterBinaryOperators = core.TSFalse
	f.Configure(t, opts)
	f.FormatSelection(t, "begin", "end")
	f.VerifyCurrentFileContent(t, `const test/* comment */=5;`)
}

func TestFormatJSDocWithTabIndentation(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = "class Foo {\n\t/**\n\t * @param {string} argument - This is a param description.\n\t */\n\texample(argument) {\nconsole.log(argument);\n\t}\n}"
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	opts := f.GetOptions()
	opts.FormatCodeSettings.TabSize = 4
	opts.FormatCodeSettings.IndentSize = 4
	opts.FormatCodeSettings.ConvertTabsToSpaces = core.TSFalse
	f.Configure(t, opts)
	f.FormatDocument(t, "")
	f.VerifyCurrentFileContent(t, "class Foo {\n\t/**\n\t * @param {string} argument - This is a param description.\n\t */\n\texample(argument) {\n\t\tconsole.log(argument);\n\t}\n}")
}

func TestFormatMultilineJSDocInJavaScriptBlock(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @Filename: /test.js
document.addEventListener('DOMContentLoaded', () => {
    /** @type {NodeListOf<HTMLSpanElement>} */
    const elements = document.querySelectorAll('.test')
});`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.FormatDocument(t, "")
	f.VerifyCurrentFileContent(t, `document.addEventListener('DOMContentLoaded', () => {
    /** @type {NodeListOf<HTMLSpanElement>} */
    const elements = document.querySelectorAll('.test')
});`)
}

func TestFormatDocumentPreservesBlockComment(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `const test/* comment */=5;`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.FormatDocument(t, "")
	f.VerifyCurrentFileContent(t, `const test/* comment */ = 5;`)
}

func TestFormatTrailingSemicolonCommentNoCrash(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `const _enableDisposeWithListenerWarning = false
    // || Boolean("TRUE")
    ;`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.FormatDocument(t, "")
}
