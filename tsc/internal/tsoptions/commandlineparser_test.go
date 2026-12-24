package tsoptions_test

import (
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/google/go-cmp/cmp/cmpopts"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/diagnosticwriter"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/baseline"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/filefixture"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions/tsoptionstest"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/osvfs"
	"gotest.tools/v3/assert"
)

func TestCommandLineParseResult(t *testing.T) {
	t.Parallel()

	parseCommandLineSubScenarios := []*subScenarioInput{
		// --lib es6 0.ts
		{"Parse single option of library flag", []string{"--lib", "es6", "0.ts"}},
		{"Handles may only be used with --build flags", []string{"--build", "--clean", "--dry", "--force", "--verbose"}},
		// --declarations --allowTS
		{"Handles did you mean for misspelt flags", []string{"--declarations", "--allowTS"}},
		// --lib es5,es2015.symbol.wellknown 0.ts
		{"Parse multiple options of library flags", []string{"--lib", "es5,es2015.symbol.wellknown", "0.ts"}},
		// --lib es5,invalidOption 0.ts
		{"Parse invalid option of library flags", []string{"--lib", "es5,invalidOption", "0.ts"}},
		// 0.ts --jsx
		{"Parse empty options of --jsx", []string{"0.ts", "--jsx"}},
		// 0.ts --
		{"Parse empty options of --module", []string{"0.ts", "--module"}},
		// 0.ts --newLine
		{"Parse empty options of --newLine", []string{"0.ts", "--newLine"}},
		// 0.ts --target
		{"Parse empty options of --target", []string{"0.ts", "--target"}},
		// 0.ts --moduleResolution
		{"Parse empty options of --moduleResolution", []string{"0.ts", "--moduleResolution"}},
		// 0.ts --lib
		{"Parse empty options of --lib", []string{"0.ts", "--lib"}},
		// 0.ts --lib
		// This test is an error because the empty string is falsey
		{"Parse empty string of --lib", []string{"0.ts", "--lib", ""}},
		// 0.ts --lib
		{"Parse immediately following command line argument of --lib", []string{"0.ts", "--lib", "--sourcemap"}},
		// --lib es5, es7 0.ts
		{"Parse --lib option with extra comma", []string{"--lib", "es5,", "es7", "0.ts"}},
		// --lib es5, es7 0.ts
		{"Parse --lib option with trailing white-space", []string{"--lib", "es5, ", "es7", "0.ts"}},
		// --lib es5,es2015.symbol.wellknown --target es5 0.ts
		{"Parse multiple compiler flags with input files at the end", []string{"--lib", "es5,es2015.symbol.wellknown", "--target", "es5", "0.ts"}},
		// --module commonjs --target es5 0.ts --lib es5,es2015.symbol.wellknown
		{"Parse multiple compiler flags with input files in the middle", []string{"--module", "commonjs", "--target", "es5", "0.ts", "--lib", "es5,es2015.symbol.wellknown"}},
		// --module commonjs --target es5 --lib es5 0.ts --library es2015.array,es2015.symbol.wellknown
		{"Parse multiple library compiler flags ", []string{"--module", "commonjs", "--target", "es5", "--lib", "es5", "0.ts", "--lib", "es2015.core, es2015.symbol.wellknown "}},
		{"Parse explicit boolean flag value", []string{"--strictNullChecks", "false", "0.ts"}},
		{"Parse non boolean argument after boolean flag", []string{"--noImplicitAny", "t", "0.ts"}},
		{"Parse implicit boolean flag value", []string{"--strictNullChecks"}},
		{"parse --incremental", []string{"--incremental", "0.ts"}},
		{"parse --tsBuildInfoFile", []string{"--tsBuildInfoFile", "build.tsbuildinfo", "0.ts"}},
		{"allows tsconfig only option to be set to null", []string{"--composite", "null", "-tsBuildInfoFile", "null", "0.ts"}},
	}

	for _, testCase := range parseCommandLineSubScenarios {
		testCase.createSubScenario("parseCommandLine").assertParseResult(t)
	}
}

