package api

import (
	"context"
	"errors"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/module"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/projecttestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

type failingModuleResolutionConn struct {
	calls    int
	contexts []context.Context
}

func (c *failingModuleResolutionConn) Run(context.Context) error {
	return nil
}

func (c *failingModuleResolutionConn) Call(ctx context.Context, _ string, _ any) (json.Value, error) {
	c.calls++
	c.contexts = append(c.contexts, ctx)
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return nil, errors.New("callback error")
}

func (c *failingModuleResolutionConn) Notify(context.Context, string, any) error {
	return nil
}

func TestModuleResolverUsesSnapshotFileSystem(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{
		"/home/projects/p/node_modules/pkg/package.json": `{"name":"pkg","version":"1.0.0","exports":{".":{"types":"./index.d.ts","default":"./index.js"}}}`,
		"/home/projects/p/node_modules/pkg/index.d.ts":   `export declare const value: string;`,
		"/home/projects/p/node_modules/pkg/index.js":     `exports.value = "value";`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	snapshot, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{})
	assert.NilError(t, err)
	resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
		CompilerOptions: core.CompilerOptions{
			Module:           core.ModuleKindNodeNext,
			ModuleResolution: core.ModuleResolutionKindNodeNext,
			TraceResolution:  core.TSTrue,
		},
	})
	assert.NilError(t, err)
	result, resolutionErr := session.handleResolveModuleName(context.Background(), &ResolveModuleNameParams{
		Snapshot:            snapshot.Snapshot,
		Resolver:            resolver,
		ModuleName:          "pkg",
		ContainingDirectory: DocumentIdentifier{FileName: "/home/projects/p/src"},
	})
	assert.NilError(t, resolutionErr)
	assert.Equal(t, result.ResolvedModule.ResolvedFileName, "/home/projects/p/node_modules/pkg/index.d.ts")
	assert.Equal(t, result.ResolvedModule.PackageId.Name, "pkg")
	assert.Assert(t, len(result.Trace) > 0)
}

func TestResolveTypeReferenceDirectiveRejectsInvalidRequests(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	t.Cleanup(projectSession.Close)
	session := NewLSPSession(projectSession, nil)
	t.Cleanup(session.Close)
	resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{})
	assert.NilError(t, err)
	invalidMode := ResolutionMode(core.ModuleKindAMD)
	for _, test := range []struct {
		name   string
		change func(*ResolveTypeReferenceDirectiveParams)
		error  string
	}{
		{"empty name", func(p *ResolveTypeReferenceDirectiveParams) { p.TypeReferenceDirectiveName = "" }, "typeReferenceDirectiveName is empty"},
		{"missing containing file", func(p *ResolveTypeReferenceDirectiveParams) { p.ContainingFile = DocumentIdentifier{} }, "containingFile is empty"},
		{"invalid mode", func(p *ResolveTypeReferenceDirectiveParams) { p.ResolutionMode = &invalidMode }, "invalid resolutionMode"},
		{"unknown resolver", func(p *ResolveTypeReferenceDirectiveParams) { p.Resolver++ }, "module resolver"},
		{"unknown snapshot", func(p *ResolveTypeReferenceDirectiveParams) { p.Snapshot = 999 }, "snapshot"},
		{"unknown in-progress snapshot", func(p *ResolveTypeReferenceDirectiveParams) { p.InProgressSnapshot = 999 }, "in-progress snapshot"},
		{"conflicting snapshots", func(p *ResolveTypeReferenceDirectiveParams) { p.Snapshot, p.InProgressSnapshot = 999, 999 }, "mutually exclusive"},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			params := &ResolveTypeReferenceDirectiveParams{
				Resolver:                   resolver,
				TypeReferenceDirectiveName: "pkg",
				ContainingFile:             DocumentIdentifier{FileName: "/src/index.ts"},
			}
			test.change(params)
			_, resolutionErr := session.handleResolveTypeReferenceDirective(t.Context(), params)
			assert.ErrorContains(t, resolutionErr, test.error)
		})
	}
}

