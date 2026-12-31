package build

import (
	"context"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/execute/incremental"
	"github.com/microsoft/TypeScript/tsc/internal/execute/tsc"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

type buildKind uint

const (
	buildKindNone buildKind = iota
	buildKindPseudo
	buildKindProgram
)

type upstreamTask struct {
	task     *BuildTask
	refIndex int
}
type buildInfoEntry struct {
	buildInfo *incremental.BuildInfo
	fileName  tspath.RootedFilePath
	path      tspath.PathKey
	mTime     time.Time
	dtsTime   *time.Time
}

type taskResult struct {
	builder            strings.Builder
	reportStatus       tsc.DiagnosticReporter
	diagnosticReporter tsc.DiagnosticReporter
	exitStatus         tsc.ExitStatus
	statistics         *tsc.Statistics
	program            *incremental.Program
	buildKind          buildKind
	filesToDelete      []tspath.RootedFilePath
}

type BuildTask struct {
	config     tspath.RootedFilePath
	path       tspath.PathKey
	resolved   *tsoptions.ParsedCommandLine
	upStream   []*upstreamTask
	downStream []*BuildTask // Only set and used in watch mode
	status     *upToDateStatus
	done       chan struct{}

	// task reporting
	result *taskResult
	built  chan struct{} // closed when result is ready to be reported

	buildInfoEntry   *buildInfoEntry
	buildInfoEntryMu sync.Mutex
	packageJsons     []tspath.RootedFilePath

	errors             []*ast.Diagnostic
	pending            atomic.Bool
	isInitialCycle     bool
	downStreamUpdateMu sync.Mutex
	dirty              bool

	contentMapperProjectOnce sync.Once
	contentMapperProject     contentmapper.Project
	contentMapperProjectErr  error
}

func (t *BuildTask) getContentMapperProject(orchestrator *Orchestrator) (contentmapper.Project, error) {
	t.contentMapperProjectOnce.Do(func() {
		if orchestrator.contentMapperHost == nil || t.resolved == nil || len(t.resolved.ContentMappers()) == 0 {
			return
		}
		t.contentMapperProject = orchestrator.contentMapperHost.Project(contentmapper.ProjectSpec{
			ConfigFileName:  t.resolved.ConfigName(),
			Mappers:         t.resolved.ContentMappers(),
			CompilerOptions: t.resolved.CompilerOptions(),
		})
	})
	return t.contentMapperProject, t.contentMapperProjectErr
}

func (t *BuildTask) refreshContentMapperProject(orchestrator *Orchestrator) {
	if t.contentMapperProject != nil {
		t.contentMapperProjectErr = t.contentMapperProject.Refresh()
	}
}

func (t *BuildTask) waitOnUpstream(ctx context.Context) {
	for _, upstream := range t.upStream {
		select {
		case <-ctx.Done():
			return
		case <-upstream.task.done:
			continue
		}
	}
}

func (t *BuildTask) unblockDownstream() {
	t.pending.Store(false)
	t.isInitialCycle = false
	close(t.done)
}

func (t *BuildTask) reportDiagnostic(err *ast.Diagnostic) {
	t.errors = append(t.errors, err)
	t.result.diagnosticReporter(err)
}

func (t *BuildTask) report(orchestrator *Orchestrator, configPath tspath.PathKey, buildResult *OrchestratorResult) {
	if len(t.errors) > 0 {
		buildResult.Errors = append(core.IfElse(buildResult.Errors != nil, buildResult.Errors, []*ast.Diagnostic{}), t.errors...)
	}
	fmt.Fprint(orchestrator.opts.Sys.Writer(), t.result.builder.String())
	if t.result.exitStatus > buildResult.Result.Status {
		buildResult.Result.Status = t.result.exitStatus
	}
	if t.result.statistics != nil {
		buildResult.Statistics.Aggregate(t.result.statistics)
	}
	// If we built the program, or updated timestamps, or had errors, we need to
	// delete files that are no longer needed
	switch t.result.buildKind {
	case buildKindProgram:
		if orchestrator.opts.Testing != nil {
			orchestrator.opts.Testing.OnProgram(t.result.program)
		}
		buildResult.Statistics.ProjectsBuilt++
	case buildKindPseudo:
		buildResult.Statistics.TimestampUpdates++
	}
	buildResult.FilesToDelete = append(buildResult.FilesToDelete, t.result.filesToDelete...)
	t.result = nil
}

func (t *BuildTask) buildProject(ctx context.Context, orchestrator *Orchestrator, path tspath.PathKey) {
	defer t.unblockDownstream()
	// Wait on upstream tasks to complete
	t.waitOnUpstream(ctx)
	if ctx.Err() != nil {
		t.result.exitStatus = tsc.ExitStatusCancelled
		return
	}
	if t.pending.Load() {
		status := t.getUpToDateStatus(ctx, orchestrator, path)
		if ctx.Err() != nil {
			t.result.exitStatus = tsc.ExitStatusCancelled
			return
		}
		t.status = status
		t.reportUpToDateStatus(orchestrator)
		handled := t.handleStatusThatDoesntRequireBuild(ctx, orchestrator)
		if ctx.Err() != nil {
			t.result.exitStatus = tsc.ExitStatusCancelled
			return
		}
		if !handled {
			t.compileAndEmit(ctx, orchestrator, path)
			if ctx.Err() == nil {
				t.updateDownstream(orchestrator, path)
			}
		} else {
			if t.resolved != nil {
				for _, diagnostic := range t.resolved.GetConfigFileParsingDiagnostics() {
					t.reportDiagnostic(diagnostic)
				}
			}
			if len(t.errors) > 0 {
				t.result.exitStatus = tsc.ExitStatusDiagnosticsPresent_OutputsSkipped
			}
		}
	} else {
		if len(t.errors) > 0 {
			t.reportUpToDateStatus(orchestrator)
			for _, err := range t.errors {
				// Should not add the diagnostics so just reporting
				t.result.diagnosticReporter(err)
			}
		}
	}
}

func (t *BuildTask) updateDownstream(orchestrator *Orchestrator, path tspath.PathKey) {
	if t.isInitialCycle {
		return
	}
	if orchestrator.opts.Command.BuildOptions.StopBuildOnErrors.IsTrue() && t.status.isError() {
		return
	}
	if t.result.program == nil {
		for _, downStream := range t.downStream {
			downStream.downStreamUpdateMu.Lock()
			downStream.resetStatus()
			downStream.pending.Store(true)
			downStream.downStreamUpdateMu.Unlock()
		}
		return
	}

	for _, downStream := range t.downStream {
		downStream.downStreamUpdateMu.Lock()
		if downStream.status != nil {
			changedDtsFile := t.result.program.HasChangedDtsFile()
			if !changedDtsFile {
				// This project's .d.ts text may be unchanged while its public
				// surface changed through a re-export of a transitive upstream's
				// changed .d.ts (see #66133); treat that as a change too when it
				// happened after the downstream project was last emitted.
				var oldestOutputTime time.Time
				if inputOutput := downStream.status.inputOutputFileAndTime(); inputOutput != nil {
					oldestOutputTime = inputOutput.output.time
				} else if downStream.buildInfoEntry != nil {
					oldestOutputTime = downStream.buildInfoEntry.mTime
				}
				transitiveDtsTime := t.getLatestChangedDtsMTimeTransitive(orchestrator)
				changedDtsFile = !transitiveDtsTime.IsZero() && (oldestOutputTime.IsZero() || transitiveDtsTime.After(oldestOutputTime))
			}
			switch downStream.status.kind {
			case upToDateStatusTypeUpToDate:
				if !changedDtsFile {
					downStream.status = &upToDateStatus{kind: upToDateStatusTypeUpToDateWithUpstreamTypes, data: downStream.status.data}
					break
				}
				fallthrough
			case upToDateStatusTypeUpToDateWithUpstreamTypes,
				upToDateStatusTypeUpToDateWithInputFileText:
				if changedDtsFile {
					downStream.status = &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{t.config.AsPath(), downStream.status.oldestOutputFileName()}}
				}
			case upToDateStatusTypeUpstreamErrors:
				upstreamErrors := downStream.status.upstreamErrors()
				refConfig := core.ResolveConfigFileNameOfProjectReference(upstreamErrors.ref)
				if orchestrator.caseSensitivity.PathKey(tspath.RootedPath(refConfig)) == path {
					downStream.resetStatus()
				}
			}
		}
		downStream.pending.Store(true)
		downStream.downStreamUpdateMu.Unlock()
	}
}

