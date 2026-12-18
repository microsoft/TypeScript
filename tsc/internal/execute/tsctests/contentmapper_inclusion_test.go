package tsctests

import (
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/execute"
	"github.com/microsoft/TypeScript/tsc/internal/execute/incremental"
	"github.com/microsoft/TypeScript/tsc/internal/execute/tsc"
	"github.com/microsoft/TypeScript/tsc/internal/fswatch"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

func TestTscContentMapperInclusion(t *testing.T) {
	t.Parallel()
	for _, rewrite := range []bool{false, true} {
		input := &tscInput{
			subScenario: "manifest extensions with a narrowing include and declaration fallback",
			files: FileMap{
				"/home/src/workspaces/project/tsconfig.json": `{
				"compilerOptions": { "outDir": "./dist", "declaration": true, "module": "preserve", "allowArbitraryExtensions": true },
				"contentMappers": [{ "package": "mapper", "include": ["**/blob.toml"] }]
			}`,
				"/home/src/workspaces/project/node_modules/mapper/package.json": `{
				"name": "mapper", "version": "1.0.0",
				"typescript": { "contentMapper": { "exec": ["verbatim-mapper"], "extensions": [".toml"] } }
			}`,
				"/home/src/workspaces/project/index.ts": `
				export { value } from "./blob.toml";
				export { other } from "./other.toml";
				export { packaged } from "./node_modules/pkg/blob.toml";
				export { ambient } from "./ambient.toml";
				export { declarationOnly } from "./declarationOnly.toml";
				export const load = (path: string) => import(path);
				`,
				"/home/src/workspaces/project/blob.toml":                 `export const value = 1;`,
				"/home/src/workspaces/project/other.toml":                `not TypeScript`,
				"/home/src/workspaces/project/other.d.toml.ts":           `export declare const other: "declaration";`,
				"/home/src/workspaces/project/declarationOnly.d.toml.ts": `export declare const declarationOnly: "declaration";`,
				"/home/src/workspaces/project/ambient.toml":              `not TypeScript`,
				"/home/src/workspaces/project/ambient.d.ts": `interface Promise<T> {}
declare var Promise: { new <T>(): Promise<T> };
declare module "*.toml" { export const ambient: string; }`,
				"/home/src/workspaces/project/node_modules/pkg/blob.toml": `export const packaged = true;`,
			},
			commandLineArgs: []string{"--runExternalCode", "--listFiles"},
		}
		if rewrite {
			input.subScenario = "filtered files rewrite but unclaimed imports keep their extension"
			configPath := "/home/src/workspaces/project/tsconfig.json"
			input.files[configPath] = strings.ReplaceAll(input.files[configPath].(string), `"declaration": true`, `"declaration": true, "rewriteRelativeImportExtensions": true`)
			manifestPath := "/home/src/workspaces/project/node_modules/mapper/package.json"
			input.files[manifestPath] = strings.ReplaceAll(input.files[manifestPath].(string), `"extensions": [".toml"]`, `"extensions": [".toml"], "outputExtensions": {".toml": ".js"}`)
		}
		input.run(t, "contentMapperInclusion")
	}
}

func TestTscContentMapperProjectReferences(t *testing.T) {
	t.Parallel()
	for _, command := range []string{"build", "project"} {
		args := []string{"--build", "--runExternalCode"}
		if command == "project" {
			args = []string{"--project", ".", "--noEmit", "--runExternalCode"}
		}
		(&tscInput{
			subScenario: command,
			files: FileMap{
				"/home/src/workspaces/project/tsconfig.json": `{
					"compilerOptions": { "composite": true, "emitDeclarationOnly": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": [] },
					"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
					"files": ["test.ts"],
					"references": [{ "path": "./lib" }]
				}`,
				"/home/src/workspaces/project/lib/tsconfig.json": `{
					"compilerOptions": { "composite": true, "emitDeclarationOnly": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": [] },
					"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
					"include": ["*.foo"]
				}`,
				"/home/src/workspaces/project/node_modules/mapper/package.json": `{
					"name": "mapper", "version": "1.0.0",
					"typescript": { "contentMapper": { "exec": ["verbatim-mapper"] } }
				}`,
				"/home/src/workspaces/project/lib/greet.foo":           `export function greet(name: string): string { return name; }`,
				"/home/src/workspaces/project/lib/dist/greet.d.foo.ts": `export declare function greet(name: string): string;`,
				"/home/src/workspaces/project/test.ts":                 `import { greet } from "./lib/greet.foo"; export const message: string = greet("world");`,
			},
			commandLineArgs: args,
		}).run(t, "contentMapperProjectReferences")
	}
}

func TestBuildContentMapperDeclarationMap(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name        string
		manifest    string
		declaration string
	}{
		{"unmapped", "", "a.d.foo.ts"},
		{"rewritten", `, "outputExtensions": {".foo": ".js"}`, "a.d.ts"},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			const root = "/home/src/workspaces/project/"
			sys := newTestSys(&tscInput{files: FileMap{
				root + "tsconfig.json": `{
					"compilerOptions": { "declaration": true, "declarationMap": true, "rootDir": "src", "outDir": "out", "rewriteRelativeImportExtensions": true },
					"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
					"include": ["src"]
				}`,
				root + "node_modules/mapper/package.json": `{
					"name": "mapper", "version": "1.0.0",
					"typescript": { "contentMapper": { "exec": ["verbatim-mapper"]` + test.manifest + ` } }
				}`,
				root + "src/a.foo": `export const a: number = 1;`,
				root + "src/b.ts":  `export const b = 2;`,
			}}, false)
			build := func(args ...string) {
				t.Helper()
				sys.clearOutput()
				result := execute.CommandLine(t.Context(), sys, args, sys)
				assert.Equal(t, result.Status, tsc.ExitStatusSuccess, sys.currentWrite.String())
			}
			declarationMap := tspath.RootedFilePath(root + "out/" + test.declaration + ".map")
			build("-b", "--runExternalCode")
			assert.Assert(t, sys.FS().FileExists(declarationMap))
			assert.NilError(t, sys.fsFromFileMap().Remove(tspath.RootedPath(declarationMap)))
			build("-b", "--runExternalCode", "--verbose")
			assert.Assert(t, strings.Contains(sys.currentWrite.String(), "output file 'out/"+test.declaration+".map' does not exist"), sys.currentWrite.String())
			assert.Assert(t, sys.FS().FileExists(declarationMap))
			build("-b", "--runExternalCode", "--clean")
			assert.Assert(t, !sys.FS().FileExists(declarationMap))
			assert.Assert(t, !sys.FS().FileExists(root+"out/b.d.ts.map"))
		})
	}
}

