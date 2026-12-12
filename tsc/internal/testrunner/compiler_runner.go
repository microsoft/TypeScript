package testrunner

import (
	"flag"
	"fmt"
	"math/rand/v2"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/checker"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/testutil"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/baseline"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/harnessutil"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/tsbaseline"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/osvfs"
	"gotest.tools/v3/assert"
)

var (
	compilerBaselineRegex = regexp.MustCompile(`\.tsx?$`)
	requireStr            = "require("
	referencesRegex       = regexp.MustCompile(`reference\spath`)
)

// Posix-style path to sources under test
var srcFolder = tspath.RootedDirectoryPathFromNormalized("/.src")

type CompilerTestType int

const (
	TestTypeConformance CompilerTestType = iota
	TestTypeRegression
)

func (t *CompilerTestType) String() string {
	if *t == TestTypeRegression {
		return "compiler"
	}
	return "conformance"
}

type CompilerBaselineRunner struct {
	testFiles    []string
	basePath     string
	testSuitName string
}

var _ Runner = (*CompilerBaselineRunner)(nil)

func NewCompilerBaselineRunner(testType CompilerTestType) *CompilerBaselineRunner {
	testSuitName := testType.String()
	return &CompilerBaselineRunner{
		basePath:     "tests/cases/" + testSuitName,
		testSuitName: testSuitName,
	}
}

func (r *CompilerBaselineRunner) EnumerateTestFiles() []string {
	if len(r.testFiles) > 0 {
		return r.testFiles
	}
	files, err := harnessutil.EnumerateFiles(r.basePath, compilerBaselineRegex, true /*recursive*/)
	if err != nil {
		panic("Could not read compiler test files: " + err.Error())
	}
	r.testFiles = files
	return files
}

var skippedTests = []string{
	// Tests that depended on typescript.d.ts in built.
	"APILibCheck.ts",
	"APISample_Watch.ts",
	"APISample_WatchWithDefaults.ts",
	"APISample_WatchWithOwnWatchHost.ts",
	"APISample_compile.ts",
	"APISample_jsdoc.ts",
	"APISample_linter.ts",
	"APISample_parseConfig.ts",
	"APISample_transform.ts",
	"APISample_watcher.ts",

	// These tests contain options that have been completely removed, so fail to parse.
	"preserveUnusedImports.ts",
	"noCrashWithVerbatimModuleSyntaxAndImportsNotUsedAsValues.ts",
	"verbatimModuleSyntaxCompat.ts",
	"verbatimModuleSyntaxCompat2.ts",
	"verbatimModuleSyntaxCompat3.ts",
	"verbatimModuleSyntaxCompat4.ts",
	"preserveValueImports.ts",
	"preserveValueImports_importsNotUsedAsValues.ts",
	"preserveValueImports_errors.ts",
	"preserveValueImports_mixedImports.ts",
	"preserveValueImports_module.ts",
	"importsNotUsedAsValues_error.ts",
	"alwaysStrictNoImplicitUseStrict.ts",
	"nonPrimitiveIndexingWithForInSupressError.ts",
	"parameterInitializerBeforeDestructuringEmit.ts",
	"mappedTypeUnionConstraintInferences.ts",
	"lateBoundConstraintTypeChecksCorrectly.ts",
	"keyofDoesntContainSymbols.ts",
	"noStrictGenericChecks.ts",
	"noImplicitUseStrict_umd.ts",
	"noImplicitUseStrict_system.ts",
	"noImplicitUseStrict_es6.ts",
	"noImplicitUseStrict_commonjs.ts",
	"noImplicitAnyIndexingSuppressed.ts",
	"excessPropertyErrorsSuppressed.ts",
	"moduleNoneDynamicImport.ts",
	"moduleNoneErrors.ts",
	"noErrorUsingImportExportModuleAugmentationInDeclarationFile1.ts",
	"noErrorUsingImportExportModuleAugmentationInDeclarationFile2.ts",
	"noErrorUsingImportExportModuleAugmentationInDeclarationFile3.ts",
	"requireOfJsonFileWithModuleEmitNone.ts",
	"requireOfJsonFileWithModuleNodeResolutionEmitNone.ts",
}

