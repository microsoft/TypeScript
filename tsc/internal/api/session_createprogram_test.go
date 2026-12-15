package api

import (
	"context"
	"errors"
	"slices"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/api/requestfilesystem"
	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/contentmappertest"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/projecttestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

func TestCreateSnapshotUsesIndependentRoots(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	init, _ := projecttestutil.GetSessionInitOptions(map[string]any{
		"/home/projects/p/src/index.ts": `export const x = 1;`,
	}, nil, &projecttestutil.TypingsInstallerOptions{})
	session := NewStandaloneSession(init, nil)
	defer session.Close()

	firstResponse, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: "/home/projects/p/src/index.ts"}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
		}},
	})
	assert.NilError(t, err)
	assert.Equal(t, firstResponse.Snapshot, SnapshotID(1))
	assert.Equal(t, len(firstResponse.Projects), 1)

	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{})
	assert.NilError(t, err)
	assert.Equal(t, response.Snapshot, SnapshotID(2))
	assert.Equal(t, len(response.Projects), 0)
	assert.Equal(t, len(firstResponse.Projects), 1)
}

func TestCreateSnapshotCreatesPrograms(t *testing.T) {
	t.Parallel()

	const (
		fileA = "/home/projects/p/a.ts"
		fileB = "/home/projects/p/b.ts"
	)
	projectSession, _ := projecttestutil.Setup(map[string]any{
		fileA: "export const a = 1;",
		fileB: "export const b = 1;",
	})
	defer projectSession.Close()

	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{
			{
				RootFiles:       []DocumentIdentifier{{FileName: fileA}, {FileName: fileB}},
				CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue, Strict: core.TSTrue},
			},
			{
				RootFiles:       []DocumentIdentifier{{FileName: fileB}},
				CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
			},
		},
	})
	assert.NilError(t, err)
	assert.Equal(t, len(response.Projects), 2)
	assert.DeepEqual(t, *response.Operation.CreatedPrograms, []project.SyntheticProjectID{syntheticProjectID(1), syntheticProjectID(2)})
	assert.Assert(t, response.Projects[0].ConfigFileName == nil)
	assert.Assert(t, response.Projects[1].ConfigFileName == nil)
	assert.DeepEqual(t, response.Projects[0].ParsedCommandLine.FileNames, []tspath.RootedFilePath{fileA, fileB})
	assert.Equal(t, response.Projects[0].ParsedCommandLine.Options.Strict, core.TSTrue)
	assert.DeepEqual(t, response.Projects[1].ParsedCommandLine.FileNames, []tspath.RootedFilePath{fileB})

	snapshot, err := session.getSnapshotData(response.Snapshot)
	assert.NilError(t, err)
	assert.Equal(t, len(snapshot.snapshot.CreatedPrograms()), 2)
	for _, projectResponse := range response.Projects {
		assert.Assert(t, snapshot.snapshot.ProjectCollection.GetProject(projectResponse.Id) != nil)
	}
}

func TestCreateSnapshotPreservesWindowsRootDriveLetterCase(t *testing.T) {
	t.Parallel()

	const fileName = "D:/repo/index.ts"
	init, _ := projecttestutil.GetSessionInitOptions(map[string]any{
		fileName: "export const value = 1;",
	}, nil, &projecttestutil.TypingsInstallerOptions{})
	init.Options.CurrentDirectory = "D:/repo"
	session := NewStandaloneSession(init, nil)
	defer session.Close()

	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{URI: "file:///D%3A/repo/index.ts"}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
		}},
	})
	assert.NilError(t, err)

	snapshot, err := session.getSnapshotData(response.Snapshot)
	assert.NilError(t, err)
	program, err := snapshot.getProgram(response.Projects[0].Handle)
	assert.NilError(t, err)
	assert.Equal(t, program.GetSourceFile(fileName).FileName(), tspath.RootedFilePathFromNormalized(fileName))
}

func TestSnapshotOperationResponseOmitsUnrequestedFields(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{})
	assert.NilError(t, err)
	encoded, err := json.Marshal(response.Operation)
	assert.NilError(t, err)
	assert.Equal(t, string(encoded), `{}`)

	response, err = session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms:      []*CreateSnapshotProgramParams{},
		ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{},
		OpenFiles:           []DocumentIdentifier{},
	})
	assert.NilError(t, err)
	encoded, err = json.Marshal(response.Operation)
	assert.NilError(t, err)
	assert.Equal(t, string(encoded), `{"createdPrograms":[],"openedFiles":[]}`)
}

