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

func TestCodeFixClassImplementInterfaceFixAllAmbientOverloads(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { run(x: string): string; }
interface B { run(x: number): number; }
declare class C implements A, B {}
const text: string = new C().run("text");
const value: number = new C().run(42);`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { run(x: string): string; }
interface B { run(x: number): number; }
declare class C implements A, B {
    run(x: string): string;
    run(x: number): number;
}
const text: string = new C().run("text");
const value: number = new C().run(42);`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllConcreteOverloads(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { run(x: string): string; }
interface B { run(x: number): number; }
class C implements A, B {}
const text: string = new C().run("text");
const value: number = new C().run(42);`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { run(x: string): string; }
interface B { run(x: number): number; }
class C implements A, B {
    run(x: string): string;
    run(x: number): number;
    run(x: unknown): string | number {
        throw new Error("Method not implemented.");
    }
}
const text: string = new C().run("text");
const value: number = new C().run(42);`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllOverlappingOverloads(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { run(x: string): string; run(x: number): number; }
interface B { run(x: string): string; run(x: boolean): boolean; }
class C implements A, B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { run(x: string): string; run(x: number): number; }
interface B { run(x: string): string; run(x: boolean): boolean; }
class C implements A, B {
    run(x: string): string;
    run(x: number): number;
    run(x: boolean): boolean;
    run(x: unknown): string | number | boolean {
        throw new Error("Method not implemented.");
    }
}`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllGenericOverloads(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { run<T>(x: T): T; }
interface B { run(x: number): number; }
class C implements A, B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { run<T>(x: T): T; }
interface B { run(x: number): number; }
class C implements A, B {
    run<T>(x: T): T;
    run(x: number): number;
    run(x: unknown): unknown {
        throw new Error("Method not implemented.");
    }
}`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllOptionalOverloads(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { run?(x: string): void; }
interface B { run(x: number): void; }
class C implements A, B {}
class D implements B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { run?(x: string): void; }
interface B { run(x: number): void; }
class C implements A, B {
    run(x: string): void;
    run(x: number): void;
    run(x: unknown): void {
        throw new Error("Method not implemented.");
    }
}
class D implements B {
    run(x: number): void {
        throw new Error("Method not implemented.");
    }
}`,
	})
}

func TestCodeFixClassImplementInterfaceFixAllRestOverloads(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface A { run(x: string, ...rest: number[]): void; }
interface B { run(x: number, y: boolean): string; }
class C implements A, B {}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixClassIncorrectlyImplementsInterface",
		NewFileContent: `interface A { run(x: string, ...rest: number[]): void; }
interface B { run(x: number, y: boolean): string; }
class C implements A, B {
    run(x: string, ...rest: number[]): void;
    run(x: number, y: boolean): string;
    run(x: unknown, y?: unknown, ...rest: unknown[]): void | string {
        throw new Error("Method not implemented.");
    }
}`,
	})
}