func TestRemovedWatchOptions(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{}, tspath.CaseSensitive)
	currentDirectory := tspath.RootedDirectoryPath("/project")
	for _, option := range []string{
		"watchInterval", "watchFile", "watchDirectory", "fallbackPolling",
		"synchronousWatchDirectory", "excludeDirectories", "excludeFiles",
	} {
		t.Run(option, func(t *testing.T) {
			t.Parallel()
			args := []string{"--watch", "--" + option}
			parsed := tsoptions.ParseCommandLine(args, fs, currentDirectory)
			assert.Assert(t, parsed.CompilerOptions().Watch.IsTrue())
			assert.Equal(t, len(parsed.Errors), 1)
			build := tsoptions.ParseBuildCommandLine(args, fs, currentDirectory)
			assert.Assert(t, build.CompilerOptions.Watch.IsTrue())
			assert.Equal(t, len(build.Errors), 1)
			var errors strings.Builder
			diagnosticwriter.WriteFormatDiagnostics(&errors, diagnosticwriter.FromASTDiagnostics(parsed.Errors), &diagnosticwriter.FormattingOptions{NewLine: "\n"})
			diagnosticwriter.WriteFormatDiagnostics(&errors, diagnosticwriter.FromASTDiagnostics(build.Errors), &diagnosticwriter.FormattingOptions{NewLine: "\n"})
			baseline.Run(t, option+".js", errors.String(), baseline.Options{Subfolder: "tsoptions/removedWatchOptions"})
		})
	}
}

func TestResponseFileDoesNotPanic(t *testing.T) {
	t.Parallel()

	// Passing `@` with an empty or relative filename should not panic.
	// It should produce a diagnostic error instead.
	cwd := tspath.RootedDirectoryPathFromAbsolute(t.TempDir())
	t.Run("empty response file", func(t *testing.T) {
		t.Parallel()
		parsed := tsoptions.ParseCommandLineTestWorker(nil, []string{"@"}, osvfs.FS(), cwd)
		assert.Assert(t, len(parsed.Errors) > 0, "expected an error for empty response file name")
	})

	t.Run("relative response file", func(t *testing.T) {
		t.Parallel()
		parsed := tsoptions.ParseCommandLineTestWorker(nil, []string{"@blah"}, osvfs.FS(), cwd)
		assert.Assert(t, len(parsed.Errors) > 0, "expected an error for non-existent response file")
	})
}