func (r *CompilerBaselineRunner) RunTests(t *testing.T) {
	r.cleanUpLocal(t)
	files := r.EnumerateTestFiles()
	filter := compilerTestFileFilter(flag.Lookup("test.run").Value.String())

	for _, filename := range files {
		if slices.Contains(skippedTests, tspath.GetBaseFileName(filename)) {
			continue
		}
		if !filter(tspath.GetBaseFileName(filename)) {
			continue
		}
		r.runTest(t, filename)
	}
}

var localBasePath = filepath.Join(repo.TestDataPath(), "baselines", "local")

func (r *CompilerBaselineRunner) cleanUpLocal(t *testing.T) {
	localPath := filepath.Join(localBasePath, r.testSuitName)
	err := os.RemoveAll(localPath)
	if err != nil {
		panic("Could not clean up local compiler tests: " + err.Error())
	}
}

func (r *CompilerBaselineRunner) runTest(t *testing.T, filename string) {
	test := getCompilerFileBasedTest(t, filename)
	basename := tspath.GetBaseFileName(filename)
	if len(test.configurations) > 0 {
		for _, config := range test.configurations {
			testName := basename
			if config.Name != "" {
				testName += " " + config.Name
			}
			t.Run(testName, func(t *testing.T) { r.runSingleConfigTest(t, testName, test, config) })
		}
	} else {
		t.Run(basename, func(t *testing.T) { r.runSingleConfigTest(t, basename, test, nil) })
	}
}

// When a program checks its files on several checkers, these tests can see different results depending on which
// checker answers a query first.
var concurrentSkippedTests = map[string]string{
	"checkOrderCircularDefaults.ts":          "Circular default results depend on which checker resolves the cycle first.",
	"checkOrderSpreadCycle.ts":               "Spread cycle results depend on which checker resolves the cycle first.",
	"checkOrderStableInstantiationErrors.ts": "Instantiation limit errors depend on which checker instantiates first.",
}

func (r *CompilerBaselineRunner) runSingleConfigTest(t *testing.T, testName string, test *compilerFileBasedTest, config *harnessutil.NamedTestConfiguration) {
	t.Parallel()
	if !testutil.TestProgramIsSingleThreaded() {
		if msg, ok := concurrentSkippedTests[tspath.GetBaseFileName(test.filename)]; ok {
			t.Skipf("Skipping in concurrent mode: %s", msg)
		}
	}
	defer testutil.RecoverAndFail(t, "Panic on compiler test "+test.filename)

	var configuration harnessutil.TestConfiguration
	if config != nil {
		configuration = config.Config
	}
	payload := makeUnitsFromTest(test.content, test.filename, configuration)
	compilerTest := newCompilerTest(t, testName, test.filename, &payload, config)

	harnessutil.SkipUnsupportedCompilerOptions(t, compilerTest.options)

	compilerTest.verifyDiagnostics(t, r.testSuitName)
	compilerTest.verifyContentMapper(t, r.testSuitName)
	compilerTest.verifyJavaScriptOutput(t, r.testSuitName)
	compilerTest.verifySourceMapOutput(t, r.testSuitName)
	compilerTest.verifySourceMapRecord(t, r.testSuitName)
	compilerTest.verifyTypesAndSymbols(t, r.testSuitName)
	compilerTest.verifyModuleResolution(t, r.testSuitName)
	compilerTest.verifyUnionOrdering(t)
	compilerTest.verifyParentPointers(t)
}

// compilerTestVaryBy adds harness options that may vary to the compiler options
// that may vary.
var compilerTestVaryBy = func() *collections.Set[string] {
	s := compilerVaryBy.Clone()
	s.Add("checkorder")
	s.Add("runexternalcode")
	return s
}()

type compilerFileBasedTest struct {
	filename       string
	content        string
	configurations []*harnessutil.NamedTestConfiguration
}

func getCompilerFileBasedTest(t *testing.T, filename string) *compilerFileBasedTest {
	content, ok := osvfs.FS().ReadFile(tspath.RootedFilePathFromNormalized(filename))
	if !ok {
		panic("Could not read test file: " + filename)
	}
	settings := extractCompilerSettings(content)
	configurations := harnessutil.GetFileBasedTestConfigurations(t, settings, compilerTestVaryBy)
	return &compilerFileBasedTest{
		filename:       filename,
		content:        content,
		configurations: configurations,
	}
}

