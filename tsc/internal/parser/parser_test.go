package parser_test

import (
	"io/fs"
	"iter"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/testrunner"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/fixtures"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/parsetestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/osvfs"
	"gotest.tools/v3/assert"
)

func BenchmarkParse(b *testing.B) {
	for _, f := range fixtures.BenchFixtures {
		b.Run(f.Name(), func(b *testing.B) {
			f.SkipIfNotExist(b)

			fileName := tspath.ToRootedFilePath(f.Path(), "/")
			path := osvfs.FS().CaseSensitivity().PathKey(tspath.RootedPath(fileName))
			sourceText := f.ReadFile(b)
			scriptKind := core.GetScriptKindFromFileName(fileName)

			opts := ast.SourceFileParseOptions{
				FileName: fileName,
				PathKey:  path,
			}

			for b.Loop() {
				parser.ParseSourceFile(opts, sourceText, scriptKind)
			}
		})
	}
}

type parsableFile struct {
	path string
	name string
}

func allParsableFiles(tb testing.TB, root string) iter.Seq[parsableFile] {
	tb.Helper()
	return func(yield func(parsableFile) bool) {
		tb.Helper()
		err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
			if err != nil {
				return err
			}

			if d.IsDir() || tspath.TryGetExtensionFromPath(path) == "" {
				return nil
			}

			testName, err := filepath.Rel(root, path)
			if err != nil {
				return err
			}
			testName = filepath.ToSlash(testName)

			if !yield(parsableFile{path, testName}) {
				return filepath.SkipAll
			}
			return nil
		})
		assert.NilError(tb, err)
	}
}

func FuzzParser(f *testing.F) {
	var extensions collections.Set[string]
	for _, es := range tspath.AllSupportedExtensionsWithJson {
		for _, e := range es {
			extensions.Add(e)
		}
	}

	roots := []string{
		filepath.Join(repo.TestDataPath(), "fixtures"),
	}
	for _, root := range roots {
		for file := range allParsableFiles(f, root) {
			sourceText, err := os.ReadFile(file.path)
			assert.NilError(f, err)
			extension := tspath.TryGetExtensionFromPath(file.path)
			f.Add(extension, string(sourceText), false, false)
		}
	}

	testDirs := []string{
		filepath.Join(repo.TestDataPath(), "tests/cases/compiler"),
		filepath.Join(repo.TestDataPath(), "tests/cases/conformance"),
	}

	for _, testDir := range testDirs {
		if _, err := os.Stat(testDir); os.IsNotExist(err) {
			continue
		}

		for file := range allParsableFiles(f, testDir) {
			sourceText, err := os.ReadFile(file.path)
			assert.NilError(f, err)

			type testFile struct {
				content string
				name    string
			}

			testUnits, _, _, _, err := testrunner.ParseTestFilesAndSymlinks(
				string(sourceText),
				file.path,
				func(filename string, content string, fileOptions map[string]string) (testFile, error) {
					return testFile{content: content, name: filename}, nil
				},
			)
			assert.NilError(f, err)

			for _, unit := range testUnits {
				extension := tspath.TryGetExtensionFromPath(unit.name)
				if extension == "" {
					continue
				}
				f.Add(extension, unit.content, false, false)
			}
		}
	}

	f.Fuzz(func(t *testing.T, extension string, sourceText string, externalModuleIndicatorOptionsJSX bool, externalModuleIndicatorOptionsForce bool) {
		if !extensions.Has(extension) {
			t.Skip()
		}

		fileName := tspath.RootedFilePathFromNormalized("/index" + extension)
		path := tspath.PathKeyFromCanonical(fileName.AsString())

		opts := ast.SourceFileParseOptions{
			FileName: fileName,
			PathKey:  path,
			ExternalModuleIndicatorOptions: ast.ExternalModuleIndicatorOptions{
				JSX:   externalModuleIndicatorOptionsJSX,
				Force: externalModuleIndicatorOptionsForce,
			},
		}

		parser.ParseSourceFile(opts, sourceText, core.GetScriptKindFromFileName(fileName))
	})
}

