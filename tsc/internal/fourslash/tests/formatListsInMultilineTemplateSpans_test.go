package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestFormatListsInMultilineTemplateSpans(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = "function build(): string {\n" +
		"    return `\n" +
		"        <fieldset>\n" +
		"            ${render([\n" +
		"this.a,\n" +
		"this.b])}\n" +
		"            ${render([\n" +
		"this.c,\n" +
		"this.d])}\n" +
		"${render(\n" +
		"this.e)}\n" +
		"        </fieldset>`;\n" +
		"}"
	const expected = "function build(): string {\n" +
		"    return `\n" +
		"        <fieldset>\n" +
		"            ${render([\n" +
		"        this.a,\n" +
		"        this.b])}\n" +
		"            ${render([\n" +
		"        this.c,\n" +
		"        this.d])}\n" +
		"${render(\n" +
		"        this.e)}\n" +
		"        </fieldset>`;\n" +
		"}"
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.FormatDocument(t, "")
	f.VerifyCurrentFileContent(t, expected)
	f.FormatDocument(t, "")
	f.VerifyCurrentFileContent(t, expected)
}
