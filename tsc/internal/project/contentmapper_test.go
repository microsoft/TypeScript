package project_test

import (
	"context"
	"fmt"
	"io"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/locale"
	"github.com/microsoft/TypeScript/tsc/internal/ls"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/contentmappertest"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/projecttestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

type recordingContentMapperSpawner struct {
	inner  contentmapper.Spawner
	spawns atomic.Int32
	closes atomic.Int32
}

func (s *recordingContentMapperSpawner) Spawn(command []string, dir string, stderr io.Writer) (io.ReadWriteCloser, error) {
	process, err := s.inner.Spawn(command, dir, stderr)
	if err != nil {
		return nil, err
	}
	s.spawns.Add(1)
	return &recordingContentMapperProcess{ReadWriteCloser: process, closes: &s.closes}, nil
}

type recordingContentMapperProcess struct {
	io.ReadWriteCloser
	closes *atomic.Int32
	once   sync.Once
}

func (p *recordingContentMapperProcess) Close() error {
	p.once.Do(func() { p.closes.Add(1) })
	return p.ReadWriteCloser.Close()
}

func TestContentMapperProjectWithoutMappedFiles(t *testing.T) {
	t.Parallel()
	for _, hasMapper := range []bool{false, true} {
		t.Run(fmt.Sprintf("hasMapper=%t", hasMapper), func(t *testing.T) {
			t.Parallel()
			config := `{"compilerOptions": {"noLib": true}}`
			if hasMapper {
				config = `{
					"compilerOptions": { "noLib": true },
					"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
				}`
			}
			files := map[string]any{
				"/home/project/tsconfig.json":                    config,
				"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
				"/home/project/main.ts":                          "export {};",
			}
			init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
				CurrentDirectory:   "/home/project",
				DefaultLibraryPath: bundled.LibPath(),
				PositionEncoding:   lsproto.PositionEncodingKindUTF8,
				RunExternalCode:    true,
			}, nil)
			spawner := &recordingContentMapperSpawner{inner: contentmappertest.NewSpawner()}
			init.Spawner = spawner
			session := project.NewSession(init)
			defer session.Close()

			ctx := context.Background()
			session.DidOpenFile(ctx, "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
			languageService, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
			assert.NilError(t, err)
			// Access after freezing must not try to initialize using the cleared builder.
			program := languageService.GetProgram()
			mapperProject := program.ContentMapperProject()
			assert.Equal(t, mapperProject != nil, hasMapper)
			assert.Equal(t, program.ContentMapperProject(), mapperProject)
			assert.Equal(t, spawner.spawns.Load(), int32(0))
		})
	}
}

func TestContentMapperRegistryOnlyWatchRefresh(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"files": ["main.ts"], "references": [{"path": "./lib"}]
		}`,
		"/home/project/main.ts": "export {};",
		"/home/project/lib/tsconfig.json": `{
			"compilerOptions": {"composite": true},
			"contentMappers": [{"package": "mapper", "extensions": [".box"], "include": ["src"]}]
		}`,
		"/home/project/lib/src/index.ts":                 "export {};",
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory: "/home/project", DefaultLibraryPath: bundled.LibPath(),
		PositionEncoding: lsproto.PositionEncodingKindUTF8, RunExternalCode: true, LoggingEnabled: true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()
	ctx := context.Background()
	session.DidOpenFile(ctx, "file:///home/project/main.ts", 1, "export {};", lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
	assert.NilError(t, err)
	session.WaitForBackgroundTasks()
	snapshot := session.Snapshot()
	assert.Assert(t, snapshot.ConfigFileRegistry.GetConfig("/home/project/lib/tsconfig.json") != nil)
	assert.DeepEqual(t, snapshot.ConfigFileRegistry.GetConfig("/home/project/lib/tsconfig.json").ContentMapperExtensions(), []string{".box"})
	assert.DeepEqual(t, snapshot.ContentMapperExtensions(), []string{".box"})
	assert.Assert(t, snapshot.ProjectCollection.GetProject(project.ID("/home/project/lib/tsconfig.json")) == nil)
	before := len(utils.Client().RefreshDiagnosticsCalls())
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri: "file:///home/project/lib/src/new.box", Type: lsproto.FileChangeTypeCreated,
	}})
	session.WaitForBackgroundTasks()
	assert.Assert(t, len(utils.Client().RefreshDiagnosticsCalls()) > before)
}

func TestContentMapperProjectReferenceSupplemental(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "composite": true, "emitDeclarationOnly": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": [] },
			"files": ["test.ts"],
			"references": [{ "path": "./lib" }]
		}`,
		"/home/project/lib/tsconfig.json": `{
			"compilerOptions": { "composite": true, "emitDeclarationOnly": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": [] },
			"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
			"include": ["*.foo"]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.SupplementalMapper),
		"/home/project/lib/greet.foo":                    "import './dependency.foo'; export {};",
		"/home/project/lib/dependency.foo":               "export {};",
		"/home/project/test.ts":                          `import "./lib/greet.foo"; export {};`,
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory: "/home/project", DefaultLibraryPath: bundled.LibPath(),
		PositionEncoding: lsproto.PositionEncodingKindUTF8, RunExternalCode: true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	uri := lsproto.DocumentUri("file:///home/project/test.ts")
	session.DidOpenFile(t.Context(), uri, 1, files["/home/project/test.ts"].(string), lsproto.LanguageKindTypeScript)
	languageService, err := session.GetLanguageService(t.Context(), uri)
	assert.NilError(t, err)
	program := languageService.GetProgram()
	file := program.GetSourceFile("/home/project/lib/greet.foo")
	assert.Assert(t, file != nil)
	assert.Equal(t, len(file.SupplementalSourceFiles()), 1)
	assert.Assert(t, program.GetSourceFile("/home/project/lib/dependency.foo") != nil)
	assert.Equal(t, len(program.GetOptionsDiagnostics()), 0)
	assert.Assert(t, !program.SourceFileMayBeEmitted(file, false))
	assert.Assert(t, !program.SourceFileMayBeEmitted(file.SupplementalSourceFiles()[0], false))
	assert.Assert(t, program.SourceFileMayBeEmitted(program.GetSourceFile("/home/project/test.ts"), false))
}

func TestContentMapperProjectReferenceConfiguration(t *testing.T) {
	t.Parallel()
	for name, mappers := range map[string]string{
		"none":      `[]`,
		"excluded":  `[{"package": "root-mapper", "extensions": [".foo"], "include": ["src"]}]`,
		"unrelated": `[{"package": "root-mapper", "extensions": [".bar"]}]`,
		"same":      `[{"package": "mapper", "extensions": [".foo"]}]`,
		"different": `[{"package": "root-mapper", "extensions": [".foo"]}]`,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			files := map[string]any{
				"/home/project/tsconfig.json": `{
					"compilerOptions": {"target": "es2020", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": []},
					"contentMappers": ` + mappers + `,
					"files": ["main.ts"],
					"references": [{"path": "./lib"}]
				}`,
				"/home/project/lib/tsconfig.json": `{
					"compilerOptions": {"target": "es2022", "composite": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": []},
					"contentMappers": [{"package": "mapper", "extensions": [".foo"], "include": ["*.foo"]}],
					"include": ["*.foo", "*.ts"]
				}`,
				"/home/project/node_modules/mapper/package.json":      contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
				"/home/project/node_modules/root-mapper/package.json": contentmappertest.PackageJSON(contentmappertest.VerbatimMapper),
				"/home/project/main.ts":                               `import { version } from "./lib/greet.foo"; export const result: number = version;`,
				"/home/project/lib/greet.foo":                         "import './ignored/hidden.foo';\nexport { version } from './helper.foo';\n",
				"/home/project/lib/helper.foo":                        "export const version = #{target};\n",
				"/home/project/lib/ignored/hidden.foo":                "export {};",
			}
			init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
				CurrentDirectory: "/home/project", DefaultLibraryPath: bundled.LibPath(),
				PositionEncoding: lsproto.PositionEncodingKindUTF8, RunExternalCode: true,
			}, nil)
			init.Spawner = contentmappertest.NewSpawner()
			session := project.NewSession(init)
			defer session.Close()
			ctx := t.Context()
			uri := lsproto.DocumentUri("file:///home/project/main.ts")
			session.DidOpenFile(ctx, uri, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
			verify := func(edited bool) {
				t.Helper()
				languageService, err := session.GetLanguageService(ctx, uri)
				assert.NilError(t, err)
				program := languageService.GetProgram()
				file := program.GetSourceFile("/home/project/lib/helper.foo")
				assert.Assert(t, file != nil, "referenced content-mapped file was not loaded")
				// The lib mapper adds a preamble and replaces #{target} with es2022 (9).
				assert.Assert(t, strings.Contains(file.Text(), "export const version = 9;"), "wrong mapper configuration: %q", file.Text())
				assert.Equal(t, strings.Contains(file.Text(), "export const edited = true;"), edited)
				mapper := program.GetContentMapper(file)
				assert.Assert(t, mapper != nil)
				assert.Equal(t, mapper.Package, "mapper")
				assert.Equal(t, program.ContentMapperExtensionForFileName(file.FileName()), ".foo")
				assert.Assert(t, program.GetSourceFile("/home/project/lib/ignored/hidden.foo") == nil, "referenced imports must honor the referenced mapper's include")
				assert.Equal(t, len(program.GetProgramDiagnostics()), 0)
				assert.Equal(t, len(program.GetSemanticDiagnostics(ctx, program.GetSourceFile("/home/project/main.ts"))), 0)
			}
			verify(false)
			helperURI := lsproto.DocumentUri("file:///home/project/lib/helper.foo")
			session.DidOpenFile(ctx, helperURI, 1, files["/home/project/lib/helper.foo"].(string), lsproto.LanguageKind("foo"))
			session.DidChangeFile(ctx, helperURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: "export const version = #{target};\nexport const edited = true;\n"}},
			})
			verify(true)
		})
	}
}

func TestDynamicContentMapperProjectReference(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": {"module": "esnext", "moduleResolution": "bundler", "types": []},
			"files": ["main.ts"], "references": [{"path": "./broken"}, {"path": "./lib"}]
		}`,
		"/home/project/broken/tsconfig.json": `{
			"compilerOptions": {"composite": true},
			"contentMappers": [{"package": "broken-mapper", "extensions": [".foo"]}],
			"files": ["empty.foo"]
		}`,
		"/home/project/lib/tsconfig.json": `{
			"compilerOptions": {"composite": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "types": []},
			"contentMappers": [{"package": "mapper", "extensions": [".foo"], "options": {"plugins": [{"name": 1}]}}],
			"include": ["*.foo"]
		}`,
		"/home/project/node_modules/broken-mapper/package.json": `{
			"name": "broken-mapper",
			"typescript": {"contentMapper": {"dynamicConfig": true, "exec": ["unknown-test-mapper"]}}
		}`,
		"/home/project/broken/empty.foo":                 "export {};",
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
		"/home/project/lib/mapper.config.json":           `{}`,
		"/home/project/lib/greet.foo":                    "export const value = 1;",
		"/home/project/main.ts":                          `import { value } from "./lib/greet.foo"; value;`,
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory: "/home/project", DefaultLibraryPath: bundled.LibPath(),
		PositionEncoding: lsproto.PositionEncodingKindUTF8, RunExternalCode: true,
	}, nil)
	lifecycle := &contentmappertest.ProjectLifecycle{}
	init.Spawner = contentmappertest.NewSpawnerWithProjectLifecycle(lifecycle)
	session := project.NewSession(init)
	defer session.Close()
	ctx := t.Context()
	uri := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, uri, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	languageService, err := session.GetLanguageService(ctx, uri)
	assert.NilError(t, err)
	program := languageService.GetProgram()
	assert.Assert(t, slices.ContainsFunc(program.GetProgramDiagnostics(), func(d *ast.Diagnostic) bool {
		return d.Code() == 123 && d.File() != nil && d.File().FileName() == "/home/project/lib/tsconfig.json"
	}), "expected the mapper option diagnostic on the referenced config")
	watchedFiles, err := program.ContentMapperProject().WatchedFiles()
	assert.Assert(t, err != nil, "expected the broken mapper to fail initialization")
	assert.DeepEqual(t, watchedFiles, []tspath.RootedFilePath{
		"/home/project/lib/mapper.config.json",
		"/home/project/node_modules/broken-mapper/package.json",
		"/home/project/node_modules/mapper/package.json",
	})
	opens, closes := lifecycle.Opens.Load(), lifecycle.Closes.Load()
	assert.Assert(t, opens > 0)
	assert.NilError(t, utils.FS().WriteFile("/home/project/lib/mapper.config.json", `{"version": 2}`))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri: "file:///home/project/lib/mapper.config.json", Type: lsproto.FileChangeTypeChanged,
	}})
	languageService, err = session.GetLanguageService(ctx, uri)
	assert.NilError(t, err)
	assert.Assert(t, languageService.GetProgram() != program)
	assert.Assert(t, lifecycle.Opens.Load() > opens)
	assert.Assert(t, lifecycle.Closes.Load() > closes)
}

