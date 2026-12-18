package tsctests

import (
	"context"
	"fmt"
	"io"
	"maps"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/execute"
	"github.com/microsoft/TypeScript/tsc/internal/execute/incremental"
	"github.com/microsoft/TypeScript/tsc/internal/execute/tsc"
	"github.com/microsoft/TypeScript/tsc/internal/execute/watchmanager"
	"github.com/microsoft/TypeScript/tsc/internal/locale"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/contentmappertest"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/fsbaselineutil"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/harnessutil"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/stringtestutil"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/iovfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"golang.org/x/text/language"
)

type FileMap map[string]any

var tscLibPath = "/home/src/tslibs/TS/Lib"

var tscDefaultLibContent = stringtestutil.Dedent(`
/// <reference no-default-lib="true"/>
interface Boolean {}
interface Function {}
interface CallableFunction {}
interface NewableFunction {}
interface IArguments {}
interface Number { toExponential: any; }
interface Object {}
interface RegExp {}
interface String { charAt: any; }
interface Array<T> { length: number; [n: number]: T; }
interface ReadonlyArray<T> {}
interface SymbolConstructor {
    (desc?: string | number): symbol;
    for(name: string): symbol;
    readonly toStringTag: symbol;
}
declare var Symbol: SymbolConstructor;
interface Symbol {
    readonly [Symbol.toStringTag]: string;
}
declare const console: { log(msg: any): void; };
`)

func getTestLibPathFor(libName string) string {
	var libFile string
	if value, ok := tsoptions.LibMap.Get(libName); ok {
		libFile = value.(string)
	} else {
		libFile = "lib." + libName + ".d.ts"
	}
	return tscLibPath + "/" + libFile
}

type TestClock struct {
	start time.Time
	now   time.Time
	nowMu sync.Mutex
}

func (t *TestClock) Now() time.Time {
	t.nowMu.Lock()
	defer t.nowMu.Unlock()
	if t.now.IsZero() {
		t.now = t.start
	}
	t.now = t.now.Add(1 * time.Second) // Simulate some time passing
	return t.now
}

func (t *TestClock) SinceStart() time.Duration {
	return t.Now().Sub(t.start)
}

func NewTscSystem(files FileMap, caseSensitivity tspath.CaseSensitivity, cwd tspath.RootedDirectoryPath) *TestSys {
	clock := &TestClock{start: time.Now()}
	return &TestSys{
		fs: &testFs{
			FS: vfstest.FromMapWithClock(files, caseSensitivity, clock),
		},
		cwd:         cwd,
		outputIsTTY: true,
		clock:       clock,
	}
}

func GetFileMapWithBuild(files FileMap, commandLineArgs []string) FileMap {
	sys := newTestSys(&tscInput{
		files: maps.Clone(files),
	}, false)
	execute.CommandLine(context.Background(), sys, commandLineArgs, sys)
	sys.fs.writtenFiles.Range(func(fileName tspath.RootedFilePath) bool {
		if text, ok := sys.fsFromFileMap().ReadFile(fileName); ok {
			files[fileName.AsString()] = text
		}
		return true
	})
	return files
}

