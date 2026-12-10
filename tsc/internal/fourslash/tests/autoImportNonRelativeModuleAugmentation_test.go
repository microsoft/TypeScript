package fourslash_test

import (
	"slices"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestAutoImportNonRelativeModuleAugmentation(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @filename: /tsconfig.json
{ "compilerOptions": { "module": "preserve", "strict": true, "noLib": true, "paths": { "lib": ["./lib.ts"], "other": ["./other.ts"] } } }
// @filename: /lib.ts
export interface Options { a: string; }
// @filename: /augment.ts
export {};
declare module "lib" {
    interface Options { b: string; }
}
// @filename: /other.ts
export interface Options { c: string; }
// @filename: /main.ts
let options: Option/**/
`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.GoToMarker(t, "")
	completions := f.GetCompletions(t, nil /*userPreferences*/)
	if completions == nil {
		t.Fatal("Expected completions for Options")
	}
	var sources []string
	for _, item := range completions.Items {
		if item.Label == "Options" && item.Data != nil && item.Data.AutoImport != nil {
			sources = append(sources, item.Data.AutoImport.ModuleSpecifier)
		}
	}
	slices.Sort(sources)
	if !slices.Equal(sources, []string{"lib", "other"}) {
		t.Fatalf("Expected one Options auto-import from each module, got %v", sources)
	}
}

func TestAutoImportShadowedByAmbientModule(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @filename: /tsconfig.json
{ "compilerOptions": { "module": "preserve", "strict": true, "noLib": true, "paths": { "lib": ["./lib.ts"] } } }
// @filename: /lib.ts
export interface OptionsFromFile { a: string; }
// @filename: /ambient.d.ts
declare module "lib" {
    export interface OptionsFromAmbient { b: string; }
}
// @filename: /main.ts
let options: Option/**/
`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.GoToMarker(t, "")
	completions := f.GetCompletions(t, nil /*userPreferences*/)
	if completions == nil {
		t.Fatal("Expected completions for Options")
	}
	var imports []string
	for _, item := range completions.Items {
		if item.Data != nil && item.Data.AutoImport != nil {
			imports = append(imports, item.Label+" from "+item.Data.AutoImport.ModuleSpecifier)
		}
	}
	slices.Sort(imports)
	if !slices.Equal(imports, []string{"OptionsFromAmbient from lib", "OptionsFromFile from ./lib"}) {
		t.Fatalf("Unexpected auto-imports: %v", imports)
	}
}
