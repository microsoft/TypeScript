package checker_test

import (
	"fmt"
	"path/filepath"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/checker"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/osvfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func TestGetSymbolAtLocation(t *testing.T) {
	t.Parallel()

	content := `interface Foo {
  bar: string;
}
declare const foo: Foo;
foo.bar;`
	fs := vfstest.FromMap(map[string]string{
		"/foo.ts": content,
		"/tsconfig.json": `
				{
					"compilerOptions": {},
					"files": ["foo.ts"]
				}
			`,
	}, tspath.CaseInsensitive /*caseSensitivity*/)
	fs = bundled.WrapFS(fs)

	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(errors), 0, "Expected no errors in parsed command line")

	p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{
		Config: parsed,
		Host:   host,
	})
	assert.NilError(t, err)
	p.BindSourceFiles()
	c, done := p.GetTypeChecker(t.Context())
	defer done()
	file := p.GetSourceFile("/foo.ts")
	interfaceId := file.Statements.Nodes[0].Name()
	varId := file.Statements.Nodes[1].AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes[0].Name()
	propAccess := file.Statements.Nodes[2].Expression()
	nodes := []*ast.Node{interfaceId, varId, propAccess}
	for _, node := range nodes {
		symbol := c.GetSymbolAtLocation(node)
		if symbol == nil {
			t.Fatalf("Expected symbol to be non-nil")
		}
	}
}

func TestGetTypeAtLocationOfTypeOnlyImportClause(t *testing.T) {
	t.Parallel()

	fs := vfstest.FromMap(map[string]string{
		"/types.ts": `export type U = number;
export default interface D { x: number }`,
		"/main.ts": `import type { U } from "./types";
import type * as types from "./types";
import { U as V } from "./types";
import type D from "./types";
export const u: U = 1;
export const v: V = 1;
export type W = types.U;
export type E = D;`,
		"/tsconfig.json": `
				{
					"compilerOptions": {},
					"files": ["types.ts", "main.ts"]
				}
			`,
	}, tspath.CaseInsensitive)
	fs = bundled.WrapFS(fs)

	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)

	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(errors), 0, "Expected no errors in parsed command line")

	p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{
		Config: parsed,
		Host:   host,
	})
	assert.NilError(t, err)
	p.BindSourceFiles()
	c, done := p.GetTypeChecker(t.Context())
	defer done()
	file := p.GetSourceFile("/main.ts")
	importClauseAt := func(index int) *ast.Node {
		return file.Statements.Nodes[index].AsImportDeclaration().ImportClause
	}
	// An import clause without a default binding has no symbol of its own. A type-only one
	// should get the same type as the equivalent regular import instead of crashing.
	regular := c.GetTypeAtLocation(importClauseAt(2))
	for _, index := range []int{0, 1} {
		typ := c.GetTypeAtLocation(importClauseAt(index))
		if typ == nil {
			t.Fatalf("Expected type of import clause %d to be non-nil", index)
		}
		assert.Equal(t, typ, regular)
	}

	defaultClause := c.GetTypeAtLocation(importClauseAt(3))
	defaultReference := c.GetTypeAtLocation(file.Statements.Nodes[7].AsTypeAliasDeclaration().Type)
	assert.Equal(t, defaultClause, defaultReference)
}

func TestGetTypeAtLocationOfTypeReferenceName(t *testing.T) {
	t.Parallel()

	fs := vfstest.FromMap(map[string]string{
		"/foo.ts": `interface Foo { a: number }
declare namespace NS { interface Bar { b: string } }
export declare let x: Foo;
export declare let y: NS.Bar;
export declare class C implements NS.Bar { b: string }`,
		"/tsconfig.json": `
				{
					"compilerOptions": { "strict": true, "noEmit": true },
					"files": ["foo.ts"]
				}
			`,
	}, tspath.CaseInsensitive)
	fs = bundled.WrapFS(fs)

	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(errors), 0, "Expected no errors in parsed command line")

	p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{
		Config: parsed,
		Host:   host,
	})
	assert.NilError(t, err)
	p.BindSourceFiles()
	c, done := p.GetTypeChecker(t.Context())
	defer done()
	file := p.GetSourceFile("/foo.ts")
	variableTypeAt := func(index int) *ast.Node {
		return file.Statements.Nodes[index].AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes[0].Type()
	}

	fooReference := variableTypeAt(2)
	fooType := c.GetTypeAtLocation(fooReference)
	assert.Equal(t, c.TypeToString(fooType), "Foo")

	barReference := variableTypeAt(3)
	barType := c.GetTypeAtLocation(barReference)
	assert.Assert(t, !checker.IsTypeAny(barType))

	implementsName := ast.GetHeritageClauseElementName(ast.GetImplementsHeritageClauseElements(file.Statements.Nodes[4])[0])

	// Names within a type reference should get the declared type of the referenced symbol.
	cases := []struct {
		node     *ast.Node
		expected *checker.Type
	}{
		{fooReference.AsTypeReferenceNode().TypeName, fooType},
		{barReference.AsTypeReferenceNode().TypeName, barType},
		{barReference.AsTypeReferenceNode().TypeName.AsQualifiedName().Right, barType},
		{implementsName, barType},
		{implementsName.AsQualifiedName().Right, barType},
	}
	for _, tc := range cases {
		assert.Equal(t, c.GetTypeAtLocation(tc.node), tc.expected, "Unexpected type for %q", scanner.GetTextOfNode(tc.node))
	}
}