func newTestSys(tscInput *tscInput, forIncrementalCorrectness bool) *TestSys {
	cwd := tscInput.cwd
	if cwd == "" {
		cwd = "/home/src/workspaces/project"
	}
	libPath := tscLibPath
	if tscInput.windowsStyleRoot != "" {
		libPath = tscInput.windowsStyleRoot + libPath[1:]
	}
	currentWrite := &strings.Builder{}
	caseSensitivity := tspath.CaseSensitive
	if tscInput.ignoreCase {
		caseSensitivity = tspath.CaseInsensitive
	}
	sys := NewTscSystem(tscInput.files, caseSensitivity, tspath.RootedDirectoryPathFromNormalized(cwd))
	sys.defaultLibraryPath = tspath.ToRootedDirectoryPath(libPath, sys.cwd)
	sys.currentWrite = currentWrite
	if tscInput.outputIsTTY != nil {
		sys.outputIsTTY = *tscInput.outputIsTTY
	}
	sys.tracer = harnessutil.NewTracerForBaselining(
		sys.cwd,
		caseSensitivity,
		currentWrite,
	)
	sys.env = tscInput.env
	sys.forIncrementalCorrectness = forIncrementalCorrectness
	sys.mockWatchBackend = NewMockWatchBackend()
	sys.mockWatchBackend.DirectoryExists = func(path tspath.RootedDirectoryPath) bool {
		return sys.fs.FS.DirectoryExists(path)
	}
	sys.mockWatchBackend.CaseSensitivity = caseSensitivity
	sys.fsDiffer = &fsbaselineutil.FSDiffer{
		FS:           sys.fs.FS.(iovfs.FsWithSys),
		DefaultLibs:  func() *collections.SyncSet[tspath.RootedPath] { return sys.fs.defaultLibs },
		WrittenFiles: &sys.fs.writtenFiles,
	}

	// Ensure the default library file is present
	sys.ensureLibPathExists("lib.d.ts")
	for _, libFile := range tsoptions.TargetToLibMap() {
		sys.ensureLibPathExists(libFile)
	}
	for libFile := range tsoptions.LibFilesSet.Keys() {
		sys.ensureLibPathExists(libFile)
	}
	return sys
}

type TestSys struct {
	currentWrite              *strings.Builder
	programBaselines          strings.Builder
	programIncludeBaselines   strings.Builder
	tracer                    *harnessutil.TracerForBaselining
	fsDiffer                  *fsbaselineutil.FSDiffer
	forIncrementalCorrectness bool
	mockWatchBackend          *MockWatchBackend

	fs                 *testFs
	defaultLibraryPath tspath.RootedDirectoryPath
	cwd                tspath.RootedDirectoryPath
	env                map[string]string
	outputIsTTY        bool
	clock              *TestClock
}

var (
	_ tsc.System             = (*TestSys)(nil)
	_ tsc.CommandLineTesting = (*TestSys)(nil)
)

func (s *TestSys) Now() time.Time {
	return s.clock.Now()
}

func (s *TestSys) SinceStart() time.Duration {
	return s.clock.SinceStart()
}

func (s *TestSys) FS() vfs.FS {
	return s.fs
}

func (s *TestSys) fsFromFileMap() iovfs.FsWithSys {
	return s.fsDiffer.FS
}

func (s *TestSys) mapFs() *vfstest.MapFS {
	return s.fsDiffer.MapFs()
}

func (s *TestSys) ensureLibPathExists(path string) {
	fileName := s.defaultLibraryPath.ResolveFile(path)
	if _, ok := s.fsFromFileMap().ReadFile(fileName); !ok {
		if s.fs.defaultLibs == nil {
			s.fs.defaultLibs = &collections.SyncSet[tspath.RootedPath]{}
		}
		s.fs.defaultLibs.Add(fileName.AsPath())
		err := s.fsFromFileMap().WriteFile(fileName, tscDefaultLibContent)
		if err != nil {
			panic("Failed to write default library file: " + err.Error())
		}
	}
}

func (s *TestSys) DefaultLibraryPath() tspath.RootedDirectoryPath {
	return s.defaultLibraryPath
}

func (s *TestSys) GetCurrentDirectory() tspath.RootedDirectoryPath {
	return s.cwd
}

func (s *TestSys) Writer() io.Writer {
	return s.currentWrite
}

func (s *TestSys) ErrorWriter() io.Writer {
	return s.currentWrite
}

func (s *TestSys) WriteOutputIsTTY() bool {
	return s.outputIsTTY
}

func (s *TestSys) GetWidthOfTerminal() int {
	if widthStr, _ := s.GetEnvironmentVariable("TS_TEST_TERMINAL_WIDTH"); widthStr != "" {
		return core.Must(strconv.Atoi(widthStr))
	}
	return 0
}

func (s *TestSys) GetEnvironmentVariable(name string) (string, bool) {
	value, ok := s.env[name]
	return value, ok
}

