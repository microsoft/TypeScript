package fourslash_test

import (
	"fmt"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestCodeFixMissingTypeAnnotationTypeOnlyImport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")

	for _, tc := range []struct {
		name        string
		verbatim    bool
		declaration string
		imports     string
		expected    string
	}{
		{"interface", true, "interface Hidden { x: number }", `import { make } from "./lib";`, `import { make, type Hidden } from "./lib";`},
		{"type alias", true, "type Hidden = { x: number }", `import { make } from "./lib";`, `import { make, type Hidden } from "./lib";`},
		{"class", true, "class Hidden { x = 1 }", `import { make } from "./lib";`, `import { make, Hidden } from "./lib";`},
		{"without verbatim", false, "interface Hidden { x: number }", `import { make } from "./lib";`, `import { make, Hidden } from "./lib";`},
		{"type-only clause", true, "interface Hidden { x: number }", "import type { Other } from \"./lib\";\nimport { make } from \"./lib\";", "import type { Other, Hidden } from \"./lib\";\nimport { make } from \"./lib\";"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			content := fmt.Sprintf(`// @isolatedDeclarations: true
// @declaration: true
// @verbatimModuleSyntax: %t
// @module: esnext
// @Filename: /lib.ts
export %s
export interface Other {}
export declare function make(): Hidden;
// @Filename: /main.ts
%s
export function f() { return make(); }`, tc.verbatim, tc.declaration, tc.imports)
			f, done := fourslash.NewFourslash(t, nil, content)
			defer done()
			f.GoToFile(t, "/main.ts")
			f.VerifyCodeFix(t, fourslash.VerifyCodeFixOptions{
				Description:    "Add return type 'Hidden'",
				NewFileContent: tc.expected + "\nexport function f(): Hidden { return make(); }",
				ApplyChanges:   true,
			})
			f.VerifyNoErrors(t)
		})
	}
}

func TestCodeFixAllMissingTypeAnnotationTypeOnlyImport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @isolatedDeclarations: true
// @declaration: true
// @verbatimModuleSyntax: true
// @module: esnext
// @Filename: /lib.ts
export interface Hidden { x: number }
export declare function make(): Hidden;
// @Filename: /main.ts
import { make } from "./lib";
export function f() { return make(); }
export function g() { return Math.random(); }`
	f, done := fourslash.NewFourslash(t, nil, content)
	defer done()
	f.GoToFile(t, "/main.ts")
	f.VerifyCodeFixAll(t, fourslash.VerifyCodeFixAllOptions{
		FixID: "fixMissingTypeAnnotationOnExports",
		NewFileContent: `import { make, type Hidden } from "./lib";
export function f(): Hidden { return make(); }
export function g(): number { return Math.random(); }`,
	})
	f.VerifyNoErrors(t)
}
