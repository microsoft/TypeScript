package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCodeFixDefaultExportNestedIf(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @isolatedDeclarations: true
// @declaration: true
declare function f(x: any): any;
export default f(() => { if (1) {} });`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAvailable(t, []string{
		"Extract default export to variable",
		"Add satisfies and an inline type assertion with 'any'",
	})
	f.VerifyCodeFix(t, fourslash.VerifyCodeFixOptions{
		Description: "Extract default export to variable",
		NewFileContent: `declare function f(x: any): any;
const _default_1: any = f(() => { if (1) { } });
export default _default_1;`,
		Index:        0,
		ApplyChanges: true,
	})
	f.VerifyNoErrors(t)
}

func TestSourceFixAllDefaultExportNestedIf(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @isolatedDeclarations: true
// @declaration: true
declare function f(x: any): any;
export default f(() => { if (1) {} });`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifySourceFixAll(t, `declare function f(x: any): any;
const _default_1: any = f(() => { if (1) { } });
export default _default_1;`)
	f.VerifyNoErrors(t)
}