func TestResponseFileParsing(t *testing.T) {
	t.Parallel()

	t.Run("final token without trailing whitespace", func(t *testing.T) {
		t.Parallel()
		fs := tsoptionstest.NewVFS(map[string]string{
			"/project/args.txt": "--strict --outDir dist",
		}, tspath.CaseSensitive)
		parsed := tsoptions.ParseCommandLine([]string{"@args.txt"}, fs, "/project")
		assert.Equal(t, len(parsed.Errors), 0)
		assert.Assert(t, parsed.CompilerOptions().Strict.IsTrue())
		assert.Equal(t, parsed.CompilerOptions().OutDir, tspath.RootedDirectoryPath("/project/dist"))
	})

	t.Run("cyclic response files", func(t *testing.T) {
		t.Parallel()
		fs := tsoptionstest.NewVFS(map[string]string{
			"/project/a.txt": "@/project/b.txt --strict",
			"/project/b.txt": "@/project/a.txt --outDir dist",
		}, tspath.CaseSensitive)
		parsed := tsoptions.ParseCommandLine([]string{"@a.txt"}, fs, "/project")
		assert.Equal(t, len(parsed.Errors), 0)
		assert.Assert(t, parsed.CompilerOptions().Strict.IsTrue())
		assert.Equal(t, parsed.CompilerOptions().OutDir, tspath.RootedDirectoryPath("/project/dist"))
	})

	t.Run("network path", func(t *testing.T) {
		t.Parallel()
		fs := tsoptionstest.NewVFS(map[string]string{
			"/project/args.txt": `--pprofDir \\server\share --outDir dist`,
		}, tspath.CaseSensitive)
		parsed := tsoptions.ParseCommandLine([]string{"@args.txt"}, fs, "/project")
		assert.Equal(t, len(parsed.Errors), 1)
		assert.Equal(t, parsed.Errors[0].Code(), diagnostics.Network_path_0_is_not_supported.Code())
		assert.Equal(t, parsed.CompilerOptions().PprofDir, tspath.RootedDirectoryPath(""))
		assert.Equal(t, parsed.CompilerOptions().OutDir, tspath.RootedDirectoryPath("/project/dist"))
	})

	t.Run("runExternalCode rejected in response file", func(t *testing.T) {
		t.Parallel()
		for _, tc := range []struct {
			name      string
			content   string
			strict    bool
			fileNames []tspath.RootedFilePath
		}{
			{name: "bare flag", content: "--runExternalCode"},
			{name: "single dash case-insensitive", content: "-RUNEXTERNALCODE"},
			{name: "explicit true", content: "--runExternalCode true --strict", strict: true},
			{name: "explicit false", content: "--runExternalCode false --strict", strict: true},
			{name: "explicit null", content: "--runExternalCode null --strict", strict: true},
			{name: "followed by filename", content: "--runExternalCode index.ts", fileNames: []tspath.RootedFilePath{"/project/index.ts"}},
		} {
			t.Run(tc.name, func(t *testing.T) {
				t.Parallel()
				fs := tsoptionstest.NewVFS(map[string]string{
					"/project/.flags.ts": tc.content,
				}, tspath.CaseSensitive)
				parsed := tsoptions.ParseCommandLine([]string{"@.flags.ts"}, fs, "/project")
				assert.Equal(t, len(parsed.Errors), 1)
				assert.Equal(t, parsed.Errors[0].Code(), diagnostics.Option_0_can_only_be_specified_on_command_line.Code())
				assert.Equal(t, parsed.CompilerOptions().RunExternalCode, core.TSUnknown)
				assert.Equal(t, parsed.CompilerOptions().Strict.IsTrue(), tc.strict)
				if tc.fileNames == nil {
					assert.Equal(t, len(parsed.FileNames()), 0)
				} else {
					assert.DeepEqual(t, parsed.FileNames(), tc.fileNames)
				}
			})
		}
	})

	t.Run("runExternalCode rejected in nested response file", func(t *testing.T) {
		t.Parallel()
		fs := tsoptionstest.NewVFS(map[string]string{
			"/project/a.txt": "@b.txt",
			"/project/b.txt": "--runExternalCode",
		}, tspath.CaseSensitive)
		parsed := tsoptions.ParseCommandLine([]string{"@a.txt"}, fs, "/project")
		assert.Equal(t, len(parsed.Errors), 1)
		assert.Equal(t, parsed.Errors[0].Code(), diagnostics.Option_0_can_only_be_specified_on_command_line.Code())
		assert.Equal(t, parsed.CompilerOptions().RunExternalCode, core.TSUnknown)
	})

	t.Run("runExternalCode rejected in build mode response file", func(t *testing.T) {
		t.Parallel()
		fs := tsoptionstest.NewVFS(map[string]string{
			"/project/.flags": "--runExternalCode",
		}, tspath.CaseSensitive)
		parsed := tsoptions.ParseBuildCommandLine([]string{"-b", "@.flags"}, fs, "/project")
		assert.Equal(t, len(parsed.Errors), 1)
		assert.Equal(t, parsed.Errors[0].Code(), diagnostics.Option_0_can_only_be_specified_on_command_line.Code())
		assert.Equal(t, parsed.CompilerOptions.RunExternalCode, core.TSUnknown)
	})

	t.Run("runExternalCode allowed on command line alongside response file", func(t *testing.T) {
		t.Parallel()
		fs := tsoptionstest.NewVFS(map[string]string{
			"/project/args.txt":  "--strict",
			"/project/build.txt": "--verbose",
		}, tspath.CaseSensitive)

		for _, args := range [][]string{
			{"--runExternalCode", "@args.txt"},
			{"@args.txt", "--runExternalCode"},
		} {
			parsed := tsoptions.ParseCommandLine(args, fs, "/project")
			assert.Equal(t, len(parsed.Errors), 0)
			assert.Assert(t, parsed.CompilerOptions().RunExternalCode.IsTrue())
			assert.Assert(t, parsed.CompilerOptions().Strict.IsTrue())
		}

		build := tsoptions.ParseBuildCommandLine([]string{"-b", "--runExternalCode", "@build.txt"}, fs, "/project")
		assert.Equal(t, len(build.Errors), 0)
		assert.Assert(t, build.CompilerOptions.RunExternalCode.IsTrue())
		assert.Assert(t, build.BuildOptions.Verbose.IsTrue())
	})
}

