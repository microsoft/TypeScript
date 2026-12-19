package fourslash_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/fourslash"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
)

func TestQuickInfoOnAssertionAssignmentTarget(t *testing.T) {
	t.Parallel()
	defer testutil.RecoverAndFail(t, "Panic on fourslash test")
	const content = `function update(value: string | number) {
    if (typeof value === "number") {
        /*direct*/value += 1;
        (/*asWrite*/value as number) += 1;
        (<number>/*angleWrite*/value) += 1;
        (/*nonNullAsWrite*/value! as number) += 1;
        (<number>/*nonNullAngleWrite*/value!) += 1;
        (/*asNonNullWrite*/value as number)! += 1;
        return [
            /*asRead*/value as number,
            <number>/*angleRead*/value,
            /*nonNullAsRead*/value! as number,
            <number>/*nonNullAngleRead*/value!,
        ];
    }
}`
	f, done := fourslash.NewFourslash(t, nil /*capabilities*/, content)
	defer done()
	for _, marker := range []string{
		"direct", "asWrite", "angleWrite", "nonNullAsWrite", "nonNullAngleWrite", "asNonNullWrite",
		"asRead", "angleRead", "nonNullAsRead", "nonNullAngleRead",
	} {
		f.VerifyQuickInfoAt(t, marker, "(parameter) value: number", "")
	}
}
