package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCodeFixMissingTypeAnnotationOnExports_typeOnlyReexport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @isolatedDeclarations: true
// @declaration: true
// @verbatimModuleSyntax: true
// @module: esnext
// @moduleResolution: bundler
// @Filename: /hidden.ts
export interface Hidden { x: number; }
// @Filename: /lib.ts
export type { Hidden } from "./hidden";
export function make(): import("./hidden").Hidden { return { x: 1 }; }
// @Filename: /main.ts
import { make } from "./lib";
export function f() { return make(); }`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.GoToFile(t, "/main.ts")
	f.VerifyCodeFix(t, fourslash.VerifyCodeFixOptions{
		Description: "Add return type 'Hidden'",
		NewFileContent: `import { make, type Hidden } from "./lib";
export function f(): Hidden { return make(); }`,
		Index: 0,
	})
}

func TestCodeFixMissingTypeAnnotationOnExports_renamedExport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @isolatedDeclarations: true
// @declaration: true
// @verbatimModuleSyntax: true
// @Filename: /person-code.ts
interface Internal { x: string; }
export { Internal as Person };
export function getPerson(): Internal { return { x: "" }; }
// @Filename: /code.ts
import { getPerson } from "./person-code";
export function f() { return getPerson(); }`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.GoToFile(t, "/code.ts")
	f.VerifyCodeFix(t, fourslash.VerifyCodeFixOptions{
		Description: "Add return type 'Person'",
		NewFileContent: `import { getPerson, type Person } from "./person-code";
export function f(): Person { return getPerson(); }`,
		Index: 0,
	})
}