func TestParseCommandLineTypeRootsRelativePath(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{
		"/home/project/bug.ts": `let x = 1;`,
	}, tspath.CaseSensitive)

	cmdLine := tsoptions.ParseCommandLine([]string{"--typeRoots", "t", "bug.ts"}, fs, "/home/project")

	typeRoots := cmdLine.CompilerOptions().TypeRoots
	assert.Assert(t, typeRoots != nil, "typeRoots should not be nil")
	assert.Equal(t, len(typeRoots), 1)
	assert.Equal(t, typeRoots[0], tspath.RootedDirectoryPath("/home/project/t"))
}

func TestCustomConditionsNullOverride(t *testing.T) {
	t.Parallel()

	files := map[string]string{
		"/project/tsconfig.json": `{
  "compilerOptions": {
    "customConditions": ["condition1", "condition2"]
  }
}`,
		"/project/index.ts": `console.log("Hello, World!");`,
	}

	fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive)

	// Parse command line with --customConditions null
	cmdLine := tsoptions.ParseCommandLine([]string{"--project", "/project", "--customConditions", "null"}, fs, "/project")

	// Check that the raw options contain null for customConditions
	if rawMap, ok := cmdLine.Raw.(*collections.OrderedMap[string, any]); ok {
		customConditionsRaw, exists := rawMap.Get("customConditions")
		assert.Assert(t, exists, "customConditions should exist in raw options")
		assert.Assert(t, customConditionsRaw == nil, "customConditions should be nil in raw options, got: %v", customConditionsRaw)
	} else {
		t.Fatal("Raw options should be an OrderedMap")
	}

	// Now parse the config file with the command line options
	// Wrap command line options in "compilerOptions" key to match tsconfig.json structure
	wrappedRaw := &collections.OrderedMap[string, any]{}
	wrappedRaw.Set("compilerOptions", cmdLine.Raw.(*collections.OrderedMap[string, any]))
	parsedConfig, errors := tsoptions.GetParsedCommandLineOfConfigFile(
		"/project/tsconfig.json",
		cmdLine.CompilerOptions(),
		wrappedRaw,
		tsoptions.NewDefaultParseConfigHost(fs),
		nil,
	)

	assert.Assert(t, len(errors) == 0, "Should not have errors: %v", errors)

	// Check that customConditions is nil (overridden by command line)
	customConditions := parsedConfig.CompilerOptions().CustomConditions
	assert.Assert(t, customConditions == nil, "customConditions should be nil after override, got: %v", customConditions)
}