func TestContentMapperModuleResolverProjectContext(t *testing.T) {
	t.Parallel()
	init, _ := projecttestutil.GetSessionInitOptions(map[string]any{
		"/a/tsconfig.json": `{
			"files": ["a.ts"], "compilerOptions": {"noLib": true},
			"contentMappers": [{"package": "mapper", "extensions": [".blob.toml"], "include": ["../b"]}]
		}`,
		"/b/tsconfig.json": `{
			"files": ["b.ts"], "compilerOptions": {"noLib": true},
			"contentMappers": [{"package": "mapper", "extensions": [".toml"]}]
		}`,
		"/a/a.ts":             "export {};",
		"/b/b.ts":             "export {};",
		"/b/x.blob.toml":      "",
		"/c/x.blob.toml":      "",
		"/c/x.d.blob.toml.ts": "export {};",
		"/node_modules/mapper/package.json": `{
			"name": "mapper", "typescript": {"contentMapper": {"exec": ["run"]}}
		}`,
	}, nil, nil)
	init.Options.RunExternalCode = true
	session := NewStandaloneSession(init, nil)
	defer session.Close()
	snapshot, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
		OpenProjects: []DocumentIdentifier{{FileName: "/a/tsconfig.json"}, {FileName: "/b/tsconfig.json"}},
	})
	assert.NilError(t, err)
	for _, test := range []struct {
		configPath tspath.RootedFilePath
		extension  string
		directory  string
		expected   tspath.RootedFilePath
	}{
		{configPath: "/a/tsconfig.json", directory: "/b", extension: ".blob.toml", expected: "/b/x.blob.toml"},
		{configPath: "/a/tsconfig.json", directory: "/c", extension: ".d.blob.toml.ts", expected: "/c/x.d.blob.toml.ts"},
		{configPath: "/b/tsconfig.json", directory: "/b", extension: ".toml", expected: "/b/x.blob.toml"},
		{directory: "/c", extension: ".blob.toml", expected: "/c/x.blob.toml"},
	} {
		resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
			CompilerOptions: core.CompilerOptions{
				ConfigFilePath: test.configPath, Module: core.ModuleKindPreserve, ModuleResolution: core.ModuleResolutionKindBundler,
			},
		})
		assert.NilError(t, err)
		result, err := session.handleResolveModuleName(t.Context(), &ResolveModuleNameParams{
			Snapshot: snapshot.Snapshot, Resolver: resolver, ModuleName: "./x.blob.toml",
			ContainingDirectory: DocumentIdentifier{FileName: test.directory},
		})
		assert.NilError(t, err)
		assert.Assert(t, result.ResolvedModule != nil)
		assert.Equal(t, result.ResolvedModule.Extension, test.extension)
		assert.Equal(t, result.ResolvedModule.ResolvedFileName, test.expected.AsString())
	}
}