func (t *BuildTask) compileAndEmit(ctx context.Context, orchestrator *Orchestrator, path tspath.PathKey) {
	t.errors = nil
	if orchestrator.opts.Command.BuildOptions.Verbose.IsTrue() {
		t.result.reportStatus(ast.NewCompilerDiagnostic(diagnostics.Building_project_0, orchestrator.relativeFileName(t.config)))
	}

	// Real build
	var compileTimes tsc.CompileTimes
	configTime, _ := orchestrator.host.configTimes.Load(path)
	compileTimes.ConfigTime = configTime
	buildInfoReadStart := orchestrator.opts.Sys.Now()
	var oldProgram *incremental.Program
	contentMapperProject, err := t.getContentMapperProject(orchestrator)
	if err != nil {
		t.reportDiagnostic(compiler.ContentMapperProjectDiagnostic(err))
		t.status = &upToDateStatus{kind: upToDateStatusTypeBuildErrors}
		t.result.exitStatus = tsc.ExitStatusDiagnosticsPresent_OutputsSkipped
		return
	}
	compilerHost := &compilerHost{
		host:                 orchestrator.host,
		trace:                tsc.GetTraceWithWriterFromSys(&t.result.builder, orchestrator.opts.Command.Locale(), orchestrator.opts.Testing),
		contentMapperProject: contentMapperProject,
	}
	if !orchestrator.opts.Command.BuildOptions.Force.IsTrue() {
		oldProgram = incremental.ReadBuildInfoProgram(t.resolved, orchestrator.host, compilerHost)
	}
	compileTimes.BuildInfoReadTime = orchestrator.opts.Sys.Now().Sub(buildInfoReadStart)
	parseStart := orchestrator.opts.Sys.Now()
	program, programErr := compiler.NewProgram(ctx, compiler.ProgramOptions{
		Config: t.resolved,
		Host:   compilerHost,
	})
	if programErr != nil {
		t.result.exitStatus = tsc.ExitStatusCancelled
		return
	}
	compileTimes.ParseTime = orchestrator.opts.Sys.Now().Sub(parseStart)
	changesComputeStart := orchestrator.opts.Sys.Now()
	t.result.program = incremental.NewProgram(program, oldProgram, orchestrator.host, orchestrator.opts.Sys.Now, orchestrator.opts.Testing != nil)
	compileTimes.ChangesComputeTime = orchestrator.opts.Sys.Now().Sub(changesComputeStart)

	result, statistics := tsc.EmitAndReportStatistics(ctx, tsc.EmitInput{
		Sys:                orchestrator.opts.Sys,
		ProgramLike:        t.result.program,
		Program:            program,
		Config:             t.resolved,
		ReportDiagnostic:   t.reportDiagnostic,
		ReportErrorSummary: tsc.QuietDiagnosticsReporter,
		Writer:             &t.result.builder,
		WriteFile: func(fileName tspath.RootedFilePath, text string, data *compiler.WriteFileData) error {
			return t.writeFile(orchestrator, fileName, text, data)
		},
		CompileTimes:       &compileTimes,
		Testing:            orchestrator.opts.Testing,
		TestingMTimesCache: orchestrator.host.mTimes,
	})
	t.result.exitStatus = result.Status
	t.result.statistics = statistics
	if ctx.Err() != nil {
		return
	}
	t.packageJsons = t.result.program.PackageJsonLookupPaths()
	if (!program.Options().NoEmitOnError.IsTrue() || len(result.Diagnostics) == 0) &&
		(len(result.EmitResult.EmittedFiles) > 0 || t.status.kind != upToDateStatusTypeOutOfDateBuildInfoWithErrors) {
		// Update time stamps for rest of the outputs
		t.updateTimeStamps(ctx, orchestrator, result.EmitResult.EmittedFiles, diagnostics.Updating_unchanged_output_timestamps_of_project_0)
	}
	if ctx.Err() != nil {
		t.result.exitStatus = tsc.ExitStatusCancelled
		return
	}
	t.result.buildKind = buildKindProgram
	if result.Status == tsc.ExitStatusDiagnosticsPresent_OutputsSkipped || result.Status == tsc.ExitStatusDiagnosticsPresent_OutputsGenerated {
		t.status = &upToDateStatus{kind: upToDateStatusTypeBuildErrors}
	} else {
		var oldestOutputFileName tspath.RootedFilePath
		if len(result.EmitResult.EmittedFiles) > 0 {
			oldestOutputFileName = result.EmitResult.EmittedFiles[0]
		} else {
			oldestOutputFileName = core.FirstOrNilSeq(t.resolved.GetOutputFileNames())
		}
		t.status = &upToDateStatus{kind: upToDateStatusTypeUpToDate, data: oldestOutputFileName}
	}
}