type compilerTest struct {
	testName         string
	filename         string
	basename         string
	configuredName   string // name with configuration description, e.g. `file`
	currentDirectory tspath.RootedDirectoryPath
	options          *core.CompilerOptions
	harnessOptions   *harnessutil.HarnessOptions
	result           *harnessutil.CompilationResult
	tsConfigFiles    []*harnessutil.TestFile
	toBeCompiled     []*harnessutil.TestFile // equivalent to the files that will be passed on the command line
	otherFiles       []*harnessutil.TestFile // equivalent to other files on the file system not directly passed to the compiler (ie things that are referenced by other files)
	hasNonDtsFiles   bool
}

type testCaseContentWithConfig struct {
	testCaseContent
	configuration harnessutil.TestConfiguration
}

func newCompilerTest(
	t *testing.T,
	testName string,
	filename string,
	testContent *testCaseContent,
	namedConfiguration *harnessutil.NamedTestConfiguration,
) *compilerTest {
	basename := tspath.GetBaseFileName(filename)
	configuredName := basename
	if namedConfiguration != nil && namedConfiguration.Name != "" {
		extname := tspath.GetAnyExtensionFromPath(basename, nil, tspath.CaseSensitive)
		extensionlessBasename := basename[:len(basename)-len(extname)]
		configuredName = fmt.Sprintf("%s(%s)%s", extensionlessBasename, namedConfiguration.Name, extname)
	}

	var configuration harnessutil.TestConfiguration
	if namedConfiguration != nil {
		configuration = namedConfiguration.Config
	}
	testCaseContentWithConfig := testCaseContentWithConfig{
		testCaseContent: *testContent,
		configuration:   configuration,
	}

	harnessConfig := testCaseContentWithConfig.configuration
	currentDirectory := srcFolder
	if rawCurrentDirectory := harnessConfig["currentdirectory"]; rawCurrentDirectory != "" {
		currentDirectory = tspath.ToRootedDirectoryPath(rawCurrentDirectory, srcFolder)
	}

	units := testCaseContentWithConfig.testUnitData
	var toBeCompiled []*harnessutil.TestFile
	var otherFiles []*harnessutil.TestFile
	var tsConfig *tsoptions.ParsedCommandLine
	hasNonDtsFiles := core.Some(
		units,
		func(unit *testUnit) bool { return !tspath.FileExtensionIs(unit.name, tspath.ExtensionDts) },
	)
	var tsConfigFiles []*harnessutil.TestFile
	if testCaseContentWithConfig.tsConfig != nil {
		tsConfig = testCaseContentWithConfig.tsConfig
		tsConfigFiles = []*harnessutil.TestFile{
			createHarnessTestFile(testCaseContentWithConfig.tsConfigFileUnitData, currentDirectory),
		}
		for _, unit := range units {
			if slices.Contains(
				tsConfig.ParsedConfig.FileNames,
				tspath.ToRootedFilePath(unit.name, currentDirectory),
			) {
				toBeCompiled = append(toBeCompiled, createHarnessTestFile(unit, currentDirectory))
			} else {
				otherFiles = append(otherFiles, createHarnessTestFile(unit, currentDirectory))
			}
		}
	} else {
		baseUrl, ok := harnessConfig["baseurl"]
		if ok && !tspath.IsRootedDiskPath(baseUrl) {
			harnessConfig["baseurl"] = tspath.ToRootedDirectoryPath(baseUrl, currentDirectory).AsString()
		}

		lastUnit := units[len(units)-1]
		// We need to assemble the list of input files for the compiler and other related files on the 'filesystem' (ie in a multi-file test)
		// If the last file in a test uses require or a triple slash reference we'll assume all other files will be brought in via references,
		// otherwise, assume all files are just meant to be in the same compilation session without explicit references to one another.

		if testCaseContentWithConfig.configuration["noimplicitreferences"] != "" ||
			strings.Contains(lastUnit.content, requireStr) ||
			referencesRegex.MatchString(lastUnit.content) {
			toBeCompiled = append(toBeCompiled, createHarnessTestFile(lastUnit, currentDirectory))
			for _, unit := range units[:len(units)-1] {
				otherFiles = append(otherFiles, createHarnessTestFile(unit, currentDirectory))
			}
		} else {
			toBeCompiled = core.Map(units, func(unit *testUnit) *harnessutil.TestFile { return createHarnessTestFile(unit, currentDirectory) })
		}
	}

	result := harnessutil.CompileFiles(
		t,
		toBeCompiled,
		otherFiles,
		harnessConfig,
		tsConfig,
		currentDirectory,
		testCaseContentWithConfig.symlinks,
	)

	// Content-mapped files are transformed during program construction; the transformed text is what the
	// compiler actually parses and reports positions against. Baseline that text (rather than the original
	// foreign source) so the type, symbol, and error baselines line up with the compiler's positions.
	withContentMappedText := func(file *harnessutil.TestFile) *harnessutil.TestFile {
		if sf := result.Program.GetSourceFile(tspath.ToRootedFilePath(file.UnitName, currentDirectory)); sf != nil && sf.ContentMapper() != "" {
			baselineFile := *file
			baselineFile.Content = sf.Text()
			return &baselineFile
		}
		return file
	}
	toBeCompiled = core.Map(toBeCompiled, withContentMappedText)
	otherFiles = core.Map(otherFiles, withContentMappedText)

	return &compilerTest{
		testName:         testName,
		filename:         filename,
		basename:         basename,
		configuredName:   configuredName,
		currentDirectory: currentDirectory,
		options:          result.Options,
		harnessOptions:   result.HarnessOptions,
		result:           result,
		tsConfigFiles:    tsConfigFiles,
		toBeCompiled:     toBeCompiled,
		otherFiles:       otherFiles,
		hasNonDtsFiles:   hasNonDtsFiles,
	}
}