// Spawn serves the fake content mappers in-process, selecting the implementation by the exec command the
// mapper package declares (see internal/testutil/contentmappertest), so tests exercise the full IPC stack
// without spawning a subprocess.
func (s *TestSys) Spawn(command []string, dir string, stderr io.Writer) (io.ReadWriteCloser, error) {
	return contentmappertest.NewSpawner().Spawn(command, dir, stderr)
}

func (s *TestSys) OnEmittedFiles(result *compiler.EmitResult, mTimesCache *collections.SyncMap[tspath.PathKey, time.Time]) {
	if result != nil {
		for _, file := range result.EmittedFiles {
			fileName := file.AsString()
			modTime := s.mapFs().GetModTime(fileName)
			if serializedDiff := s.fsDiffer.SerializedDiff(); serializedDiff != nil {
				if diff, ok := serializedDiff.Snap[fileName]; ok && diff.MTime.Equal(modTime) {
					// Even though written, timestamp was reverted
					continue
				}
			}

			// Ensure that the timestamp for emitted files is in the order
			now := s.Now()
			if err := s.fsFromFileMap().Chtimes(file.AsPath(), time.Time{}, now); err != nil {
				panic("Failed to change time for emitted file: " + fileName + ": " + err.Error())
			}
			// Update the mTime cache in --b mode to store the updated timestamp so tests will behave deteministically when finding newest output
			if mTimesCache != nil {
				path := s.FS().CaseSensitivity().PathKey(tspath.RootedPath(file))
				if _, found := mTimesCache.Load(path); found {
					mTimesCache.Store(path, now)
				}
			}
		}
	}
}

func (s *TestSys) OnListFilesStart(w io.Writer) {
	fmt.Fprintln(w, listFileStart)
}

func (s *TestSys) OnListFilesEnd(w io.Writer) {
	fmt.Fprintln(w, listFileEnd)
}

func (s *TestSys) OnStatisticsStart(w io.Writer) {
	fmt.Fprintln(w, statisticsStart)
}

func (s *TestSys) OnStatisticsEnd(w io.Writer) {
	fmt.Fprintln(w, statisticsEnd)
}

func (s *TestSys) OnBuildStatusReportStart(w io.Writer) {
	fmt.Fprintln(w, buildStatusReportStart)
}

func (s *TestSys) OnBuildStatusReportEnd(w io.Writer) {
	fmt.Fprintln(w, buildStatusReportEnd)
}

func (s *TestSys) OnWatchStatusReportStart() {
	fmt.Fprintln(s.Writer(), watchStatusReportStart)
}

func (s *TestSys) OnWatchStatusReportEnd() {
	fmt.Fprintln(s.Writer(), watchStatusReportEnd)
}

func (s *TestSys) GetTrace(w io.Writer, locale locale.Locale) func(msg *diagnostics.Message, args ...any) {
	return func(msg *diagnostics.Message, args ...any) {
		fmt.Fprintln(w, traceStart)
		defer fmt.Fprintln(w, traceEnd)
		// With tsc -b building projects in parallel we cannot serialize the package.json lookup trace
		// so trace as if it wasnt cached
		str := msg.Localize(locale, args...)
		s.tracer.TraceWithWriter(w, str, w == s.Writer())
	}
}

func (s *TestSys) writeHeaderToBaseline(builder *strings.Builder, program *incremental.Program) {
	if builder.Len() != 0 {
		builder.WriteString("\n")
	}

	if configFilePath := program.Options().ConfigFilePath; configFilePath != "" {
		if relativePath, ok := s.FS().CaseSensitivity().RelativePathFromDirectory(s.cwd, configFilePath); ok {
			builder.WriteString(relativePath.AsString())
		} else {
			builder.WriteString(configFilePath.AsString())
		}
		builder.WriteString("::\n")
	}
}

func (s *TestSys) WatchBackend() watchmanager.WatchBackend {
	return s.mockWatchBackend
}