func (t *BuildTask) handleStatusThatDoesntRequireBuild(ctx context.Context, orchestrator *Orchestrator) bool {
	if ctx.Err() != nil {
		return true
	}
	switch t.status.kind {
	case upToDateStatusTypeUpToDate:
		if orchestrator.opts.Command.BuildOptions.Dry.IsTrue() {
			t.result.reportStatus(ast.NewCompilerDiagnostic(diagnostics.Project_0_is_up_to_date, t.config))
		}
		return true
	case upToDateStatusTypeUpstreamErrors:
		upstreamStatus := t.status.upstreamErrors()
		if orchestrator.opts.Command.BuildOptions.Verbose.IsTrue() {
			t.result.reportStatus(ast.NewCompilerDiagnostic(
				core.IfElse(
					upstreamStatus.refHasUpstreamErrors,
					diagnostics.Skipping_build_of_project_0_because_its_dependency_1_was_not_built,
					diagnostics.Skipping_build_of_project_0_because_its_dependency_1_has_errors,
				),
				orchestrator.relativeFileName(t.config),
				orchestrator.relativePath(upstreamStatus.ref),
			))
		}
		return true
	case upToDateStatusTypeSolution:
		return true
	case upToDateStatusTypeConfigFileNotFound:
		t.reportDiagnostic(ast.NewCompilerDiagnostic(diagnostics.File_0_not_found, t.config))
		return true
	}

	// update timestamps
	if t.status.isPseudoBuild() {
		if orchestrator.opts.Command.BuildOptions.Dry.IsTrue() {
			t.result.reportStatus(ast.NewCompilerDiagnostic(diagnostics.A_non_dry_build_would_update_timestamps_for_output_of_project_0, t.config))
			t.status = &upToDateStatus{kind: upToDateStatusTypeUpToDate}
			return true
		}

		t.updateTimeStamps(ctx, orchestrator, nil, diagnostics.Updating_output_timestamps_of_project_0)
		if ctx.Err() != nil {
			return true
		}
		t.status = &upToDateStatus{kind: upToDateStatusTypeUpToDate, data: t.status.data}
		t.result.buildKind = buildKindPseudo
		return true
	}

	if orchestrator.opts.Command.BuildOptions.Dry.IsTrue() {
		t.result.reportStatus(ast.NewCompilerDiagnostic(diagnostics.A_non_dry_build_would_build_project_0, t.config))
		t.status = &upToDateStatus{kind: upToDateStatusTypeUpToDate}
		return true
	}
	return false
}

