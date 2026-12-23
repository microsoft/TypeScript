package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestGoToDefinitionJSDocLinkInstanceMember(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `/**
 * {@link Foo./*staticDot*/member}
 * {@link Foo#/*instanceHash*/member}
 * @see {Foo#/*instanceHashSee*/member}
 * {@link Foo./*instanceOnlyDot*/instanceOnly}
 * {@link Foo#/*instanceOnlyHash*/instanceOnly}
 * {@link Foo./*staticOnlyDot*/staticOnly}
 * {@link Foo#/*staticOnlyHash*/staticOnly}
 */
class Foo {
    static member = 123;
    member = 456;
    instanceOnly = 1;
    static staticOnly = 2;
}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyBaselineGoToDefinition(t, false, "staticDot", "instanceHash", "instanceHashSee", "instanceOnlyDot", "instanceOnlyHash", "staticOnlyDot", "staticOnlyHash")
}