func (s *TestSys) OnProgram(program *incremental.Program) {
	s.writeHeaderToBaseline(&s.programBaselines, program)

	testingData := program.GetTestingData()
	s.programBaselines.WriteString("SemanticDiagnostics::\n")
	for _, file := range program.GetProgram().GetSourceFiles() {
		if diagnostics, ok := testingData.SemanticDiagnosticsPerFile.Load(file.PathKey()); ok {
			if oldDiagnostics, ok := testingData.OldProgramSemanticDiagnosticsPerFile.Load(file.PathKey()); !ok || oldDiagnostics != diagnostics {
				s.programBaselines.WriteString("*refresh*    ")
				s.programBaselines.WriteString(file.FileName().AsString())
				s.programBaselines.WriteString("\n")
			}
		} else {
			s.programBaselines.WriteString("*not cached* ")
			s.programBaselines.WriteString(file.FileName().AsString())
			s.programBaselines.WriteString("\n")
		}
	}

	// Write signature updates
	s.programBaselines.WriteString("Signatures::\n")
	for _, file := range program.GetProgram().GetSourceFiles() {
		if kind, ok := testingData.UpdatedSignatureKinds[file.PathKey()]; ok {
			switch kind {
			case incremental.SignatureUpdateKindComputedDts:
				s.programBaselines.WriteString("(computed .d.ts) ")
				s.programBaselines.WriteString(file.FileName().AsString())
				s.programBaselines.WriteString("\n")
			case incremental.SignatureUpdateKindStoredAtEmit:
				s.programBaselines.WriteString("(stored at emit) ")
				s.programBaselines.WriteString(file.FileName().AsString())
				s.programBaselines.WriteString("\n")
			case incremental.SignatureUpdateKindUsedVersion:
				s.programBaselines.WriteString("(used version)   ")
				s.programBaselines.WriteString(file.FileName().AsString())
				s.programBaselines.WriteString("\n")
			}
		}
	}

	var filesWithoutIncludeReason []string
	var fileNotInProgramWithIncludeReason []string
	includeReasons := program.GetProgram().GetIncludeReasons()
	for _, file := range program.GetProgram().GetSourceFiles() {
		if _, ok := includeReasons[file.PathKey()]; !ok {
			filesWithoutIncludeReason = append(filesWithoutIncludeReason, string(file.PathKey()))
		}
	}
	for path := range includeReasons {
		if program.GetProgram().GetSourceFileByPath(path) == nil && !program.GetProgram().IsMissingPath(path) {
			fileNotInProgramWithIncludeReason = append(fileNotInProgramWithIncludeReason, string(path))
		}
	}
	if len(filesWithoutIncludeReason) > 0 || len(fileNotInProgramWithIncludeReason) > 0 {
		s.writeHeaderToBaseline(&s.programIncludeBaselines, program)
		s.programIncludeBaselines.WriteString("!!! Expected all files to have include reasons\nfilesWithoutIncludeReason::\n")
		for _, file := range filesWithoutIncludeReason {
			s.programIncludeBaselines.WriteString("  ")
			s.programIncludeBaselines.WriteString(file)
			s.programIncludeBaselines.WriteString("\n")
		}
		s.programIncludeBaselines.WriteString("filesNotInProgramWithIncludeReason::\n")
		for _, file := range fileNotInProgramWithIncludeReason {
			s.programIncludeBaselines.WriteString("  ")
			s.programIncludeBaselines.WriteString(file)
			s.programIncludeBaselines.WriteString("\n")
		}
	}
}

func (s *TestSys) baselinePrograms(baseline *strings.Builder, header string) string {
	baseline.WriteString(s.programBaselines.String())
	s.programBaselines.Reset()
	var result string
	if s.programIncludeBaselines.Len() > 0 {
		result += fmt.Sprintf("\n\n%s\n!!! Include reasons expectations don't match pls review!!!\n", header)
		result += s.programIncludeBaselines.String()
		s.programIncludeBaselines.Reset()
		baseline.WriteString(result)
	}
	return result
}

func (s *TestSys) serializeState(baseline *strings.Builder) {
	s.baselineOutput(baseline)
	s.baselineFSwithDiff(baseline)
	// todo watch
	// this.serializeWatches(baseline);
	// this.timeoutCallbacks.serialize(baseline);
	// this.immediateCallbacks.serialize(baseline);
	// this.pendingInstalls.serialize(baseline);
	// this.service?.baseline();
}