func TestParseCommandLineStringListTrimsWhitespace(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{
		"/home/project/index.ts": `export {};`,
	}, tspath.CaseSensitive)

	cmdLine := tsoptions.ParseCommandLine([]string{
		"--customConditions", " webpack , browser,\tnode ",
		"--types", "node, jest",
		"--typeRoots", "a, b",
		"--moduleSuffixes", ".ios, .native,",
		"index.ts",
	}, fs, "/home/project")

	assert.Equal(t, len(cmdLine.Errors), 0)
	options := cmdLine.CompilerOptions()
	assert.DeepEqual(t, options.CustomConditions, []string{"webpack", "browser", "node"})
	assert.DeepEqual(t, options.Types, []string{"node", "jest"})
	assert.DeepEqual(t, options.TypeRoots, []tspath.RootedDirectoryPath{"/home/project/a", "/home/project/b"})
	assert.DeepEqual(t, options.ModuleSuffixes, []string{".ios", ".native"})
}

func TestParseCommandLineVerifyNull(t *testing.T) {
	t.Parallel()

	// run test for boolean
	subScenarioInput{"allows setting option type boolean to false", []string{"--composite", "false", "0.ts"}}.createSubScenario("parseCommandLine").assertParseResult(t)

	verifyNullSubScenarios := []verifyNull{
		{
			subScenario:  "option of type boolean",
			optionName:   "composite",
			nonNullValue: "true",
		},
		{
			subScenario: "option of type object",
			optionName:  "paths",
		},
		{
			subScenario:  "option of type list",
			optionName:   "rootDirs",
			nonNullValue: "abc,xyz",
		},
		createVerifyNullForNonNullIncluded("option of type string", tsoptions.CommandLineOptionTypeString, "hello"),
		createVerifyNullForNonNullIncluded("option of type number", tsoptions.CommandLineOptionTypeNumber, "10"),
		// todo: make the following work for tests -- currently it is difficult to do extra options of enum type
		// createVerifyNullForNonNullIncluded("option of type custom map", CommandLineOptionTypeEnum, "node"),
	}

	for _, verifyNullCase := range verifyNullSubScenarios {
		createSubScenario(
			"parseCommandLine",
			verifyNullCase.subScenario+" allows setting it to null",
			[]string{"--" + verifyNullCase.optionName, "null", "0.ts"},
			verifyNullCase.optDecls,
		).assertParseResult(t)

		if verifyNullCase.nonNullValue != "" {
			createSubScenario(
				"parseCommandLine",
				verifyNullCase.subScenario+" errors if non null value is passed",
				[]string{"--" + verifyNullCase.optionName, verifyNullCase.nonNullValue, "0.ts"},
				verifyNullCase.optDecls,
			).assertParseResult(t)
		}

		createSubScenario(
			"parseCommandLine",
			verifyNullCase.subScenario+" errors if its followed by another option",
			[]string{"0.ts", "--strictNullChecks", "--" + verifyNullCase.optionName},
			verifyNullCase.optDecls,
		).assertParseResult(t)

		createSubScenario(
			"parseCommandLine",
			verifyNullCase.subScenario+" errors if its last option",
			[]string{"0.ts", "--" + verifyNullCase.optionName},
			verifyNullCase.optDecls,
		).assertParseResult(t)
	}
}

func createVerifyNullForNonNullIncluded(subScenario string, kind tsoptions.CommandLineOptionKind, nonNullValue string) verifyNull {
	return verifyNull{
		subScenario:  subScenario,
		optionName:   "optionName",
		nonNullValue: nonNullValue,
		optDecls: slices.Concat(tsoptions.OptionsDeclarations, []*tsoptions.CommandLineOption{{
			Name:                    "optionName",
			Kind:                    kind,
			IsTSConfigOnly:          true,
			Category:                diagnostics.Backwards_Compatibility,
			Description:             diagnostics.Enable_project_compilation,
			DefaultValueDescription: nil,
		}}),
	}
}

