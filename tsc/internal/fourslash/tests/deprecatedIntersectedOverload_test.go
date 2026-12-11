package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestDeprecatedIntersectedOverload(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `// @strict: true
interface Picker {
    unrelated: string;
    pick(value: "new"): number;
    /** @deprecated */
    pick(value: "old"): string;
    /** @deprecated */
    allOld(value: "a"): number;
    /** @deprecated */
    allOld(value: "b"): string;
    /** @deprecated */
    legacy: () => number;
    /** @deprecated */
    get legacyGetter(): () => number;
}
declare const picker: Picker & Omit<Picker, "unrelated">;

picker.pick("new");
picker["pick"]("new");
const uncalled = picker.pick;
picker.[|pick|]("old");
picker.[|allOld|]("a");
const uncalledAllOld = picker.[|allOld|];
picker.[|legacy|]();
picker.[|legacyGetter|]();

class GetterA {
    /** @deprecated */
    get fn(): () => number { return () => 1; }
}
class GetterB {
    /** @deprecated */
    get fn(): () => number { return () => 2; }
}
declare const unionGetter: GetterA | GetterB;
unionGetter.[|fn|]();
`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()

	f.VerifySuggestionDiagnostics(t, []*lsproto.Diagnostic{
		{
			Code:    &lsproto.IntegerOrString{Integer: new(int32(6387))},
			Message: lsproto.StringOrMarkupContent{String: new("The signature '(value: \"old\"): string' of 'picker.pick' is deprecated.")},
			Tags:    &[]lsproto.DiagnosticTag{lsproto.DiagnosticTagDeprecated},
			Range:   f.Ranges()[0].LSRange,
		},
		{
			Code:    &lsproto.IntegerOrString{Integer: new(int32(6387))},
			Message: lsproto.StringOrMarkupContent{String: new("The signature '(value: \"a\"): number' of 'picker.allOld' is deprecated.")},
			Tags:    &[]lsproto.DiagnosticTag{lsproto.DiagnosticTagDeprecated},
			Range:   f.Ranges()[1].LSRange,
		},
		{
			Code:    &lsproto.IntegerOrString{Integer: new(int32(6385))},
			Message: lsproto.StringOrMarkupContent{String: new("'allOld' is deprecated.")},
			Tags:    &[]lsproto.DiagnosticTag{lsproto.DiagnosticTagDeprecated},
			Range:   f.Ranges()[2].LSRange,
		},
		{
			Code:    &lsproto.IntegerOrString{Integer: new(int32(6385))},
			Message: lsproto.StringOrMarkupContent{String: new("'legacy' is deprecated.")},
			Tags:    &[]lsproto.DiagnosticTag{lsproto.DiagnosticTagDeprecated},
			Range:   f.Ranges()[3].LSRange,
		},
		{
			Code:    &lsproto.IntegerOrString{Integer: new(int32(6385))},
			Message: lsproto.StringOrMarkupContent{String: new("'legacyGetter' is deprecated.")},
			Tags:    &[]lsproto.DiagnosticTag{lsproto.DiagnosticTagDeprecated},
			Range:   f.Ranges()[4].LSRange,
		},
		{
			Code:    &lsproto.IntegerOrString{Integer: new(int32(6385))},
			Message: lsproto.StringOrMarkupContent{String: new("'fn' is deprecated.")},
			Tags:    &[]lsproto.DiagnosticTag{lsproto.DiagnosticTagDeprecated},
			Range:   f.Ranges()[5].LSRange,
		},
	})
}
