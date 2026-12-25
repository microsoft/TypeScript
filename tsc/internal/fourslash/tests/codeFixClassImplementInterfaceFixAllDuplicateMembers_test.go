package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCodeFixClassImplementInterfaceFixAllDuplicateMembers(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @strict: false
interface A { shared: number; a: string; run(): void; }
interface B { shared: number; b: string; run(): void; }
class C implements A, B {}
class D implements B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { shared: number; a: string; run(): void; }
interface B { shared: number; b: string; run(): void; }
class C implements A, B {
    shared: number;
    a: string;
    run(): void {
        throw new Error("Method not implemented.");
    }
    b: string;
}
class D implements B {
    shared: number;
    b: string;
    run(): void {
        throw new Error("Method not implemented.");
    }
}`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllConflictingMembers(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { x: string; }
interface B { x: number; }
class C implements A, B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { x: string; }
interface B { x: number; }
class C implements A, B {
    x: string;
}`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllDuplicateIndexSignatures(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { [x: number]: number; [y: string]: number; }
interface B { [x: number]: number; [y: string]: number; }
class C implements A, B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { [x: number]: number; [y: string]: number; }
interface B { [x: number]: number; [y: string]: number; }
class C implements A, B {
    [x: number]: number;
    [y: string]: number;
}`,
	})
}