func (f commandLineSubScenario) assertParseResult(t *testing.T) {
	t.Helper()
	t.Run(f.testName, func(t *testing.T) {
		t.Parallel()
		originalBaseline := f.baseline.ReadFile(t)
		tsBaseline := parseExistingCompilerBaseline(t, originalBaseline)

		// f.workerDiagnostic is either defined or set to default pointer in `createSubScenario`
		parsed := tsoptions.ParseCommandLineTestWorker(f.optDecls, f.commandLine, osvfs.FS(), tspath.RootedDirectoryPathFromAbsolute(t.TempDir()))

		newBaselineFileNames := strings.Join(parsed.FileNames, ",")
		assert.Equal(t, tsBaseline.fileNames, newBaselineFileNames)

		o, _ := json.Marshal(parsed.Options)
		newParsedCompilerOptions := &core.CompilerOptions{}
		e := json.Unmarshal(o, newParsedCompilerOptions)
		assert.NilError(t, e)
		assert.DeepEqual(t, tsBaseline.options, newParsedCompilerOptions, cmpopts.IgnoreUnexported(core.CompilerOptions{}))

		var formattedErrors strings.Builder
		diagnosticwriter.WriteFormatDiagnostics(&formattedErrors, diagnosticwriter.FromASTDiagnostics(parsed.Errors), &diagnosticwriter.FormattingOptions{NewLine: "\n"})
		newBaselineErrors := formattedErrors.String()

		// !!!
		// useful for debugging--compares the new errors with the old errors. currently will NOT pass because of unimplemented options, not completely identical enum options, etc
		// assert.Equal(t, tsBaseline.errors, newBaselineErrors)

		baseline.Run(t, f.testName+".js", formatNewBaseline(f.commandLine, o, newBaselineFileNames, newBaselineErrors), baseline.Options{Subfolder: "tsoptions/commandLineParsing"})
	})
}

func parseExistingCompilerBaseline(t *testing.T, baseline string) *TestCommandLineParser {
	_, rest, _ := strings.Cut(baseline, "CompilerOptions::\n")
	compilerOptions, rest, _ := strings.Cut(rest, "\nWatchOptions::\n")
	_, rest, _ = strings.Cut(rest, "\nFileNames::\n")
	fileNames, errors, _ := strings.Cut(rest, "\nErrors::\n")

	baselineCompilerOptions := &core.CompilerOptions{}
	e := json.Unmarshal([]byte(compilerOptions), &baselineCompilerOptions)
	assert.NilError(t, e)

	return &TestCommandLineParser{
		options:   baselineCompilerOptions,
		fileNames: fileNames,
		errors:    errors,
	}
}

func formatNewBaseline(
	commandLine []string,
	opts []byte,
	fileNames string,
	errors string,
) string {
	var formatted strings.Builder
	formatted.WriteString("Args::\n")
	formatted.WriteByte('[')
	for i, arg := range commandLine {
		if i > 0 {
			formatted.WriteString(", ")
		}
		formatted.WriteByte('"')
		formatted.WriteString(arg)
		formatted.WriteByte('"')
	}
	formatted.WriteByte(']')
	formatted.WriteString("\n\nCompilerOptions::\n")
	formatted.Write(opts)
	formatted.WriteString("\n\nFileNames::\n")
	formatted.WriteString(fileNames)
	formatted.WriteString("\n\nErrors::\n")
	formatted.WriteString(errors)
	return formatted.String()
}

func (f commandLineSubScenario) assertBuildParseResult(t *testing.T) {
	t.Helper()
	f.assertBuildParseResultWithTsBaseline(t, func() *TestCommandLineParserBuild {
		originalBaseline := f.baseline.ReadFile(t)
		return parseExistingCompilerBaselineBuild(t, originalBaseline)
	})
}

