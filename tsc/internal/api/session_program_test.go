package api

import (
	"context"
	"fmt"
	"sync"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/contentmappertest"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/projecttestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func TestProgramSourceFileIncludesSupplementalFile(t *testing.T) {
	t.Parallel()

	const supplementalFileName = "/home/project/app.box.0.ts"
	files := map[string]any{
		"/home/project/tsconfig.json":                    `{"compilerOptions":{"noLib":true},"files":["app.box","main.ts","missing.ts"],"contentMappers":[{"package":"mapper","extensions":[".box"]}]}`,
		"/home/project/node_modules/mapper/package.json": contentmappertest.PackageJSON(contentmappertest.SupplementalMapper),
		"/home/project/app.box":                          "declare const supplementalValue: number;",
		"/home/project/main.ts":                          "const value: number = supplementalValue;",
	}
	init, _ := projecttestutil.GetSessionInitOptions(files, &project.SessionOptions{
		CurrentDirectory: "/home/project",
		RunExternalCode:  true,
	}, nil)
	init.Spawner = contentmappertest.NewSpawner()
	projectSession := project.NewSession(init)
	defer projectSession.Close()
	projectSession.DidOpenFile(context.Background(), "file:///home/project/main.ts", 1, files["/home/project/main.ts"].(string), lsproto.LanguageKindTypeScript)
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	response, err := session.handleGetCurrentLanguageServerSnapshot(context.Background(), &GetCurrentLanguageServerSnapshotParams{})
	assert.NilError(t, err)
	params := &GetSourceFileParams{
		Snapshot: response.Snapshot,
		Project:  response.Projects[0].Handle,
		File:     DocumentIdentifier{FileName: supplementalFileName},
	}
	sd, err := session.getSnapshotData(response.Snapshot)
	assert.NilError(t, err)
	assert.Assert(t, sd.snapshot.GetFile(supplementalFileName) == nil)
	sourceFile, err := session.handleGetSourceFile(context.Background(), params)
	assert.NilError(t, err)
	assert.Assert(t, sourceFile != nil)
}

// A file name with a trailing slash names the same source file.
// ToFileName normalizes the name and removes the trailing slash.
func TestProgramSourceFileNameWithTrailingSlash(t *testing.T) {
	t.Parallel()

	const fileName = "/home/projects/p/a.ts"
	projectSession, _ := projecttestutil.Setup(map[string]any{
		fileName: `export const a: number = "1";`,
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: fileName}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
		}},
	})
	assert.NilError(t, err)
	file := DocumentIdentifier{FileName: fileName + "/"}

	metadata, err := session.handleGetSourceFileMetadata(context.Background(), &GetSourceFileParams{
		Snapshot: response.Snapshot,
		Project:  response.Projects[0].Handle,
		File:     file,
	})
	assert.NilError(t, err)
	assert.Assert(t, metadata != nil)

	// Position 13 is in the name `a`.
	symbol, err := session.handleGetSymbolAtPosition(context.Background(), &GetSymbolAtPositionParams{
		Snapshot: response.Snapshot,
		Project:  response.Projects[0].Handle,
		File:     file,
		Position: 13,
	})
	assert.NilError(t, err)
	assert.Assert(t, symbol != nil)
	assert.Equal(t, symbol.Name, "a")

	diagnostics, err := session.handleGetSemanticDiagnostics(context.Background(), &GetDiagnosticsParams{
		Snapshot: response.Snapshot,
		Project:  response.Projects[0].Handle,
		Files:    []DocumentIdentifier{file},
	})
	assert.NilError(t, err)
	assert.Equal(t, len(diagnostics), 1)
	assert.Equal(t, diagnostics[0].Code, int32(2322))
	assert.Equal(t, diagnostics[0].FileName.AsString(), fileName)
}

func TestProgramStatisticsUseAPIChecker(t *testing.T) {
	t.Parallel()

	const fileName = "/home/projects/p/index.ts"
	projectSession, _ := projecttestutil.Setup(map[string]any{
		fileName: "export const value = 1;",
	})
	defer projectSession.Close()
	session := NewLSPSession(projectSession, nil)
	defer session.Close()
	response, err := session.handleCreateSnapshot(context.Background(), &CreateSnapshotParams{
		CreatePrograms: []*CreateSnapshotProgramParams{{
			RootFiles:       []DocumentIdentifier{{FileName: fileName}},
			CompilerOptions: core.CompilerOptions{NoLib: core.TSTrue},
		}},
	})
	assert.NilError(t, err)
	params := &GetProjectDiagnosticsParams{Snapshot: response.Snapshot, Project: response.Projects[0].Handle}
	setup, err := session.setupChecker(context.Background(), params.Snapshot, params.Project)
	assert.NilError(t, err)
	file := setup.program.GetSourceFile(fileName)
	setup.checker.GetTypeAtLocation(file.Statements.Nodes[0])
	expected := ProgramStatisticsResponse{
		NodeCount:          file.NodeCount,
		IdentifierCount:    file.IdentifierCount,
		SymbolCount:        file.SymbolCount + int(setup.checker.SymbolCount),
		TypeCount:          setup.checker.TypeCount,
		InstantiationCount: setup.checker.TotalInstantiationCount,
		RelationCacheSizes: setup.checker.GetRelationCacheSizes(),
	}
	setup.done()

	actual, err := session.handleGetProgramStatistics(context.Background(), params)
	assert.NilError(t, err)
	assert.DeepEqual(t, *actual, expected)
	_, err = session.handleGetProgramStatistics(context.Background(), &GetProjectDiagnosticsParams{
		Snapshot: response.Snapshot, Project: project.Handle(999999),
	})
	assert.ErrorContains(t, err, "not found")
}