func TestUpdateSnapshotReconfiguresSyntheticProgram(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{
		"/home/projects/p/a.ts": `export const a = 1;`,
		"/home/projects/p/b.ts": `export const b = 2;`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	created, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: "/home/projects/p/a.ts"}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
		}},
	})
	assert.NilError(t, err)
	programID := (*created.Operation.CreatedPrograms)[0]

	reconfigured, err := session.handleUpdateSnapshot(context.Background(), &UpdateSnapshotParams{
		Snapshot: created.Snapshot,
		Changes: &CreateSnapshotParams{
			ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{{
				Id:              programID,
				RootFiles:       []DocumentIdentifier{{FileName: "/home/projects/p/b.ts"}},
				CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue, Strict: core.TSTrue},
			}},
		},
	})
	assert.NilError(t, err)
	assert.Equal(t, reconfigured.Projects[0].Id, project.ID(programID))
	assert.DeepEqual(t, reconfigured.Projects[0].ParsedCommandLine.FileNames, []tspath.RootedFilePath{"/home/projects/p/b.ts"})
	assert.Equal(t, reconfigured.Projects[0].ParsedCommandLine.Options.Strict, core.TSTrue)
}

func TestReconfigureSyntheticProgramValidation(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	program := &ReconfigureSnapshotProgramParams{Id: "/dev/null/synthetic/1"}
	var nullReconfigure SnapshotRequestChangesParams
	assert.NilError(t, json.Unmarshal([]byte(`{"reconfigurePrograms":[null]}`), &nullReconfigure))
	_, err := session.toAPISnapshotRequest(context.Background(), &nullReconfigure)
	assert.ErrorContains(t, err, "reconfigurePrograms[0] must not be null")

	_, err = session.toAPISnapshotRequest(context.Background(), &SnapshotRequestChangesParams{
		ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{{Id: "/tsconfig.json"}},
	})
	assert.ErrorContains(t, err, "invalid synthetic project handle")

	_, err = session.toAPISnapshotRequest(context.Background(), &SnapshotRequestChangesParams{
		ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{program, program},
	})
	assert.ErrorContains(t, err, "reconfigured more than once")

	_, err = session.toAPISnapshotRequest(context.Background(), &SnapshotRequestChangesParams{
		ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{program},
		RemovePrograms:      []project.SyntheticProjectID{program.Id},
	})
	assert.ErrorContains(t, err, "cannot be reconfigured and removed")

	_, err = session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms:      []*CreateSnapshotProgramParams{{}},
		ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{program},
	})
	assert.ErrorContains(t, err, "not found for reconfiguration")
}

func TestCreateSyntheticProgramValidation(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	var nullCreate SnapshotRequestChangesParams
	assert.NilError(t, json.Unmarshal([]byte(`{"createPrograms":[null]}`), &nullCreate))
	_, err := session.toAPISnapshotRequest(context.Background(), &nullCreate)
	assert.ErrorContains(t, err, "createPrograms[0] must not be null")
	assert.ErrorIs(t, err, ErrClientError)
}

func TestCreateSnapshotRejectsRemovingProgramFromIndependentRoot(t *testing.T) {
	t.Parallel()

	projectSession, _ := projecttestutil.Setup(map[string]any{})
	defer projectSession.Close()

	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	_, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		RemovePrograms: []project.SyntheticProjectID{syntheticProjectID(1)},
	})
	assert.ErrorContains(t, err, "synthetic program not found for removal: /dev/null/synthetic/1")
}

func TestUpdateSnapshotEnsuresSyntheticProgram(t *testing.T) {
	t.Parallel()

	const fileName = "/home/projects/p/index.ts"
	projectSession, utils := projecttestutil.Setup(map[string]any{fileName: `export const value = 1;`})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	created, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: fileName}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
		}},
	})
	assert.NilError(t, err)
	assert.Equal(t, created.Projects[0].Dirty, false)
	projectID := created.Projects[0].Id

	assert.NilError(t, utils.FS().WriteFile(fileName, `export const value = 2;`))
	dirty, err := session.handleUpdateSnapshot(context.Background(), &UpdateSnapshotParams{
		Snapshot: created.Snapshot,
		Changes: &CreateSnapshotParams{
			FileNotifications: &FileNotifications{Changed: []DocumentIdentifier{{FileName: fileName}}},
		},
	})
	assert.NilError(t, err)
	assert.Equal(t, dirty.Projects[0].Dirty, true)

	ensured, err := session.handleUpdateSnapshot(context.Background(), &UpdateSnapshotParams{
		Snapshot: dirty.Snapshot,
		Changes: &CreateSnapshotParams{
			EnsurePrograms: &EnsurePrograms{Projects: []project.ID{projectID}},
		},
	})
	assert.NilError(t, err)
	assert.Equal(t, ensured.Projects[0].Dirty, false)
}

func TestCreateProgramReportsNonCompositeProjectReference(t *testing.T) {
	t.Parallel()

	const root = "/home/projects/p/src/index.ts"
	const referenced = "/home/projects/p/lib/tsconfig.json"
	projectSession, _ := projecttestutil.Setup(map[string]any{
		root:                        `export const x = 1;`,
		referenced:                  `{ "compilerOptions": { "strict": true } }`,
		"/home/projects/p/lib/a.ts": `export const a = 1;`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()

	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: root}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
			Options: &CreateProgramOptions{
				ProjectReferences: []*core.ProjectReference{{Path: referenced, OriginalPath: "../lib"}},
			},
		}},
	})
	assert.NilError(t, err)
	projectID := session.snapshots[response.Snapshot].snapshot.ProjectCollection.GetProject((*response.Operation.CreatedPrograms)[0].AsID()).Handle()
	diagnostics, err := session.handleGetProgramDiagnostics(context.Background(), &GetProjectDiagnosticsParams{
		Snapshot: response.Snapshot,
		Project:  projectID,
	})
	assert.NilError(t, err)
	codes := make([]int32, 0, len(diagnostics))
	for _, diagnostic := range diagnostics {
		codes = append(codes, diagnostic.Code)
	}
	assert.DeepEqual(t, codes, []int32{6306})
}