func (f commandLineSubScenario) assertBuildParseResultWithTsBaseline(t *testing.T, getTsBaseline func() *TestCommandLineParserBuild) {
	t.Helper()
	t.Run(f.testName, func(t *testing.T) {
		t.Parallel()

		var tsBaseline *TestCommandLineParserBuild
		if getTsBaseline != nil {
			tsBaseline = getTsBaseline()
		}

		// f.workerDiagnostic is either defined or set to default pointer in `createSubScenario`
		parsed := tsoptions.ParseBuildCommandLine(f.commandLine, osvfs.FS(), tspath.RootedDirectoryPathFromAbsolute(repo.TestDataPath()))

		newBaselineProjects := strings.Join(parsed.Projects, ",")
		if getTsBaseline != nil {
			assert.Equal(t, tsBaseline.projects, newBaselineProjects)
		}

		o, _ := json.Marshal(parsed.BuildOptions)
		newParsedBuildOptions := &core.BuildOptions{}
		e := json.Unmarshal(o, newParsedBuildOptions)
		assert.NilError(t, e)
		if getTsBaseline != nil {
			assert.DeepEqual(t, tsBaseline.options, newParsedBuildOptions, cmpopts.IgnoreUnexported(core.BuildOptions{}))
		}

		compilerOpts, _ := json.Marshal(parsed.CompilerOptions)
		newParsedCompilerOptions := &core.CompilerOptions{}
		e = json.Unmarshal(compilerOpts, newParsedCompilerOptions)
		assert.NilError(t, e)
		if getTsBaseline != nil {
			assert.DeepEqual(t, tsBaseline.compilerOptions, newParsedCompilerOptions, cmpopts.IgnoreUnexported(core.CompilerOptions{}))
		}

		var formattedErrors strings.Builder
		diagnosticwriter.WriteFormatDiagnostics(&formattedErrors, diagnosticwriter.FromASTDiagnostics(parsed.Errors), &diagnosticwriter.FormattingOptions{NewLine: "\n"})
		newBaselineErrors := formattedErrors.String()

		// !!!
		// useful for debugging--compares the new errors with the old errors. currently will NOT pass because of unimplemented options, not completely identical enum options, etc
		// assert.Equal(t, tsBaseline.errors, newBaselineErrors)

		baseline.Run(t, f.testName+".js", formatNewBaselineBuild(f.commandLine, o, compilerOpts, newBaselineProjects, newBaselineErrors), baseline.Options{Subfolder: "tsoptions/commandLineParsing"})
	})
}

func parseExistingCompilerBaselineBuild(t *testing.T, baseline string) *TestCommandLineParserBuild {
	_, rest, _ := strings.Cut(baseline, "buildOptions::\n")
	buildOptions, rest, _ := strings.Cut(rest, "\nWatchOptions::\n")
	_, rest, _ = strings.Cut(rest, "\nProjects::\n")
	projects, errors, _ := strings.Cut(rest, "\nErrors::\n")

	baselineBuildOptions := &core.BuildOptions{}
	e := json.Unmarshal([]byte(buildOptions), &baselineBuildOptions)
	assert.NilError(t, e)

	baselineCompilerOptions := &core.CompilerOptions{}
	e = json.Unmarshal([]byte(buildOptions), &baselineCompilerOptions)
	assert.NilError(t, e)

	return &TestCommandLineParserBuild{
		options:         baselineBuildOptions,
		compilerOptions: baselineCompilerOptions,
		projects:        projects,
		errors:          errors,
	}
}

func formatNewBaselineBuild(
	commandLine []string,
	opts []byte,
	compilerOpts []byte,
	projects string,
	errors string,
) string {
	var formatted strings.Builder
	formatted.WriteString("Args::\n")
	formatted.WriteByte('[')
	for i, arg := range commandLine {
		if i > 0 {
			formatted.WriteString(", ")
		}
		formatted.WriteByte('"')
		formatted.WriteString(arg)
		formatted.WriteByte('"')
	}
	formatted.WriteByte(']')
	formatted.WriteString("\n\nbuildOptions::\n")
	formatted.Write(opts)
	formatted.WriteString("\n\ncompilerOptions::\n")
	formatted.Write(compilerOpts)
	formatted.WriteString("\n\nProjects::\n")
	formatted.WriteString(projects)
	formatted.WriteString("\n\nErrors::\n")
	formatted.WriteString(errors)
	return formatted.String()
}