func (c *compilerTest) verifyDiagnostics(t *testing.T, suiteName string) {
	t.Run("error", func(t *testing.T) {
		defer testutil.RecoverAndFail(t, "Panic on creating error baseline for test "+c.filename)
		files := core.Concatenate(c.tsConfigFiles, core.Concatenate(c.toBeCompiled, c.otherFiles))
		diagnostics := c.result.Diagnostics
		// Content-mapped files' diagnostics are baselined separately (see verifyContentMapper), where they can
		// be rendered against the correct text; the squiggle renderer here assumes a single coordinate space.
		if contentMapped := c.contentMappedFileNames(); len(contentMapped) > 0 {
			files = core.Filter(files, func(f *harnessutil.TestFile) bool {
				return !contentMapped[f.UnitName]
			})
			diagnostics = core.Filter(diagnostics, func(d *ast.Diagnostic) bool {
				return d.File() == nil || !contentMapped[d.File().FileName().AsString()]
			})
		}
		tsbaseline.DoErrorBaseline(t, c.configuredName, files, diagnostics, c.result.Options.Pretty.IsTrue(), baseline.Options{
			Subfolder: suiteName,

			DiffFixupOld: func(old string) string {
				var sb strings.Builder
				sb.Grow(len(old))

				for line := range strings.SplitSeq(old, "\n") {
					const (
						relativePrefixNew = "==== "
						relativePrefixOld = relativePrefixNew + "./"
					)
					if rest, ok := strings.CutPrefix(line, relativePrefixOld); ok {
						line = relativePrefixNew + rest
					}

					sb.WriteString(line)
					sb.WriteString("\n")
				}

				return sb.String()[:sb.Len()-1]
			},
		})
	})
}

func (c *compilerTest) verifyContentMapper(t *testing.T, suiteName string) {
	t.Run("content mapper", func(t *testing.T) {
		defer testutil.RecoverAndFail(t, "Panic on creating content mapper baseline for test "+c.filename)
		tsbaseline.DoContentMapperBaseline(t, c.configuredName, c.result.Program, c.result.Diagnostics, baseline.Options{
			Subfolder: suiteName,
		})
	})
}

// contentMappedFileNames returns the set of absolute file names that were produced by a content mapper.
func (c *compilerTest) contentMappedFileNames() map[string]bool {
	program := c.result.Program.Program()
	var mapped map[string]bool
	for _, file := range c.result.Program.GetSourceFiles() {
		if program.GetContentMapper(file) != nil {
			if mapped == nil {
				mapped = make(map[string]bool)
			}
			mapped[file.FileName().AsString()] = true
		}
	}
	return mapped
}

var skippedEmitTests = map[string]string{
	"filesEmittingIntoSameOutput.ts":                  "Output order nondeterministic due to collision on filename during parallel emit.",
	"jsFileCompilationWithJsEmitPathSameAsInput.ts":   "Output order nondeterministic due to collision on filename during parallel emit.",
	"grammarErrors.ts":                                "Output order nondeterministic due to collision on filename during parallel emit.",
	"jsFileCompilationEmitBlockedCorrectly.ts":        "Output order nondeterministic due to collision on filename during parallel emit.",
	"jsDeclarationsReexportAliasesEsModuleInterop.ts": "cls.d.ts is missing statements when run concurrently.",
	"jsFileCompilationWithoutJsExtensions.ts":         "No files are emitted.",
	"typeOnlyMerge2.ts":                               "Nondeterministic contents when run concurrently.",
	"typeOnlyMerge3.ts":                               "Nondeterministic contents when run concurrently.",
}

