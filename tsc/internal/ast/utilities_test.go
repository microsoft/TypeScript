package ast_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
)

func TestTryGetAmbientModuleNameFromSymbolName(t *testing.T) {
	t.Parallel()
	for _, tt := range []struct {
		s    string
		want string
		ok   bool
	}{
		{`"`, "", false},
		{`""`, "", true},
		{`"foo"`, "foo", true},
		{"foo", "", false},
		{ast.InternalSymbolNamePrefix + `"mod"pattern@123`, "mod", true},
		{ast.InternalSymbolNamePrefix + `"mod"`, "", false},
	} {
		got, ok := ast.TryGetAmbientModuleNameFromSymbolName(tt.s)
		if got != tt.want || ok != tt.ok {
			t.Errorf("TryGetAmbientModuleNameFromSymbolName(%q) = (%q, %v), want (%q, %v)", tt.s, got, ok, tt.want, tt.ok)
		}
	}
}