func createSubScenario(scenarioKind string, subScenarioName string, commandline []string, opts ...[]*tsoptions.CommandLineOption) *commandLineSubScenario {
	subScenarioName = scenarioKind + "/" + subScenarioName
	baselineFileName := "tests/baselines/reference/config/commandLineParsing/" + subScenarioName + ".js"

	result := &commandLineSubScenario{
		filefixture.FromFile(subScenarioName, filepath.Join(repo.TestDataPath(), "fixtures", "typescript", baselineFileName)),
		subScenarioName,
		commandline,
		nil,
	}
	if len(opts) > 0 {
		result.optDecls = opts[0]
	}
	return result
}

type subScenarioInput struct {
	name            string
	commandLineArgs []string
}

func (f subScenarioInput) createSubScenario(scenarioKind string) *commandLineSubScenario {
	return createSubScenario(scenarioKind, f.name, f.commandLineArgs)
}

type commandLineSubScenario struct {
	baseline    filefixture.Fixture
	testName    string
	commandLine []string
	optDecls    []*tsoptions.CommandLineOption
}

type verifyNull struct {
	subScenario  string
	optionName   string
	nonNullValue string
	optDecls     []*tsoptions.CommandLineOption
}

type TestCommandLineParser struct {
	options           *core.CompilerOptions
	fileNames, errors string
}

type TestCommandLineParserBuild struct {
	options          *core.BuildOptions
	compilerOptions  *core.CompilerOptions
	projects, errors string
}

func TestParseBuildCommandLine(t *testing.T) {
	t.Parallel()

	parseCommandLineSubScenarios := []*subScenarioInput{
		{"parse build without any options ", []string{}},
		{"Parse multiple options", []string{"--verbose", "--force", "tests"}},
		{"Parse option with invalid option", []string{"--verbose", "--invalidOption"}},
		{"Parse multiple flags with input projects at the end", []string{"--force", "--verbose", "src", "tests"}},
		{"Parse multiple flags with input projects in the middle", []string{"--force", "src", "tests", "--verbose"}},
		{"Parse multiple flags with input projects in the beginning", []string{"src", "tests", "--force", "--verbose"}},
		{"parse build with --incremental", []string{"--incremental", "tests"}},
		{"parse build with --locale en-us", []string{"--locale", "en-us", "src"}},
		{"parse build with --tsBuildInfoFile", []string{"--tsBuildInfoFile", "build.tsbuildinfo", "tests"}},
		{"reports other common may not be used with --build flags", []string{"--strict"}},
		{`--clean and --force together is invalid`, []string{"--clean", "--force"}},
		{`--clean and --verbose together is invalid`, []string{"--clean", "--verbose"}},
		{`--clean and --watch together is invalid`, []string{"--clean", "--watch"}},
		{`--watch and --dry together is invalid`, []string{"--watch", "--dry"}},
	}

	for _, testCase := range parseCommandLineSubScenarios {
		testCase.createSubScenario("parseBuildOptions").assertBuildParseResult(t)
	}

	extraScenarios := []*subScenarioInput{
		{`parse --builders`, []string{"--builders", "2"}},
		{`--singleThreaded and --builders together`, []string{"--singleThreaded", "--builders", "2"}},
		{`reports error when --builders is 0`, []string{"--builders", "0"}},
		{`reports error when --builders is negative`, []string{"--builders", "-1"}},
		{`reports error when --builders is invalid type`, []string{"--builders", "invalid"}},
	}

	for _, testCase := range extraScenarios {
		testCase.createSubScenario("parseBuildOptions").assertBuildParseResultWithTsBaseline(t, nil)
	}
}