func TestCreateSnapshotResolvesPathsRelativeToParsedConfigDirectory(t *testing.T) {
	t.Parallel()

	const (
		mainFile = "/project/main.ts"
		libFile  = "/project/types/lib.d.ts"
	)
	init, _ := projecttestutil.GetSessionInitOptions(map[string]any{
		mainFile: `import { x } from "lib"; export const y: number = x;`,
		libFile:  `export declare const x: number;`,
	}, nil, &projecttestutil.TypingsInstallerOptions{})
	init.Options.CurrentDirectory = "/somewhere-else"
	session := NewStandaloneSession(init, nil)
	defer session.Close()

	var parseParams ParseJsonConfigFileContentParams
	assert.NilError(t, json.Unmarshal([]byte(`{
		"json": {
			"compilerOptions": {
				"module": "esnext",
				"moduleResolution": "bundler",
				"noLib": true,
				"types": [],
				"paths": { "lib": ["./types/lib.d.ts"] }
			}
		},
		"configDirectory": "/project"
	}`), &parseParams))
	parsed, err := session.handleParseJsonConfigFileContent(context.Background(), &parseParams)
	assert.NilError(t, err)

	// Round-trip the parsed options through JSON as an API client would.
	encodedOptions, err := json.Marshal(parsed.Options)
	assert.NilError(t, err)
	var createParams CreateSnapshotParams
	assert.NilError(t, json.Unmarshal([]byte(`{"createPrograms":[{"rootFiles":["`+mainFile+`"],"compilerOptions":`+string(encodedOptions)+`}]}`), &createParams))

	response, err := session.handleCreateSnapshot(context.Background(), &createParams)
	assert.NilError(t, err)
	snapshot, err := session.getSnapshotData(response.Snapshot)
	assert.NilError(t, err)
	program, err := snapshot.getProgram(response.Projects[0].Handle)
	assert.NilError(t, err)
	assert.Assert(t, program.GetSourceFile(libFile) != nil, "expected 'lib' to resolve via paths relative to /project")
}

func newContentMapperTestSession(t *testing.T, files map[string]any, cwd tspath.RootedDirectoryPath, runExternalCode bool, workspaceRoots []tspath.RootedDirectoryPath) (*Session, *projecttestutil.SessionUtils) {
	t.Helper()
	init, utils := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory:      cwd,
		RunExternalCode:       runExternalCode,
		InitialWorkspaceRoots: workspaceRoots,
	}, &projecttestutil.TypingsInstallerOptions{})
	init.Spawner = contentmappertest.NewSpawner()
	session := NewStandaloneSession(init, nil)
	t.Cleanup(session.Close)
	return session, utils
}

func diagnosticCodes(diags []*DiagnosticResponse) []int32 {
	codes := make([]int32, len(diags))
	for i, d := range diags {
		codes[i] = d.Code
	}
	return codes
}

type callbackModuleResolutionConn struct {
	handler func(method string, params any) (json.Value, error)
}

func (c *callbackModuleResolutionConn) Run(context.Context) error                 { return nil }
func (c *callbackModuleResolutionConn) Notify(context.Context, string, any) error { return nil }
func (c *callbackModuleResolutionConn) Call(_ context.Context, method string, params any) (json.Value, error) {
	return c.handler(method, params)
}