type contentMapperProgramCapture struct {
	*TestSys
	program *compiler.Program
}

func (s *contentMapperProgramCapture) OnProgram(program *incremental.Program) {
	s.program = program.GetProgram()
}

func TestTscContentMapperProjectReferenceWithoutRootMapperNonIncremental(t *testing.T) {
	t.Parallel()
	// --project never runs a referenced project's content mappers, so runExternalCode must not change
	// which files the reference contains.
	for _, enabled := range []bool{false, true} {
		name := "disabled"
		if enabled {
			name = "enabled"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			const root = "/home/src/workspaces/project/"
			sys := newTestSys(&tscInput{files: FileMap{
				root + "tsconfig.json": `{
					"compilerOptions": {
						"noEmit": true, "module": "preserve", "moduleResolution": "bundler",
						"allowArbitraryExtensions": true, "types": []
					},
					"files": ["main.ts"],
					"references": [{ "path": "./lib" }]
				}`,
				root + "main.ts": `import { greeting } from "./lib/greet.foo"; export const message: string = greeting;`,
				root + "lib/tsconfig.json": `{
					"compilerOptions": {
						"composite": true, "module": "preserve", "moduleResolution": "bundler",
						"paths": { "dep-for-child": ["./dep"] }
					},
					"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
					"include": ["*.foo"]
				}`,
				root + "lib/greet.foo":      `export { greeting } from "dep-for-child";`,
				root + "lib/greet.d.foo.ts": `export { greeting } from "dep-for-child";`,
				root + "lib/dep.d.ts":       `export declare const greeting: string;`,
				root + "node_modules/mapper/package.json": `{
					"name": "mapper", "version": "1.0.0",
					"typescript": { "contentMapper": { "exec": ["mapper"] } }
				}`,
			}}, false)
			args := []string{"--project", ".", "--pretty", "false"}
			if enabled {
				args = append(args, "--runExternalCode")
			}
			// Resolving dep-for-child requires treating greet.d.foo.ts as a referenced-project output.
			result := execute.CommandLine(t.Context(), sys, args, sys)
			output := sys.currentWrite.String()
			assert.Equal(t, result.Status, tsc.ExitStatusSuccess, output)
		})
	}
}

