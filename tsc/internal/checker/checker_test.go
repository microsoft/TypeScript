package checker_test

import (
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/checker"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/tracing"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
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

func TestTraceRelationOverflowDepth(t *testing.T) {
	t.Parallel()

	fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
		"/a.ts": `type Digits = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7";
type T1 = ` + "`${Digits}${Digits}${Digits}${Digits}`" + ` | undefined;
type T2 = { a: string } | { b: number };
declare let x: { p: T1 | null };
declare let y: { p: T1 & T2 };
x = y;`,
		"/tsconfig.json": `{ "compilerOptions": { "strict": true }, "files": ["a.ts"] }`,
	}, tspath.CaseSensitive))
	tr, err := tracing.StartTracing(fs, "/trace", "", true /*deterministic*/)
	assert.NilError(t, err)
	config, errors := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(errors), 0)
	p, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{
		Config:  config,
		Host:    compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil),
		Tracing: tr,
	})
	assert.NilError(t, err)
	p.GetSemanticDiagnostics(t.Context(), p.GetSourceFile("/a.ts"))
	assert.NilError(t, tr.StopTracing())

	traceText, ok := fs.ReadFile("/trace/trace.json")
	assert.Assert(t, ok)
	type traceEvent struct {
		Name string         `json:"name"`
		Args map[string]any `json:"args"`
	}
	var events []traceEvent
	assert.NilError(t, json.Unmarshal([]byte(traceText), &events))
	index := slices.IndexFunc(events, func(e traceEvent) bool {
		return e.Name == "checkTypeRelatedTo_DepthLimit"
	})
	assert.Assert(t, index >= 0)
	assert.Assert(t, events[index].Args["depth"].(float64) > 0)
	assert.Assert(t, events[index].Args["targetDepth"].(float64) > 0)
}