func (c *compilerTest) verifyJavaScriptOutput(t *testing.T, suiteName string) {
	if !c.hasNonDtsFiles {
		return
	}

	t.Run("output", func(t *testing.T) {
		if msg, ok := skippedEmitTests[c.basename]; ok {
			t.Skip(msg)
		}

		defer testutil.RecoverAndFail(t, "Panic on creating js output for test "+c.filename)
		headerComponents := tspath.GetPathComponentsRelativeTo(repo.TestDataPath(), c.filename, tspath.CaseInsensitive)
		header := tspath.GetPathFromPathComponents(headerComponents)
		tsbaseline.DoJSEmitBaseline(
			t,
			c.configuredName,
			header,
			c.options,
			c.result,
			c.tsConfigFiles,
			c.toBeCompiled,
			c.otherFiles,
			c.harnessOptions,
			baseline.Options{Subfolder: suiteName},
		)
	})
}

func (c *compilerTest) verifySourceMapOutput(t *testing.T, suiteName string) {
	t.Run("sourcemap", func(t *testing.T) {
		defer testutil.RecoverAndFail(t, "Panic on creating source map output for test "+c.filename)
		headerComponents := tspath.GetPathComponentsRelativeTo(repo.TestDataPath(), c.filename, tspath.CaseInsensitive)
		header := tspath.GetPathFromPathComponents(headerComponents)
		tsbaseline.DoSourcemapBaseline(
			t,
			c.configuredName,
			header,
			c.options,
			c.result,
			c.harnessOptions,
			baseline.Options{Subfolder: suiteName},
		)
	})
}

func (c *compilerTest) verifySourceMapRecord(t *testing.T, suiteName string) {
	t.Run("sourcemap record", func(t *testing.T) {
		defer testutil.RecoverAndFail(t, "Panic on creating source map record for test "+c.filename)
		headerComponents := tspath.GetPathComponentsRelativeTo(repo.TestDataPath(), c.filename, tspath.CaseInsensitive)
		header := tspath.GetPathFromPathComponents(headerComponents)
		tsbaseline.DoSourcemapRecordBaseline(
			t,
			c.configuredName,
			header,
			c.options,
			c.result,
			c.harnessOptions,
			baseline.Options{Subfolder: suiteName},
		)
	})
}

func (c *compilerTest) verifyTypesAndSymbols(t *testing.T, suiteName string) {
	noTypesAndSymbols := c.harnessOptions.NoTypesAndSymbols
	if noTypesAndSymbols {
		return
	}
	program := c.result.Program
	allFiles := core.Filter(
		core.Concatenate(c.toBeCompiled, c.otherFiles),
		func(f *harnessutil.TestFile) bool {
			return program.GetSourceFile(tspath.ToRootedFilePath(f.UnitName, c.currentDirectory)) != nil
		},
	)

	headerComponents := tspath.GetPathComponentsRelativeTo(repo.TestDataPath(), c.filename, tspath.CaseInsensitive)
	header := tspath.GetPathFromPathComponents(headerComponents)
	tsbaseline.DoTypeAndSymbolBaseline(
		t,
		c.configuredName,
		header,
		program,
		allFiles,
		baseline.Options{Subfolder: suiteName},
		false,
		false,
		len(c.result.Diagnostics) > 0,
	)
}

func (c *compilerTest) verifyModuleResolution(t *testing.T, suiteName string) {
	if !c.options.TraceResolution.IsTrue() {
		return
	}

	t.Run("module resolution", func(t *testing.T) {
		defer testutil.RecoverAndFail(t, "Panic on creating module resolution baseline for test "+c.filename)
		tsbaseline.DoModuleResolutionBaseline(t, c.configuredName, c.result.Trace, baseline.Options{
			Subfolder: suiteName,

			SkipDiffWithOld: true,
		})
	})
}

func createHarnessTestFile(unit *testUnit, currentDirectory tspath.RootedDirectoryPath) *harnessutil.TestFile {
	return &harnessutil.TestFile{
		UnitName: tspath.ToRootedFilePath(unit.name, currentDirectory).AsString(),
		Content:  unit.content,
	}
}