func TestCreateSnapshotContentMappers(t *testing.T) {
	t.Parallel()

	const (
		dir      = "/home/project"
		mainFile = "/home/project/src/main.ts"
		compFile = "/home/project/src/widget.comp"
	)
	files := map[string]any{
		"/home/project/node_modules/comp-mapper/package.json": contentmappertest.PackageJSON(contentmappertest.ComponentMapper),
		compFile: `<script>export const count: number = 42;</script><template>{{ count }}</template>`,
		mainFile: `import { count } from "./widget.comp"; export const doubled: number = count * 2;`,
	}

	t.Run("loads and type-checks content-mapped files when runExternalCode is enabled", func(t *testing.T) {
		t.Parallel()
		session, _ := newContentMapperTestSession(t, files, dir, true, nil)

		// Without contentMappers, importing ./widget.comp fails with TS2307.
		without, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles: []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindPreserve,
					ModuleResolution: core.ModuleResolutionKindBundler,
				},
			}},
		})
		assert.NilError(t, err)
		withoutDiags, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
			Snapshot: without.Snapshot,
			Project:  without.Projects[0].Handle,
		})
		assert.NilError(t, err)
		assert.DeepEqual(t, diagnosticCodes(withoutDiags), []int32{diagnostics.Cannot_find_module_0_or_its_corresponding_type_declarations.Code()})

		// With contentMappers, ./widget.comp is resolved, transformed, and type-checked.
		with, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles: []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindPreserve,
					ModuleResolution: core.ModuleResolutionKindBundler,
				},
				Options: &CreateProgramOptions{
					ContentMappers: &ContentMappersConfig{
						Directory: dir,
						Entries: []*ContentMapperEntry{{
							Package:    "comp-mapper",
							Extensions: []string{".comp"},
						}},
					},
				},
			}},
		})
		assert.NilError(t, err)
		assert.DeepEqual(t, with.Projects[0].ParsedCommandLine.ContentMappers, &ContentMappersConfig{
			Directory: dir,
			Entries: []*ContentMapperEntry{{
				Package:    "comp-mapper",
				Extensions: []string{".comp"},
			}},
		})

		sd, err := session.getSnapshotData(with.Snapshot)
		assert.NilError(t, err)
		program, err := sd.getProgram(with.Projects[0].Handle)
		assert.NilError(t, err)
		sf := program.GetSourceFile(compFile)
		assert.Assert(t, sf != nil)
		assert.Assert(t, sf.Text() != "")

		semDiags, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
			Snapshot: with.Snapshot,
			Project:  with.Projects[0].Handle,
		})
		assert.NilError(t, err)
		assert.Equal(t, len(semDiags), 0)
		progDiags, err := session.handleGetProgramDiagnostics(t.Context(), &GetProjectDiagnosticsParams{
			Snapshot: with.Snapshot,
			Project:  with.Projects[0].Handle,
		})
		assert.NilError(t, err)
		assert.Equal(t, len(progDiags), 0)
	})

	t.Run("gates execution on runExternalCode", func(t *testing.T) {
		t.Parallel()
		session, _ := newContentMapperTestSession(t, files, dir, false, nil)

		resp, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles: []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindPreserve,
					ModuleResolution: core.ModuleResolutionKindBundler,
				},
				Options: &CreateProgramOptions{
					ContentMappers: &ContentMappersConfig{
						Directory: dir,
						Entries: []*ContentMapperEntry{{
							Package:    "comp-mapper",
							Extensions: []string{".comp"},
						}},
					},
				},
			}},
		})
		assert.NilError(t, err)

		sd, err := session.getSnapshotData(resp.Snapshot)
		assert.NilError(t, err)
		program, err := sd.getProgram(resp.Projects[0].Handle)
		assert.NilError(t, err)
		sf := program.GetSourceFile(compFile)
		assert.Assert(t, sf != nil)
		assert.Equal(t, sf.Text(), "")

		progDiags, err := session.handleGetProgramDiagnostics(t.Context(), &GetProjectDiagnosticsParams{
			Snapshot: resp.Snapshot,
			Project:  resp.Projects[0].Handle,
		})
		assert.NilError(t, err)
		assert.Assert(t, slices.Contains(diagnosticCodes(progDiags), diagnostics.Content_mappers_require_the_runExternalCode_command_line_flag_to_be_enabled.Code()))
	})

	t.Run("reports validation diagnostics and enforces workspace roots", func(t *testing.T) {
		t.Parallel()
		trustFiles := map[string]any{
			"/workspace/app/main.ts":                         `export const x = 1;`,
			"/outside/node_modules/comp-mapper/package.json": contentmappertest.PackageJSON(contentmappertest.ComponentMapper),
		}
		session, _ := newContentMapperTestSession(t, trustFiles, "/workspace/app", true, []tspath.RootedDirectoryPath{"/workspace/app"})

		resp, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles:       []DocumentIdentifier{{FileName: "/workspace/app/main.ts"}},
				CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
				Options: &CreateProgramOptions{
					ContentMappers: &ContentMappersConfig{
						Directory: "/outside",
						Entries: []*ContentMapperEntry{
							{Package: "comp-mapper", Extensions: []string{".comp"}},
							{Package: "missing-mapper", Extensions: []string{"bad"}},
						},
					},
				},
			}},
		})
		assert.NilError(t, err)

		configDiags, err := session.handleGetConfigFileParsingDiagnostics(t.Context(), &GetProjectDiagnosticsParams{
			Snapshot: resp.Snapshot,
			Project:  resp.Projects[0].Handle,
		})
		assert.NilError(t, err)
		codes := diagnosticCodes(configDiags)
		assert.Assert(t, slices.Contains(codes, diagnostics.The_content_mapper_package_0_is_outside_the_open_workspace_and_will_not_be_loaded.Code()))
		assert.Assert(t, slices.Contains(codes, diagnostics.The_content_mapper_package_0_could_not_be_resolved.Code()))
		assert.Assert(t, slices.Contains(codes, diagnostics.Content_mapper_file_extension_0_must_begin_with_a.Code()))
	})

	t.Run("rejects invalid client input", func(t *testing.T) {
		t.Parallel()
		session, _ := newContentMapperTestSession(t, files, dir, true, nil)

		_, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles:       []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
				Options: &CreateProgramOptions{
					ContentMappers: &ContentMappersConfig{Directory: ""},
				},
			}},
		})
		assert.Assert(t, errors.Is(err, ErrClientError))

		_, err = session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles:       []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
				Options: &CreateProgramOptions{
					ContentMappers: &ContentMappersConfig{
						Directory: dir,
						Entries:   []*ContentMapperEntry{nil},
					},
				},
			}},
		})
		assert.Assert(t, errors.Is(err, ErrClientError))
	})
}