// Returns nil when ctx is cancelled; the caller must check before adopting the status.
func (t *BuildTask) getUpToDateStatus(ctx context.Context, orchestrator *Orchestrator, configPath tspath.PathKey) *upToDateStatus {
	if ctx.Err() != nil {
		return nil
	}
	if t.status != nil {
		return t.status
	}
	// Config file not found
	if t.resolved == nil {
		return &upToDateStatus{kind: upToDateStatusTypeConfigFileNotFound}
	}

	// Solution - nothing to build
	if len(t.resolved.FileNames()) == 0 && t.resolved.ProjectReferences() != nil {
		return &upToDateStatus{kind: upToDateStatusTypeSolution}
	}

	for _, upstream := range t.upStream {
		if ctx.Err() != nil {
			return nil
		}
		if orchestrator.opts.Command.BuildOptions.StopBuildOnErrors.IsTrue() && upstream.task.status.isError() {
			// Upstream project has errors, so we cannot build this project
			return &upToDateStatus{kind: upToDateStatusTypeUpstreamErrors, data: &upstreamErrors{t.resolved.ProjectReferences()[upstream.refIndex].Path, upstream.task.status.kind == upToDateStatusTypeUpstreamErrors}}
		}
	}

	if orchestrator.opts.Command.BuildOptions.Force.IsTrue() {
		return &upToDateStatus{kind: upToDateStatusTypeForceBuild}
	}

	// Check the build info
	buildInfoPath := t.resolved.GetBuildInfoFileName()
	getBuildInfoDirectory := core.Memoize(func() tspath.RootedDirectoryPath {
		return buildInfoPath.Directory()
	})
	buildInfo, buildInfoTime := t.loadOrStoreBuildInfo(orchestrator, buildInfoPath)
	if ctx.Err() != nil {
		return nil
	}
	if buildInfo == nil {
		return &upToDateStatus{kind: upToDateStatusTypeOutputMissing, data: buildInfoPath}
	}

	// build info version
	if !buildInfo.IsValidVersion() {
		return &upToDateStatus{kind: upToDateStatusTypeTsVersionOutputOfDate, data: buildInfo.Version}
	}

	// If a configured content mapper's identity has changed, files it produced may be stale.
	contentMapperProject, err := t.getContentMapperProject(orchestrator)
	if ctx.Err() != nil {
		return nil
	}
	contentMapperIdentities, identityErr := incremental.ContentMapperIdentities(contentMapperProject)
	if ctx.Err() != nil {
		return nil
	}
	if identityErr != nil {
		t.contentMapperProjectErr = identityErr
	}
	if err != nil || identityErr != nil || !buildInfo.ContentMapperIdentitiesMatch(contentMapperIdentities) {
		return &upToDateStatus{kind: upToDateStatusTypeOutOfDateOptions, data: buildInfoPath}
	}

	// Report errors if build info indicates errors
	if buildInfo.Errors || // Errors that need to be reported irrespective of "--noCheck"
		(!t.resolved.CompilerOptions().NoCheck.IsTrue() && (buildInfo.SemanticErrors || buildInfo.CheckPending)) { // Errors without --noCheck
		return &upToDateStatus{kind: upToDateStatusTypeOutOfDateBuildInfoWithErrors, data: buildInfoPath}
	}

	if t.resolved.CompilerOptions().IsIncremental() {
		if !buildInfo.IsIncremental() {
			// Program options out of date
			return &upToDateStatus{kind: upToDateStatusTypeOutOfDateOptions, data: buildInfoPath}
		}

		// Errors need to be reported if build info has errors
		if (t.resolved.CompilerOptions().GetEmitDeclarations() && buildInfo.EmitDiagnosticsPerFile != nil) || // Always reported errors
			(!t.resolved.CompilerOptions().NoCheck.IsTrue() && // Semantic errors if not --noCheck
				(buildInfo.ChangeFileSet != nil || buildInfo.SemanticDiagnosticsPerFile != nil)) {
			return &upToDateStatus{kind: upToDateStatusTypeOutOfDateBuildInfoWithErrors, data: buildInfoPath}
		}

		// Pending emit files
		if !t.resolved.CompilerOptions().NoEmit.IsTrue() &&
			(buildInfo.ChangeFileSet != nil || buildInfo.AffectedFilesPendingEmit != nil) {
			return &upToDateStatus{kind: upToDateStatusTypeOutOfDateBuildInfoWithPendingEmit, data: buildInfoPath}
		}

		// Some of the emit files like source map or dts etc are not yet done
		if buildInfo.IsEmitPending(t.resolved, getBuildInfoDirectory()) {
			return &upToDateStatus{kind: upToDateStatusTypeOutOfDateOptions, data: buildInfoPath}
		}
	}
	var inputTextUnchanged bool
	oldestOutputFileAndTime := fileAndTime{buildInfoPath, buildInfoTime}
	var newestInputFileAndTime fileAndTime
	var seenRoots collections.Set[tspath.PathKey]
	getBuildInfoRootInfoReader := core.Memoize(func() *incremental.BuildInfoRootInfoReader {
		return buildInfo.GetBuildInfoRootInfoReader(getBuildInfoDirectory(), orchestrator.caseSensitivity)
	})
	for _, inputFile := range t.resolved.FileNames() {
		if ctx.Err() != nil {
			return nil
		}
		inputTime := orchestrator.host.GetMTime(inputFile)
		if ctx.Err() != nil {
			return nil
		}
		if inputTime.IsZero() {
			return &upToDateStatus{kind: upToDateStatusTypeInputFileMissing, data: inputFile}
		}
		inputPath := orchestrator.caseSensitivity.PathKey(tspath.RootedPath(inputFile))
		if inputTime.After(oldestOutputFileAndTime.time) {
			var version string
			var currentVersion string
			if buildInfo.IsIncremental() {
				buildInfoFileInfo, resolvedInputPath := getBuildInfoRootInfoReader().GetBuildInfoFileInfo(inputPath)
				if fileInfo := buildInfoFileInfo.GetFileInfo(); fileInfo != nil && fileInfo.Version() != "" {
					version = fileInfo.Version()
					if text, ok := orchestrator.host.FS().ReadFile(resolvedInputPath); ok {
						if ctx.Err() != nil {
							return nil
						}
						currentVersion = incremental.ComputeHash(text, orchestrator.opts.Testing != nil)
						if version == currentVersion {
							inputTextUnchanged = true
						}
					}
				}
			}

			if version == "" || version != currentVersion {
				return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{inputFile.AsPath(), buildInfoPath}}
			}
		}
		if inputTime.After(newestInputFileAndTime.time) {
			newestInputFileAndTime = fileAndTime{inputFile, inputTime}
		}
		seenRoots.Add(inputPath)
	}

	for root := range getBuildInfoRootInfoReader().Roots() {
		if ctx.Err() != nil {
			return nil
		}
		if !seenRoots.Has(root) {
			// File was root file when project was built but its not any more
			return &upToDateStatus{kind: upToDateStatusTypeOutOfDateRoots, data: &inputOutputName{getBuildInfoRootInfoReader().RootFileName(root).AsPath(), buildInfoPath}}
		}
	}

	if buildInfo.IsIncremental() {
		var resolvedRoots collections.Set[tspath.PathKey]
		for root := range getBuildInfoRootInfoReader().Roots() {
			if ctx.Err() != nil {
				return nil
			}
			if _, resolved := getBuildInfoRootInfoReader().GetBuildInfoFileInfo(root); resolved != "" {
				resolvedRoots.Add(orchestrator.caseSensitivity.PathKey(tspath.RootedPath(resolved)))
			}
		}
		for index, buildInfoFileInfo := range buildInfo.FileInfos {
			if ctx.Err() != nil {
				return nil
			}
			buildInfoFileName := buildInfo.FileNames[index]
			// Lib files bundled with the compiler can change only with the version of the compiler,
			// which is already verified with buildInfo.Version
			if incremental.IsBuildInfoFileNameDefaultLibrary(buildInfoFileName) {
				continue
			}
			inputFileName := incremental.ResolveBuildInfoFileName(buildInfoFileName, getBuildInfoDirectory(), orchestrator.host.DefaultLibraryPath())
			inputPath := orchestrator.caseSensitivity.PathKey(tspath.RootedPath(inputFileName))
			// Root files are already checked
			if seenRoots.Has(inputPath) || resolvedRoots.Has(inputPath) {
				continue
			}
			if isContentMapperVirtualFilePath(inputPath, getBuildInfoRootInfoReader()) &&
				!orchestrator.host.FS().FileExists(inputFileName) {
				continue
			}
			inputTime := orchestrator.host.GetMTime(inputFileName)
			if ctx.Err() != nil {
				return nil
			}
			if inputTime.IsZero() {
				// Input file that was part of the program is missing (eg: dependency was removed)
				return &upToDateStatus{kind: upToDateStatusTypeInputFileMissing, data: inputFileName}
			}

			if inputTime.After(oldestOutputFileAndTime.time) {
				var currentVersion string
				version := buildInfoFileInfo.GetFileInfo().Version()
				if version != "" {
					if text, ok := orchestrator.host.FS().ReadFile(inputFileName); ok {
						if ctx.Err() != nil {
							return nil
						}
						currentVersion = incremental.ComputeHash(text, orchestrator.opts.Testing != nil)
					}
				}
				if version == "" || version != currentVersion {
					return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{inputFileName.AsPath(), buildInfoPath}}
				}
				inputTextUnchanged = true
			}
		}
	}

	if !t.resolved.CompilerOptions().IsIncremental() {
		// Check output file stamps
		for outputFile := range t.resolved.GetOutputFileNames() {
			if ctx.Err() != nil {
				return nil
			}
			outputTime := orchestrator.host.GetMTime(outputFile)
			if outputTime.IsZero() {
				// Output file missing
				return &upToDateStatus{kind: upToDateStatusTypeOutputMissing, data: outputFile}
			}

			if outputTime.Before(newestInputFileAndTime.time) {
				// Output file is older than input file
				return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{newestInputFileAndTime.file.AsPath(), outputFile}}
			}

			if outputTime.Before(oldestOutputFileAndTime.time) {
				oldestOutputFileAndTime = fileAndTime{outputFile, outputTime}
			}
		}
	}

	var refDtsUnchanged bool
	for _, upstream := range t.upStream {
		if ctx.Err() != nil {
			return nil
		}
		if upstream.task.status.kind == upToDateStatusTypeSolution {
			// Not dependent on the status or this upstream project
			// (eg: expected cycle was detected and hence skipped, or is solution)
			continue
		}

		// If the upstream project's newest file is older than our oldest output,
		// we can't be out of date because of it
		// inputTime will not be present if we just built this project or updated timestamps
		// - in that case we do want to either build or update timestamps
		refInputOutputFileAndTime := upstream.task.status.inputOutputFileAndTime()
		if refInputOutputFileAndTime != nil && !refInputOutputFileAndTime.input.time.IsZero() && refInputOutputFileAndTime.input.time.Before(oldestOutputFileAndTime.time) {
			continue
		}

		// Check if tsbuildinfo path is shared, then we need to rebuild
		if t.hasConflictingBuildInfo(orchestrator, upstream.task) {
			// We have an output older than an upstream output - we are out of date
			return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{t.resolved.ProjectReferences()[upstream.refIndex].Path, oldestOutputFileAndTime.file}}
		}

		// If the upstream project has only change .d.ts files, and we've built
		// *after* those files, then we're "pseudo up to date" and eligible for a fast rebuild
		newestDtsChangeTime := upstream.task.getLatestChangedDtsMTimeTransitive(orchestrator)
		if !newestDtsChangeTime.IsZero() && newestDtsChangeTime.Before(oldestOutputFileAndTime.time) {
			refDtsUnchanged = true
			continue
		}

		// We have an output older than an upstream output - we are out of date
		return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{t.resolved.ProjectReferences()[upstream.refIndex].Path, oldestOutputFileAndTime.file}}
	}

	checkInputFileTime := func(inputFile tspath.RootedFilePath) *upToDateStatus {
		if ctx.Err() != nil {
			return nil
		}
		inputTime := orchestrator.host.GetMTime(inputFile)
		if inputTime.After(oldestOutputFileAndTime.time) {
			// Output file is older than input file
			return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{inputFile.AsPath(), oldestOutputFileAndTime.file}}
		}
		return nil
	}

	configStatus := checkInputFileTime(t.config)
	if ctx.Err() != nil {
		return nil
	}
	if configStatus != nil {
		return configStatus
	}

	for _, extendedConfig := range t.resolved.ExtendedSourceFiles() {
		if ctx.Err() != nil {
			return nil
		}
		extendedConfigStatus := checkInputFileTime(extendedConfig)
		if extendedConfigStatus != nil {
			return extendedConfigStatus
		}
	}

	for packageJson := range buildInfo.GetPackageJsons(getBuildInfoDirectory()) {
		if ctx.Err() != nil {
			return nil
		}
		packageJsonTime := orchestrator.host.GetMTime(packageJson)
		if packageJsonTime.IsZero() {
			return &upToDateStatus{kind: upToDateStatusTypeInputFileMissing, data: packageJson}
		}
		if packageJsonTime.After(oldestOutputFileAndTime.time) {
			return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{packageJson.AsPath(), oldestOutputFileAndTime.file}}
		}
	}
	for packageJson := range buildInfo.GetMissingPackageJsons(getBuildInfoDirectory()) {
		if ctx.Err() != nil {
			return nil
		}
		if !orchestrator.host.GetMTime(packageJson).IsZero() {
			return &upToDateStatus{kind: upToDateStatusTypeInputFileNewer, data: &inputOutputName{packageJson.AsPath(), oldestOutputFileAndTime.file}}
		}
	}
	if ctx.Err() != nil {
		return nil
	}
	t.packageJsons = slices.Collect(buildInfo.GetPackageJsons(getBuildInfoDirectory()))
	t.packageJsons = append(t.packageJsons, slices.Collect(buildInfo.GetMissingPackageJsons(getBuildInfoDirectory()))...)

	return &upToDateStatus{
		kind: core.IfElse(
			refDtsUnchanged,
			upToDateStatusTypeUpToDateWithUpstreamTypes,
			core.IfElse(inputTextUnchanged, upToDateStatusTypeUpToDateWithInputFileText, upToDateStatusTypeUpToDate),
		),
		data: &inputOutputFileAndTime{newestInputFileAndTime, oldestOutputFileAndTime},
	}
}