func TestTscContentMapperProjectReferenceWithoutRootMapper(t *testing.T) {
	t.Parallel()
	// --project never runs a referenced project's content mappers, so runExternalCode must not change
	// which files the reference contains.
	for _, mode := range []struct {
		name  string
		args  []string
		watch bool
	}{
		{name: "incremental", args: []string{"--incremental"}},
		{name: "watch", args: []string{"--watch"}, watch: true},
	} {
		for _, enabled := range []bool{false, true} {
			name := mode.name + "/disabled"
			if enabled {
				name = mode.name + "/enabled"
			}
			t.Run(name, func(t *testing.T) {
				t.Parallel()
				const root = "/home/src/workspaces/project/"
				const rootConfig = `{
					"compilerOptions": { "noEmit": true, "types": [] },
					"files": ["main.ts"],
					"references": [{ "path": "./lib" }]
				}`
				sys := newTestSys(&tscInput{files: FileMap{
					root + "tsconfig.json": rootConfig,
					root + "main.ts":       `export {};`,
					root + "lib/tsconfig.json": `{
						"compilerOptions": { "composite": true, "outDir": "dist" },
						"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
						"include": ["*.foo"]
					}`,
					root + "lib/greet.foo":           `export const greeting = "hello";`,
					root + "lib/dist/greet.d.foo.ts": `export declare const greeting: string;`,
					root + "node_modules/mapper/package.json": `{
						"name": "mapper", "version": "1.0.0",
						"typescript": { "contentMapper": { "exec": ["mapper"] } }
					}`,
				}}, false)
				capture := &contentMapperProgramCapture{TestSys: sys}
				args := append([]string{"--project", ".", "--pretty", "false"}, mode.args...)
				if enabled {
					args = append(args, "--runExternalCode")
				}
				result := execute.CommandLine(t.Context(), sys, args, capture)
				assert.Equal(t, result.Watcher != nil, mode.watch)
				if !mode.watch {
					assert.Equal(t, result.Status, tsc.ExitStatusSuccess, sys.currentWrite.String())
				}
				checkReference := func() {
					t.Helper()
					assert.Assert(t, capture.program != nil)
					references := capture.program.GetResolvedProjectReferences()
					assert.Equal(t, len(references), 1)
					assert.Assert(t, references[0] != nil)
					source := capture.program.GetProjectReferenceFromSource(tspath.PathKey(root + "lib/greet.foo"))
					assert.DeepEqual(t, references[0].FileNames(), []tspath.RootedFilePath{root + "lib/greet.foo"})
					assert.Assert(t, source != nil)
					assert.Equal(t, source.OutputDts, tspath.RootedFilePath(root+"lib/dist/greet.d.foo.ts"))
				}
				checkReference()
				if mode.watch {
					previous := capture.program
					sys.writeFileNoError(root+"tsconfig.json", strings.Replace(rootConfig, `"noEmit": true`, `"noEmit": true, "strict": true`, 1))
					sys.mockWatchBackend.SendEvents([]fswatch.Event{{Kind: fswatch.EventUpdate, Path: root + "tsconfig.json"}})
					result.Watcher.DoCycle(t.Context())
					assert.Assert(t, capture.program != previous)
					checkReference()
				}
			})
		}
	}
}