func TestContentMapperParallelFileLoading(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "noLib": true },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/project/main.ts":                          "export {};",
	}
	// Parallel parsing reads the mapper project identity while another file initializes it.
	const fileCount = 32
	for i := range fileCount {
		files[fmt.Sprintf("/home/project/file%d.box", i)] = "export const version = #{target};\n"
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	session.DidOpenFile(ctx, "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	languageService, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
	assert.NilError(t, err)
	mapperProject := languageService.GetProgram().ContentMapperProject()
	assert.Assert(t, mapperProject != nil)
	assert.Equal(t, languageService.GetProgram().ContentMapperProject(), mapperProject)
	for i := range fileCount {
		fileName := fmt.Sprintf("/home/project/file%d.box", i)
		file := languageService.GetProgram().GetSourceFile(tspath.RootedFilePathFromAbsolute(fileName))
		assert.Assert(t, file != nil, "expected %s to be loaded", fileName)
		assert.Equal(t, file.Text(), "const __VERSION = \"1.0.0\";\nexport const version = 7;\n")
	}
}

func TestContentMapperInProject(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler", "strict": true },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/project/app.box":                          "export const version = #{target};\n",
		"/home/project/main.ts":                          "import { version } from \"./app.box\";\nexport const twice: number = version * 2;\n",
	}

	newSession := func(trusted bool) (*project.Session, *projecttestutil.SessionUtils) {
		init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
			CurrentDirectory:   "/home/project",
			DefaultLibraryPath: bundled.LibPath(),
			TypingsLocation:    projecttestutil.TestTypingsLocation,
			PositionEncoding:   lsproto.PositionEncodingKindUTF8,
			LoggingEnabled:     true,
			RunExternalCode:    trusted,
		}, nil)
		init.Spawner = contentmappertest.NewSpawner()
		return project.NewSession(init), utils
	}

	t.Run("trusted workspace transforms the content-mapped file", func(t *testing.T) {
		t.Parallel()
		session, utils := newSession(true)
		defer session.Close()

		session.DidOpenFile(context.Background(), "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
		ls, err := session.GetLanguageService(context.Background(), "file:///home/project/main.ts")
		assert.NilError(t, err)

		boxFile := ls.GetProgram().GetSourceFile("/home/project/app.box")
		assert.Assert(t, boxFile != nil, "expected app.box to be loaded into the program")
		// The #{target} token was substituted with the es2020 target value (7) by the content mapper.
		assert.Assert(t, strings.Contains(boxFile.Text(), "export const version = 7;"), "app.box was not transformed: %q", boxFile.Text())

		// The config's .box mapper should have been registered for text document synchronization.
		session.WaitForBackgroundTasks()
		calls := utils.Client().RegisterContentMapperSelectorsCalls()
		assert.Assert(t, len(calls) > 0, "expected RegisterContentMapperSelectors to be called")
		assert.DeepEqual(t, calls[len(calls)-1].Selectors, []project.ContentMapperSelector{{Pattern: "**/*.box", Extension: ".box"}})
	})

	t.Run("untrusted workspace does not run the content mapper", func(t *testing.T) {
		t.Parallel()
		session, utils := newSession(false)
		defer session.Close()

		session.DidOpenFile(context.Background(), "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
		ls, err := session.GetLanguageService(context.Background(), "file:///home/project/main.ts")
		assert.NilError(t, err)

		// Without workspace trust, app.box is still part of the project, but its mapper is not run.
		program := ls.GetProgram()
		boxFile := program.GetSourceFile("/home/project/app.box")
		assert.Assert(t, boxFile != nil, "expected app.box to be loaded into the program")
		assert.Equal(t, boxFile.Text(), "")
		expectedCode := diagnostics.Content_mappers_require_the_runExternalCode_command_line_flag_to_be_enabled.Code()
		assert.Assert(t, slices.ContainsFunc(program.GetProgramDiagnostics(), func(d *ast.Diagnostic) bool {
			return d.Code() == expectedCode && d.File() != nil && d.File().FileName() == "/home/project/tsconfig.json"
		}), "expected diagnostic %d in tsconfig.json", expectedCode)

		// No content mapper extensions should be registered without trust.
		session.WaitForBackgroundTasks()
		for _, call := range utils.Client().RegisterContentMapperSelectorsCalls() {
			assert.Equal(t, len(call.Selectors), 0, "expected no content mapper selectors to be registered without trust")
		}
	})

	t.Run("editing an open content-mapped file reparses it through the mapper", func(t *testing.T) {
		t.Parallel()
		session, _ := newSession(true)
		defer session.Close()

		ctx := context.Background()
		session.DidOpenFile(ctx, "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
		// Open the .box with its content-mapped language id so its overlay script kind is Unknown, matching how an
		// editor opens a content-mapped file. This is what made the incremental reparse panic.
		session.DidOpenFile(ctx, "file:///home/project/app.box", 1, files["/home/project/app.box"].(string), lsproto.LanguageKind("box"))
		_, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
		assert.NilError(t, err)

		// Editing the open .box file drives the single-file incremental reparse path
		// (Program.UpdateProgram), which must re-run the content mapper transform rather than parse the
		// raw source text.
		session.DidChangeFile(ctx, "file:///home/project/app.box", 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
			{WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: "export const version = #{target};\nexport const extra = 1;\n"}},
		})
		ls, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
		assert.NilError(t, err)

		boxFile := ls.GetProgram().GetSourceFile("/home/project/app.box")
		assert.Assert(t, boxFile != nil, "expected app.box to be loaded")
		assert.Assert(t, strings.Contains(boxFile.Text(), "export const version = 7;"), "reparsed app.box was not transformed: %q", boxFile.Text())
		assert.Assert(t, strings.Contains(boxFile.Text(), "export const extra = 1;"), "reparsed app.box missing the edit: %q", boxFile.Text())
	})

	t.Run("watch change to a content-mapped file updates the program", func(t *testing.T) {
		t.Parallel()
		session, utils := newSession(true)
		defer session.Close()

		ctx := context.Background()
		mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
		session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
		languageService, err := session.GetLanguageService(ctx, mainURI)
		assert.NilError(t, err)
		original := languageService.GetProgram().GetSourceFile("/home/project/app.box")
		assert.Assert(t, original != nil, "expected app.box to be loaded")

		// Wait until the configured extension set has been published; watch filtering uses the set captured
		// when the snapshot change is created.
		session.WaitForBackgroundTasks()
		updatedContent := "export const version = #{target};\nexport const watched = true;\n"
		assert.NilError(t, utils.FS().WriteFile("/home/project/app.box", updatedContent))
		session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
			Uri:  "file:///home/project/app.box",
			Type: lsproto.FileChangeTypeChanged,
		}})

		languageService, err = session.GetLanguageService(ctx, mainURI)
		assert.NilError(t, err)
		updatedSnapshot := session.Snapshot()
		configuredProject := updatedSnapshot.GetDefaultProject(mainURI)
		assert.Assert(t, configuredProject != nil, "expected configured project")
		assert.Equal(t, configuredProject.ProgramUpdateKind, project.ProgramUpdateKindCloned)
		assert.Equal(t, configuredProject.ProgramLastUpdate, updatedSnapshot.ID())
		updated := languageService.GetProgram().GetSourceFile("/home/project/app.box")
		assert.Assert(t, updated != nil, "expected app.box to remain loaded")
		assert.Assert(t, updated != original, "expected the watched content-mapped file to be reparsed")
		assert.Assert(t, strings.Contains(updated.Text(), "export const version = 7;"), "updated app.box was not transformed: %q", updated.Text())
		assert.Assert(t, strings.Contains(updated.Text(), "export const watched = true;"), "updated app.box missing watched change: %q", updated.Text())
	})

	t.Run("unchanged content-mapped file is reused from the cache across a full rebuild", func(t *testing.T) {
		t.Parallel()
		session, utils := newSession(true)
		defer session.Close()

		ctx := context.Background()
		session.DidOpenFile(ctx, "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
		ls, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
		assert.NilError(t, err)
		boxFile := ls.GetProgram().GetSourceFile("/home/project/app.box")
		assert.Assert(t, boxFile != nil, "expected app.box to be loaded")
		assert.Assert(t, strings.Contains(boxFile.Text(), "export const version = 7;"), "app.box was not transformed: %q", boxFile.Text())

		// Changing a compiler option the mapper does not depend on (strict) forces a full program
		// rebuild while leaving app.box's content and the mapper's transform identity unchanged, so the
		// transformed file must be served from the parse cache rather than re-transformed.
		err = utils.FS().WriteFile("/home/project/tsconfig.json", `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler", "strict": false },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`)
		assert.NilError(t, err)
		session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{Uri: "file:///home/project/tsconfig.json", Type: lsproto.FileChangeTypeChanged}})

		ls, err = session.GetLanguageService(ctx, "file:///home/project/main.ts")
		assert.NilError(t, err)
		rebuiltBox := ls.GetProgram().GetSourceFile("/home/project/app.box")
		assert.Assert(t, rebuiltBox == boxFile, "expected the unchanged content-mapped file to be reused from the parse cache, not re-transformed")
	})
}