func isContentMapperVirtualFilePath(inputPath tspath.PathKey, roots *incremental.BuildInfoRootInfoReader) bool {
	extension := inputPath.Extension()
	if !contentmapper.IsSupportedVirtualExtension(extension) {
		return false
	}

	pathWithoutExtension := tspath.RemoveExtension(inputPath.AsString(), extension)
	rootName, index, ok := strings.CutLast(pathWithoutExtension, ".")
	if !ok {
		return false
	}

	rootPath, ok := tspath.TryPathKeyFromCanonical(rootName)
	if !ok || !roots.HasRoot(rootPath) {
		return false
	}

	_, err := strconv.Atoi(index)
	return err == nil
}

func (t *BuildTask) reportUpToDateStatus(orchestrator *Orchestrator) {
	if !orchestrator.opts.Command.BuildOptions.Verbose.IsTrue() {
		return
	}
	switch t.status.kind {
	case upToDateStatusTypeConfigFileNotFound:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_config_file_does_not_exist,
			orchestrator.relativeFileName(t.config),
		))
	case upToDateStatusTypeUpstreamErrors:
		upstreamStatus := t.status.upstreamErrors()
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			core.IfElse(
				upstreamStatus.refHasUpstreamErrors,
				diagnostics.Project_0_can_t_be_built_because_its_dependency_1_was_not_built,
				diagnostics.Project_0_can_t_be_built_because_its_dependency_1_has_errors,
			),
			orchestrator.relativeFileName(t.config),
			orchestrator.relativePath(upstreamStatus.ref),
		))
	case upToDateStatusTypeBuildErrors:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_it_has_errors,
			orchestrator.relativeFileName(t.config),
		))
	case upToDateStatusTypeUpToDate:
		// This is to ensure skipping verbose log for projects that were built,
		// and then some other package changed but this package doesnt need update
		if inputOutputFileAndTime := t.status.inputOutputFileAndTime(); inputOutputFileAndTime != nil {
			t.result.reportStatus(ast.NewCompilerDiagnostic(
				diagnostics.Project_0_is_up_to_date_because_newest_input_1_is_older_than_output_2,
				orchestrator.relativeFileName(t.config),
				orchestrator.relativeFileName(inputOutputFileAndTime.input.file),
				orchestrator.relativeFileName(inputOutputFileAndTime.output.file),
			))
		}
	case upToDateStatusTypeUpToDateWithUpstreamTypes:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_up_to_date_with_d_ts_files_from_its_dependencies,
			orchestrator.relativeFileName(t.config),
		))
	case upToDateStatusTypeUpToDateWithInputFileText:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_up_to_date_but_needs_to_update_timestamps_of_output_files_that_are_older_than_input_files,
			orchestrator.relativeFileName(t.config),
		))
	case upToDateStatusTypeInputFileMissing:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_input_1_does_not_exist,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(t.status.data.(tspath.RootedFilePath)),
		))
	case upToDateStatusTypeOutputMissing:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_output_file_1_does_not_exist,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(t.status.data.(tspath.RootedFilePath)),
		))
	case upToDateStatusTypeInputFileNewer:
		inputOutput := t.status.inputOutputName()
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_output_1_is_older_than_input_2,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(inputOutput.output),
			orchestrator.relativePath(inputOutput.input),
		))
	case upToDateStatusTypeOutOfDateBuildInfoWithPendingEmit:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_buildinfo_file_1_indicates_that_some_of_the_changes_were_not_emitted,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(t.status.data.(tspath.RootedFilePath)),
		))
	case upToDateStatusTypeOutOfDateBuildInfoWithErrors:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_buildinfo_file_1_indicates_that_program_needs_to_report_errors,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(t.status.data.(tspath.RootedFilePath)),
		))
	case upToDateStatusTypeOutOfDateOptions:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_buildinfo_file_1_indicates_there_is_change_in_compilerOptions,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(t.status.data.(tspath.RootedFilePath)),
		))
	case upToDateStatusTypeOutOfDateRoots:
		inputOutput := t.status.inputOutputName()
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_buildinfo_file_1_indicates_that_file_2_was_root_file_of_compilation_but_not_any_more,
			orchestrator.relativeFileName(t.config),
			orchestrator.relativeFileName(inputOutput.output),
			orchestrator.relativePath(inputOutput.input),
		))
	case upToDateStatusTypeTsVersionOutputOfDate:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_out_of_date_because_output_for_it_was_generated_with_version_1_that_differs_with_current_version_2,
			orchestrator.relativeFileName(t.config),
			t.status.data.(string),
			core.Version(),
		))
	case upToDateStatusTypeForceBuild:
		t.result.reportStatus(ast.NewCompilerDiagnostic(
			diagnostics.Project_0_is_being_forcibly_rebuilt,
			orchestrator.relativeFileName(t.config),
		))
	case upToDateStatusTypeSolution:
		// Does not need to report status
	default:
		panic(fmt.Sprintf("Unknown up to date status kind: %v", t.status.kind))
	}
}