func TestIncompleteDottedHeritageClauseElementKinds(t *testing.T) {
	t.Parallel()
	file := parser.ParseSourceFile(ast.SourceFileParseOptions{
		FileName: "/index.ts",
		PathKey:  "/index.ts",
	}, "interface I extends A. {}\nclass C implements B. {}", core.ScriptKindTS)

	interfaceDecl := file.Statements.Nodes[0].AsInterfaceDeclaration()
	assert.Equal(t, interfaceDecl.HeritageClauses.Nodes[0].AsHeritageClause().Types.Nodes[0].Kind, ast.KindExpressionWithTypeArguments)

	classDecl := file.Statements.Nodes[1].AsClassDeclaration()
	assert.Equal(t, classDecl.HeritageClauses.Nodes[0].AsHeritageClause().Types.Nodes[0].Kind, ast.KindExpressionWithTypeArguments)
}

func TestImportSpecifierJSDoc(t *testing.T) {
	t.Parallel()
	sourceText := `import { /** a */ a,
    /** b */ b } from "m"`
	tests := []struct {
		fileName   tspath.RootedFilePath
		pathKey    tspath.PathKey
		scriptKind core.ScriptKind
	}{
		{fileName: "/index.ts", pathKey: "/index.ts", scriptKind: core.ScriptKindTS},
		{fileName: "/index.js", pathKey: "/index.js", scriptKind: core.ScriptKindJS},
	}
	for _, test := range tests {
		t.Run(string(test.fileName), func(t *testing.T) {
			t.Parallel()
			opts := ast.SourceFileParseOptions{
				FileName: test.fileName,
				PathKey:  test.pathKey,
			}
			file := parser.ParseSourceFile(opts, sourceText, test.scriptKind)
			importDeclaration := file.Statements.Nodes[0]
			assert.Assert(t, ast.IsImportDeclaration(importDeclaration))
			assert.Equal(t, len(importDeclaration.JSDoc(file)), 0)

			specifiers := importDeclaration.AsImportDeclaration().ImportClause.AsImportClause().NamedBindings.AsNamedImports().Elements.Nodes
			assert.Equal(t, len(specifiers), 2)
			for i, expected := range []string{"a", "b"} {
				jsDocs := specifiers[i].JSDoc(file)
				assert.Equal(t, len(jsDocs), 1)
				assert.Equal(t, scanner.GetTextOfJSDocComment(jsDocs[0].AsJSDoc().Comment), expected)
			}
		})
	}
}

func TestJSDocTypeSourcePropagatesToConstructedReparse(t *testing.T) {
	t.Parallel()
	sourceText := `/**
 * @param {{
 *   value: string
 * }} options
 */
function foo(options) {}`
	opts := ast.SourceFileParseOptions{
		FileName: "/index.js",
		PathKey:  "/index.js",
	}

	file := parser.ParseSourceFile(opts, sourceText, core.ScriptKindJS)
	function := file.Statements.Nodes[0]
	assert.Assert(t, ast.IsFunctionDeclaration(function))
	assert.Equal(t, len(function.Parameters()), 1)

	typeNode := function.Parameters()[0].Type()
	assert.Assert(t, typeNode != nil)
	assert.Assert(t, typeNode.Flags&ast.NodeFlagsReparsed != 0)

	expected := strings.Join([]string{"{", "value: string", "}"}, core.NewLineKindLF.GetNewLineCharacter())
	assert.Equal(t, scanner.GetTextOfNode(typeNode), expected)
	assert.Equal(t, scanner.GetTokenPosOfNode(typeNode, file, false /*includeJSDoc*/), strings.Index(sourceText, "{{")+1)
}

