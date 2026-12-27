package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestOrganizeImports_emptyNamedImports(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")

	const content = `import type {} from "a";
import {} from "b";
import type { Unused } from "c";`

	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()

	f.VerifyOrganizeImports(t,
		`import type { } from "a";
import { } from "b";
`,
		lsproto.CodeActionKindSourceOrganizeImportsTs,
		nil,
	)
}
