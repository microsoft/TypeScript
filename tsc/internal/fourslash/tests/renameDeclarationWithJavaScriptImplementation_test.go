package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsutil"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestRenameDeclarationWithJavaScriptImplementation(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @module: nodenext
// @Filename: /listen-keys/index.d.ts
export function /*rename*/listenKeys(): void;
// @Filename: /listen-keys/index.js
export function listenKeys() {}
// @Filename: /index.d.ts
export { listenKeys } from "./listen-keys/index.js";
// @Filename: /index.js
export { listenKeys, listenKeys as otherListenKeys } from "./listen-keys/index.js";`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()

	f.VerifyRename(t, "rename", "renamedListenKeys", map[string]string{
		"/listen-keys/index.d.ts": "export function renamedListenKeys(): void;",
		"/listen-keys/index.js":   "export function listenKeys() {}",
		"/index.d.ts":             "export { renamedListenKeys as listenKeys } from \"./listen-keys/index.js\";",
		"/index.js":               `export { listenKeys, listenKeys as otherListenKeys } from "./listen-keys/index.js";`,
	})
}

func TestRenameDeclarationWithoutJavaScriptImplementation(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @module: nodenext
// @Filename: /model.d.ts
export function /*rename*/value(): void;
// @Filename: /index.js
export { value } from "./model.js";`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()

	f.VerifyRename(t, "rename", "renamedValue", map[string]string{
		"/model.d.ts": "export function renamedValue(): void;",
		"/index.js":   `export { renamedValue as value } from "./model.js";`,
	})
}

func TestRenameDeclarationWithJSXImplementation(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @jsx: preserve
// @module: nodenext
// @Filename: /model.d.ts
export function /*rename*/value(): number;
// @Filename: /model.jsx
export function value() { return 1; }
// @Filename: /index.js
export { value } from "./model.jsx";`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()

	f.VerifyRename(t, "rename", "renamedValue", map[string]string{
		"/model.d.ts": "export function renamedValue(): number;",
		"/model.jsx":  "export function value() { return 1; }",
		"/index.js":   `export { value } from "./model.jsx";`,
	})
}

func TestRenameDeclarationWithJavaScriptImplementationWithoutAliases(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @module: nodenext
// @Filename: /model.d.ts
export function /*rename*/value(): number;
// @Filename: /model.js
export function value() { return 1; }
// @Filename: /barrel.js
export { value } from "./model.js";
// @Filename: /consumer.ts
import { value } from "./barrel.js";
export const result = value();`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.Configure(t, lsutil.UserPreferences{ProvidePrefixAndSuffixTextForRename: core.TSFalse})

	f.VerifyRename(t, "rename", "renamedValue", map[string]string{
		"/model.d.ts": "export function renamedValue(): number;",
		"/barrel.js":  `export { value } from "./model.js";`,
		"/consumer.ts": `import { value } from "./barrel.js";
export const result = value();`,
	})
}

func TestRenameDeclarationWithJavaScriptImplementationThroughStarExport(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @allowJs: true
// @module: nodenext
// @Filename: /model.d.ts
export function /*rename*/value(): number;
// @Filename: /model.js
export function value() { return 1; }
// @Filename: /barrel.d.ts
export * from "./model.js";
// @Filename: /barrel.js
export * from "./model.js";
// @Filename: /index.d.ts
export { value } from "./barrel.js";
// @Filename: /index.js
export { value } from "./barrel.js";`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()

	f.VerifyRename(t, "rename", "renamedValue", map[string]string{
		"/model.d.ts": "export function renamedValue(): number;",
		"/barrel.js":  `export * from "./model.js";`,
		"/index.d.ts": `export { renamedValue as value } from "./barrel.js";`,
		"/index.js":   `export { value } from "./barrel.js";`,
	})
}