func TestCreateSnapshotContentMappersWithModuleResolver(t *testing.T) {
	t.Parallel()

	const (
		dir        = "/home/project"
		mainFile   = "/home/project/src/main.ts"
		localFile  = "/home/project/src/local.comp"
		widgetFile = "/home/project/packages/ui/widget.comp"
	)
	files := map[string]any{
		"/home/project/node_modules/comp-mapper/package.json": contentmappertest.PackageJSON(contentmappertest.ComponentMapper),
		widgetFile: `<script>export const label: string = "ok";</script><template>{{ label }}</template>`,
		localFile:  `<script>export const count: number = 1;</script><template>{{ count }}</template>`,
		mainFile:   `import { label } from "@ws/ui/widget"; import { count } from "./local.comp"; export const wrong: number = label; export const ok: number = count;`,
	}

	t.Run("static module resolver resolves content-mapped workspace file", func(t *testing.T) {
		t.Parallel()
		session, _ := newContentMapperTestSession(t, files, dir, true, nil)
		resolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
			CompilerOptions: core.CompilerOptions{
				Module:           core.ModuleKindPreserve,
				ModuleResolution: core.ModuleResolutionKindBundler,
			},
			ModuleResolutions: &ModuleResolutionSpec{
				Fallback: ModuleResolutionFallbackResolve,
				Entries: []*ModuleResolutionEntry{{
					ModuleName: "@ws/ui/widget",
					Result: &StaticModuleResolution{
						ResolvedFileName: &DocumentIdentifier{FileName: widgetFile},
					},
				}},
			},
		})
		assert.NilError(t, err)

		resp, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles: []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindPreserve,
					ModuleResolution: core.ModuleResolutionKindBundler,
				},
				Options: &CreateProgramOptions{
					ModuleResolver: resolver,
					ContentMappers: &ContentMappersConfig{
						Directory: dir,
						Entries: []*ContentMapperEntry{{
							Package:    "comp-mapper",
							Extensions: []string{".comp"},
						}},
					},
				},
			}},
		})
		assert.NilError(t, err)

		semDiags, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
			Snapshot: resp.Snapshot,
			Project:  resp.Projects[0].Handle,
		})
		assert.NilError(t, err)
		// Only TS2322 (string not assignable to number) — no TS2307 or TS6263.
		assert.DeepEqual(t, diagnosticCodes(semDiags), []int32{diagnostics.Type_0_is_not_assignable_to_type_1.Code()})
	})

	t.Run("callback module resolver resolves content-mapped workspace file and falls back via inProgressSnapshot", func(t *testing.T) {
		t.Parallel()
		session, _ := newContentMapperTestSession(t, files, dir, true, nil)
		fallbackResolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
			CompilerOptions: core.CompilerOptions{
				Module:           core.ModuleKindPreserve,
				ModuleResolution: core.ModuleResolutionKindBundler,
			},
		})
		assert.NilError(t, err)

		session.conn = &callbackModuleResolutionConn{
			handler: func(_ string, rawParams any) (json.Value, error) {
				params := rawParams.(*ResolveModuleNameCallbackParams)
				if params.ModuleName == "@ws/ui/widget" {
					return json.Marshal(map[string]string{"resolvedFileName": widgetFile})
				}
				// Delegate other imports to default resolution using the in-progress snapshot context.
				resolved, err := session.handleResolveModuleName(t.Context(), &ResolveModuleNameParams{
					InProgressSnapshot:  *params.InProgressSnapshot,
					Resolver:            fallbackResolver,
					ModuleName:          params.ModuleName,
					ContainingDirectory: DocumentIdentifier{FileName: params.ContainingDirectory},
					ResolutionMode:      params.ResolutionMode,
				})
				if err != nil {
					return nil, err
				}
				if resolved.ResolvedModule == nil {
					return json.Value("null"), nil
				}
				return json.Marshal(map[string]string{"resolvedFileName": resolved.ResolvedModule.ResolvedFileName})
			},
		}

		callbackResolver, err := session.handleCreateModuleResolver(&CreateModuleResolverParams{
			CompilerOptions: core.CompilerOptions{
				Module:           core.ModuleKindPreserve,
				ModuleResolution: core.ModuleResolutionKindBundler,
			},
			ResolveModuleNameCallback: "resolveModuleName/test",
		})
		assert.NilError(t, err)

		resp, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
			CreatePrograms: []*CreateSnapshotProgramParams{{
				RootFiles: []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: core.CompilerOptions{
					NoLib:            core.TSTrue,
					Module:           core.ModuleKindPreserve,
					ModuleResolution: core.ModuleResolutionKindBundler,
				},
				Options: &CreateProgramOptions{
					ModuleResolver: callbackResolver,
					ContentMappers: &ContentMappersConfig{
						Directory: dir,
						Entries: []*ContentMapperEntry{{
							Package:    "comp-mapper",
							Extensions: []string{".comp"},
						}},
					},
				},
			}},
		})
		assert.NilError(t, err)

		semDiags, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
			Snapshot: resp.Snapshot,
			Project:  resp.Projects[0].Handle,
		})
		assert.NilError(t, err)
		assert.DeepEqual(t, diagnosticCodes(semDiags), []int32{diagnostics.Type_0_is_not_assignable_to_type_1.Code()})
	})
}

