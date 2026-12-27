package checker_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func TestMissingSemicolonHintAfterUnicodeLineBreak(t *testing.T) {
	t.Parallel()

	fs := vfstest.FromMap(map[string]string{
		"/foo.ts":        "const a = (x: number) => x\u2028(1)\nconst b = (x: number) => x\u2029(1)\n",
		"/tsconfig.json": `{"compilerOptions": {}, "files": ["foo.ts"]}`,
	}, tspath.CaseInsensitive)
	fs = bundled.WrapFS(fs)

	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(errors), 0)

	p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{Config: parsed, Host: host})
	assert.NilError(t, err)
	p.BindSourceFiles()

	diags := p.GetSemanticDiagnostics(t.Context(), p.GetSourceFile("/foo.ts"))
	assert.Equal(t, len(diags), 2)
	for _, diag := range diags {
		related := diag.RelatedInformation()
		assert.Equal(t, len(related), 1)
		assert.Equal(t, related[0].Code(), diagnostics.Are_you_missing_a_semicolon.Code())
	}
}