func BenchmarkNewChecker(b *testing.B) {
	fs := bundled.WrapFS(osvfs.FS())
	rootPath := tspath.RootedDirectoryPathFromAbsolute(filepath.Join(repo.TestDataPath(), "fixtures/compiler"))
	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile(rootPath.ResolveFile("tsconfig.json"), &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(b, len(errors), 0, "Expected no errors in parsed command line")
	program, err := compiler.NewProgram(b.Context(), compiler.ProgramOptions{
		Config: parsed,
		Host:   host,
	})
	assert.NilError(b, err)

	b.ReportAllocs()
	for b.Loop() {
		checker.NewChecker(program, nil)
	}
}

func BenchmarkCheck(b *testing.B) {
	fs := bundled.WrapFS(osvfs.FS())
	rootPath := tspath.RootedDirectoryPathFromAbsolute(filepath.Join(repo.TestDataPath(), "fixtures/compiler"))
	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile(rootPath.ResolveFile("tsconfig.json"), &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(b, len(errors), 0, "Expected no errors in parsed command line")
	program, err := compiler.NewProgram(b.Context(), compiler.ProgramOptions{
		Config: parsed,
		Host:   host,
	})
	assert.NilError(b, err)
	program.BindSourceFiles()
	ctx := b.Context()

	b.ReportAllocs()
	for b.Loop() {
		c, _ := checker.NewChecker(program, nil)
		for _, file := range program.GetSourceFiles() {
			c.GetDiagnostics(ctx, file)
		}
		c.GetGlobalDiagnostics()
	}
}

func BenchmarkCheckFreshProgram(b *testing.B) {
	fs := bundled.WrapFS(osvfs.FS())
	rootPath := tspath.RootedDirectoryPathFromAbsolute(filepath.Join(repo.TestDataPath(), "fixtures/compiler"))
	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile(rootPath.ResolveFile("tsconfig.json"), &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(b, len(errors), 0, "Expected no errors in parsed command line")
	ctx := b.Context()

	b.ReportAllocs()
	for b.Loop() {
		program, err := compiler.NewProgram(ctx, compiler.ProgramOptions{Config: parsed, Host: host})
		assert.NilError(b, err)
		program.BindSourceFiles()
		c, _ := checker.NewChecker(program, nil)
		for _, file := range program.GetSourceFiles() {
			assert.Equal(b, len(c.GetDiagnostics(ctx, file)), 0)
		}
		assert.Equal(b, len(c.GetGlobalDiagnostics()), 0)
	}
}

func TestTypeAllocationAcrossCheckerGrowth(t *testing.T) {
	t.Parallel()
	var content strings.Builder
	content.WriteString(`interface Box<T> { value: T }
export type Initial = Box<"first">;
`)
	for i := range 1024 {
		fmt.Fprintf(&content, "export type T%d = Box<\"value%d\">;\n", i, i)
	}
	fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
		"/foo.ts": content.String(),
	}, tspath.CaseSensitive))
	opts := &core.CompilerOptions{NoLib: core.TSTrue}
	program, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{
		Config: tsoptions.NewParsedCommandLine(opts, []tspath.RootedFilePath{"/foo.ts"}, nil, "/", fs.CaseSensitivity()),
		Host:   compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil),
	})
	assert.NilError(t, err)
	program.BindSourceFiles()
	c, done := program.GetTypeChecker(t.Context())
	defer done()
	file := program.GetSourceFile("/foo.ts")
	initial := c.GetTypeAtLocation(file.Statements.Nodes[1].AsTypeAliasDeclaration().Type)
	for i := range 1024 {
		node := file.Statements.Nodes[i+2].AsTypeAliasDeclaration().Type
		typ := c.GetTypeAtLocation(node)
		assert.Equal(t, c.TypeToString(typ), fmt.Sprintf("T%d", i))
	}
	assert.Equal(t, c.GetTypeAtLocation(file.Statements.Nodes[1].AsTypeAliasDeclaration().Type), initial)
	assert.Equal(t, c.TypeToString(initial), "Initial")
	assert.Equal(t, len(c.GetDiagnostics(t.Context(), file)), 0)
}