func TestJSDocAugmentsHeritage(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name       string
		expression string
		tagName    string
		augments   bool
	}{
		{"identifier", "A", "A", true},
		{"dotted name", "ns.A", "ns.A", true},
		{"call", "A.extend()", "A", true},
		{"mixin", "mixin(A)", "A", true},
		{"element access", `ns["A"]`, "A", true},
		{"conditional", "(cond ? A : A)", "A", true},
		{"parenthesized name", "(A)", "A", true},
		{"null", "null", "A", false},
		{"mismatched identifier", "A", "Other", false},
		{"mismatched dotted name", "ns.A", "ns.Other", false},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			sourceText := "/** @extends {" + test.tagName + "<string>} */\nclass B extends " + test.expression + " {}"
			opts := ast.SourceFileParseOptions{
				FileName: "/index.js",
				PathKey:  "/index.js",
			}
			file := parser.ParseSourceFile(opts, sourceText, core.ScriptKindJS)
			parsetestutil.CheckDiagnostics(t, file)
			assert.Equal(t, len(file.Statements.Nodes), 1)
			classB := file.Statements.Nodes[0]
			assert.Assert(t, ast.IsClassDeclaration(classB))

			baseType := ast.GetClassExtendsHeritageElement(classB)
			assert.Assert(t, baseType != nil)
			assert.Equal(t, scanner.GetTextOfNode(baseType.Expression()), test.expression)

			jsDocs := classB.JSDoc(file)
			assert.Equal(t, len(jsDocs), 1)
			tags := jsDocs[0].AsJSDoc().Tags
			assert.Assert(t, tags != nil)
			assert.Equal(t, len(tags.Nodes), 1)
			tag := tags.Nodes[0]
			assert.Assert(t, ast.IsJSDocAugmentsTag(tag))
			sourceTypeArguments := tag.ClassName().TypeArguments()
			assert.Equal(t, len(sourceTypeArguments), 1)

			typeArguments := baseType.TypeArguments()
			if test.augments {
				assert.Equal(t, len(typeArguments), 1)
				typeArgument := typeArguments[0]
				assert.Equal(t, typeArgument.Kind, ast.KindStringKeyword)
				assert.Assert(t, typeArgument.Flags&ast.NodeFlagsReparsed != 0)
				assert.Equal(t, typeArgument.Parent, baseType)
				assert.Equal(t, scanner.GetTextOfNode(typeArgument), "string")
				assert.Equal(t, ast.GetReparsedNodeForNode(sourceTypeArguments[0]), typeArgument)
			} else {
				assert.Equal(t, len(typeArguments), 0)
				assert.Equal(t, ast.GetReparsedNodeForNode(sourceTypeArguments[0]), sourceTypeArguments[0])
			}
		})
	}
}

func TestCommonJSModuleIndicator(t *testing.T) {
	t.Parallel()
	tests := []struct {
		fileName tspath.RootedFilePath
		source   string
		expected bool
	}{
		{"/a.js", `const x = require("x");`, true},
		{"/a.js", `module.exports = {};`, true},
		{"/a.js", `exports.x = 1;`, true},
		{"/a.js", `module.exports.x = 1;`, true},
		{"/a.js", `Object.defineProperty(exports, "x", { value: 1 });`, true},
		{"/a.js", `function f() { exports.x = 1; }`, true},
		{"/a.js", `var x = 1; foo(x);`, false},
		{"/a.js", `/** @type {{ [require("x")]: number }} */ var x;`, true},
		{"/a.js", `/** @param {number} [x=require("x")] */ function f(x) {}`, false},
		{"/a.js", "/**\n * @type {{ [require('x')]: () => void }}\n * @type {() => void}\n */\nfunction f() {}", false},
		{"/a.js", "/**\n * @type {{ [require('x')]: number }}\n * @type {number}\n */\nthis.x = 1;", false},
		{"/a.js", "/**\n * @template {{ [require('x')]: number }} T\n * @typedef\n */\nfunction f() {}", false},
		{"/a.js", `exports.x = 1; export {};`, false},
		{"/a.js", `export const y = require("x");`, false},
		{"/a.js", `/** @satisfies {any} */ module.exports = exports;`, true},
		{"/a.js", "await / import.meta / 1;\nawait / require('x') / 1;", false},
		{"/a.js", `await / 1 ; export {}; / ; require('x');`, true},
		{"/a.cjs", `exports.x = 1;`, true},
		{"/a.cjs", `await / 1 ; export {}; / ; require('x');`, true},
		{"/a.mjs", `await /require("x")/;`, false},
		{"/a.ts", `exports.x = 1; const y = require("x");`, false},
	}
	for _, test := range tests {
		t.Run(test.fileName.AsString()+" "+test.source, func(t *testing.T) {
			t.Parallel()
			opts := ast.SourceFileParseOptions{FileName: test.fileName, PathKey: tspath.CaseSensitive.PathKey(test.fileName.AsPath())}
			opts.ExternalModuleIndicatorOptions.Force = test.fileName.ExtensionIsOneOf([]string{tspath.ExtensionCjs, tspath.ExtensionMjs})
			file := parser.ParseSourceFile(opts, test.source, core.GetScriptKindFromFileName(test.fileName))
			assert.Equal(t, file.CommonJSModuleIndicator != nil, test.expected)
		})
	}
}