func (t *BuildTask) canUpdateJsDtsOutputTimestamps() bool {
	return !t.resolved.CompilerOptions().NoEmit.IsTrue() && !t.resolved.CompilerOptions().IsIncremental()
}

func (t *BuildTask) updateTimeStamps(ctx context.Context, orchestrator *Orchestrator, emittedFiles []tspath.RootedFilePath, verboseMessage *diagnostics.Message) {
	if ctx.Err() != nil {
		return
	}
	emitted := collections.NewSetFromItems(emittedFiles...)
	var verboseMessageReported bool
	buildInfoName := t.resolved.GetBuildInfoFileName()
	now := orchestrator.opts.Sys.Now()
	updateTimeStamp := func(file tspath.RootedFilePath) {
		if ctx.Err() != nil || emitted.Has(file) {
			return
		}
		if !verboseMessageReported && orchestrator.opts.Command.BuildOptions.Verbose.IsTrue() {
			t.result.reportStatus(ast.NewCompilerDiagnostic(verboseMessage, orchestrator.relativeFileName(t.config)))
			verboseMessageReported = true
		}
		if ctx.Err() != nil {
			return
		}
		err := orchestrator.host.SetMTime(file, now)
		if err == nil {
			if file == buildInfoName {
				t.buildInfoEntryMu.Lock()
				if t.buildInfoEntry != nil {
					t.buildInfoEntry.mTime = now
				}
				t.buildInfoEntryMu.Unlock()
			} else if t.storeOutputTimeStamp(orchestrator) {
				orchestrator.host.storeMTime(file, now)
			}
		}
	}

	if t.canUpdateJsDtsOutputTimestamps() {
		for outputFile := range t.resolved.GetOutputFileNames() {
			if ctx.Err() != nil {
				return
			}
			updateTimeStamp(outputFile)
		}
	}
	updateTimeStamp(t.resolved.GetBuildInfoFileName())
}