func TestContentMapperPackageMustBeInWorkspace(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name             string
		projectDirectory string
		workspaceRoots   []string
		mapperPackage    string
		mapperPath       string
		mapperTarget     string
		allowed          bool
	}{
		{
			name:             "trusted workspace",
			projectDirectory: "/home/trusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPath:       "/home/trusted/node_modules/mapper/package.json",
			allowed:          true,
		},
		{
			name:             "directory mapper in workspace",
			projectDirectory: "/home/trusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPackage:    "./mapper",
			mapperPath:       "/home/trusted/mapper/package.json",
			allowed:          true,
		},
		{
			name:             "workspace directory mapper symlinked outside",
			projectDirectory: "/home/trusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPackage:    "./mapper",
			mapperPath:       "/home/trusted/mapper",
			mapperTarget:     "/home/outside/mapper",
			allowed:          true,
		},
		{
			name:             "directory mapper outside workspace",
			projectDirectory: "/home/untrusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPackage:    "./mapper",
			mapperPath:       "/home/untrusted/mapper/package.json",
		},
		{
			name:             "loose file outside workspace",
			projectDirectory: "/home/untrusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPath:       "/home/untrusted/node_modules/mapper/package.json",
		},
		{
			name:             "no workspace",
			projectDirectory: "/home/project",
			workspaceRoots:   []string{},
			mapperPath:       "/home/project/node_modules/mapper/package.json",
		},
		{
			name:             "second multi-root workspace",
			projectDirectory: "/home/second",
			workspaceRoots:   []string{"/home/first", "/home/second"},
			mapperPath:       "/home/second/node_modules/mapper/package.json",
			allowed:          true,
		},
		{
			name:             "trusted node_modules symlinked outside",
			projectDirectory: "/home/trusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPath:       "/home/trusted/node_modules/mapper",
			mapperTarget:     "/home/outside/mapper",
			allowed:          true,
		},
		{
			name:             "untrusted node_modules symlinked inside",
			projectDirectory: "/home/untrusted",
			workspaceRoots:   []string{"/home/trusted"},
			mapperPath:       "/home/untrusted/node_modules/mapper",
			mapperTarget:     "/home/trusted/mapper",
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()

			configPath := test.projectDirectory + "/tsconfig.json"
			mainPath := test.projectDirectory + "/main.ts"
			boxPath := test.projectDirectory + "/app.box"
			mapperPackage := test.mapperPackage
			if mapperPackage == "" {
				mapperPackage = "mapper"
			}
			files := map[string]any{
				configPath: `{
					"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
					"contentMappers": [ { "package": "` + mapperPackage + `", "extensions": [".box"] } ]
				}`,
				mainPath: "import { version } from \"./app.box\";\nexport { version };\n",
				boxPath:  "export const version = #{target};\n",
			}
			if test.mapperTarget == "" {
				files[test.mapperPath] = contentmappertest.PackageJSON(contentmappertest.TransformingMapper)
			} else {
				files[test.mapperPath] = vfstest.Symlink(test.mapperTarget)
				files[test.mapperTarget+"/package.json"] = contentmappertest.PackageJSON(contentmappertest.TransformingMapper)
			}

			workspaceRoots := make([]tspath.RootedDirectoryPath, len(test.workspaceRoots))
			for i, root := range test.workspaceRoots {
				workspaceRoots[i] = tspath.RootedDirectoryPathFromAbsolute(root)
			}
			currentDirectory := tspath.RootedDirectoryPathFromAbsolute(test.projectDirectory)
			boxFilePath := tspath.RootedFilePathFromAbsolute(boxPath)
			init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
				CurrentDirectory:      currentDirectory,
				DefaultLibraryPath:    bundled.LibPath(),
				TypingsLocation:       projecttestutil.TestTypingsLocation,
				PositionEncoding:      lsproto.PositionEncodingKindUTF8,
				RunExternalCode:       true,
				InitialWorkspaceRoots: workspaceRoots,
			}, nil)
			spawner := &recordingContentMapperSpawner{inner: contentmappertest.NewSpawner()}
			init.Spawner = spawner
			session := project.NewSession(init)
			defer session.Close()

			ctx := context.Background()
			mainURI := lsproto.DocumentUri("file://" + mainPath)
			session.DidOpenFile(ctx, mainURI, 1, files[mainPath].(string), lsproto.LanguageKindTypeScript)
			languageService, err := session.GetLanguageService(ctx, mainURI)
			assert.NilError(t, err)

			configuredProject := session.Snapshot().GetDefaultProject(mainURI)
			assert.Assert(t, configuredProject != nil)
			expectedMapperCount := 0
			if test.allowed {
				expectedMapperCount = 1
			}
			assert.Equal(t, len(configuredProject.CommandLine.ContentMappers()), expectedMapperCount)
			if test.allowed {
				boxFile := languageService.GetProgram().GetSourceFile(boxFilePath)
				assert.Assert(t, boxFile != nil)
				assert.Assert(t, strings.Contains(boxFile.Text(), "export const version = 7;"))
				assert.Equal(t, spawner.spawns.Load(), int32(1))
			} else {
				assert.Assert(t, languageService.GetProgram().GetSourceFile(boxFilePath) == nil)
				assert.Equal(t, spawner.spawns.Load(), int32(0))
				assert.Assert(t, slices.ContainsFunc(configuredProject.CommandLine.GetConfigFileParsingDiagnostics(), func(diagnostic *ast.Diagnostic) bool {
					return diagnostic.Code() == diagnostics.The_content_mapper_package_0_is_outside_the_open_workspace_and_will_not_be_loaded.Code()
				}))
			}
		})
	}
}

