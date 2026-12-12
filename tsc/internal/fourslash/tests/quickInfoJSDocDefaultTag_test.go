package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestQuickInfoJSDocDefaultTag(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `interface Options {
  /**
   * The tag to look for
   * @default '<script>'
   */
  /*1*/tagName?: string;

  /**
   * How to retry failed requests
   * @default {
   *   retries: 3,
   *   delayMs: 1000,
   * }
   */
  /*2*/retry?: { retries: number; delayMs: number };

  /**
   * Already fenced
   * @default
   * ` + "```js" + `
   * { a: 1 }
   * ` + "```" + `
   */
  /*3*/fenced?: { a: number };

  /**
   * No value
   * @default
   */
  /*4*/empty?: string;
}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	f.VerifyBaselineHover(t)
}
