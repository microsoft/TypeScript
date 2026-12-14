package format_test

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/format"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"gotest.tools/v3/assert"
)

func TestGetContainingList_NamedImports(t *testing.T) {
	t.Parallel()

	text := `import type {
    AAA,
    BBB,
} from "./bar";`

	sourceFile := parser.ParseSourceFile(ast.SourceFileParseOptions{
		FileName: "/test.ts",
		PathKey:  "/test.ts",
	}, text, core.ScriptKindTS)

	// Find ImportSpecifier nodes (AAA and BBB)
	var importSpecifiers []*ast.Node
	forEachDescendantOfKind(sourceFile.AsNode(), ast.KindImportSpecifier, func(node *ast.Node) {
		importSpecifiers = append(importSpecifiers, node)
	})

	assert.Assert(t, len(importSpecifiers) == 2, "Expected 2 import specifiers, got %d", len(importSpecifiers))

	// Test GetContainingList for each import specifier
	for _, specifier := range importSpecifiers {
		list := format.GetContainingList(specifier, sourceFile)
		assert.Assert(t, list != nil, "GetContainingList should return non-nil for import specifier")
		assert.Assert(t, len(list.Nodes) == 2, "Expected list with 2 elements, got %d", len(list.Nodes))
	}
}

func TestGetContainingList_FunctionType(t *testing.T) {
	t.Parallel()

	sourceFile := parser.ParseSourceFile(ast.SourceFileParseOptions{
		FileName: "/test.ts",
		PathKey:  "/test.ts",
	}, "type F = <T, U>(x: U) => void;", core.ScriptKindTS)

	functionType := sourceFile.Statements.Nodes[0].AsTypeAliasDeclaration().Type.AsFunctionTypeNode()
	typeParameters := functionType.TypeParameters
	parameters := functionType.Parameters

	assert.Equal(t, format.GetContainingList(typeParameters.Nodes[0], sourceFile), typeParameters)
	assert.Equal(t, format.GetContainingList(parameters.Nodes[0], sourceFile), parameters)
}

func forEachDescendantOfKind(node *ast.Node, kind ast.Kind, action func(*ast.Node)) {
	node.ForEachChild(func(child *ast.Node) bool {
		if child.Kind == kind {
			action(child)
		}
		forEachDescendantOfKind(child, kind, action)
		return false
	})
}