func TestContentMapperPackageManifestChangeReloadsConfig(t *testing.T) {
	t.Parallel()
	const packageJsonPath = "/home/mapper/package.json"
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [{ "package": "mapper", "extensions": [".box"] }]
		}`,
		"/home/project/node_modules/mapper": vfstest.Symlink("/home/mapper"),
		packageJsonPath: `{
			"name": "mapper",
			"version": "1.0.0",
			"typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } }
		}`,
		"/home/project/app.box": "export const version = #{target};\n",
		"/home/project/main.ts": "import { version } from \"./app.box\";\n",
	}
	caps := &lsproto.ResolvedClientCapabilities{}
	caps.Workspace.DidChangeWatchedFiles.RelativePatternSupport = true
	ctx := lsproto.WithClientCapabilities(context.Background(), caps)
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
		WatchEnabled:       true,
	}, nil)
	init.BackgroundCtx = ctx
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	configuredProject := session.Snapshot().GetDefaultProject(mainURI)
	assert.Assert(t, configuredProject != nil)
	mappers := configuredProject.CommandLine.ContentMappers()
	assert.Equal(t, len(mappers), 1)
	assert.Equal(t, mappers[0].PackageDirectory, tspath.RootedDirectoryPath("/home/mapper"))
	session.WaitForBackgroundTasks()
	assert.Assert(t, utils.WatchesFile(packageJsonPath), "expected the invalid mapper package manifest to be watched")
	assert.Assert(t, slices.ContainsFunc(utils.Client().WatchFilesCalls(), func(call struct {
		Ctx      context.Context
		ID       project.WatcherID
		Watchers []*lsproto.FileSystemWatcher
	},
	) bool {
		return slices.ContainsFunc(call.Watchers, func(watcher *lsproto.FileSystemWatcher) bool {
			relative := watcher.GlobPattern.RelativePattern
			return relative != nil && relative.BaseUri.URI != nil && string(*relative.BaseUri.URI) == "file:///home/mapper" && relative.Pattern == "**/*"
		})
	}), "expected an external relative-pattern watcher for the mapper package")

	fixedManifest := strings.Replace(contentmappertest.PackageJSON(contentmappertest.TransformingMapper), `"version": "1.0.0"`, `"version": "2.0.0"`, 1)
	assert.Assert(t, strings.Contains(fixedManifest, `"version": "2.0.0"`))
	assert.NilError(t, utils.FS().WriteFile(packageJsonPath, fixedManifest))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  lsproto.DocumentUri("file://" + packageJsonPath),
		Type: lsproto.FileChangeTypeChanged,
	}})

	languageService, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	boxFile := languageService.GetProgram().GetSourceFile("/home/project/app.box")
	assert.Assert(t, boxFile != nil, "expected app.box in the rebuilt program")
	assert.Assert(t, strings.Contains(boxFile.Text(), "export const version = 7;"), "expected fixed mapper manifest to be reloaded: %q", boxFile.Text())
}

func TestRelativeSymlinkedContentMapperPackageManifestChangeReloadsConfig(t *testing.T) {
	t.Parallel()
	const packageJsonPath = "/home/mapper/package.json"
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [{ "package": "./mapper", "extensions": [".box"] }]
		}`,
		"/home/project/mapper": vfstest.Symlink("/home/mapper"),
		packageJsonPath: `{
			"name": "mapper",
			"version": "1.0.0",
			"typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } }
		}`,
		"/home/project/app.box": "export const version = #{target};\n",
		"/home/project/main.ts": "import { version } from \"./app.box\";\n",
	}
	caps := &lsproto.ResolvedClientCapabilities{}
	caps.Workspace.DidChangeWatchedFiles.RelativePatternSupport = true
	ctx := lsproto.WithClientCapabilities(context.Background(), caps)
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
		WatchEnabled:       true,
	}, nil)
	init.BackgroundCtx = ctx
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	configuredProject := session.Snapshot().GetDefaultProject(mainURI)
	assert.Assert(t, configuredProject != nil)
	mappers := configuredProject.CommandLine.ContentMappers()
	assert.Equal(t, len(mappers), 1)
	assert.Equal(t, mappers[0].PackageDirectory, tspath.RootedDirectoryPath("/home/mapper"))
	session.WaitForBackgroundTasks()
	assert.Assert(t, utils.WatchesFile(packageJsonPath), "expected the mapper package manifest to be watched")

	fixedManifest := contentmappertest.PackageJSON(contentmappertest.TransformingMapper)
	assert.NilError(t, utils.FS().WriteFile(packageJsonPath, fixedManifest))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  lsproto.DocumentUri("file://" + packageJsonPath),
		Type: lsproto.FileChangeTypeChanged,
	}})

	languageService, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	boxFile := languageService.GetProgram().GetSourceFile("/home/project/app.box")
	assert.Assert(t, boxFile != nil, "expected app.box in the rebuilt program")
	assert.Assert(t, strings.Contains(boxFile.Text(), "export const version = 7;"), "expected fixed mapper manifest to be reloaded: %q", boxFile.Text())
}

func TestContentMapperSupplementalFileClonedOnEdit(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{ "compilerOptions": { "strict": true }, "contentMappers": [{ "package": "mapper", "extensions": [".box"] }] }`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.SupplementalMapper),
		"/home/project/app.box":                          "declare const supplementalValue: number;\n",
		"/home/project/extra.d.ts":                       "interface Extra {}\n",
		"/home/project/main.ts":                          "const value: number = supplementalValue;\n",
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	languageService, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	oldProgram := languageService.GetProgram()
	oldCanonical := oldProgram.GetSourceFile("/home/project/app.box")
	oldSupplemental := oldCanonical.SupplementalSourceFiles()
	assert.Equal(t, len(oldSupplemental), 1)
	assert.Equal(t, oldSupplemental[0].FileName().AsString(), "/home/project/app.box.0.ts")
	assert.Equal(t, oldSupplemental[0].PathKey(), tspath.PathKey("/home/project/app.box.0.ts"))
	assert.Equal(t, oldSupplemental[0].Hash, oldCanonical.Hash)
	assert.Assert(t, oldProgram.GetSourceFileByPath(oldSupplemental[0].PathKey()) == oldSupplemental[0])
	assert.Assert(t, oldProgram.FilesByPath()[oldSupplemental[0].PathKey()] == oldSupplemental[0])

	assert.NilError(t, utils.FS().WriteFile("/home/project/app.box", "declare const supplementalValue: string;\n"))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///home/project/app.box",
		Type: lsproto.FileChangeTypeChanged,
	}})
	languageService, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	updatedSnapshot := session.Snapshot()
	configuredProject := updatedSnapshot.GetDefaultProject(mainURI)
	assert.Equal(t, configuredProject.ProgramUpdateKind, project.ProgramUpdateKindCloned)

	newProgram := languageService.GetProgram()
	newCanonical := newProgram.GetSourceFile("/home/project/app.box")
	newSupplemental := newCanonical.SupplementalSourceFiles()
	assert.Equal(t, len(newSupplemental), 1)
	assert.Equal(t, newSupplemental[0].PathKey(), oldSupplemental[0].PathKey())
	assert.Assert(t, newCanonical != oldCanonical)
	assert.Assert(t, newSupplemental[0] != oldSupplemental[0])
	assert.Equal(t, newSupplemental[0].Hash, newCanonical.Hash)
	assert.Assert(t, newSupplemental[0].Hash != oldSupplemental[0].Hash)
	assert.Assert(t, newProgram.FilesByPath()[newSupplemental[0].PathKey()] == newSupplemental[0])
	assert.Assert(t, strings.Contains(newSupplemental[0].Text(), "supplementalValue: string"))
	mainFile := newProgram.GetSourceFile("/home/project/main.ts")
	diagnostics := newProgram.GetSemanticDiagnostics(ctx, mainFile)
	assert.Assert(t, slices.ContainsFunc(diagnostics, func(diagnostic *ast.Diagnostic) bool { return diagnostic.Code() == 2322 }))

	// Changing the supplemental file's reference graph must fall back from cloning to a full rebuild.
	assert.NilError(t, utils.FS().WriteFile("/home/project/app.box", "/// <reference path=\"./extra.d.ts\" />\ndeclare const supplementalValue: string;\n"))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///home/project/app.box",
		Type: lsproto.FileChangeTypeChanged,
	}})
	_, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	configuredProject = session.Snapshot().GetDefaultProject(mainURI)
	assert.Equal(t, configuredProject.ProgramUpdateKind, project.ProgramUpdateKindSameFileNames)
}

func TestContentMapperModuleExtensionClonedOnUnrelatedEdit(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{ "compilerOptions": { "rewriteRelativeImportExtensions": true }, "contentMappers": [{ "package": "mapper", "extensions": [".box"], "outputExtensions": { ".box": ".mjs" } }] }`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.ModuleVerbatimMapper),
		"/home/project/app.box":                          "export const value = 1;\n",
		"/home/project/main.ts":                          `import { value } from "./app.box"; value;`,
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	languageService, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	mappedFile := languageService.GetProgram().GetSourceFile("/home/project/app.box")
	assert.Assert(t, mappedFile != nil)
	assert.Equal(t, mappedFile.VirtualFileName().AsString(), "/home/project/app.box.mts")
	assert.Assert(t, mappedFile.ParseOptions().ExternalModuleIndicatorOptions.Force)

	session.DidChangeFile(ctx, mainURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{{
		WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: `import { value } from "./app.box"; value + 1;`},
	}})
	languageService, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	configuredProject := session.Snapshot().GetDefaultProject(mainURI)
	assert.Equal(t, configuredProject.ProgramUpdateKind, project.ProgramUpdateKindCloned)
	assert.Assert(t, languageService.GetProgram().GetSourceFile("/home/project/app.box") == mappedFile)
}