// Producing trigger.ts's deferred TS2339 infers a's return type, which checks
// b.nope while deferred diagnostics are being produced, so whether a.ts's TS2339
// is reported depends on what its checker has already checked. Whole-program
// diagnostics through the API must match tsc's no matter what other requests
// have used the project's checkers.
func TestWholeProgramDiagnosticsMatchCLI(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	for _, rootFiles := range []string{`"trigger.ts", "a.ts", "b.ts"`, `"b.ts", "a.ts", "trigger.ts"`} {
		t.Run(rootFiles, func(t *testing.T) {
			t.Parallel()
			testWholeProgramDiagnosticsMatchCLI(t, map[string]string{
				"/src/tsconfig.json": `{ "compilerOptions": { "strict": true, "noEmit": true, "declaration": true, "types": [] }, "files": [` + rootFiles + `] }`,
				"/src/b.ts":          "function b() {}\nvar c = class { private x = 1; };",
				"/src/a.ts":          "function a() {\n    return b.nope;\n}",
				"/src/trigger.ts":    "a.x;",
			})
		})
	}
}

func testWholeProgramDiagnosticsMatchCLI(t *testing.T, files map[string]string) {
	fs := bundled.WrapFS(vfstest.FromMap(files, tspath.CaseSensitive))
	config, _ := tsoptions.GetParsedCommandLineOfConfigFile("/src/tsconfig.json", &core.CompilerOptions{}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil)
	cliProgram, err := compiler.NewProgram(t.Context(), compiler.ProgramOptions{
		Config: config,
		Host:   compiler.NewCompilerHost(fs, bundled.LibPath(), nil, nil, nil),
	})
	assert.NilError(t, err)
	var expected, expectedDeclaration []string
	for _, d := range cliProgram.GetSemanticDiagnostics(t.Context(), nil) {
		expected = append(expected, fmt.Sprintf("%s(%d): TS%d", d.File().FileName(), d.Pos(), d.Code()))
	}
	for _, d := range cliProgram.GetDeclarationDiagnostics(t.Context(), nil) {
		expectedDeclaration = append(expectedDeclaration, fmt.Sprintf("%s(%d): TS%d", d.File().FileName(), d.Pos(), d.Code()))
	}
	assert.Assert(t, len(expectedDeclaration) > 0)

	check := func(t *testing.T, checkTriggerFirst bool, checkTriggerConcurrently bool) {
		projectFiles := map[string]any{}
		for name, content := range files {
			projectFiles[name] = content
		}
		projectSession, _ := projecttestutil.Setup(projectFiles)
		defer projectSession.Close()
		projectSession.DidOpenFile(t.Context(), "file:///src/a.ts", 1, files["/src/a.ts"], lsproto.LanguageKindTypeScript)
		session := NewLSPSession(projectSession, nil)
		defer session.Close()
		response, snapshotErr := session.handleGetCurrentLanguageServerSnapshot(t.Context(), &GetCurrentLanguageServerSnapshotParams{})
		assert.NilError(t, snapshotErr)
		params := &GetDiagnosticsParams{Snapshot: response.Snapshot, Project: response.Projects[0].Handle}
		checkTrigger := func() {
			triggerParams := &GetDiagnosticsParams{
				Snapshot: params.Snapshot,
				Project:  params.Project,
				Files:    []DocumentIdentifier{{FileName: "/src/trigger.ts"}, {FileName: "/src/b.ts"}},
			}
			_, triggerErr := session.handleGetSemanticDiagnostics(t.Context(), triggerParams)
			assert.NilError(t, triggerErr)
			_, triggerErr = session.handleGetDeclarationDiagnostics(t.Context(), triggerParams)
			assert.NilError(t, triggerErr)
		}

		if checkTriggerFirst {
			checkTrigger()
		}
		format := func(diagnostics []*DiagnosticResponse, diagnosticsErr error) []string {
			assert.NilError(t, diagnosticsErr)
			var actual []string
			for _, d := range diagnostics {
				actual = append(actual, fmt.Sprintf("%s(%d): TS%d", d.FileName.AsString(), d.Pos, d.Code))
			}
			return actual
		}
		var wg sync.WaitGroup
		if checkTriggerConcurrently {
			wg.Go(checkTrigger)
		}
		wholeProgram := func() []string { return format(session.handleGetSemanticDiagnostics(t.Context(), params)) }
		actual := wholeProgram()
		wg.Wait()
		assert.DeepEqual(t, actual, expected)
		// A repeated call reuses the whole-program checkers.
		checkTrigger()
		assert.DeepEqual(t, wholeProgram(), expected)
		assert.DeepEqual(t, format(session.handleGetDeclarationDiagnostics(t.Context(), params)), expectedDeclaration)
		checkTrigger()
		assert.DeepEqual(t, format(session.handleGetDeclarationDiagnostics(t.Context(), params)), expectedDeclaration)
	}

	t.Run("alone", func(t *testing.T) { check(t, false, false) })
	t.Run("after a single-file request", func(t *testing.T) { check(t, true, false) })
	t.Run("concurrent with a single-file request", func(t *testing.T) {
		for range 10 {
			check(t, false, true)
		}
	})
}
