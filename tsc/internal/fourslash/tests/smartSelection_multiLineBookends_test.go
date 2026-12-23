package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestSmartSelection_multiLineBookends(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `function foo() {
    function bar() {
        var /*1*/baz;
    }
}
const arr = [
    1,
    /*2*/2
];
const obj = {
    a: 1,
    /*3*/b: 2
};
foo(
    /*4*/arr,
    obj
);
if (arr) { /*5*/foo(); }
foo(
    arr,
    /*6*/obj,
);
type M = {
    readonly [K in keyof typeof obj]?: /*7*/number;
};`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyBaselineSelectionRanges(t)
}

func TestSmartSelection_multiLineBookendsJs(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @filename: a.js
/**
 * @template /*1*/T
 * @typedef {T} Alias
 */
const obj = {
    a: 1,
    /*2*/b: 2
};`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyBaselineSelectionRanges(t)
}

func TestSmartSelection_multiLineBookendsJsx(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @filename: a.tsx
const el = (
    <div>
        <span>/*1*/a</span>
        <span>b</span>
    </div>
);`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyBaselineSelectionRanges(t)
}
