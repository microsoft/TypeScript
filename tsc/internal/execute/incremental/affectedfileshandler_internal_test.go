package incremental

import (
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func buildTestProgram(t *testing.T, fs vfs.FS) *Program {
	t.Helper()
	host := compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil)
	config, diagnostics := tsoptions.GetParsedCommandLineOfConfigFile("/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	assert.Equal(t, len(diagnostics), 0)
	old := ReadBuildInfoProgram(config, NewBuildInfoReader(host), host)
	program, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{Config: config, Host: host})
	assert.NilError(t, err)
	return NewProgram(program, old, CreateHost(host), nil, false)
}

func buildAndEmitTestProgram(t *testing.T, fs vfs.FS) {
	t.Helper()
	program := buildTestProgram(t, fs)
	assert.Equal(t, len(program.GetSemanticDiagnostics(t.Context(), nil)), 0)
	assert.Equal(t, len(program.Emit(t.Context(), compiler.EmitOptions{}).Diagnostics), 0)
}

func TestNoEmitWithShadowedExpandoAssignment(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}
	fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
		"/tsconfig.json": `{"compilerOptions":{"strict":true,"noEmit":true,"incremental":true,"skipLibCheck":true}}`,
		"/a.ts":          `export function f(m: any[]) { function r() {} for (const {r} of m) { r.uri = 1; } }`,
	}, tspath.CaseSensitive))
	buildAndEmitTestProgram(t, fs)

	assert.NilError(t, fs.AppendFile("/a.ts", "\n// edit\n"))
	buildAndEmitTestProgram(t, fs)
}

func TestUpdateShapeSignatureCachedResult(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}
	fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
		"/tsconfig.json": `{"compilerOptions":{"strict":true,"noEmit":true,"incremental":true,"skipLibCheck":true}}`,
		"/a.ts":          `export const a = 1;`,
		"/b.ts":          `import { a } from "./a"; export const b = a; declare global { interface Window { fromB: string; } }`,
		"/c.ts":          `export const c = window.fromB;`,
		"/d.ts":          `import { b } from "./b"; export const d = 2;`,
	}, tspath.CaseSensitive))
	buildAndEmitTestProgram(t, fs)
	// A rebuild replaces the version-based signatures of a, b and d with computed ones.
	assert.NilError(t, fs.AppendFile("/a.ts", "\n// edit\n"))
	buildAndEmitTestProgram(t, fs)

	assert.NilError(t, fs.WriteFile("/a.ts", `export const a = "changed";`))
	assert.NilError(t, fs.AppendFile("/b.ts", "\n// edit\n"))
	program := buildTestProgram(t, fs)
	h := affectedFilesHandler{ctx: t.Context(), program: program}
	b := program.program.GetSourceFile("/b.ts")
	c := program.program.GetSourceFile("/c.ts")
	d := program.program.GetSourceFile("/d.ts")

	assert.Assert(t, h.updateShapeSignature(b, false))
	assert.Assert(t, h.updateShapeSignature(b, false), "cached result must still report the changed signature")
	assert.Assert(t, !h.updateShapeSignature(d, false))
	assert.Assert(t, !h.updateShapeSignature(d, false))

	wg := core.NewWorkGroup(1)
	var result collections.SyncSet[*ast.SourceFile]
	wg.Queue(func() { h.collectFilesAffectedBy(b.PathKey(), wg, &result) })
	wg.RunAndWait()
	assert.Assert(t, h.hasAllFilesExcludingDefaultLibraryFile.Load(), "global-scope invalidation must not depend on which traversal computed the signature")
	assert.Assert(t, result.Has(c))
}

func TestCollectFilesAffectedByChangedDefaultLibrary(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}
	const libPath = "/node_modules/@typescript/lib-dom/index.d.ts"
	fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
		"/tsconfig.json": `{"compilerOptions":{"strict":true,"noEmit":true,"incremental":true,"lib":["es5","dom"],"libReplacement":true}}`,
		libPath:          `interface DOMInterface { value: string; }`,
		"/a.ts":          `export const a = 1;`,
	}, tspath.CaseSensitive))
	buildAndEmitTestProgram(t, fs)

	assert.NilError(t, fs.WriteFile(libPath, `interface DOMInterface { value: number; }`))
	program := buildTestProgram(t, fs)
	h := affectedFilesHandler{ctx: t.Context(), program: program}
	lib := program.program.GetSourceFile(libPath)
	assert.Assert(t, program.program.IsSourceFileDefaultLibrary(lib.PathKey()))

	wg := core.NewWorkGroup(1)
	var result collections.SyncSet[*ast.SourceFile]
	wg.Queue(func() { h.collectFilesAffectedBy(lib.PathKey(), wg, &result) })
	wg.RunAndWait()
	assert.Assert(t, h.hasAllFilesExcludingDefaultLibraryFile.Load())
	assert.Assert(t, result.Has(program.program.GetSourceFile("/a.ts")))
	assert.Assert(t, !result.Has(lib))
}

