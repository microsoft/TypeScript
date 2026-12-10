package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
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