var (
	fakeTimeStamp = "HH:MM:SS AM"
	fakeDuration  = "d.ddds"

	buildStartingAt        = "build starting at "
	buildFinishedIn        = "build finished in "
	listFileStart          = "!!! List files start"
	listFileEnd            = "!!! List files end"
	statisticsStart        = "!!! Statistics start"
	statisticsEnd          = "!!! Statistics end"
	buildStatusReportStart = "!!! Build Status Report Start"
	buildStatusReportEnd   = "!!! Build Status Report End"
	watchStatusReportStart = "!!! Watch Status Report Start"
	watchStatusReportEnd   = "!!! Watch Status Report End"
	traceStart             = "!!! Trace start"
	traceEnd               = "!!! Trace end"
)

func (s *TestSys) baselineOutput(baseline io.Writer) {
	fmt.Fprint(baseline, "\nOutput::\n")
	output := s.getOutput(false)
	fmt.Fprint(baseline, output)
}

type outputSanitizer struct {
	forComparing bool
	lines        []string
	index        int
	outputLines  []string
}

var (
	englishVersion     = diagnostics.Version_0.Localize(locale.Default, core.Version())
	fakeEnglishVersion = diagnostics.Version_0.Localize(locale.Default, harnessutil.FakeTSVersion)
	czech              = locale.Locale(language.MustParse("cs"))
	czechVersion       = diagnostics.Version_0.Localize(czech, core.Version())
	fakeCzechVersion   = diagnostics.Version_0.Localize(czech, harnessutil.FakeTSVersion)
)

func (o *outputSanitizer) addOutputLine(s string) {
	s = strings.ReplaceAll(s, fmt.Sprintf("'%s'", core.Version()), fmt.Sprintf("'%s'", harnessutil.FakeTSVersion))
	s = sanitizeVersion(s, englishVersion, fakeEnglishVersion)
	s = sanitizeVersion(s, czechVersion, fakeCzechVersion)
	s = fsbaselineutil.SanitizeInternalSymbolName(s)
	o.outputLines = append(o.outputLines, s)
}

func sanitizeVersion(s string, version string, replacement string) string {
	if before, after, ok := strings.Cut(s, version); ok && strings.HasPrefix(after, "  ") {
		// Preserve the padded field width when replacing the version in the help header.
		suffix := strings.TrimLeft(after, " ")
		width := len(version) + len(after) - len(suffix)
		s = before + fmt.Sprintf("%-*s", width, replacement) + suffix
	}
	return strings.ReplaceAll(s, version, replacement)
}

func (o *outputSanitizer) sanitizeBuildStatusTimeStamp() string {
	statusLine := o.lines[o.index]
	hhSeparator := strings.IndexRune(statusLine, ':')
	if hhSeparator < 2 {
		panic("Expected timestamp")
	}
	return statusLine[:hhSeparator-2] + fakeTimeStamp + statusLine[hhSeparator+len(fakeTimeStamp)-2:]
}

func (o *outputSanitizer) transformLines() string {
	for ; o.index < len(o.lines); o.index++ {
		line := o.lines[o.index]
		if strings.HasPrefix(line, buildStartingAt) {
			if !o.forComparing {
				o.addOutputLine(buildStartingAt + fakeTimeStamp)
			}
			continue
		}
		if strings.HasPrefix(line, buildFinishedIn) {
			if !o.forComparing {
				o.addOutputLine(buildFinishedIn + fakeDuration)
			}
			continue
		}
		if !o.addOrSkipLinesForComparing(listFileStart, listFileEnd, false, nil) &&
			!o.addOrSkipLinesForComparing(statisticsStart, statisticsEnd, true, nil) &&
			!o.addOrSkipLinesForComparing(traceStart, traceEnd, false, nil) &&
			!o.addOrSkipLinesForComparing(buildStatusReportStart, buildStatusReportEnd, false, o.sanitizeBuildStatusTimeStamp) &&
			!o.addOrSkipLinesForComparing(watchStatusReportStart, watchStatusReportEnd, false, o.sanitizeBuildStatusTimeStamp) {
			o.addOutputLine(line)
		}
	}
	return strings.Join(o.outputLines, "\n")
}