func TestContentMapperModuleFormatChangeRebuilds(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{ "compilerOptions": { "module": "nodenext", "importHelpers": true, "noEmit": true, "rewriteRelativeImportExtensions": true }, "contentMappers": [{ "package": "mapper", "extensions": [".box"], "outputExtensions": { ".box": ".cjs" } }] }`,
		"/home/project/package.json":                     `{ "name": "project" }`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.FormatVerbatimMapper),
		"/home/project/node_modules/tslib/package.json":  `{ "name": "tslib", "version": "1.0.0", "exports": { ".": { "import": "./tslib.d.mts", "require": "./tslib.d.ts" } } }`,
		"/home/project/node_modules/tslib/tslib.d.mts":   "export {};\n",
		"/home/project/node_modules/tslib/tslib.d.ts":    "export {};\n",
		"/home/project/app.box":                          "// cjs\nexport const value = 1;\n",
		"/home/project/main.ts":                          "export {};\n",
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)

	assert.NilError(t, utils.FS().WriteFile("/home/project/app.box", "// esm\nexport const value = 1;\n"))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///home/project/app.box",
		Type: lsproto.FileChangeTypeChanged,
	}})
	languageService, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	assert.Assert(t, session.Snapshot().GetDefaultProject(mainURI).ProgramUpdateKind != project.ProgramUpdateKindCloned)
	program := languageService.GetProgram()
	mappedFile := program.GetSourceFile("/home/project/app.box")
	assert.Equal(t, mappedFile.Text(), "// esm\nexport const value = 1;\n")
	fileDiagnostics := program.GetSyntacticDiagnostics(ctx, mappedFile)
	assert.Equal(t, len(fileDiagnostics), 1)
	assert.Equal(t, fileDiagnostics[0].Code(), diagnostics.The_content_mapper_0_returned_virtual_extension_1_whose_module_format_does_not_match_declaration_output_2.Code())

	assert.NilError(t, utils.FS().WriteFile("/home/project/tsconfig.json", strings.ReplaceAll(files["/home/project/tsconfig.json"].(string), ".cjs", ".mjs")))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///home/project/tsconfig.json",
		Type: lsproto.FileChangeTypeChanged,
	}})
	languageService, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	program = languageService.GetProgram()
	mappedFile = program.GetSourceFile("/home/project/app.box")
	assert.Equal(t, mappedFile.VirtualFileName().AsString(), "/home/project/app.box.mts")
	assert.Equal(t, program.GetSourceFileMetaData(mappedFile.PathKey()).ImpliedNodeFormat, core.ModuleKindESNext)
	tslib := program.GetResolvedModuleFromModuleSpecifier(mappedFile, program.GetImportHelpersImportSpecifier(mappedFile.PathKey()))
	assert.Equal(t, tslib.ResolvedFileName.AsString(), "/home/project/node_modules/tslib/tslib.d.mts")
}

func TestContentMapperModuleFormatDiagnosticsSurviveEdits(t *testing.T) {
	t.Parallel()
	for _, mapper := range []string{contentmappertest.VerbatimMapper, contentmappertest.SupplementalMapper} {
		t.Run(mapper, func(t *testing.T) {
			t.Parallel()
			files := map[string]any{
				"/home/project/tsconfig.json":                    `{ "compilerOptions": { "module": "nodenext", "moduleDetection": "force", "rewriteRelativeImportExtensions": true }, "contentMappers": [{ "package": "mapper", "extensions": [".box"], "outputExtensions": { ".box": ".mjs" } }] }`,
				"/home/project/package.json":                     `{"type":"commonjs"}`,
				"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(mapper),
				"/home/project/app.box":                          "export const value = 1;",
				"/home/project/main.ts":                          "export {};",
			}
			init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
				CurrentDirectory:   "/home/project",
				DefaultLibraryPath: bundled.LibPath(),
				PositionEncoding:   lsproto.PositionEncodingKindUTF8,
				RunExternalCode:    true,
			}, nil)
			init.Spawner = contentmappertest.NewSpawner()
			cache := project.NewContentMappedParseCache(project.RefCountCacheOptions{})
			init.ContentMappedParseCache = cache
			session := project.NewSession(init)
			var keys []project.ContentMappedParseCacheKey
			defer func() {
				session.Close()
				for _, key := range keys {
					assert.Assert(t, !cache.Has(key), "transform bundle remains cached after session disposal")
				}
			}()

			ctx := t.Context()
			mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
			session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
			for i := range 3 {
				if i != 0 {
					assert.NilError(t, utils.FS().WriteFile("/home/project/app.box", fmt.Sprintf("export const value = %d;", i+1)))
					session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
						Uri:  "file:///home/project/app.box",
						Type: lsproto.FileChangeTypeChanged,
					}})
				}
				languageService, err := session.GetLanguageService(ctx, mainURI)
				assert.NilError(t, err)
				program := languageService.GetProgram()
				file := program.GetSourceFile("/home/project/app.box")
				assert.Assert(t, file != nil)
				fileDiagnostics := program.GetSyntacticDiagnostics(ctx, file)
				assert.Equal(t, len(fileDiagnostics), 1)
				assert.Equal(t, fileDiagnostics[0].Code(), diagnostics.The_content_mapper_0_returned_virtual_extension_1_whose_module_format_does_not_match_declaration_output_2.Code())
				if i != 0 {
					assert.Equal(t, session.Snapshot().GetDefaultProject(mainURI).ProgramUpdateKind, project.ProgramUpdateKindCloned)
				}
				keys = append(keys, project.ContentMappedParseCacheKey{SourceFileParseOptions: file.ContentMapperParseOptions(), Hash: file.Hash})
			}
			assert.Assert(t, cache.Has(keys[len(keys)-1]), "the program must retain its acquired transform bundle")
			if mapper == contentmappertest.SupplementalMapper {
				languageService, err := session.GetLanguageService(ctx, mainURI)
				assert.NilError(t, err)
				assert.Equal(t, len(languageService.GetProgram().GetSourceFile("/home/project/app.box").SupplementalSourceFiles()), 1)
			}
		})
	}
}

func TestContentMapperLocaleChange(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{ "contentMappers": [ { "package": "mapper", "extensions": [".box"] } ] }`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.VerbatimMapper),
		"/home/project/app.box":                          "export const value = 1;\n",
		"/home/project/main.ts":                          `import { value } from "./app.box"; value;`,
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	spawner := &recordingContentMapperSpawner{inner: contentmappertest.NewSpawner()}
	init.Spawner = spawner

	var localeMu sync.RWMutex
	currentLocale := locale.Default
	utils.Client().GetLocaleFunc = func() locale.Locale {
		localeMu.RLock()
		defer localeMu.RUnlock()
		return currentLocale
	}
	utils.Client().SetLocaleFunc = func(value string) {
		updated, ok := locale.Parse(value)
		assert.Assert(t, ok)
		localeMu.Lock()
		currentLocale = updated
		localeMu.Unlock()
	}

	session := project.NewSession(init)
	defer session.Close()
	ctx := locale.WithLocale(context.Background(), locale.Default)
	localeReads := len(utils.Client().GetLocaleCalls())
	session.DidOpenFile(ctx, "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, "file:///home/project/main.ts")
	assert.NilError(t, err)
	// Snapshot adoption reads the current locale for its background work; project construction should not.
	assert.Equal(t, len(utils.Client().GetLocaleCalls()), localeReads+1)
	assert.Equal(t, spawner.spawns.Load(), int32(1))

	preferences := session.Config()
	preferences.Locale = "fr"
	session.Configure(preferences)
	assert.Equal(t, spawner.closes.Load(), int32(1))

	_, err = session.GetLanguageService(context.Background(), "file:///home/project/main.ts")
	assert.NilError(t, err)
	assert.Equal(t, spawner.spawns.Load(), int32(2))
}

func TestContentMappedExternalModuleDiagnostics(t *testing.T) {
	t.Parallel()
	const mainURI = lsproto.DocumentUri("file:///home/project/main.ts")
	const mainText = `import { value } from "lib/x"; export const result: string = value;`
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "module": "preserve", "moduleResolution": "bundler", "strict": true },
			"contentMappers": [{ "package": "mapper", "extensions": [".box"] }]
		}`,
		"/home/project/main.ts":                          mainText,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
		"/home/project/node_modules/lib/package.json":    `{ "name": "lib", "exports": { "./x": { "types": "./x.box" } } }`,
		"/home/project/node_modules/lib/x.box":           "export const value: number = 1;",
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := core.WithCheckerLifetime(projecttestutil.WithRequestID(context.Background()), core.CheckerLifetimeDiagnostics)
	session.DidOpenFile(ctx, mainURI, 1, mainText, lsproto.LanguageKindTypeScript)
	service, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	report, err := service.ProvideDiagnostics(ctx, mainURI)
	assert.NilError(t, err)
	codes := core.Map(report.FullDocumentDiagnosticReport.Items, (*lsproto.Diagnostic).CodeAsString)
	assert.DeepEqual(t, codes, []string{"Code(2322)"})
}

func TestDynamicContentMapperInProject(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{ "contentMappers": [ { "package": "mapper", "extensions": [".box"], "options": { "mode": "project" } } ] }`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
		"/home/project/mapper.config.json":               `{ "version": 1 }`,
		"/home/project/app.box":                          "export const value = 1;\n",
		"/home/project/main.ts":                          `import { value } from "./app.box"; value;`,
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	session.DidOpenFile(context.Background(), "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	languageService, err := session.GetLanguageService(context.Background(), "file:///home/project/main.ts")
	assert.NilError(t, err)
	mappedFile := languageService.GetProgram().GetSourceFile("/home/project/app.box")
	assert.Assert(t, mappedFile != nil)
	assert.Assert(t, !mappedFile.IsContentMapperFailureStub())

	program := languageService.GetProgram()
	assert.NilError(t, utils.FS().WriteFile("/home/project/mapper.config.json", `{ "version": 2 }`))
	session.DidChangeWatchedFiles(context.Background(), []*lsproto.FileEvent{{
		Uri:  "file:///home/project/mapper.config.json",
		Type: lsproto.FileChangeTypeChanged,
	}})
	languageService, err = session.GetLanguageService(context.Background(), "file:///home/project/main.ts")
	assert.NilError(t, err)
	assert.Assert(t, languageService.GetProgram() != program)
	mappedFile = languageService.GetProgram().GetSourceFile("/home/project/app.box")
	assert.Assert(t, mappedFile != nil)
	assert.Assert(t, !mappedFile.IsContentMapperFailureStub())
}