func TestCreateSnapshotContentMappersFromParseConfigFile(t *testing.T) {
	t.Parallel()

	const (
		configFile = "/workspace/apps/web/tsconfig.json"
		mainFile   = "/workspace/apps/web/src/main.ts"
		compFile   = "/workspace/shared/ui/widget.comp"
		otherFile  = "/workspace/apps/web/src/other.comp"
	)
	manifestWithDefaults := `{
		"name": "comp-mapper",
		"version": "1.0.0",
		"typescript": {
			"contentMapper": {
				"exec": ["` + contentmappertest.ComponentMapper + `"],
				"extensions": [".comp", ".extra"],
				"outputExtensions": { ".comp": ".js", ".extra": ".mjs" }
			}
		}
	}`
	files := map[string]any{
		"/workspace/shared/node_modules/comp-mapper/package.json": manifestWithDefaults,
		"/workspace/shared/base.json": `{
			"compilerOptions": {
				"noLib": true,
				"module": "preserve",
				"moduleResolution": "bundler",
				"rewriteRelativeImportExtensions": true
			},
			"contentMappers": [{
				"package": "comp-mapper",
				"extensions": [".comp"],
				"include": ["ui"],
				"options": { "strictTemplates": true }
			}]
		}`,
		configFile: `{
			"extends": "../../shared/base.json",
			"files": ["src/main.ts", "../../shared/ui/widget.comp"]
		}`,
		compFile:  `<script>export const count: number = 1;</script><template>{{ count }}</template>`,
		otherFile: `<script>export const nope: number = 2;</script>`,
		mainFile:  `import { count } from "../../../shared/ui/widget.comp"; export const value: number = count;`,
	}
	session, _ := newContentMapperTestSession(t, files, "/workspace/apps/web", true, nil)

	parsed, err := session.handleParseConfigFile(t.Context(), &ParseConfigFileParams{
		File: DocumentIdentifier{FileName: configFile},
	})
	assert.NilError(t, err)
	assert.Equal(t, len(parsed.Errors), 0)
	assert.Assert(t, parsed.ContentMappers != nil)
	assert.Equal(t, parsed.ContentMappers.Directory, tspath.RootedDirectoryPath("/workspace/shared"))
	assert.Equal(t, len(parsed.ContentMappers.Entries), 1)
	entry := parsed.ContentMappers.Entries[0]
	assert.Equal(t, entry.Package, "comp-mapper")
	assert.DeepEqual(t, entry.Extensions, []string{".comp"})
	assert.DeepEqual(t, entry.Include, []string{"/workspace/shared/ui"})
	// Subset extensions must filter manifest default outputExtensions to only registered extensions.
	assert.Equal(t, entry.OutputExtensions.Set, true)
	assert.DeepEqual(t, entry.OutputExtensions.Values, map[string]string{".comp": ".js"})
	assert.Equal(t, string(entry.Options), `{"strictTemplates":true}`)

	// Round-trip parsed config through JSON into createPrograms.
	encodedOptions, err := json.Marshal(parsed.Options)
	assert.NilError(t, err)
	encodedMappers, err := json.Marshal(parsed.ContentMappers)
	assert.NilError(t, err)
	encodedFiles, err := json.Marshal(parsed.FileNames)
	assert.NilError(t, err)
	var createParams CreateSnapshotParams
	assert.NilError(t, json.Unmarshal([]byte(`{"createPrograms":[{"rootFiles":`+string(encodedFiles)+`,"compilerOptions":`+string(encodedOptions)+`,"options":{"contentMappers":`+string(encodedMappers)+`}}]}`), &createParams))

	resp, err := session.handleCreateSnapshot(t.Context(), &createParams)
	assert.NilError(t, err)
	configDiags, err := session.handleGetConfigFileParsingDiagnostics(t.Context(), &GetProjectDiagnosticsParams{
		Snapshot: resp.Snapshot,
		Project:  resp.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.Equal(t, len(configDiags), 0)
	semDiags, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: resp.Snapshot,
		Project:  resp.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.Equal(t, len(semDiags), 0)

	// Explicitly clearing manifest default outputExtensions with null preserves null on round-trip
	// so rewriteRelativeImportExtensions is NOT required when passed into createPrograms.
	var parseNullParams ParseJsonConfigFileContentParams
	assert.NilError(t, json.Unmarshal([]byte(`{
		"json": {
			"compilerOptions": { "noLib": true, "module": "preserve", "moduleResolution": "bundler" },
			"files": ["src/main.ts"],
			"contentMappers": [{
				"package": "comp-mapper",
				"extensions": [".comp"],
				"outputExtensions": null
			}]
		},
		"configDirectory": "/workspace/shared"
	}`), &parseNullParams))
	parsedNull, err := session.handleParseJsonConfigFileContent(t.Context(), &parseNullParams)
	assert.NilError(t, err)
	assert.Equal(t, len(parsedNull.Errors), 0)
	assert.Assert(t, parsedNull.ContentMappers != nil)
	assert.Equal(t, parsedNull.ContentMappers.Entries[0].OutputExtensions.Set, true)
	assert.Assert(t, parsedNull.ContentMappers.Entries[0].OutputExtensions.Values == nil)

	encodedNullOptions, err := json.Marshal(parsedNull.Options)
	assert.NilError(t, err)
	encodedNullMappers, err := json.Marshal(parsedNull.ContentMappers)
	assert.NilError(t, err)
	var createNullParams CreateSnapshotParams
	assert.NilError(t, json.Unmarshal([]byte(`{"createPrograms":[{"rootFiles":["`+mainFile+`"],"compilerOptions":`+string(encodedNullOptions)+`,"options":{"contentMappers":`+string(encodedNullMappers)+`}}]}`), &createNullParams))
	nullResp, err := session.handleCreateSnapshot(t.Context(), &createNullParams)
	assert.NilError(t, err)
	nullConfigDiags, err := session.handleGetConfigFileParsingDiagnostics(t.Context(), &GetProjectDiagnosticsParams{
		Snapshot: nullResp.Snapshot,
		Project:  nullResp.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.Equal(t, len(nullConfigDiags), 0)
}

func TestReconfigureProgramAndFileChangesContentMappers(t *testing.T) {
	t.Parallel()

	const (
		dir      = "/home/project"
		mainFile = "/home/project/src/main.ts"
		compFile = "/home/project/src/widget.comp"
	)
	files := map[string]any{
		"/home/project/node_modules/comp-mapper/package.json": contentmappertest.PackageJSON(contentmappertest.ComponentMapper),
		compFile: `<script>export const count: number = 1;</script><template>{{ count }}</template>`,
		mainFile: `import { count } from "./widget.comp"; export const value: number = count;`,
	}
	session, utils := newContentMapperTestSession(t, files, dir, true, nil)

	compilerOpts := core.CompilerOptions{
		NoLib:            core.TSTrue,
		Module:           core.ModuleKindPreserve,
		ModuleResolution: core.ModuleResolutionKindBundler,
	}

	// 1. Create without content mappers -> TS2307.
	snap1, err := session.handleCreateSnapshot(t.Context(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: mainFile}},
			CompilerOptions: compilerOpts,
		}},
	})
	assert.NilError(t, err)
	programID := (*snap1.Operation.CreatedPrograms)[0]
	diags1, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: snap1.Snapshot,
		Project:  snap1.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.DeepEqual(t, diagnosticCodes(diags1), []int32{diagnostics.Cannot_find_module_0_or_its_corresponding_type_declarations.Code()})

	// 2. Reconfigure to add contentMappers -> resolves and type-checks with 0 diagnostics.
	mappersCfg := &ContentMappersConfig{
		Directory: dir,
		Entries: []*ContentMapperEntry{{
			Package:    "comp-mapper",
			Extensions: []string{".comp"},
		}},
	}
	snap2, err := session.handleUpdateSnapshot(t.Context(), &UpdateSnapshotParams{
		Snapshot: snap1.Snapshot,
		Changes: &CreateSnapshotParams{
			ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{{
				Id:              programID,
				RootFiles:       []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: compilerOpts,
				Options:         &CreateProgramOptions{ContentMappers: mappersCfg},
			}},
		},
	})
	assert.NilError(t, err)
	diags2, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: snap2.Snapshot,
		Project:  snap2.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.Equal(t, len(diags2), 0)

	// 3. Modify widget.comp on disk and notify via fileNotifications -> synthetic project marks dirty & re-transforms.
	assert.NilError(t, utils.FS().WriteFile(compFile, `<script>export const count: string = "changed";</script><template>{{ count }}</template>`))
	snap3, err := session.handleUpdateSnapshot(t.Context(), &UpdateSnapshotParams{
		Snapshot: snap2.Snapshot,
		Changes: &CreateSnapshotParams{
			FileNotifications: &FileNotifications{
				Changed: []DocumentIdentifier{{FileName: compFile}},
			},
			EnsurePrograms: &EnsurePrograms{All: true},
		},
	})
	assert.NilError(t, err)
	diags3, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: snap3.Snapshot,
		Project:  snap3.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.DeepEqual(t, diagnosticCodes(diags3), []int32{diagnostics.Type_0_is_not_assignable_to_type_1.Code()})

	// 3b. Override widget.comp via a snapshot fileSystem layer -> re-transforms cleanly.
	snap3b, err := session.handleUpdateSnapshot(t.Context(), &UpdateSnapshotParams{
		Snapshot: snap3.Snapshot,
		Changes: &CreateSnapshotParams{
			FileSystem: &requestfilesystem.RequestFileSystem{
				Kind: requestfilesystem.KindLayer,
				Files: map[string]string{
					compFile: `<script>export const count: number = 99;</script><template>{{ count }}</template>`,
				},
			},
			EnsurePrograms: &EnsurePrograms{All: true},
		},
	})
	assert.NilError(t, err)
	diags3b, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: snap3b.Snapshot,
		Project:  snap3b.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.Equal(t, len(diags3b), 0)

	// 3c. Reconfigure with unchanged contentMappers -> lease preserved, still 0 diagnostics.
	snap3c, err := session.handleUpdateSnapshot(t.Context(), &UpdateSnapshotParams{
		Snapshot: snap3b.Snapshot,
		Changes: &CreateSnapshotParams{
			ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{{
				Id:              programID,
				RootFiles:       []DocumentIdentifier{{FileName: mainFile}, {FileName: compFile}},
				CompilerOptions: compilerOpts,
				Options:         &CreateProgramOptions{ContentMappers: mappersCfg},
			}},
		},
	})
	assert.NilError(t, err)
	diags3c, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: snap3c.Snapshot,
		Project:  snap3c.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.Equal(t, len(diags3c), 0)

	// 4. Reconfigure to remove contentMappers -> TS2307 returns.
	snap4, err := session.handleUpdateSnapshot(t.Context(), &UpdateSnapshotParams{
		Snapshot: snap3c.Snapshot,
		Changes: &CreateSnapshotParams{
			ReconfigurePrograms: []*ReconfigureSnapshotProgramParams{{
				Id:              programID,
				RootFiles:       []DocumentIdentifier{{FileName: mainFile}},
				CompilerOptions: compilerOpts,
			}},
		},
	})
	assert.NilError(t, err)
	assert.Assert(t, snap4.Projects[0].ParsedCommandLine.ContentMappers == nil)
	diags4, err := session.handleGetSemanticDiagnostics(t.Context(), &GetDiagnosticsParams{
		Snapshot: snap4.Snapshot,
		Project:  snap4.Projects[0].Handle,
	})
	assert.NilError(t, err)
	assert.DeepEqual(t, diagnosticCodes(diags4), []int32{diagnostics.Cannot_find_module_0_or_its_corresponding_type_declarations.Code()})
}