func (o *outputSanitizer) addOrSkipLinesForComparing(
	lineStart string,
	lineEnd string,
	skipEvenIfNotComparing bool,
	sanitizeFirstLine func() string,
) bool {
	if o.lines[o.index] != lineStart {
		return false
	}
	o.index++
	isFirstLine := true
	for ; o.index < len(o.lines); o.index++ {
		if o.lines[o.index] == lineEnd {
			return true
		}
		if !o.forComparing && !skipEvenIfNotComparing {
			line := o.lines[o.index]
			if isFirstLine && sanitizeFirstLine != nil {
				line = sanitizeFirstLine()
				isFirstLine = false
			}
			o.addOutputLine(line)
		}
	}
	panic("Expected lineEnd" + lineEnd + " not found after " + lineStart)
}

func (s *TestSys) getOutput(forComparing bool) string {
	lines := strings.Split(s.currentWrite.String(), "\n")
	transformer := &outputSanitizer{
		forComparing: forComparing,
		lines:        lines,
		outputLines:  make([]string, 0, len(lines)),
	}
	return transformer.transformLines()
}

func (s *TestSys) clearOutput() {
	s.currentWrite.Reset()
	s.tracer.Reset()
}

func (s *TestSys) baselineFSwithDiff(baseline io.Writer) {
	s.fsDiffer.BaselineFSwithDiff(baseline)
}

func (s *TestSys) writeFileNoError(path string, content string) {
	if err := s.fsFromFileMap().WriteFile(tspath.ToRootedFilePath(path, s.GetCurrentDirectory()), content); err != nil {
		panic(err)
	}
}

func (s *TestSys) removeNoError(path string) {
	if err := s.fsFromFileMap().Remove(tspath.ToRootedPath(path, s.GetCurrentDirectory())); err != nil {
		panic(err)
	}
}

func (s *TestSys) addSymlink(path string, target string) {
	s.mapFs().AddSymlink(strings.TrimPrefix(path, "/"), strings.TrimPrefix(target, "/"))
}

func (s *TestSys) readFileNoError(path string) string {
	content, ok := s.fsFromFileMap().ReadFile(tspath.ToRootedFilePath(path, s.GetCurrentDirectory()))
	if !ok {
		panic("File not found: " + path)
	}
	return content
}

func (s *TestSys) renameFileNoError(oldPath string, newPath string) {
	s.writeFileNoError(newPath, s.readFileNoError(oldPath))
	s.removeNoError(oldPath)
}

func (s *TestSys) replaceFileText(path string, oldText string, newText string) {
	content := s.readFileNoError(path)
	content = strings.Replace(content, oldText, newText, 1)
	s.writeFileNoError(path, content)
}

// replaceFileTextNoMiss is like replaceFileText, but it panics if the file does
// not contain oldText. Use it when an edit that changes nothing makes the test
// pass for the wrong reason.
func (s *TestSys) replaceFileTextNoMiss(path string, oldText string, newText string) {
	content := s.readFileNoError(path)
	if !strings.Contains(content, oldText) {
		panic(fmt.Sprintf("Text %q not found in %s", oldText, path))
	}
	s.writeFileNoError(path, strings.Replace(content, oldText, newText, 1))
}

func (s *TestSys) replaceFileTextAll(path string, oldText string, newText string) {
	content := s.readFileNoError(path)
	content = strings.ReplaceAll(content, oldText, newText)
	s.writeFileNoError(path, content)
}

func (s *TestSys) appendFile(path string, text string) {
	content := s.readFileNoError(path)
	s.writeFileNoError(path, content+text)
}

func (s *TestSys) prependFile(path string, text string) {
	content := s.readFileNoError(path)
	s.writeFileNoError(path, text+content)
}
