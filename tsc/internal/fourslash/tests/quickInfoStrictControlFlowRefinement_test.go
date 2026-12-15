package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestQuickInfoStrictControlFlowRefinement(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name      string
		options   string
		valueType string
		predicate string
	}{
		{"default", "", "not string", "(value: unknown) => value is not string"},
		{"strict", "// @strict: true\n", "not string", "(value: unknown) => value is not string"},
		{"nonStrict", "// @strict: false\n", "unknown", "(value: unknown) => boolean"},
		{"explicitlyDisabled", "// @strict: true\n// @strictControlFlowRefinement: false\n", "unknown", "(value: unknown) => boolean"},
		{"explicitlyEnabled", "// @strict: false\n// @strictControlFlowRefinement: true\n", "not string", "(value: unknown) => value is not string"},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			defer testutil.RecoverAndFail(t, "Panic on fourslash test")
			content := test.options + `
function nonString(value: unknown) {
    if (typeof value === "string") throw new Error();
    const /*constant*/constant = value;
    let /*variable*/variable = value;
    return value;
}
const /*result*/result = nonString(42);
const /*predicate*/predicate = (value: unknown) => typeof value !== "string";
`
			f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
			defer done()
			f.VerifyNoErrors(t)
			f.VerifyQuickInfoAt(t, "constant", "const constant: "+test.valueType, "")
			f.VerifyQuickInfoAt(t, "variable", "let variable: "+test.valueType, "")
			f.VerifyQuickInfoAt(t, "result", "const result: "+test.valueType, "")
			f.VerifyQuickInfoAt(t, "predicate", "const predicate: "+test.predicate, "")
		})
	}
}