func TestDynamicContentMapperRefreshesForSavedOverlay(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name           string
		save           bool
		watch          bool
		editAfterSave  bool
		openAfterWatch bool
		closeAfterSave bool
	}{
		{name: "save", save: true},
		{name: "watch", watch: true},
		{name: "save and watch", save: true, watch: true},
		{name: "save then edit", save: true, editAfterSave: true},
		{name: "watch then open", watch: true, openAfterWatch: true},
		{name: "save then close", save: true, closeAfterSave: true},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			files := map[string]any{
				"/home/project/tsconfig.json":                    `{ "contentMappers": [{ "package": "mapper", "extensions": [".box"] }] }`,
				"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
				"/home/project/mapper.config.json":               `{ "version": 1 }`,
				"/home/project/app.box":                          "export const value = 1;\n",
				"/home/project/main.ts":                          `import { value } from "./app.box"; value;`,
			}
			init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
				CurrentDirectory:   "/home/project",
				DefaultLibraryPath: bundled.LibPath(),
				TypingsLocation:    projecttestutil.TestTypingsLocation,
				PositionEncoding:   lsproto.PositionEncodingKindUTF8,
				RunExternalCode:    true,
			}, nil)
			lifecycle := &contentmappertest.ProjectLifecycle{}
			init.Spawner = contentmappertest.NewSpawnerWithProjectLifecycle(lifecycle)
			session := project.NewSession(init)
			defer session.Close()

			ctx := context.Background()
			mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
			configURI := lsproto.DocumentUri("file:///home/project/mapper.config.json")
			session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
			if !test.openAfterWatch {
				session.DidOpenFile(ctx, configURI, 1, files["/home/project/mapper.config.json"].(string), lsproto.LanguageKindJSON)
			}
			languageService, err := session.GetLanguageService(ctx, mainURI)
			assert.NilError(t, err)
			opens := lifecycle.Opens.Load()
			closes := lifecycle.Closes.Load()
			assert.Assert(t, opens > 0)

			const savedContent = `{ "version": 2 }`
			if !test.openAfterWatch {
				session.DidChangeFile(ctx, configURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: savedContent},
				}})
				// Flush the edit before saving; the mapper cannot observe unsaved overlay content.
				languageService, err = session.GetLanguageService(ctx, mainURI)
				assert.NilError(t, err)
			}
			assert.Equal(t, lifecycle.Opens.Load(), opens)
			assert.Equal(t, lifecycle.Closes.Load(), closes)
			program := languageService.GetProgram()

			assert.NilError(t, utils.FS().WriteFile(configURI.FileName(), savedContent))
			if test.save {
				session.DidSaveFile(ctx, configURI)
			}
			if test.watch {
				session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{Uri: configURI, Type: lsproto.FileChangeTypeChanged}})
			}
			if test.editAfterSave {
				session.DidChangeFile(ctx, configURI, 3, []lsproto.TextDocumentContentChangePartialOrWholeDocument{{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: `{ "version": 3 }`},
				}})
			}
			if test.openAfterWatch {
				session.DidOpenFile(ctx, configURI, 1, savedContent, lsproto.LanguageKindJSON)
			}
			if test.closeAfterSave {
				session.DidCloseFile(ctx, configURI)
			}
			session.WaitForBackgroundTasks()
			languageService, err = session.GetLanguageService(ctx, mainURI)
			assert.NilError(t, err)
			assert.Equal(t, lifecycle.Closes.Load(), closes+1)
			assert.Equal(t, lifecycle.Opens.Load(), opens+1)
			assert.Assert(t, languageService.GetProgram() != program)

			session.DidSaveFile(ctx, mainURI)
			session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{Uri: mainURI, Type: lsproto.FileChangeTypeChanged}})
			session.WaitForBackgroundTasks()
			_, err = session.GetLanguageService(ctx, mainURI)
			assert.NilError(t, err)
			assert.Equal(t, lifecycle.Opens.Load(), opens+1)
		})
	}
}

func TestDynamicContentMapperRefreshesForWatchedOverlayAlias(t *testing.T) {
	t.Parallel()
	const projectDirectory = "/home/project/node_modules/pkg"
	const configContent = `{ "version": 1 }`
	const mainContent = `import { value } from "./app.box"; value;`
	files := map[string]any{
		projectDirectory: vfstest.Symlink("/packages/pkg"),
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
		"/packages/pkg/tsconfig.json":                    `{ "compilerOptions": { "resolveJsonModule": true }, "files": ["main.ts", "mapper.config.json"], "contentMappers": [{ "package": "mapper", "extensions": [".box"] }] }`,
		"/packages/pkg/mapper.config.json":               configContent,
		"/packages/pkg/app.box":                          "export const value = 1;\n",
		"/packages/pkg/main.ts":                          mainContent,
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   projectDirectory,
		DefaultLibraryPath: bundled.LibPath(),
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	lifecycle := &contentmappertest.ProjectLifecycle{}
	init.Spawner = contentmappertest.NewSpawnerWithProjectLifecycle(lifecycle)
	session := project.NewSession(init)
	defer session.Close()

	ctx := t.Context()
	mainURI := lsproto.DocumentUri("file://" + projectDirectory + "/main.ts")
	configURI := lsproto.DocumentUri("file://" + projectDirectory + "/mapper.config.json")
	session.DidOpenFile(ctx, mainURI, 1, mainContent, lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	session.DidOpenFile(ctx, configURI, 1, configContent, lsproto.LanguageKindJSON)
	_, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	opens := lifecycle.Opens.Load()
	closes := lifecycle.Closes.Load()
	assert.Assert(t, opens > 0)

	session.DidChangeFile(ctx, configURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{{
		WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: `{ "version": 3 }`},
	}})
	_, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	assert.Equal(t, lifecycle.Opens.Load(), opens)
	assert.Equal(t, lifecycle.Closes.Load(), closes)

	assert.NilError(t, utils.FS().WriteFile("/packages/pkg/mapper.config.json", `{ "version": 2 }`))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///packages/pkg/mapper.config.json",
		Type: lsproto.FileChangeTypeChanged,
	}})
	session.WaitForBackgroundTasks()
	_, err = session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)
	assert.Equal(t, lifecycle.Opens.Load(), opens+1)
	assert.Equal(t, lifecycle.Closes.Load(), closes+1)
	content, ok := session.Snapshot().ReadFile(configURI.FileName())
	assert.Assert(t, ok)
	assert.Equal(t, content, `{ "version": 3 }`)
}