func TestSelfReferentialVariableTypeNotPoisonedByCircularity(t *testing.T) {
	t.Parallel()
	content := "declare class A { constructor(x: unknown) }\n" +
		"export const obj = { a: new A(obj.c), c: 1 };\n"
	fs := vfstest.FromMap(map[string]string{
		"/a.ts":          content,
		"/tsconfig.json": `{"compilerOptions": {"strict": true, "noCheck": true}, "files": ["a.ts"]}`,
	}, tspath.CaseInsensitive)
	fs = bundled.WrapFS(fs)
	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(errors), 0, "Expected no errors in parsed command line")
	p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{Config: parsed, Host: host})
	assert.NilError(t, err)
	p.BindSourceFiles()
	c, done := p.GetTypeChecker(t.Context())
	defer done()
	file := p.GetSourceFile("/a.ts")
	objDecl := file.Statements.Nodes[1].AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes[0]
	// Query the self-reference inside the initializer first: resolving it
	// re-enters resolution of `obj` and reports circularity. That must not
	// poison the cached type of `obj` itself.
	init := objDecl.Initializer().AsObjectLiteralExpression()
	newExpr := init.Properties.Nodes[0].AsPropertyAssignment().Initializer.AsNewExpression()
	arg := newExpr.Arguments.Nodes[0].AsPropertyAccessExpression()
	_ = c.GetTypeAtLocation(arg.Expression.AsNode())
	assert.Equal(t, c.TypeToString(c.GetTypeAtLocation(objDecl.Name())), "{ a: A; c: number; }")
}

// Two-file variant of #66112: querying the self-reference inside the
// initializer must not poison declaration emit for the imported binding
// in noCheck builds (incremental and non-incremental alike).
func TestSelfReferentialVariableDeclarationEmitNotPoisoned(t *testing.T) {
	t.Parallel()
	for _, incremental := range []bool{false, true} {
		name := "non-incremental noCheck"
		if incremental {
			name = "incremental noCheck"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			bContent := "declare class A { constructor(x: unknown) }\n" +
				"export const box = { a: new A(box.c), c: 1 };\n"
			aContent := "import { box } from \"./b.js\";\nexport const again = box;\n"
			makeFS := func(extra map[string]string) vfs.FS {
				files := map[string]string{
					"/a.ts": aContent,
					"/b.ts": bContent,
					"/tsconfig.json": fmt.Sprintf(`{
						"compilerOptions": {
							"strict": true,
							"noCheck": true,
							"declaration": true,
							"incremental": %t,
							"module": "commonjs",
							"target": "es2020"
						},
						"files": ["a.ts", "b.ts"]
					}`, incremental),
				}
				for path, text := range extra {
					files[path] = text
				}
				return bundled.WrapFS(vfstest.FromMap(files, tspath.CaseInsensitive))
			}
			run := func(fs vfs.FS) map[string]string {
				host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
				parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
				assert.Equal(t, len(errors), 0, "Expected no errors in parsed command line")
				p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{Config: parsed, Host: host})
				assert.NilError(t, err)
				p.BindSourceFiles()
				c, done := p.GetTypeChecker(t.Context())
				defer done()
				// Query the self-reference inside the initializer first.
				bFile := p.GetSourceFile("/b.ts")
				boxDecl := bFile.Statements.Nodes[1].AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes[0]
				init := boxDecl.Initializer().AsObjectLiteralExpression()
				arg := init.Properties.Nodes[0].AsPropertyAssignment().Initializer.AsNewExpression().Arguments.Nodes[0].AsPropertyAccessExpression()
				_ = c.GetTypeAtLocation(arg.Expression.AsNode())
				outputs := map[string]string{}
				result := p.Emit(t.Context(), compiler.EmitOptions{
					WriteFile: func(fileName tspath.RootedFilePath, text string, data *compiler.WriteFileData) error {
						outputs[fileName.AsString()] = text
						return nil
					},
				})
				assert.Assert(t, result != nil)
				return outputs
			}
			outputs := run(makeFS(nil))
			if incremental {
				outputs = run(makeFS(outputs))
			}
			bDecl, ok := outputs["/b.d.ts"]
			assert.Assert(t, ok, "expected /b.d.ts in emit outputs, got %v", outputs)
			assert.Assert(t, strings.Contains(bDecl, "box: {"), "expected structured type for box in declaration output, got: %s", bDecl)
			assert.Assert(t, !strings.Contains(bDecl, "box: any"), "box declaration must not collapse to any, got: %s", bDecl)
		})
	}
}