func TestContentMapperProtoJSONRoundTrip(t *testing.T) {
	t.Parallel()

	// Omitted optional fields stay omitted.
	var omitted ContentMapperEntry
	assert.NilError(t, json.Unmarshal([]byte(`{"package":"mapper"}`), &omitted))
	assert.Assert(t, omitted.Extensions == nil)
	assert.Assert(t, omitted.Include == nil)
	assert.Equal(t, omitted.OutputExtensions.Set, false)
	assert.Assert(t, len(omitted.Options) == 0)
	encodedOmitted, err := json.Marshal(&omitted)
	assert.NilError(t, err)
	assert.Equal(t, string(encodedOmitted), `{"package":"mapper"}`)

	// Explicit empty slices, null outputExtensions, and object options round-trip distinctly.
	var explicitNull ContentMapperEntry
	assert.NilError(t, json.Unmarshal([]byte(`{"package":"mapper","extensions":[],"include":[],"outputExtensions":null,"options":{"a":1}}`), &explicitNull))
	assert.Assert(t, explicitNull.Extensions != nil && len(explicitNull.Extensions) == 0)
	assert.Assert(t, explicitNull.Include != nil && len(explicitNull.Include) == 0)
	assert.Equal(t, explicitNull.OutputExtensions.Set, true)
	assert.Assert(t, explicitNull.OutputExtensions.Values == nil)
	assert.Equal(t, string(explicitNull.Options), `{"a":1}`)
	encodedNull, err := json.Marshal(&explicitNull)
	assert.NilError(t, err)
	assert.Equal(t, string(encodedNull), `{"package":"mapper","extensions":[],"include":[],"outputExtensions":null,"options":{"a":1}}`)

	// Explicit empty outputExtensions object round-trips as {}.
	var explicitEmpty ContentMapperEntry
	assert.NilError(t, json.Unmarshal([]byte(`{"package":"mapper","outputExtensions":{}}`), &explicitEmpty))
	assert.Equal(t, explicitEmpty.OutputExtensions.Set, true)
	assert.Assert(t, explicitEmpty.OutputExtensions.Values != nil && len(explicitEmpty.OutputExtensions.Values) == 0)
	encodedEmpty, err := json.Marshal(&explicitEmpty)
	assert.NilError(t, err)
	assert.Equal(t, string(encodedEmpty), `{"package":"mapper","outputExtensions":{}}`)

	// Invalid shapes are rejected during unmarshaling.
	for _, invalid := range []string{
		`{"package":"mapper","outputExtensions":{"a":null}}`,
		`{"package":"mapper","outputExtensions":[]}`,
		`{"package":"mapper","options":[]}`,
		`{"package":"mapper","options":"bad"}`,
	} {
		var entry ContentMapperEntry
		assert.Assert(t, json.Unmarshal([]byte(invalid), &entry) != nil, "expected error for %s", invalid)
	}
}
