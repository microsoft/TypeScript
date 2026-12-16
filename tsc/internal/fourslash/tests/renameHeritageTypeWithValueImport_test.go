package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestRenameHeritageTypeWithValueImport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @module: preserve
// @filename: /main.ts
import { value as /*value*/Key, Base as /*base*/Parent } from "./api";
export interface /*type*/Key extends Parent {}
export interface Derived extends Key {}
export class C implements Key { n = Key; }
export type T = Key;
// @filename: /api.ts
export const value = 1;
export interface Base { n: number }`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyNoErrors(t)
	f.VerifyBaselineRename(t, nil /*preferences*/, "type", "value", "base")
}

func TestRenameHeritageQualifierWithValueImport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @module: preserve
// @filename: /main.ts
import { bases as /*value*/NS } from "./api";
export namespace /*namespace*/NS { export interface Item { n: number } }
export class C extends NS.Base implements NS.Item {}
// @filename: /api.ts
export const bases = { Base: class { n = 1; } };`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyNoErrors(t)
	f.VerifyBaselineRename(t, nil /*preferences*/, "namespace", "value")
}