func TestStaticModuleResolutionSpecificityAndLifetime(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{
		"/home/projects/p/global.d.ts":  `export declare const value: "global";`,
		"/home/projects/p/mode.d.ts":    `export declare const value: "mode";`,
		"/home/projects/p/dir.d.ts":     `export declare const value: "dir";`,
		"/home/projects/p/exact.d.ts":   `export declare const value: "exact";`,
		"/home/projects/p/default.d.ts": `export declare const value: "default";`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	snapshot, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{})
	assert.NilError(t, err)
	esm := core.ModuleKindESNext
	spec := ModuleResolutionSpec{
		Fallback: ModuleResolutionFallbackUnresolved,
		Entries: []*ModuleResolutionEntry{
			staticResolutionEntry("pkg", "", nil, "/home/projects/p/global.d.ts"),
			staticResolutionEntry("pkg", "", &esm, "/home/projects/p/mode.d.ts"),
			staticResolutionEntry("pkg", "/home/projects/p/src", nil, "/home/projects/p/dir.d.ts"),
			staticResolutionEntry("pkg", "/home/projects/p/src", &esm, "/home/projects/p/exact.d.ts"),
		},
	}
	resolverID, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
		CompilerOptions:   core.CompilerOptions{ModuleResolution: core.ModuleResolutionKindNodeNext},
		ModuleResolutions: &spec,
	})
	assert.NilError(t, err)

	assertResolution := func(directory string, mode core.ModuleKind, expected string) {
		t.Helper()
		resolutionMode := ResolutionMode(mode)
		result, resolutionErr := session.handleResolveModuleName(context.Background(), &ResolveModuleNameParams{
			Snapshot:            snapshot.Snapshot,
			Resolver:            resolverID,
			ModuleName:          "pkg",
			ContainingDirectory: DocumentIdentifier{FileName: directory},
			ResolutionMode:      &resolutionMode,
		})
		assert.NilError(t, resolutionErr)
		assert.Equal(t, result.ResolvedModule.ResolvedFileName, expected)
		assert.Equal(t, len(result.Trace), 0)
	}
	assertResolution("/home/projects/p/src", core.ModuleKindESNext, "/home/projects/p/exact.d.ts")
	assertResolution("/home/projects/p/src", core.ModuleKindCommonJS, "/home/projects/p/dir.d.ts")
	assertResolution("/home/projects/p/other", core.ModuleKindESNext, "/home/projects/p/mode.d.ts")
	assertResolution("/home/projects/p/other", core.ModuleKindCommonJS, "/home/projects/p/global.d.ts")

	unresolved, err := session.handleResolveModuleName(context.Background(), &ResolveModuleNameParams{
		Snapshot:            snapshot.Snapshot,
		Resolver:            resolverID,
		ModuleName:          "other",
		ContainingDirectory: DocumentIdentifier{FileName: "/home/projects/p/src"},
	})
	assert.NilError(t, err)
	assert.Assert(t, unresolved.ResolvedModule == nil)

	assertResolution("/home/projects/p/src", core.ModuleKindESNext, "/home/projects/p/exact.d.ts")
}

func TestCreateProgramUsesStaticModuleResolutions(t *testing.T) {
	t.Parallel()

	const root = "/home/projects/p/src/index.ts"
	const provided = "/home/projects/p/provided.d.ts"
	projectSession, _ := projecttestutil.Setup(map[string]any{
		root:     `import { value } from "pkg"; export { value };`,
		provided: `export declare const value: string;`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
		CompilerOptions: core.CompilerOptions{
			NoLib:            core.TSTrue,
			Module:           core.ModuleKindNodeNext,
			ModuleResolution: core.ModuleResolutionKindNodeNext,
		},
		ModuleResolutions: &ModuleResolutionSpec{
			Fallback: ModuleResolutionFallbackUnresolved,
			Entries: []*ModuleResolutionEntry{
				staticResolutionEntry("pkg", "", nil, provided),
			},
		},
	})
	assert.NilError(t, err)

	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		SnapshotRequestChangesParams: SnapshotRequestChangesParams{ //nolint:modernize
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles: []DocumentIdentifier{{FileName: root}},
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindNodeNext,
					ModuleResolution: core.ModuleResolutionKindNodeNext,
				},
				Options: &CreateProgramOptions{
					ModuleResolver: resolver,
				},
			}},
		},
	})
	assert.NilError(t, err)
	projectID := session.snapshots[response.Snapshot].snapshot.ProjectCollection.GetProject((*response.Operation.CreatedPrograms)[0].AsID()).Handle()
	fileNames, err := session.handleGetSourceFileNames(context.Background(), &GetSourceFileNamesParams{
		Snapshot: response.Snapshot,
		Project:  projectID,
	})
	assert.NilError(t, err)
	assert.DeepEqual(t, fileNames, []tspath.RootedFilePath{provided, root})
}

