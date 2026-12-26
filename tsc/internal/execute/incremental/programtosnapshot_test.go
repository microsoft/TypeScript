package incremental

import (
	"context"
	"slices"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

func TestReferencedFilesIncludeSyntheticHelperImports(t *testing.T) {
	t.Parallel()
	program := newDeletionTestProgram(t, map[string]string{
		"/lib/lib.d.ts": deletionTestLib,
		"/project/a.ts": "function log(target: Function) {}\n@log\nexport class A {}",
		"/project/node_modules/tslib/package.json": `{"name":"tslib","version":"2.8.1","types":"index.d.ts","main":"index.js"}`,
		"/project/node_modules/tslib/index.d.ts":   `export declare function __decorate(decorators: any[], target: any, key?: any, desc?: any): any;`,
	}, []string{"a.ts"}, &core.CompilerOptions{
		Incremental:            core.TSTrue,
		NoEmit:                 core.TSTrue,
		ImportHelpers:          core.TSTrue,
		ExperimentalDecorators: core.TSTrue,
		ModuleResolution:       core.ModuleResolutionKindNode10,
	}, nil)
	file := program.program.GetSourceFile("/project/a.ts")
	assert.Assert(t, file != nil)
	refs := getReferencedFiles(program.program, file)
	assert.Assert(t, refs != nil && refs.Has("/project/node_modules/tslib/index.d.ts"),
		"expected synthetic tslib import to be referenced, got %v", refs)
}

func diagnosticCodesInFile(p *Program, fileName string) []int32 {
	file := p.program.GetSourceFile(tspath.ToRootedFilePath(fileName, "/"))
	if file == nil {
		return nil
	}
	var codes []int32
	for _, d := range p.GetSemanticDiagnostics(context.TODO(), file) {
		codes = append(codes, d.Code())
	}
	return codes
}

func TestIncrementalInvalidationForSyntheticHelperImports(t *testing.T) {
	t.Parallel()

	t.Run("tslib", func(t *testing.T) {
		t.Parallel()
		files := map[string]string{
			"/lib/lib.d.ts": deletionTestLib,
			"/project/a.ts": "function log(target: Function) {}\n@log\nexport class A {}",
		}
		opts := &core.CompilerOptions{
			Incremental:            core.TSTrue,
			NoEmit:                 core.TSTrue,
			ImportHelpers:          core.TSTrue,
			ExperimentalDecorators: core.TSTrue,
			ModuleResolution:       core.ModuleResolutionKindNode10,
		}
		cold := newDeletionTestProgram(t, files, []string{"a.ts"}, opts, nil)
		assert.Assert(t, slices.Contains(diagnosticCodesInFile(cold, "/project/a.ts"), 2354))

		files["/project/node_modules/tslib/package.json"] = `{"name":"tslib","version":"2.8.1","types":"index.d.ts","main":"index.js"}`
		files["/project/node_modules/tslib/index.d.ts"] = `export declare function __decorate(decorators: any[], target: any, key?: any, desc?: any): any;`
		installed := newDeletionTestProgram(t, files, []string{"a.ts"}, opts, cold)
		assert.Assert(t, !slices.Contains(diagnosticCodesInFile(installed, "/project/a.ts"), 2354),
			"installing tslib should clear the cached TS2354 diagnostic")

		delete(files, "/project/node_modules/tslib/package.json")
		delete(files, "/project/node_modules/tslib/index.d.ts")
		removed := newDeletionTestProgram(t, files, []string{"a.ts"}, opts, installed)
		assert.Assert(t, slices.Contains(diagnosticCodesInFile(removed, "/project/a.ts"), 2354),
			"removing tslib should restore the TS2354 diagnostic")
	})

	t.Run("jsx runtime", func(t *testing.T) {
		t.Parallel()
		files := map[string]string{
			"/lib/lib.d.ts":  deletionTestLib,
			"/project/a.tsx": `export const el = <div />;`,
		}
		opts := &core.CompilerOptions{
			Incremental:      core.TSTrue,
			NoEmit:           core.TSTrue,
			Jsx:              core.JsxEmitReactJSX,
			JsxImportSource:  "preact",
			ModuleResolution: core.ModuleResolutionKindNode10,
		}
		cold := newDeletionTestProgram(t, files, []string{"a.tsx"}, opts, nil)
		assert.Assert(t, slices.Contains(diagnosticCodesInFile(cold, "/project/a.tsx"), 2875))

		files["/project/node_modules/preact/package.json"] = `{"name":"preact","version":"10.0.0","types":"index.d.ts"}`
		files["/project/node_modules/preact/index.d.ts"] = `export {};`
		files["/project/node_modules/preact/jsx-runtime/package.json"] = `{"types":"index.d.ts","main":"index.js"}`
		files["/project/node_modules/preact/jsx-runtime/index.d.ts"] = `export namespace JSX {
	interface Element {}
	interface IntrinsicElements { div: any }
}
export declare function jsx(type: any, props: any, key?: any): any;
export declare function jsxs(type: any, props: any, key?: any): any;
export declare const Fragment: any;`
		installed := newDeletionTestProgram(t, files, []string{"a.tsx"}, opts, cold)
		codes := diagnosticCodesInFile(installed, "/project/a.tsx")
		assert.Assert(t, !slices.Contains(codes, 2875) && !slices.Contains(codes, 7026),
			"installing the JSX runtime should clear the cached diagnostics, got %v", codes)

		delete(files, "/project/node_modules/preact/package.json")
		delete(files, "/project/node_modules/preact/index.d.ts")
		delete(files, "/project/node_modules/preact/jsx-runtime/package.json")
		delete(files, "/project/node_modules/preact/jsx-runtime/index.d.ts")
		removed := newDeletionTestProgram(t, files, []string{"a.tsx"}, opts, installed)
		assert.Assert(t, slices.Contains(diagnosticCodesInFile(removed, "/project/a.tsx"), 2875),
			"removing the JSX runtime should restore TS2875")
	})
}

func TestGlobalFileDeletionAfterNonGlobalFile(t *testing.T) {
	t.Parallel()
	for _, globalFirst := range []bool{false, true} {
		t.Run(core.IfElse(globalFirst, "global first", "non-global first"), func(t *testing.T) {
			t.Parallel()
			program := newDeletionTestProgram(t, map[string]string{
				"/lib/lib.d.ts":        deletionTestLib,
				"/project/consumer.ts": "export {};",
			}, []string{"consumer.ts"}, &core.CompilerOptions{Incremental: core.TSTrue, NoEmit: core.TSTrue}, nil)
			current := program.snapshot
			to := &toProgramSnapshot{program: program.program, snapshot: current}
			deletions := []struct {
				path tspath.PathKey
				info *FileInfo
			}{
				{"/empty.d.ts", &FileInfo{}},
				{"/globals.d.ts", &FileInfo{affectsGlobalScope: true}},
			}
			if globalFirst {
				deletions[0], deletions[1] = deletions[1], deletions[0]
			}
			// Enumerate both possible orders without relying on SyncMap iteration order.
			forEachDeletedFile(func(callback func(tspath.PathKey, *FileInfo) bool) {
				for _, deletion := range deletions {
					if !callback(deletion.path, deletion.info) {
						return
					}
				}
			}, &current.fileInfos, to.handleDeletedFile)
			assert.Assert(t, to.globalFileRemoved)
			to.invalidateGlobalScope()
			assert.Assert(t, current.changedFilesSet.Has("/project/consumer.ts"))
			assert.Assert(t, current.buildInfoEmitPending.Load())
		})
	}
}

func TestGlobalFileOrderChanged(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name    string
		old     []tspath.PathKey
		new     []tspath.PathKey
		changed bool
	}{
		{"unchanged", []tspath.PathKey{"/a", "/module", "/b"}, []tspath.PathKey{"/a", "/module", "/b"}, false},
		{"global reorder", []tspath.PathKey{"/a", "/module", "/b"}, []tspath.PathKey{"/b", "/module", "/a"}, true},
		{"module reorder", []tspath.PathKey{"/a", "/module", "/b"}, []tspath.PathKey{"/module", "/a", "/b"}, false},
		{"global added", []tspath.PathKey{"/a", "/b"}, []tspath.PathKey{"/a", "/new", "/b"}, false},
		{"global removed", []tspath.PathKey{"/a", "/removed", "/b"}, []tspath.PathKey{"/a", "/b"}, false},
		{"reorder with removal", []tspath.PathKey{"/a", "/removed", "/b"}, []tspath.PathKey{"/b", "/a"}, true},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			old := &snapshot{fileOrder: test.old}
			current := &snapshot{fileOrder: test.new}
			for _, path := range test.old {
				old.fileInfos.Store(path, &FileInfo{affectsGlobalScope: path != "/module"})
			}
			for _, path := range test.new {
				current.fileInfos.Store(path, &FileInfo{affectsGlobalScope: path != "/module"})
			}
			assert.Equal(t, globalFileOrderChanged(old, current), test.changed)
		})
	}
}
