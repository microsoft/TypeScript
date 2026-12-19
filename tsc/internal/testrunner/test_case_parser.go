package testrunner

import (
	"fmt"
	"regexp"
	"slices"
	"strings"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/harnessutil"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions/tsoptionstest"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

var lineDelimiter = regexp.MustCompile("\r?\n")

// This maps a compiler setting to its value as written in the test file. For example, if a test file contains:
//
//	// @target: esnext, es2015
//
// Then the map will map "target" to "esnext, es2015"
type rawCompilerSettings map[string]string

// All the necessary information to turn a multi file test into useful units for later compilation
type testUnit struct {
	content string
	name    string
}

type testCaseContent struct {
	testUnitData         []*testUnit
	tsConfig             *tsoptions.ParsedCommandLine
	tsConfigFileUnitData *testUnit
	symlinks             map[string]string
}

// Regex for parsing options in the format "@Alpha: Value of any sort"
var optionRegex = regexp.MustCompile(`(?m)^\/{2}\s*@(\w+)\s*:\s*([^\r\n]*)`)

// Regex for parsing @link option
var linkRegex = regexp.MustCompile(`(?m)^\/{2}\s*@link\s*:\s*([^\r\n]*)\s*->\s*([^\r\n]*)`)

// File-specific directives used by fourslash tests
var fourslashDirectives = []string{"emitthisfile", "noopen"}

// Given a test file containing // @FileName directives,
// return an array of named units of code to be added to an existing compiler instance.
// The configuration, if given, selects values for options that vary across test configurations.
func makeUnitsFromTest(code string, fileName string, configuration harnessutil.TestConfiguration) testCaseContent {
	testUnits, symlinks, rawCurrentDirectory, globalOptions, _ := ParseTestFilesAndSymlinksWithOptions(
		code,
		fileName,
		func(filename string, content string, fileOptions map[string]string) (*testUnit, error) {
			return &testUnit{content: content, name: filename}, nil
		},
		ParseTestFilesOptions{ValidateOptionValues: true},
	)

	currentDirectory := srcFolder
	if rawCurrentDirectory != "" {
		currentDirectory = tspath.ToRootedDirectoryPath(rawCurrentDirectory, srcFolder)
	}

	// unit tests always list files explicitly
	allFiles := make(map[string]string)
	for _, data := range testUnits {
		allFiles[tspath.ToRootedFilePath(data.name, currentDirectory).AsString()] = data.content
	}
	configFS := tsoptionstest.NewVFSWithSymlinks(allFiles, symlinks, currentDirectory, tspath.CaseSensitive /*caseSensitivity*/)

	// Content mappers only run with --runExternalCode, a command-line-only option. A test opts in
	// with a top-level `// @runExternalCode: true` (or `true,false` to test both), which we surface to
	// the config parse as an existing option so the compilation runs its mappers.
	runExternalCode, ok := configuration["runexternalcode"]
	if !ok {
		runExternalCode = globalOptions["runexternalcode"]
	}
	var existingOptions *core.CompilerOptions
	if runExternalCode == "true" {
		existingOptions = &core.CompilerOptions{RunExternalCode: core.TSTrue}
	}

	// check if project has tsconfig.json in the list of files
	var tsConfig *tsoptions.ParsedCommandLine
	var tsConfigFileUnitData *testUnit
	for i, data := range testUnits {
		if harnessutil.GetConfigNameFromFileName(data.name) != "" {
			configFileName := tspath.ToRootedFilePath(data.name, currentDirectory)
			path := configFS.CaseSensitivity().PathKey(tspath.RootedPath(configFileName))
			configJson := parser.ParseSourceFile(ast.SourceFileParseOptions{
				FileName: configFileName,
				PathKey:  path,
			}, data.content, core.ScriptKindJSON)
			tsConfigSourceFile := &tsoptions.TsConfigSourceFile{
				SourceFile: configJson,
			}
			configDir := configFileName.Directory()
			tsConfig = tsoptions.ParseJsonSourceFileConfigFileContent(
				tsConfigSourceFile,
				tsoptions.NewDefaultParseConfigHost(configFS),
				configDir,
				existingOptions,
				nil, /*existingOptionsRaw*/
				nil, /*resolutionStack*/
				nil, /*extendedConfigCache*/
			)
			tsConfigFileUnitData = data

			// delete tsconfig file entry from the list
			testUnits = slices.Delete(testUnits, i, i+1)
			break
		}
	}

	return testCaseContent{
		testUnitData:         testUnits,
		tsConfig:             tsConfig,
		tsConfigFileUnitData: tsConfigFileUnitData,
		symlinks:             symlinks,
	}
}

type ParseTestFilesOptions struct {
	// If true, allows test content to appear before the first @Filename directive.
	// In this case, an implicit first file is created using the fileName parameter.
	// This matches the behavior of the TypeScript fourslash test harness.
	AllowImplicitFirstFile bool
	// If true, global directives that name a known enum or boolean compiler option
	// (e.g. `@target`, `@module`) are checked against that option's legal values, and
	// an illegal value (e.g. a typo like `@module: commojs`) causes a panic. This is
	// only enabled for compiler/transpile test parsing; it is not used by consumers
	// that intentionally parse arbitrary or legacy content, such as the fourslash test
	// parser or the parser fuzzer.
	ValidateOptionValues bool
}

// Given a test file containing // @FileName and // @symlink directives,
// return an array of named units of code to be added to an existing compiler instance,
// along with a map of symlinks and the current directory.
func ParseTestFilesAndSymlinks[T any](
	code string,
	fileName string,
	parseFile func(filename string, content string, fileOptions map[string]string) (T, error),
) (units []T, symlinks map[string]string, currentDir string, globalOptions map[string]string, e error) {
	return ParseTestFilesAndSymlinksWithOptions(code, fileName, parseFile, ParseTestFilesOptions{})
}

func ParseTestFilesAndSymlinksWithOptions[T any](
	code string,
	fileName string,
	parseFile func(filename string, content string, fileOptions map[string]string) (T, error),
	options ParseTestFilesOptions,
) (units []T, symlinks map[string]string, currentDir string, globalOptions map[string]string, e error) {
	// List of all the subfiles we've parsed out
	var testUnits []T

	lines := lineDelimiter.Split(code, -1)

	// Stuff related to the subfile we're parsing
	var currentFileContent strings.Builder
	var currentFileName string
	seenContentLine := false
	hasSeenFile := false
	if options.AllowImplicitFirstFile {
		// For fourslash tests, initialize currentFileName to the fileName parameter
		// so content before the first @Filename directive goes into an implicit first file
		currentFileName = fileName
	}
	var currentDirectory string
	var parseError error
	currentFileOptions := make(map[string]string)
	symlinks = make(map[string]string)
	globalOptions = make(map[string]string)

	for _, line := range lines {
		ok := parseSymlinkFromTest(line, symlinks)
		if ok {
			continue
		}
		if testMetaData := optionRegex.FindStringSubmatch(line); testMetaData != nil {
			// Comment line, check for global/file @options and record them
			metaDataName := strings.ToLower(testMetaData[1])
			metaDataValue := strings.TrimSpace(testMetaData[2])
			if metaDataName == "currentdirectory" {
				currentDirectory = metaDataValue
			}
			if metaDataName != "filename" {
				if metaDataName == "symlink" && currentFileName != "" {
					for link := range strings.SplitSeq(metaDataValue, ",") {
						link = strings.TrimSpace(link)
						if link != "" {
							symlinks[link] = currentFileName
						}
					}
				} else if slices.Contains(fourslashDirectives, metaDataName) {
					// File-specific option
					currentFileOptions[metaDataName] = metaDataValue
				} else {
					// Global option
					if existingValue, ok := globalOptions[metaDataName]; ok && existingValue != metaDataValue {
						panic(fmt.Sprintf("Duplicate global option '%s': %q conflicts with previously set value %q", metaDataName, metaDataValue, existingValue))
					}
					if options.ValidateOptionValues {
						validateGlobalOptionValue(metaDataName, strings.TrimSuffix(metaDataValue, ";"))
					}
					globalOptions[metaDataName] = metaDataValue
				}
				continue
			}

			// New metadata statement after having collected some code to go with the previous metadata
			if currentFileName != "" {
				// Store result file - always save for regular tests, but skip empty implicit first file for fourslash
				shouldSaveFile := !options.AllowImplicitFirstFile || currentFileContent.Len() != 0 || hasSeenFile
				if shouldSaveFile {
					hasSeenFile = true
					newTestFile, e := parseFile(currentFileName, currentFileContent.String(), currentFileOptions)
					if e != nil {
						parseError = e
						break
					}
					testUnits = append(testUnits, newTestFile)
				}

				// Reset local data
				currentFileContent.Reset()
				seenContentLine = false
				currentFileName = metaDataValue
				currentFileOptions = make(map[string]string)
			} else {
				// First metadata marker in the file
				hasContentBeforeFirstFilename := currentFileContent.Len() != 0 && scanner.SkipTrivia(currentFileContent.String(), 0) != currentFileContent.Len()
				if hasContentBeforeFirstFilename && !options.AllowImplicitFirstFile {
					panic("Non-comment test content appears before the first '// @Filename' directive")
				}

				// If we have content before the first @Filename and AllowImplicitFirstFile is true,
				// we need to save it as an implicit first file before starting the new file
				if hasContentBeforeFirstFilename && options.AllowImplicitFirstFile && currentFileName != "" {
					// Store the implicit first file
					hasSeenFile = true
					newTestFile, e := parseFile(currentFileName, currentFileContent.String(), currentFileOptions)
					if e != nil {
						parseError = e
						break
					}
					testUnits = append(testUnits, newTestFile)
				}

				// Reset for the new file
				currentFileContent.Reset()
				seenContentLine = false
				currentFileName = strings.TrimSpace(testMetaData[2])
				currentFileOptions = make(map[string]string)
			}
		} else {
			// Subfile content line
			// Append to the current subfile content, inserting a newline if needed
			// For fourslash tests, use seenContentLine to preserve leading blank lines
			// (matching TS fourslash's //// content markers). For compiler tests, use
			// Len() != 0 which drops leading blanks (matching TS's harness behavior).
			if options.AllowImplicitFirstFile {
				if seenContentLine {
					currentFileContent.WriteRune('\n')
				}
				seenContentLine = true
			} else {
				if currentFileContent.Len() != 0 {
					currentFileContent.WriteRune('\n')
				}
			}
			currentFileContent.WriteString(line)
		}
	}

	// normalize the fileName for the single file case
	if len(testUnits) == 0 && len(currentFileName) == 0 {
		currentFileName = tspath.GetBaseFileName(fileName)
	}

	// if there are no parse errors so far, parse the rest of the file
	if parseError == nil {
		// EOF, push whatever remains
		newTestFile2, e := parseFile(currentFileName, currentFileContent.String(), currentFileOptions)

		parseError = e
		testUnits = append(testUnits, newTestFile2)
	}

	return testUnits, symlinks, currentDirectory, globalOptions, parseError
}

func extractCompilerSettings(content string) rawCompilerSettings {
	opts := make(map[string]string)

	for _, match := range optionRegex.FindAllStringSubmatch(content, -1) {
		opts[strings.ToLower(match[1])] = strings.TrimSuffix(strings.TrimSpace(match[2]), ";")
	}

	return opts
}

func parseSymlinkFromTest(line string, symlinks map[string]string) bool {
	linkMetaData := linkRegex.FindStringSubmatch(line)
	if len(linkMetaData) == 0 {
		return false
	}

	symlinks[strings.TrimSpace(linkMetaData[2])] = strings.TrimSpace(linkMetaData[1])
	return true
}

// validateGlobalOptionValue panics if value is not a legal value for a known enum or boolean
// compiler option (e.g. `@target: es212` or `@module: commojs`). Values that are legal but
// unsupported-as-of-implementation (e.g. `@module: amd`) are not rejected here; that is handled
// separately by the test runner. Options not recognized as compiler options (e.g. harness-only
// directives like `@noImplicitReferences`) are left to downstream harness validation.
func validateGlobalOptionValue(name string, value string) {
	option := core.Find(tsoptions.OptionsDeclarations, func(o *tsoptions.CommandLineOption) bool {
		return strings.EqualFold(o.Name, name)
	})
	if option == nil {
		return
	}

	var isValid func(token string) bool
	var legalValues func() []string
	switch option.Kind {
	case tsoptions.CommandLineOptionTypeEnum:
		isValid = func(token string) bool {
			_, ok := option.EnumMap().Get(strings.ToLower(token))
			return ok
		}
		legalValues = func() []string { return slices.Sorted(option.EnumMap().Keys()) }
	case tsoptions.CommandLineOptionTypeBoolean:
		isValid = func(token string) bool {
			lower := strings.ToLower(token)
			return lower == "true" || lower == "false"
		}
		legalValues = func() []string { return []string{"true", "false"} }
	default:
		return
	}

	// Values may be a comma-separated list used to generate multiple test variations
	// (e.g. `@target: es5, es2015`), and may include a `*` wildcard or `-`/`!` exclusion prefix.
	// Excluded values (e.g. `-es3`) are not validated, matching the test runner's tolerance of
	// exclusions that no longer correspond to a recognized value (e.g. a removed option like "es3").
	hasSelector := false
	for token := range strings.SplitSeq(value, ",") {
		token = strings.TrimSpace(token)
		if token == "" {
			continue
		}
		hasSelector = true
		if token == "*" || strings.HasPrefix(token, "-") || strings.HasPrefix(token, "!") {
			continue
		}
		if !isValid(token) {
			panic(fmt.Sprintf("Illegal value %q for global option '%s'; expected one of: %s", token, name, strings.Join(legalValues(), ", ")))
		}
	}
	if !hasSelector {
		panic(fmt.Sprintf("Missing value for global option '%s'; expected one of: %s", name, strings.Join(legalValues(), ", ")))
	}
}