func (c *compilerTest) verifyUnionOrdering(t *testing.T) {
	t.Run("union ordering", func(t *testing.T) {
		p := c.result.Program.Program()
		p.ForEachCheckerParallel(func(_ int, c *checker.Checker) {
			for union := range c.UnionTypes() {
				types := union.Types()

				reversed := slices.Clone(types)
				slices.Reverse(reversed)
				slices.SortFunc(reversed, checker.CompareTypes)
				assert.Assert(t, slices.Equal(reversed, types), "compareTypes does not sort union types consistently")

				shuffled := slices.Clone(types)
				rng := rand.New(rand.NewPCG(1234, 5678))

				for range 10 {
					rng.Shuffle(len(shuffled), func(i, j int) { shuffled[i], shuffled[j] = shuffled[j], shuffled[i] })
					slices.SortFunc(shuffled, checker.CompareTypes)
					assert.Assert(t, slices.Equal(shuffled, types), "compareTypes does not sort union types consistently")
				}
			}
		})
	})
}

func (c *compilerTest) verifyParentPointers(t *testing.T) {
	t.Run("source file parent pointers", func(t *testing.T) {
		var parent *ast.Node
		var verifier func(n *ast.Node) bool
		verifier = func(n *ast.Node) bool {
			if n == nil {
				return false
			}
			assert.Assert(t, n.Parent != nil, "parent node does not exist")
			elab := ""
			if !ast.NodeIsSynthesized(n) {
				elab += ast.GetSourceFileOfNode(n).Text()[n.Loc.Pos():n.Loc.End()]
			} else {
				elab += "!synthetic! no text available"
			}
			assert.Assert(t, n.Parent == parent, "parent node does not match traversed parent: "+n.Kind.String()+": "+elab)
			oldParent := parent
			parent = n
			n.ForEachChild(verifier)
			parent = oldParent
			return false
		}
		for _, f := range c.result.Program.GetSourceFiles() {
			if c.result.Program.IsSourceFileDefaultLibrary(f.PathKey()) {
				continue
			}
			actualNodes := 1 // SourceFile itself
			actualIds := 0
			var countWalk func(n *ast.Node) bool
			countWalk = func(n *ast.Node) bool {
				if n == nil {
					return false
				}
				actualNodes++
				if n.Kind == ast.KindIdentifier {
					actualIds++
				}
				n.ForEachChild(countWalk)
				return false
			}
			parent = f.AsNode()
			f.AsNode().ForEachChild(verifier)
			f.AsNode().ForEachChild(countWalk)
			if len(f.Diagnostics()) == 0 && len(f.JSDocDiagnostics()) == 0 {
				if ast.IsInJSFile(f.AsNode()) {
					// In JS files, JSDoc comments are parsed eagerly during ParseSourceFile.
					visited := make(map[*ast.Node]bool)
					jsNodes := 1
					var jsWalk func(n *ast.Node) bool
					jsWalk = func(n *ast.Node) bool {
						if n == nil || visited[n] {
							return false
						}
						visited[n] = true
						jsNodes++
						for _, doc := range n.JSDoc(f) {
							jsWalk(doc)
						}
						n.ForEachChild(jsWalk)
						return false
					}
					for _, doc := range f.AsNode().JSDoc(f) {
						jsWalk(doc)
					}
					f.AsNode().ForEachChild(jsWalk)
					if len(f.ReparsedClones) == 0 {
						assert.Equal(t, f.NodeCount, jsNodes, fmt.Sprintf("NodeCount mismatch in JS file %s", f.FileName()))
					} else {
						assert.Assert(t, f.NodeCount >= jsNodes, fmt.Sprintf("NodeCount under-counted in JS file %s", f.FileName()))
					}
				} else if !strings.Contains(f.Text(), "/**") {
					assert.Equal(t, f.NodeCount, actualNodes, fmt.Sprintf("NodeCount mismatch in %s", f.FileName()))
					assert.Equal(t, f.IdentifierCount, actualIds, fmt.Sprintf("IdentifierCount mismatch in %s", f.FileName()))
				} else {
					assert.Assert(t, f.NodeCount >= actualNodes, fmt.Sprintf("NodeCount under-counted in %s", f.FileName()))
					assert.Assert(t, f.IdentifierCount >= actualIds, fmt.Sprintf("IdentifierCount under-counted in %s", f.FileName()))
				}
			}
		}
	})
}
