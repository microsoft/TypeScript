package change_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/ls/change"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsconv"
	"github.com/microsoft/TypeScript/tsc/internal/ls/lsutil"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/spanmap"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

func TestDeleteSameLineStatements(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		text   string
		picks  func(sf *ast.SourceFile) []*ast.Node
		expect string
	}{
		{
			name: "variable declaration and assignment",
			text: "let count = 1; count = 2;",
			picks: func(sf *ast.SourceFile) []*ast.Node {
				declaration := sf.Statements.Nodes[0].AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes[0]
				return []*ast.Node{declaration, sf.Statements.Nodes[1]}
			},
			expect: "",
		},
		{
			name:   "function declarations",
			text:   "function a() {} function b() {}",
			picks:  func(sf *ast.SourceFile) []*ast.Node { return sf.Statements.Nodes },
			expect: " ",
		},
		{
			name:   "import declarations",
			text:   `import { a } from "./a"; import { b } from "./b";`,
			picks:  func(sf *ast.SourceFile) []*ast.Node { return sf.Statements.Nodes },
			expect: " ",
		},
		{
			name:   "first of two statements keeps the second",
			text:   "let count = 1; count = 2;",
			picks:  func(sf *ast.SourceFile) []*ast.Node { return sf.Statements.Nodes[:1] },
			expect: " count = 2;",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			assert.Equal(t, applyDeletes(t, tt.text, tt.picks), tt.expect)
		})
	}
}

func TestDeleteBareArrowParameter(t *testing.T) {
	t.Parallel()

	pickParameter := func(sf *ast.SourceFile) []*ast.Node {
		arrow := sf.Statements.Nodes[0].AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes[0].AsVariableDeclaration().Initializer
		return []*ast.Node{arrow.AsArrowFunction().Parameters.Nodes[0]}
	}
	assert.Equal(t,
		applyDeletes(t, "const double = value => value * 2;", pickParameter),
		"const double = () => value * 2;",
	)
}

func applyDeletes(t *testing.T, text string, pick func(*ast.SourceFile) []*ast.Node) string {
	t.Helper()

	const fileName = "/test.ts"
	sourceFile := parser.ParseSourceFile(ast.SourceFileParseOptions{
		FileName: fileName,
		PathKey:  fileName,
	}, text, core.ScriptKindTS)

	lineMap := lsconv.ComputeLSPLineStarts(text)
	converters := lsconv.NewConverters(lsproto.PositionEncodingKindUTF16, func(_ tspath.RootedFilePath) *lsconv.LSPLineMap {
		return lineMap
	})
	tracker := change.NewTracker(t.Context(), &core.CompilerOptions{}, lsutil.GetDefaultFormatCodeSettings(), converters)
	for _, node := range pick(sourceFile) {
		tracker.Delete(sourceFile, node)
	}

	changes, unmappable := tracker.GetChanges()
	assert.Equal(t, len(unmappable), 0)

	edits := changes[tspath.RootedFilePath(fileName)]
	textChanges := make([]core.TextChange, 0, len(edits))
	for _, edit := range edits {
		spans := converters.FromLSPRangeForSourceFile(sourceFile, edit.Range, spanmap.FeatureAll)
		assert.Equal(t, len(spans), 1)
		textChanges = append(textChanges, core.TextChange{TextRange: spans[0].Span, NewText: edit.NewText})
	}
	return core.ApplyBulkEdits(text, textChanges)
}