// A re-export barrel has the same d.ts output regardless of whether the
// re-exported symbol is a type or a value. Even when its shape signature is
// unchanged, the barrel's JS emit must be queued in both directions.
func TestDtsMayChangeQueuesReexportOfChangedValueSymbol(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}
	const typeDecl = `export type GT = { a: number };`
	const classDecl = `export class GT { a = 1; }`
	for _, direction := range []struct {
		name, before, after string
	}{
		{"type to value", typeDecl, classDecl},
		{"value to type", classDecl, typeDecl},
	} {
		for _, declarations := range []bool{false, true} {
			t.Run(direction.name+core.IfElse(declarations, " with declarations", " without declarations"), func(t *testing.T) {
				t.Parallel()
				config := `{"compilerOptions":{"incremental":true,"module":"nodenext","target":"es2022","skipLibCheck":true,` + core.IfElse(declarations, `"declaration":true,"declarationMap":true`, `"declaration":false`) + `}}`
				fs := bundled.WrapFS(vfstest.FromMap(map[string]string{
					"/tsconfig.json": config,
					"/ge.ts":         direction.before,
					"/he.ts":         `import { GT } from "./ge"; export { GT };`,
					"/cr.ts":         `import { GT } from "./he"; export { GT };`,
				}, tspath.CaseSensitive))
				buildAndEmitTestProgram(t, fs)
				assert.NilError(t, fs.WriteFile("/ge.ts", direction.after))
				program := buildTestProgram(t, fs)
				h := affectedFilesHandler{ctx: t.Context(), program: program}
				ge := program.program.GetSourceFile("/ge.ts")
				he := program.program.GetSourceFile("/he.ts")
				cr := program.program.GetSourceFile("/cr.ts")

				// Simulate unchanged d.ts signatures for both re-exporting files.
				for _, file := range []*ast.SourceFile{he, cr} {
					info, _ := program.snapshot.fileInfos.Load(file.PathKey())
					h.updatedSignatures.Store(file.PathKey(), &updatedSignature{signature: info.signature})
				}

				wg := core.NewWorkGroup(1)
				var affected collections.SyncSet[*ast.SourceFile]
				wg.Queue(func() { h.collectFilesAffectedBy(ge.PathKey(), wg, &affected) })
				wg.RunAndWait()
				affected.Range(func(file *ast.SourceFile) bool {
					dtsMayChange := h.getDtsMayChange(file.PathKey(), GetFileEmitKind(program.snapshot.options))
					h.handleDtsMayChangeOfAffectedFile(dtsMayChange, file)
					return true
				})
				h.updateSnapshot()

				for _, file := range []*ast.SourceFile{he, cr} {
					kind, ok := program.snapshot.affectedFilesPendingEmit.Load(file.PathKey())
					assert.Assert(t, ok, "%s must be queued for emit", file.FileName().AsString())
					assert.Equal(t, kind, GetFileEmitKind(program.snapshot.options), "%s must retain all pending emit flags", file.FileName().AsString())
				}
			})
		}
	}
}

func TestDtsMayChangeAccumulatesPendingEmit(t *testing.T) {
	t.Parallel()
	const path tspath.PathKey = "/barrel.ts"
	pending := dtsMayChange{}
	pending.addFileToAffectedFilesPendingEmit(path, FileEmitKindJs|FileEmitKindJsMap)
	pending.addFileToAffectedFilesPendingEmit(path, FileEmitKindAllDts)
	assert.Equal(t, pending[path], FileEmitKindJs|FileEmitKindJsMap|FileEmitKindAllDts)
}

// Check the emitted files rather than only the snapshot's pending flags.
func TestIncrementalReexportTypeValueTransitions(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}
	const typeDecl = `export type GT = { a: number };`
	const classDecl = `export class GT { a = 1; }`
	for _, moduleType := range []string{"commonjs", "module"} {
		for _, declaration := range []bool{false, true} {
			t.Run(moduleType+core.IfElse(declaration, " with declarations", " without declarations"), func(t *testing.T) {
				t.Parallel()
				files := map[string]string{
					"/tsconfig.json": `{"compilerOptions":{"incremental":true,"checkers":1,"module":"nodenext","target":"es2022","skipLibCheck":true,"declaration":` + core.IfElse(declaration, "true", "false") + `,"outDir":"out"}}`,
					"/package.json":  `{"type":"` + moduleType + `"}`,
					"/ge.ts":         typeDecl,
					"/gx.ts":         strings.ReplaceAll(typeDecl, "GT", "Other"),
					"/he.ts":         `import { GT } from "./ge.js"; import { Other } from "./gx.js"; export { GT, Other };`,
					"/cr.ts":         `import { GT, Other } from "./he.js"; export { GT, Other };`,
				}
				fs := bundled.WrapFS(vfstest.FromMap(files, tspath.CaseSensitive))
				buildAndEmitTestProgram(t, fs)
				// Establish computed shape signatures before changing the export.
				for _, path := range []string{"/ge.ts", "/gx.ts", "/he.ts", "/cr.ts"} {
					files[path] += "\n// comment-only edit\n"
					assert.NilError(t, fs.WriteFile(tspath.RootedFilePathFromAbsolute(path), files[path]))
				}
				buildAndEmitTestProgram(t, fs)
				for _, source := range []string{classDecl, typeDecl} {
					files["/ge.ts"] = source
					assert.NilError(t, fs.WriteFile("/ge.ts", source))
					files["/gx.ts"] = strings.ReplaceAll(source, "GT", "Other")
					assert.NilError(t, fs.WriteFile("/gx.ts", files["/gx.ts"]))
					buildAndEmitTestProgram(t, fs)
					clean := bundled.WrapFS(vfstest.FromMap(files, tspath.CaseSensitive))
					buildAndEmitTestProgram(t, clean)
					for _, path := range []string{"/out/ge.js", "/out/gx.js", "/out/he.js", "/out/cr.js"} {
						fileName := tspath.RootedFilePathFromAbsolute(path)
						actual, ok := fs.ReadFile(fileName)
						assert.Assert(t, ok, "%s must be emitted", path)
						expected, ok := clean.ReadFile(fileName)
						assert.Assert(t, ok, "%s must be emitted by a clean build", path)
						assert.Equal(t, actual, expected, "%s incremental output differs from clean build after %s", path, source)
					}
				}
			})
		}
	}
}