func TestCustomModuleResolutionsSkipUnsafeRewriteDiagnostic(t *testing.T) {
	t.Parallel()

	const root = "/home/projects/p/src/a.ts"
	const staticTarget = "/home/projects/p/src/b.ts"
	const callbackTarget = "/home/projects/p/src/c.ts"
	projectSession, _ := projecttestutil.Setup(map[string]any{
		root:           `import { b } from "./b.ts"; import { c } from "./c.ts"; export const a = b + c;`,
		staticTarget:   `export const b = 1;`,
		callbackTarget: `export const c = 2;`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	session.conn = &callbackTestConn{responses: map[string]json.Value{
		"resolveModuleName/1": json.Value(`{"resolvedFileName":"` + callbackTarget + `"}`),
	}}
	compilerOptions := func() core.CompilerOptions {
		return core.CompilerOptions{
			NoLib:                           core.TSTrue,
			Module:                          core.ModuleKindNodeNext,
			ModuleResolution:                core.ModuleResolutionKindNodeNext,
			RewriteRelativeImportExtensions: core.TSTrue,
			OutDir:                          "/home/projects/p/out",
		}
	}
	resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
		CompilerOptions: compilerOptions(),
		ModuleResolutions: &ModuleResolutionSpec{
			Fallback: ModuleResolutionFallbackResolve,
			Entries: []*ModuleResolutionEntry{
				staticResolutionEntry("./b.ts", "", nil, staticTarget),
			},
		},
		ResolveModuleNameCallback: "resolveModuleName/1",
	})
	assert.NilError(t, err)

	response, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
		SnapshotRequestChangesParams: SnapshotRequestChangesParams{ //nolint:modernize
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles:       []DocumentIdentifier{{FileName: root}, {FileName: staticTarget}, {FileName: callbackTarget}},
				CompilerOptions: compilerOptions(),
				Options:         &CreateProgramOptions{ModuleResolver: resolver},
			}},
		},
	})
	assert.NilError(t, err)
	diagnostics, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: response.Snapshot,
		Project:  session.snapshots[response.Snapshot].snapshot.ProjectCollection.GetProject((*response.Operation.CreatedPrograms)[0].AsID()).Handle(),
		Files:    []DocumentIdentifier{{FileName: root}},
	})
	assert.NilError(t, err)
	for _, diagnostic := range diagnostics {
		t.Errorf("handleGetSemanticDiagnostics(%s) reported TS%d at %d: %s", root, diagnostic.Code, diagnostic.Pos, diagnostic.Text)
	}
}

func TestStaticModuleResolutionPreservesStaticIdentity(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	snapshot, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{})
	assert.NilError(t, err)
	resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
		CompilerOptions: core.CompilerOptions{ModuleResolution: core.ModuleResolutionKindNodeNext},
		ModuleResolutions: &ModuleResolutionSpec{
			Fallback: ModuleResolutionFallbackUnresolved,
			Entries: []*ModuleResolutionEntry{
				{
					ModuleName: "pkg",
					Result: &StaticModuleResolution{
						ResolvedFileName: &DocumentIdentifier{FileName: "/store/pkg/index.d.ts"},
						OriginalPath:     &DocumentIdentifier{FileName: "/node_modules/pkg/index.d.ts"},
						PackageID: &PackageId{
							Name:          "pkg",
							SubModuleName: "",
							Version:       "1.2.3",
						},
					},
				},
			},
		},
	})
	assert.NilError(t, err)
	result, err := session.handleResolveModuleName(context.Background(), &ResolveModuleNameParams{
		Snapshot:            snapshot.Snapshot,
		Resolver:            resolver,
		ModuleName:          "pkg",
		ContainingDirectory: DocumentIdentifier{FileName: "/src"},
	})
	assert.NilError(t, err)
	assert.Equal(t, result.ResolvedModule.OriginalPath, "/node_modules/pkg/index.d.ts")
	assert.Equal(t, result.ResolvedModule.PackageId.Name, "pkg")
	assert.Equal(t, result.ResolvedModule.PackageId.Version, "1.2.3")
	assert.Equal(t, result.ResolvedModule.IsExternalLibraryImport, true)
}

func TestModuleResolutionCallbackErrorsAreReturned(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	conn := &failingModuleResolutionConn{}
	registration := &moduleResolverRegistration{
		id:                        1,
		resolveModuleNameCallback: "resolveModuleName/1",
	}
	factory := &moduleResolverFactory{
		registration:     registration,
		session:          session,
		conn:             conn,
		currentDirectory: "/",
	}
	provider, cleanup := factory.NewResolver(context.Background(), module.ResolverOptions{
		Host:            session,
		CompilerOptions: core.EmptyCompilerOptions,
	})
	for range 2 {
		_, _, err := provider.ResolveModuleNameFromDirectory("pkg", "/src", core.ResolutionModeESM)
		assert.ErrorContains(t, err, "callback error")
	}
	assert.Equal(t, conn.calls, 2)
	assert.Equal(t, len(session.programResolutionContexts), 1)
	cleanup()
	assert.Equal(t, len(session.programResolutionContexts), 0)
}