func (t *BuildTask) cleanProject(ctx context.Context, orchestrator *Orchestrator, path tspath.PathKey) {
	if ctx.Err() != nil {
		t.result.exitStatus = tsc.ExitStatusCancelled
		return
	}
	if t.resolved == nil {
		t.reportDiagnostic(ast.NewCompilerDiagnostic(diagnostics.File_0_not_found, t.config))
		t.result.exitStatus = tsc.ExitStatusDiagnosticsPresent_OutputsSkipped
		return
	}

	inputs := collections.NewSetFromItems(core.Map(t.resolved.FileNames(), func(fileName tspath.RootedFilePath) tspath.PathKey {
		return orchestrator.caseSensitivity.PathKey(fileName.AsPath())
	})...)
	for outputFile := range t.resolved.GetOutputFileNames() {
		if ctx.Err() != nil {
			break
		}
		t.cleanProjectOutput(ctx, orchestrator, outputFile, inputs)
	}
	t.cleanProjectOutput(ctx, orchestrator, t.resolved.GetBuildInfoFileName(), inputs)
	if ctx.Err() != nil {
		t.result.exitStatus = tsc.ExitStatusCancelled
	}
}

func (t *BuildTask) cleanProjectOutput(ctx context.Context, orchestrator *Orchestrator, outputFile tspath.RootedFilePath, inputs *collections.Set[tspath.PathKey]) {
	if ctx.Err() != nil {
		return
	}
	outputPath := orchestrator.caseSensitivity.PathKey(tspath.RootedPath(outputFile))
	// If output name is same as input file name, do not delete and ignore the error
	if inputs.Has(outputPath) {
		return
	}
	if orchestrator.host.FS().FileExists(outputFile) {
		if ctx.Err() != nil {
			return
		}
		if !orchestrator.opts.Command.BuildOptions.Dry.IsTrue() {
			err := orchestrator.host.FS().Remove(outputFile.AsPath())
			if err != nil {
				t.reportDiagnostic(ast.NewCompilerDiagnostic(diagnostics.Failed_to_delete_file_0, outputFile))
			}
		} else {
			t.result.filesToDelete = append(t.result.filesToDelete, outputFile)
		}
	}
}