func TestDynamicContentMapperRefreshesForMixedWatchBatches(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name   string
		events func() []*lsproto.FileEvent
	}{
		{
			name: "excessive events",
			events: func() []*lsproto.FileEvent {
				events := make([]*lsproto.FileEvent, 1001)
				for i := range events {
					events[i] = &lsproto.FileEvent{Uri: lsproto.DocumentUri(fmt.Sprintf("file:///home/project/noise-%d.ts", i)), Type: lsproto.FileChangeTypeChanged}
				}
				events[0] = &lsproto.FileEvent{Uri: "file:///home/project/mapper.config.json", Type: lsproto.FileChangeTypeChanged}
				events[1] = &lsproto.FileEvent{Uri: "file:///home/project/main.ts", Type: lsproto.FileChangeTypeChanged}
				return events
			},
		},
		{
			name: "changed files make project fully dirty before mapper deletion",
			events: func() []*lsproto.FileEvent {
				return []*lsproto.FileEvent{
					{Uri: "file:///home/project/main.ts", Type: lsproto.FileChangeTypeChanged},
					{Uri: "file:///home/project/app.box", Type: lsproto.FileChangeTypeChanged},
					{Uri: "file:///home/project/mapper.config.json", Type: lsproto.FileChangeTypeDeleted},
				}
			},
		},
		{
			name: "changed files make project fully dirty before mapper creation",
			events: func() []*lsproto.FileEvent {
				return []*lsproto.FileEvent{
					{Uri: "file:///home/project/main.ts", Type: lsproto.FileChangeTypeChanged},
					{Uri: "file:///home/project/app.box", Type: lsproto.FileChangeTypeChanged},
					{Uri: "file:///home/project/mapper.config.json", Type: lsproto.FileChangeTypeCreated},
				}
			},
		},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			files := map[string]any{
				"/home/project/tsconfig.json":                    `{ "contentMappers": [{ "package": "mapper", "extensions": [".box"] }] }`,
				"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
				"/home/project/mapper.config.json":               `{ "version": 1 }`,
				"/home/project/app.box":                          "export const value = 1;\n",
				"/home/project/main.ts":                          `import { value } from "./app.box"; value;`,
			}
			init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
				CurrentDirectory:   "/home/project",
				DefaultLibraryPath: bundled.LibPath(),
				TypingsLocation:    projecttestutil.TestTypingsLocation,
				PositionEncoding:   lsproto.PositionEncodingKindUTF8,
				RunExternalCode:    true,
			}, nil)
			lifecycle := &contentmappertest.ProjectLifecycle{}
			init.Spawner = contentmappertest.NewSpawnerWithProjectLifecycle(lifecycle)
			session := project.NewSession(init)
			defer session.Close()

			ctx := context.Background()
			mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
			session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
			_, err := session.GetLanguageService(ctx, mainURI)
			assert.NilError(t, err)
			assert.Equal(t, lifecycle.Opens.Load(), int32(1))
			assert.Equal(t, lifecycle.Closes.Load(), int32(0))

			session.DidChangeWatchedFiles(ctx, test.events())
			session.WaitForBackgroundTasks()
			_, err = session.GetLanguageService(ctx, mainURI)
			assert.NilError(t, err)
			assert.Equal(t, lifecycle.Closes.Load(), int32(1))
			assert.Equal(t, lifecycle.Opens.Load(), int32(2))
		})
	}
}