func TestModuleResolutionFactoryUsesCurrentContext(t *testing.T) {
	t.Parallel()
	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	conn := &failingModuleResolutionConn{}
	factory := &moduleResolverFactory{
		registration:     &moduleResolverRegistration{id: 1, resolveModuleNameCallback: "resolveModuleName/1"},
		session:          session,
		conn:             conn,
		currentDirectory: "/",
	}
	oldContext, cancel := context.WithCancel(context.Background())
	defer cancel()
	for _, ctx := range []context.Context{oldContext, t.Context()} {
		resolver, cleanup := factory.NewResolver(ctx, module.ResolverOptions{
			Host:            session,
			CompilerOptions: core.EmptyCompilerOptions,
		})
		_, _, err := resolver.ResolveModuleNameFromDirectory("pkg", "/src", core.ResolutionModeESM)
		assert.ErrorContains(t, err, "callback error")
		assert.Equal(t, conn.contexts[len(conn.contexts)-1], ctx)
		cleanup()
		cancel()
	}
	assert.Equal(t, len(session.programResolutionContexts), 0)
}

func TestModuleResolutionCallbackErrorRejectsLanguageServerUpdate(t *testing.T) {
	t.Parallel()
	for _, name := range []string{"callback error", "cancelled context"} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			projectSession, _ := projecttestutil.Setup(map[string]any{
				"/src/index.ts": `import "pkg";`,
			})
			defer projectSession.Close()
			session := NewLSPSession(projectSession, nil)
			defer session.Close()
			conn := &failingModuleResolutionConn{}
			session.conn = conn
			resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindNodeNext,
					ModuleResolution: core.ModuleResolutionKindNodeNext,
				},
				ResolveModuleNameCallback: "resolveModuleName/1",
			})
			assert.NilError(t, err)
			baseSnapshot := projectSession.Snapshot()
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			if name == "cancelled context" {
				cancel()
			}

			_, err = session.handleGetCurrentLanguageServerSnapshot(ctx, &GetCurrentLanguageServerSnapshotParams{
				Changes: &LanguageServerSnapshotChanges{SnapshotRequestChangesParams{
					CreatePrograms: []*CreateSnapshotProgramParams{{
						RootFiles: []DocumentIdentifier{{FileName: "/src/index.ts"}},
						CompilerOptions: core.CompilerOptions{
							NoLib:            core.TSTrue,
							Module:           core.ModuleKindNodeNext,
							ModuleResolution: core.ModuleResolutionKindNodeNext,
						},
						Options: &CreateProgramOptions{ModuleResolver: resolver},
					}},
				}},
			})
			if name == "cancelled context" {
				assert.Assert(t, errors.Is(err, context.Canceled))
			} else {
				assert.ErrorContains(t, err, "callback error")
			}
			assert.Equal(t, conn.calls, 1)
			assert.Equal(t, len(session.programResolutionContexts), 0)
			assert.Assert(t, projectSession.Snapshot() == baseSnapshot)
			assert.Equal(t, len(projectSession.Snapshot().ProjectCollection.SyntheticProjects()), 0)
		})
	}
}

func staticResolutionEntry(moduleName string, directory string, mode *core.ModuleKind, fileName string) *ModuleResolutionEntry {
	entry := &ModuleResolutionEntry{
		ModuleName: moduleName,
		Result: &StaticModuleResolution{
			ResolvedFileName: &DocumentIdentifier{FileName: fileName},
		},
	}
	if mode != nil {
		resolutionMode := ResolutionMode(*mode)
		entry.ResolutionMode = &resolutionMode
	}
	if directory != "" {
		entry.ContainingDirectory = &DocumentIdentifier{FileName: directory}
	}
	return entry
}