func (t *BuildTask) updateWatch(orchestrator *Orchestrator, oldCache *collections.SyncMap[tspath.PathKey, time.Time]) {
	if t.resolved != nil {
		if t.canUpdateJsDtsOutputTimestamps() {
			for outputFile := range t.resolved.GetOutputFileNames() {
				orchestrator.host.storeMTimeFromOldCache(outputFile, oldCache)
			}
		}
	}
}

func (t *BuildTask) resetStatus() {
	t.status = nil
	t.pending.Store(true)
	t.errors = nil
}

func (t *BuildTask) resetConfig(orchestrator *Orchestrator, path tspath.PathKey) {
	t.dirty = true
	orchestrator.host.resolvedReferences.delete(path)
}

func (t *BuildTask) loadOrStoreBuildInfo(orchestrator *Orchestrator, buildInfoFileName tspath.RootedFilePath) (*incremental.BuildInfo, time.Time) {
	path := orchestrator.caseSensitivity.PathKey(tspath.RootedPath(buildInfoFileName))
	t.buildInfoEntryMu.Lock()
	defer t.buildInfoEntryMu.Unlock()
	if t.buildInfoEntry != nil && t.buildInfoEntry.path == path {
		return t.buildInfoEntry.buildInfo, t.buildInfoEntry.mTime
	}
	t.buildInfoEntry = &buildInfoEntry{
		buildInfo: incremental.NewBuildInfoReader(orchestrator.host).ReadBuildInfo(t.resolved),
		fileName:  buildInfoFileName,
		path:      path,
	}
	var mTime time.Time
	if t.buildInfoEntry.buildInfo != nil {
		mTime = orchestrator.host.GetMTime(buildInfoFileName)
	}
	t.buildInfoEntry.mTime = mTime
	return t.buildInfoEntry.buildInfo, mTime
}

func (t *BuildTask) onBuildInfoEmit(orchestrator *Orchestrator, buildInfoFileName tspath.RootedFilePath, buildInfo *incremental.BuildInfo, hasChangedDtsFile bool) {
	t.buildInfoEntryMu.Lock()
	defer t.buildInfoEntryMu.Unlock()
	var dtsTime *time.Time
	mTime := orchestrator.opts.Sys.Now()
	if hasChangedDtsFile {
		dtsTime = &mTime
	} else if t.buildInfoEntry != nil {
		dtsTime = t.buildInfoEntry.dtsTime
	}
	t.buildInfoEntry = &buildInfoEntry{
		buildInfo: buildInfo,
		fileName:  buildInfoFileName,
		path:      orchestrator.caseSensitivity.PathKey(tspath.RootedPath(buildInfoFileName)),
		mTime:     mTime,
		dtsTime:   dtsTime,
	}
}

func (t *BuildTask) hasConflictingBuildInfo(orchestrator *Orchestrator, upstream *BuildTask) bool {
	if t.buildInfoEntry != nil && upstream.buildInfoEntry != nil {
		return t.buildInfoEntry.path == upstream.buildInfoEntry.path
	}
	return false
}

func (t *BuildTask) getLatestChangedDtsMTime(orchestrator *Orchestrator) time.Time {
	t.buildInfoEntryMu.Lock()
	defer t.buildInfoEntryMu.Unlock()
	if t.buildInfoEntry.dtsTime != nil {
		return *t.buildInfoEntry.dtsTime
	}
	dtsTime := orchestrator.host.GetMTime(
		incremental.ResolveBuildInfoFileName(
			t.buildInfoEntry.buildInfo.LatestChangedDtsFile,
			t.buildInfoEntry.fileName.Directory(),
			orchestrator.host.DefaultLibraryPath(),
		),
	)
	t.buildInfoEntry.dtsTime = &dtsTime
	return dtsTime
}

// getLatestChangedDtsMTimeTransitive returns the newest changed-.d.ts time
// over this task and its transitive upstreams. A project can re-export a
// symbol from a referenced project (`export { x } from "../p0/a.js"`); its
// emitted .d.ts text then does not change when the referenced project's
// types change, so its own LatestChangedDtsFile does not move even though
// its public surface did. Downstream projects must therefore also consider
// transitive upstreams' changed .d.ts files. See #66133.
func (t *BuildTask) getLatestChangedDtsMTimeTransitive(orchestrator *Orchestrator) time.Time {
	latest := time.Time{}
	seen := map[*BuildTask]bool{t: true}
	stack := []*BuildTask{t}
	for len(stack) != 0 {
		current := stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		if current.buildInfoEntry != nil {
			if dtsTime := current.getLatestChangedDtsMTime(orchestrator); dtsTime.After(latest) {
				latest = dtsTime
			}
		}
		for _, upstream := range current.upStream {
			if !seen[upstream.task] {
				seen[upstream.task] = true
				stack = append(stack, upstream.task)
			}
		}
	}
	return latest
}

func (t *BuildTask) storeOutputTimeStamp(orchestrator *Orchestrator) bool {
	return orchestrator.opts.Command.CompilerOptions.Watch.IsTrue() && !t.resolved.CompilerOptions().IsIncremental()
}

func (t *BuildTask) writeFile(orchestrator *Orchestrator, fileName tspath.RootedFilePath, text string, data *compiler.WriteFileData) error {
	err := orchestrator.host.FS().WriteFile(fileName, text)
	if err == nil {
		if data != nil && data.BuildInfo != nil {
			t.onBuildInfoEmit(orchestrator, fileName, data.BuildInfo.(*incremental.BuildInfo), t.result.program.HasChangedDtsFile())
		} else if t.storeOutputTimeStamp(orchestrator) {
			// Store time stamps
			orchestrator.host.storeMTime(fileName, orchestrator.opts.Sys.Now())
		}
	}
	return err
}