func TestUnusedDynamicContentMapperIsNotOpened(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{ "contentMappers": [{ "package": "mapper", "extensions": [".box"] }] }`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.DynamicVerbatimMapper),
		"/home/project/main.ts":                          `export const value = 1;`,
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	lifecycle := &contentmappertest.ProjectLifecycle{}
	init.Spawner = contentmappertest.NewSpawnerWithProjectLifecycle(lifecycle)
	session := project.NewSession(init)
	defer session.Close()

	uri := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(context.Background(), uri, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(context.Background(), uri)
	assert.NilError(t, err)
	assert.Equal(t, lifecycle.Opens.Load(), int32(0))
}

func TestContentMappersInParallelProjectReferences(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"files": ["src/index.d.ts"],
			"references": [{ "path": "./a" }, { "path": "./b" }]
		}`,
		"/home/project/src/index.d.ts": "export {};",
		"/home/project/a/tsconfig.json": `{
			"compilerOptions": { "composite": true },
			"files": ["../src/index.d.ts"],
			"contentMappers": [{ "package": "mapper", "extensions": [".vue"] }]
		}`,
		"/home/project/b/tsconfig.json": `{
			"compilerOptions": { "composite": true },
			"files": ["../src/index.d.ts"],
			"contentMappers": [{ "package": "mapper", "extensions": [".svelte"] }]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	uri := lsproto.DocumentUri("file:///home/project/src/index.d.ts")
	session.DidOpenFile(context.Background(), uri, 1, files["/home/project/src/index.d.ts"].(string), lsproto.LanguageKindTypeScript)
	session.WaitForBackgroundTasks()
	calls := utils.Client().RegisterContentMapperSelectorsCalls()
	assert.Assert(t, len(calls) > 0)
	assert.DeepEqual(t, calls[len(calls)-1].Selectors, []project.ContentMapperSelector{
		{Pattern: "**/*.svelte", Extension: ".svelte"}, {Pattern: "**/*.vue", Extension: ".vue"},
	})
}

func TestContentMapperOpenFileExcludedByConfigChange(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler", "strict": true },
			"include": ["src"],
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/project/src/app.box":                      "export const version = #{target};\n",
		"/home/project/src/main.ts":                      "export const main = true;\n",
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	boxURI := lsproto.DocumentUri("file:///home/project/src/app.box")
	session.SetContentMapperContributions(ctx, project.ContentMapperContributions{
		Mappers: []*contentmapper.Mapper{{
			Package: "test.extension", Extensions: []string{".box"},
			Name: "mapper", Version: "1.0.0", Exec: []string{contentmappertest.TransformingMapper}, CompilerOptions: contentmappertest.DeclaredOptions,
			PackageDirectory: "/home/project",
			ContributionID:   "test.extension[0]",
		}},
		Extensions: []string{".box"},
	}, nil)
	session.DidOpenFile(ctx, boxURI, 1, files["/home/project/src/app.box"].(string), lsproto.LanguageKind("box"))
	languageService, err := session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	assert.Assert(t, languageService.GetProgram().GetSourceFile("/home/project/src/app.box") != nil)

	assert.NilError(t, utils.FS().WriteFile("/home/project/tsconfig.json", `{
		"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler", "strict": true },
		"include": ["src/**/*.ts"],
		"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
	}`))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///home/project/tsconfig.json",
		Type: lsproto.FileChangeTypeChanged,
	}})
	session.WaitForBackgroundTasks()

	// The background update removes app.box from the configured project, but inferred
	// project cleanup is deferred until the next file open.
	assert.Assert(t, session.Snapshot().GetDefaultProject(boxURI) == nil)
	mainURI := lsproto.DocumentUri("file:///home/project/src/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/src/main.ts"].(string), lsproto.LanguageKindTypeScript)

	languageService, err = session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	defaultProject := session.Snapshot().GetDefaultProject(boxURI)
	assert.Assert(t, defaultProject != nil, "expected a default project for the open app.box")
	assert.Equal(t, defaultProject.Kind, project.KindInferred)
	boxFile := languageService.GetProgram().GetSourceFile("/home/project/src/app.box")
	assert.Assert(t, boxFile != nil, "expected the open app.box in the inferred project")
	assert.Assert(t, boxFile.ContentMapper() != "", "expected app.box to retain its content mapper")
	assert.Assert(t, !strings.Contains(boxFile.Text(), "#{target}"), "expected app.box to be transformed: %q", boxFile.Text())
}

func TestContentMapperRemovalWithOpenFile(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/project/app.box":                          "export const version = #{target};\n",
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	spawner := &recordingContentMapperSpawner{inner: contentmappertest.NewSpawner()}
	init.Spawner = spawner
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	boxURI := lsproto.DocumentUri("file:///home/project/app.box")
	session.DidOpenFile(ctx, boxURI, 1, files["/home/project/app.box"].(string), lsproto.LanguageKind("box"))
	languageService, err := session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	assert.Assert(t, languageService.GetProgram().GetSourceFile("/home/project/app.box").ContentMapper() != "")
	assert.Equal(t, spawner.spawns.Load(), int32(1))
	assert.Equal(t, spawner.closes.Load(), int32(0))
	for version := int32(2); version <= 4; version++ {
		session.DidChangeFile(ctx, boxURI, version, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
			{WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{Text: fmt.Sprintf("export const version = %d;\n", version)}},
		})
		_, err = session.GetLanguageService(ctx, boxURI)
		assert.NilError(t, err)
		assert.Equal(t, spawner.spawns.Load(), int32(1), "snapshot clone should reuse the mapper process")
		assert.Equal(t, spawner.closes.Load(), int32(0), "snapshot clone should preserve overlapping ownership")
	}
	releaseOldSnapshot, err := session.WithLanguageServiceAndSnapshot(ctx, boxURI, func(_ *ls.LanguageService, _ *project.Snapshot) (func() error, error) {
		return func() error { return nil }, nil
	})
	assert.NilError(t, err)

	assert.NilError(t, utils.FS().WriteFile("/home/project/tsconfig.json", `{
		"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" }
	}`))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{
		Uri:  "file:///home/project/tsconfig.json",
		Type: lsproto.FileChangeTypeChanged,
	}})

	_, err = session.GetLanguageService(ctx, boxURI)
	assert.ErrorContains(t, err, "no project found")
	assert.Assert(t, session.Snapshot().GetFile("/home/project/app.box") != nil, "overlay should remain until didClose")
	assert.Assert(t, session.Snapshot().GetDefaultProject(boxURI) == nil, "unsupported file should not be in a project")

	session.WaitForBackgroundTasks()
	assert.Equal(t, spawner.closes.Load(), int32(0), "live old snapshot should retain the mapper process")
	assert.NilError(t, releaseOldSnapshot())
	assert.Equal(t, spawner.closes.Load(), int32(1), "process should close after the final live snapshot is released")
	calls := utils.Client().RegisterContentMapperSelectorsCalls()
	assert.Assert(t, len(calls) > 0, "expected content mapper registration updates")
	assert.Equal(t, len(calls[len(calls)-1].Selectors), 0, "expected content mapper selectors to be unregistered")

	session.DidCloseFile(ctx, boxURI)
	_, err = session.GetLanguageService(ctx, boxURI)
	assert.ErrorContains(t, err, "no project found")
}

func TestContentMapperProcessSharedAcrossProjects(t *testing.T) {
	t.Parallel()
	config := func(extension string) string {
		return fmt.Sprintf(`{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [ { "package": "mapper", "extensions": [%q] } ]
		}`, extension)
	}
	files := map[string]any{
		"/home/a/tsconfig.json":                    config(".box"),
		"/home/a/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/a/app.box":                          "export const a = 1;\n",
		"/home/b/tsconfig.json":                    config(".panel"),
		"/home/b/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/b/app.panel":                        "export const b = 1;\n",
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	spawner := &recordingContentMapperSpawner{inner: contentmappertest.NewSpawner()}
	init.Spawner = spawner
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	aURI := lsproto.DocumentUri("file:///home/a/app.box")
	bURI := lsproto.DocumentUri("file:///home/b/app.panel")
	session.DidOpenFile(ctx, aURI, 1, files["/home/a/app.box"].(string), lsproto.LanguageKind("box"))
	_, err := session.GetLanguageService(ctx, aURI)
	assert.NilError(t, err)
	session.DidOpenFile(ctx, bURI, 1, files["/home/b/app.panel"].(string), lsproto.LanguageKind("panel"))
	_, err = session.GetLanguageService(ctx, bURI)
	assert.NilError(t, err)
	assert.Equal(t, spawner.spawns.Load(), int32(1), "same mapper identity should share one process")

	assert.NilError(t, utils.FS().WriteFile("/home/a/tsconfig.json", `{}`))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{Uri: "file:///home/a/tsconfig.json", Type: lsproto.FileChangeTypeChanged}})
	_, err = session.GetLanguageService(ctx, aURI)
	assert.ErrorContains(t, err, "no project found")
	assert.Equal(t, spawner.closes.Load(), int32(0), "second project still owns the shared process")

	assert.NilError(t, utils.FS().WriteFile("/home/b/tsconfig.json", `{}`))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{Uri: "file:///home/b/tsconfig.json", Type: lsproto.FileChangeTypeChanged}})
	_, err = session.GetLanguageService(ctx, bURI)
	assert.ErrorContains(t, err, "no project found")
	assert.Equal(t, spawner.closes.Load(), int32(1), "final project owner should close the shared process")
}

func TestContentMapperInferredProjectUsesExtensionContributions(t *testing.T) {
	t.Parallel()
	files := map[string]any{
		"/home/configured/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/configured/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/configured/main.ts":                          "export const main = true;\n",
		"/home/loose/app.box":                               "export const version = #{target};\n",
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	configuredURI := lsproto.DocumentUri("file:///home/configured/main.ts")
	session.DidOpenFile(ctx, configuredURI, 1, files["/home/configured/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, configuredURI)
	assert.NilError(t, err)

	boxURI := lsproto.DocumentUri("file:///home/loose/app.box")
	session.DidOpenFile(ctx, boxURI, 1, files["/home/loose/app.box"].(string), lsproto.LanguageKind("box"))
	_, err = session.GetLanguageService(ctx, boxURI)
	assert.ErrorContains(t, err, "no project found", "configured mapper must not leak into inferred projects")
	session.SetContentMapperContributions(ctx, project.ContentMapperContributions{
		Mappers: []*contentmapper.Mapper{{
			Package: "test.extension", Extensions: []string{".box"},
			Name: "mapper", Version: "1.0.0", Exec: []string{contentmappertest.TransformingMapper}, CompilerOptions: contentmappertest.DeclaredOptions,
			PackageDirectory: "/home",
			ContributionID:   "test.extension[0]",
		}},
		Extensions: []string{".box"},
	}, []lsproto.DocumentUri{boxURI})
	languageService, err := session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	defaultProject := session.Snapshot().GetDefaultProject(boxURI)
	assert.Assert(t, defaultProject != nil, "expected a default project for the loose app.box")
	assert.Equal(t, defaultProject.Kind, project.KindInferred)
	boxFile := languageService.GetProgram().GetSourceFile("/home/loose/app.box")
	assert.Assert(t, boxFile != nil, "expected loose app.box in the inferred project")
	assert.Assert(t, boxFile.ContentMapper() != "", "expected loose app.box to use the extension contribution")
	assert.Assert(t, !strings.Contains(boxFile.Text(), "#{target}"), "expected loose app.box to be transformed: %q", boxFile.Text())
}

func TestContentMapperInferredProjectSurvivesTypingsInstall(t *testing.T) {
	t.Parallel()
	// A loose content-mapped file lands in the inferred project with an extension content mapper.
	// When ATA finishes installing typings, the inferred program rebuilds with the
	// typings-augmented command line; if that command line drops the content mappers, the
	// otherwise unsupported root file is parsed as plain TypeScript with an unknown script kind and the
	// server panics.
	files := map[string]any{
		"/home/configured/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/configured/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/configured/main.ts":                          "export const main = true;\n",
		"/home/loose/app.box":                               "export const version = #{target};\n",
		"/home/package.json":                                `{"name":"loose","dependencies":{"jquery":"^3.1.0"}}`,
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		LoggingEnabled:     true,
		RunExternalCode:    true,
	}, &projecttestutil.TypingsInstallerOptions{
		PackageToFile: map[string]string{
			"jquery": `declare const $: { x: number }`,
		},
	})
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	session.SetContentMapperContributions(ctx, project.ContentMapperContributions{
		Mappers: []*contentmapper.Mapper{{
			Package: "test.extension", Extensions: []string{".box"},
			Name: "mapper", Version: "1.0.0", Exec: []string{contentmappertest.TransformingMapper}, CompilerOptions: contentmappertest.DeclaredOptions,
			PackageDirectory: "/home",
			ContributionID:   "test.extension[0]",
		}},
		Extensions: []string{".box"},
	}, nil)
	configuredURI := lsproto.DocumentUri("file:///home/configured/main.ts")
	session.DidOpenFile(ctx, configuredURI, 1, files["/home/configured/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, configuredURI)
	assert.NilError(t, err)

	boxURI := lsproto.DocumentUri("file:///home/loose/app.box")
	session.DidOpenFile(ctx, boxURI, 1, files["/home/loose/app.box"].(string), lsproto.LanguageKind("box"))
	_, err = session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	assert.Equal(t, session.Snapshot().GetDefaultProject(boxURI).Kind, project.KindInferred)

	// Let ATA install the typings in the background.
	session.WaitForBackgroundTasks()
	assert.Assert(t, len(utils.NpmExecutor().NpmInstallCalls()) > 0, "expected ATA to install typings")

	// Applying the typings change rebuilds the inferred program with the typings-augmented
	// command line. The content mappers must survive that rebuild.
	languageService, err := session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	boxFile := languageService.GetProgram().GetSourceFile("/home/loose/app.box")
	assert.Assert(t, boxFile != nil, "expected loose app.box in the inferred project after typings install")
	assert.Assert(t, boxFile.ContentMapper() != "", "expected loose app.box to keep its content mapper after typings install")
	assert.Assert(t, !strings.Contains(boxFile.Text(), "#{target}"), "expected loose app.box to be transformed after typings install: %q", boxFile.Text())
	var typingsFile *ast.SourceFile
	for _, file := range languageService.GetProgram().SourceFiles() {
		if strings.HasSuffix(file.FileName().AsString(), "@types/jquery/index.d.ts") {
			typingsFile = file
			break
		}
	}
	assert.Assert(t, typingsFile != nil, "expected installed typings in the inferred program (the typings-augmented rebuild did not happen)")
}

func TestContentMapperCreatedFileAdoptedByConfiguredProject(t *testing.T) {
	t.Parallel()
	// A content-mapped file created while the server is running must be adopted by the
	// configured project: the created-file root matching has to account for the content
	// mapper extensions, otherwise the file falls into the inferred project until a full
	// project reload.
	files := map[string]any{
		"/home/project/tsconfig.json": `{
			"compilerOptions": { "target": "es2020", "module": "esnext", "moduleResolution": "bundler" },
			"contentMappers": [ { "package": "mapper", "extensions": [".box"] } ]
		}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.TransformingMapper),
		"/home/project/main.ts":                          "export const main = true;\n",
	}
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:   "/home/project",
		DefaultLibraryPath: bundled.LibPath(),
		TypingsLocation:    projecttestutil.TestTypingsLocation,
		PositionEncoding:   lsproto.PositionEncodingKindUTF8,
		RunExternalCode:    true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	session := project.NewSession(init)
	defer session.Close()

	ctx := context.Background()
	mainURI := lsproto.DocumentUri("file:///home/project/main.ts")
	session.DidOpenFile(ctx, mainURI, 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	_, err := session.GetLanguageService(ctx, mainURI)
	assert.NilError(t, err)

	assert.NilError(t, utils.FS().WriteFile("/home/project/new.box", "export const version = #{target};\n"))
	session.DidChangeWatchedFiles(ctx, []*lsproto.FileEvent{{Uri: "file:///home/project/new.box", Type: lsproto.FileChangeTypeCreated}})
	boxURI := lsproto.DocumentUri("file:///home/project/new.box")
	session.DidOpenFile(ctx, boxURI, 1, "export const version = #{target};\n", lsproto.LanguageKind("box"))
	languageService, err := session.GetLanguageService(ctx, boxURI)
	assert.NilError(t, err)
	defaultProject := session.Snapshot().GetDefaultProject(boxURI)
	assert.Assert(t, defaultProject != nil, "expected a default project for the created new.box")
	assert.Equal(t, defaultProject.Kind, project.KindConfigured)
	boxFile := languageService.GetProgram().GetSourceFile("/home/project/new.box")
	assert.Assert(t, boxFile != nil, "expected new.box in the configured project")
	assert.Assert(t, !strings.Contains(boxFile.Text(), "#{target}"), "expected new.box to be transformed: %q", boxFile.Text())
}
