package compiler

import (
	"context"
	"math"
	"slices"
	"strings"
	"sync"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/module"
	"github.com/microsoft/TypeScript/tsc/internal/tracing"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

type parseTask struct {
	normalizedFilePath          tspath.RootedFilePath
	path                        tspath.PathKey
	file                        *ast.SourceFile
	libFile                     *LibFile
	redirectedParseTask         *parseTask
	subTasks                    []*parseTask
	loaded                      bool
	startedSubTasks             bool
	isForAutomaticTypeDirective bool
	isContentMapperSupplemental bool
	failedLookup                bool
	includeReason               *FileIncludeReason
	packageId                   *module.PackageId
	increaseDepth               bool
	elideOnDepth                bool
	loadedTask                  *parseTask

	// Most tasks are duplicate references to an already-loaded file, so
	// state produced by loading lives in a separately allocated record that
	// is only created when the task is loaded.
	*parseTaskResult
}

type parseTaskResult struct {
	metadata                     ast.SourceFileMetaData
	resolutionsInFile            module.ModeAwareCache[*module.ResolvedModule]
	resolutionsTrace             []module.DiagAndArgs
	typeResolutionsInFile        module.ModeAwareCache[*module.ResolvedTypeReferenceDirective]
	typeResolutionsTrace         []module.DiagAndArgs
	processingDiagnostics        []*processingDiagnostic
	importHelpersImportSpecifier *ast.StringLiteralNode
	jsxRuntimeImportSpecifier    *jsxRuntimeImportSpecifier
}

func (t *parseTask) FileName() tspath.RootedFilePath {
	return t.normalizedFilePath
}

func (t *parseTask) PathKey() tspath.PathKey {
	return t.path
}

func (t *parseTask) load(ctx context.Context, loader *fileLoader) {
	t.loaded = true
	if t.parseTaskResult == nil {
		t.parseTaskResult = &parseTaskResult{}
	}
	if t.isForAutomaticTypeDirective {
		t.loadAutomaticTypeDirectives(ctx, loader)
		return
	}
	if t.failedLookup {
		// The root file name did not resolve to a supported extension; the task
		// exists only to carry its processing diagnostic, so nothing is parsed.
		return
	}
	if loader.tracing != nil {
		defer loader.tracing.Push(tracing.PhaseProgram, "findSourceFile", map[string]any{"fileName": t.normalizedFilePath.AsString()}, false)()
	}
	redirect, redirectPath := loader.projectReferences.getParseFileRedirect(t)
	if redirect != "" {
		t.redirect(loader, redirect, redirectPath)
		return
	}

	if !t.isContentMapperSupplemental && t.normalizedFilePath.HasExtension() {
		config := loader.projectReferences.getContentMapperConfigForSource(t.path)
		if config.ContentMapperFileMatcher().IsUnclaimed(t.normalizedFilePath) {
			t.processingDiagnostics = append(t.processingDiagnostics, &processingDiagnostic{
				kind: processingDiagnosticKindExplainingFileInclude,
				explanation: &includeExplainingDiagnostic{
					diagnosticReason: t.includeReason,
					message:          diagnostics.File_0_has_a_registered_content_mapper_extension_but_does_not_match_any_content_mapper_s_include,
					args:             []string{t.normalizedFilePath.AsString()},
				},
			})
			return
		}
		compilerOptions := loader.opts.Config.CompilerOptions()
		allowNonTsExtensions := compilerOptions.AllowNonTsExtensions.IsTrue()
		if !allowNonTsExtensions {
			canonicalFileName := t.path
			if !loader.isSupportedExtension(canonicalFileName) {
				if canonicalFileName.HasJSFileExtension() {
					t.processingDiagnostics = append(t.processingDiagnostics, &processingDiagnostic{
						kind: processingDiagnosticKindExplainingFileInclude,
						explanation: &includeExplainingDiagnostic{
							diagnosticReason: t.includeReason,
							message:          diagnostics.File_0_is_a_JavaScript_file_Did_you_mean_to_enable_the_allowJs_option,
							args:             []string{t.normalizedFilePath.AsString()},
						},
					})
				} else {
					t.processingDiagnostics = append(t.processingDiagnostics, &processingDiagnostic{
						kind: processingDiagnosticKindExplainingFileInclude,
						explanation: &includeExplainingDiagnostic{
							diagnosticReason: t.includeReason,
							message:          diagnostics.File_0_has_an_unsupported_extension_The_only_supported_extensions_are_1,
							args:             []string{t.normalizedFilePath.AsString(), "'" + strings.Join(core.Flatten(loader.supportedExtensions), "', '") + "'"},
						},
					})
				}
				return
			}
		}
	}

	loader.totalFileCount.Add(1)
	if t.libFile != nil {
		loader.libFileCount.Add(1)
		// Default lib files are all scripts; we can safely skip looking up their package.json
		// to avoid adding spurious lookups to file watcher tracking.
		t.metadata = ast.SourceFileMetaData{ImpliedNodeFormat: core.ResolutionModeCommonJS}
	} else {
		t.metadata = loader.loadSourceFileMetaData(t.normalizedFilePath)
	}

	file := t.file
	if file == nil {
		file = loader.parseSourceFile(ctx, t)
	}
	if file == nil {
		return
	}

	t.file = file
	if ctx.Err() != nil {
		return
	}
	if virtualFileName := file.VirtualFileName(); virtualFileName != "" {
		t.metadata.ImpliedNodeFormat = ast.GetImpliedNodeFormatForFile(virtualFileName, t.metadata.PackageJsonType)
	}
	t.subTasks = make([]*parseTask, 0, len(file.ReferencedFiles)+len(file.Imports())+len(file.ModuleAugmentations))

	compilerOptions := loader.opts.Config.CompilerOptions()
	if !compilerOptions.NoResolve.IsTrue() && !loader.opts.SkipModuleResolution {
		for index, ref := range file.ReferencedFiles {
			if ctx.Err() != nil {
				return
			}
			resolvedRef, processingDiagnostic := loader.resolveTripleslashPathReference(ref.FileName, file.FileName(), index)
			if processingDiagnostic != nil {
				t.processingDiagnostics = append(t.processingDiagnostics, processingDiagnostic)
				continue
			}
			t.addSubTask(*resolvedRef, nil)
		}

		loader.resolveTypeReferenceDirectives(ctx, t)
	}

	if compilerOptions.NoLib != core.TSTrue && !loader.opts.SkipModuleResolution {
		for index, lib := range file.LibReferenceDirectives {
			if ctx.Err() != nil {
				return
			}
			includeReason := newReferencedFileIncludeReason(fileIncludeKindLibReferenceDirective, t.path, index, syntheticImportNone)
			if name, ok := tsoptions.GetLibFileName(lib.FileName); ok {
				libFile := loader.pathForLibFile(name)
				t.addSubTask(resolvedRef{
					fileName:      libFile.path,
					path:          libFile.pathKey,
					includeReason: includeReason,
				}, libFile)
			} else {
				t.processingDiagnostics = append(t.processingDiagnostics, &processingDiagnostic{
					kind:   processingDiagnosticKindUnknownReference,
					reason: includeReason,
				})
			}
		}
	}

	loader.resolveImportsAndModuleAugmentations(ctx, t)
	for _, supplemental := range file.SupplementalSourceFiles() {
		t.subTasks = append(t.subTasks, &parseTask{
			normalizedFilePath:          supplemental.FileName(),
			path:                        loader.caseSensitivity.PathKey(tspath.RootedPath(supplemental.FileName())),
			file:                        supplemental,
			isContentMapperSupplemental: true,
			includeReason: &FileIncludeReason{
				kind:                fileIncludeKindContentMapperSupplemental,
				canonicalSourceFile: t.path,
			},
		})
	}
}

func (t *parseTask) redirect(loader *fileLoader, fileName tspath.RootedFilePath, path tspath.PathKey) {
	t.redirectedParseTask = &parseTask{
		normalizedFilePath: fileName,
		path:               path,
		libFile:            t.libFile,
		includeReason:      t.includeReason,
	}
	// increaseDepth and elideOnDepth are not copied to redirects, otherwise their depth would be double counted.
	t.subTasks = []*parseTask{t.redirectedParseTask}
}

func (t *parseTask) loadAutomaticTypeDirectives(ctx context.Context, loader *fileLoader) {
	if loader.tracing != nil {
		defer loader.tracing.Push(tracing.PhaseProgram, "processTypeReferences", nil, false)()
	}
	toParseTypeRefs, typeResolutionsInFile, typeResolutionsTrace, pDiagnostics := loader.resolveAutomaticTypeDirectives(ctx, t.normalizedFilePath)
	t.typeResolutionsInFile = typeResolutionsInFile
	t.typeResolutionsTrace = typeResolutionsTrace
	t.processingDiagnostics = append(t.processingDiagnostics, pDiagnostics...)
	for _, typeResolution := range toParseTypeRefs {
		t.addSubTask(typeResolution, nil)
	}
}

type resolvedRef struct {
	fileName      tspath.RootedFilePath
	path          tspath.PathKey
	increaseDepth bool
	elideOnDepth  bool
	includeReason *FileIncludeReason
	packageId     *module.PackageId
}

// packageIdRef returns id, or nil if id is empty. Pointing into an existing
// resolution keeps the commonly empty ID out of every parse task.
func packageIdRef(id *module.PackageId) *module.PackageId {
	if id.Name == "" {
		return nil
	}
	return id
}

func (t *parseTask) addSubTask(ref resolvedRef, libFile *LibFile) {
	subTask := &parseTask{
		normalizedFilePath: ref.fileName,
		path:               ref.path,
		libFile:            libFile,
		increaseDepth:      ref.increaseDepth,
		elideOnDepth:       ref.elideOnDepth,
		includeReason:      ref.includeReason,
		packageId:          ref.packageId,
	}
	t.subTasks = append(t.subTasks, subTask)
}

type filesParser struct {
	wg             core.WorkGroup
	taskDataByPath collections.SyncMap[tspath.PathKey, *parseTaskData]
	maxDepth       int
}

var parseTaskDataPool = sync.Pool{
	New: func() any {
		return &parseTaskData{
			tasks: make(map[tspath.RootedFilePath]*parseTask, 1),
		}
	},
}

func getParseTaskData(task *parseTask) *parseTaskData {
	td := parseTaskDataPool.Get().(*parseTaskData)
	td.tasks[task.normalizedFilePath] = task
	td.lowestDepth = math.MaxInt
	return td
}

func putParseTaskData(td *parseTaskData) {
	clear(td.tasks)
	parseTaskDataPool.Put(td)
}

type parseTaskData struct {
	// map of tasks by file casing
	tasks           map[tspath.RootedFilePath]*parseTask
	mu              sync.Mutex
	lowestDepth     int
	startedSubTasks bool
	packageId       module.PackageId
}

func (w *filesParser) parse(ctx context.Context, loader *fileLoader, tasks []*parseTask) {
	w.start(ctx, loader, tasks, 0)
	w.wg.RunAndWait()
}

func (w *filesParser) start(ctx context.Context, loader *fileLoader, tasks []*parseTask, depth int) {
	for i, task := range tasks {
		if ctx.Err() != nil {
			return
		}
		if task.path == "" {
			panic("parse task must have a path key: " + task.normalizedFilePath.AsString())
		}
		if existing, ok := w.taskDataByPath.Load(task.path); ok {
			if existing.mu.TryLock() {
				if existingTask, ok := existing.tasks[task.normalizedFilePath]; ok && existingTask.loaded {
					currentDepth := core.IfElse(task.increaseDepth, depth+1, depth)
					if currentDepth >= existing.lowestDepth && (existing.packageId.Name != "" || task.packageId == nil) {
						allLoaded := true
						for _, t := range existing.tasks {
							if !t.loaded {
								allLoaded = false
								break
							}
						}
						if allLoaded {
							tasks[i].loadedTask = existingTask
							existing.mu.Unlock()
							continue
						}
					}
				}
				existing.mu.Unlock()
			}
		}
		candidate := getParseTaskData(task)
		data, loaded := w.taskDataByPath.LoadOrStore(task.path, candidate)
		if loaded {
			putParseTaskData(candidate)
		}

		w.wg.Queue(func() {
			data.mu.Lock()
			defer data.mu.Unlock()
			if ctx.Err() != nil {
				return
			}

			startSubtasks := false
			if loaded {
				if existingTask, ok := data.tasks[task.normalizedFilePath]; ok {
					tasks[i].loadedTask = existingTask
				} else {
					data.tasks[task.normalizedFilePath] = task
					// This is new task for file name - so load subtasks if there was loading for any other casing
					startSubtasks = data.startedSubTasks
				}
			}

			// Propagate packageId to data if we have one and data doesn't yet
			if data.packageId.Name == "" && task.packageId != nil {
				data.packageId = *task.packageId
			}

			currentDepth := core.IfElse(task.increaseDepth, depth+1, depth)
			lowered := currentDepth < data.lowestDepth
			if lowered {
				// If we're seeing this task at a lower depth than before,
				// reprocess its subtasks to ensure they are loaded.
				data.lowestDepth = currentDepth
				startSubtasks = true
				data.startedSubTasks = true
			}

			if task.elideOnDepth && currentDepth > w.maxDepth {
				return
			}

			for _, taskByFileName := range data.tasks {
				if ctx.Err() != nil {
					return
				}
				loadSubTasks := startSubtasks
				if !taskByFileName.loaded {
					taskByFileName.load(ctx, loader)
					if taskByFileName.redirectedParseTask != nil {
						// Always load redirected task
						loadSubTasks = true
						data.startedSubTasks = true
					}
				}
				if loadSubTasks && (lowered || !taskByFileName.startedSubTasks) {
					taskByFileName.startedSubTasks = true
					w.start(ctx, loader, taskByFileName.subTasks, data.lowestDepth)
				}
			}
		})
	}
}

func (w *filesParser) getProcessedFiles(ctx context.Context, loader *fileLoader) processedFiles {
	totalFileCount := int(loader.totalFileCount.Load())
	libFileCount := int(loader.libFileCount.Load())

	var missingFiles collections.Set[tspath.PathKey]
	var duplicateSourceFiles []*DuplicateSourceFile
	files := make([]*ast.SourceFile, 0, totalFileCount-libFileCount)
	libFiles := make([]*ast.SourceFile, 0, totalFileCount) // totalFileCount here since we append files to it later to construct the final list

	filesByPath := make(map[tspath.PathKey]*ast.SourceFile, totalFileCount)
	// stores 'filename -> file association' ignoring case
	// used to track cases when two file names differ only in casing
	var tasksSeenByNameIgnoreCase map[tspath.PathKey]*parseTask
	if loader.caseSensitivity.IsCaseSensitive() {
		tasksSeenByNameIgnoreCase = make(map[tspath.PathKey]*parseTask, totalFileCount)
	}

	includeData := &fileIncludeData{
		fileIncludeReasons: make(map[tspath.PathKey][]*FileIncludeReason, totalFileCount),
	}
	var outputFileToProjectReferenceSource map[tspath.PathKey]tspath.RootedFilePath
	if !loader.opts.canUseProjectReferenceSource() {
		outputFileToProjectReferenceSource = make(map[tspath.PathKey]tspath.RootedFilePath, totalFileCount)
	}
	resolvedModules := make(map[tspath.PathKey]module.ModeAwareCache[*module.ResolvedModule], totalFileCount+1)
	typeResolutionsInFile := make(map[tspath.PathKey]module.ModeAwareCache[*module.ResolvedTypeReferenceDirective], totalFileCount)
	sourceFileMetaDatas := make(map[tspath.PathKey]ast.SourceFileMetaData, totalFileCount)
	var jsxRuntimeImportSpecifiers map[tspath.PathKey]*jsxRuntimeImportSpecifier
	var importHelpersImportSpecifiers map[tspath.PathKey]*ast.StringLiteralNode
	var sourceFilesFoundSearchingNodeModules collections.Set[tspath.PathKey]
	libFilesMap := make(map[tspath.PathKey]*LibFile, libFileCount)

	var redirectTargetsMap map[tspath.PathKey][]tspath.RootedFilePath
	var redirectFilesByPath map[tspath.PathKey]*redirectsFile
	var packageIdToSourceFile map[module.PackageId]*ast.SourceFile
	if !loader.opts.Config.CompilerOptions().DeduplicatePackages.IsFalse() {
		redirectTargetsMap = make(map[tspath.PathKey][]tspath.RootedFilePath)
		packageIdToSourceFile = make(map[module.PackageId]*ast.SourceFile)
	}

	var collectFiles func(tasks []*parseTask, seen map[*parseTaskData]tspath.RootedFilePath)
	// recordedDuplicates tracks, per task data, the set of file-name casings that
	// have already been recorded in duplicateSourceFiles. A file that is reached
	// from multiple import sites is walked once per site, but each distinct casing
	// is only parsed and acquired in the parse cache once. Recording the same casing
	// as a duplicate more than once would cause it to be released more times than it
	// was acquired when the snapshot is disposed, leaving a dangling cache entry that
	// panics the next time it is referenced.
	var recordedDuplicates map[*parseTaskData]*collections.Set[tspath.RootedFilePath]
	collectFiles = func(tasks []*parseTask, seen map[*parseTaskData]tspath.RootedFilePath) {
		for _, task := range tasks {
			if ctx.Err() != nil {
				return
			}
			includeReason := task.includeReason
			// Exclude automatic type directive tasks from include reason processing,
			// as these are internal implementation details and should not contribute
			// to the reasons for including files.
			if task.redirectedParseTask == nil && !task.isForAutomaticTypeDirective {
				if task.loadedTask != nil {
					task = task.loadedTask
				}
				w.addIncludeReason(includeData, task, includeReason)
			}
			data, _ := w.taskDataByPath.Load(task.path)
			if !task.loaded {
				continue
			}

			// ensure we only walk each task once
			if checkedName, ok := seen[data]; ok {
				if task.file != nil && checkedName != task.normalizedFilePath {
					if recordedDuplicates == nil {
						recordedDuplicates = make(map[*parseTaskData]*collections.Set[tspath.RootedFilePath])
					}
					dups := recordedDuplicates[data]
					if dups == nil {
						dups = &collections.Set[tspath.RootedFilePath]{}
						recordedDuplicates[data] = dups
					}
					if dups.AddIfAbsent(task.normalizedFilePath) {
						duplicateSourceFiles = append(duplicateSourceFiles, &DuplicateSourceFile{
							ParseOptions:               task.file.ParseOptions(),
							ContentMapperParseOptions:  task.file.ContentMapperParseOptions(),
							Hash:                       task.file.Hash,
							ScriptKind:                 task.file.ScriptKind,
							ContentMapper:              task.file.ContentMapper(),
							IsContentMapperFailureStub: task.file.IsContentMapperFailureStub(),
						})
					}
				}
				if !loader.opts.Config.CompilerOptions().ForceConsistentCasingInFileNames.IsFalse() {
					// Check if it differs only in drive letters its ok to ignore that error:
					checkedAbsolutePath := checkedName.WithoutRoot()
					inputAbsolutePath := task.normalizedFilePath.WithoutRoot()
					if checkedAbsolutePath != inputAbsolutePath {
						includeData.addProcessingDiagnosticsForFileCasing(task.path, checkedName.AsString(), task.normalizedFilePath.AsString(), includeReason)
					}
				}
				continue
			} else {
				seen[data] = task.normalizedFilePath
			}

			if tasksSeenByNameIgnoreCase != nil {
				pathLowerCase := task.path.CaseInsensitiveKey()
				if taskByIgnoreCase, ok := tasksSeenByNameIgnoreCase[pathLowerCase]; ok {
					includeData.addProcessingDiagnosticsForFileCasing(taskByIgnoreCase.path, taskByIgnoreCase.normalizedFilePath.AsString(), task.normalizedFilePath.AsString(), includeReason)
				} else {
					tasksSeenByNameIgnoreCase[pathLowerCase] = task
				}
			}

			for _, trace := range task.typeResolutionsTrace {
				loader.host.Trace(trace.Message, trace.Args...)
			}
			for _, trace := range task.resolutionsTrace {
				loader.host.Trace(trace.Message, trace.Args...)
			}

			file := task.file
			if packageIdToSourceFile != nil && data.packageId.Name != "" {
				if packageIdFile, exists := packageIdToSourceFile[data.packageId]; exists {
					if file != nil {
						// Package deduplication keeps the first package instance in the
						// program, but we still parsed this file and acquired it through
						// the host, so snapshot disposal must release that extra owner.
						duplicateSourceFiles = append(duplicateSourceFiles, &DuplicateSourceFile{
							ParseOptions:               file.ParseOptions(),
							ContentMapperParseOptions:  file.ContentMapperParseOptions(),
							Hash:                       file.Hash,
							ScriptKind:                 file.ScriptKind,
							ContentMapper:              file.ContentMapper(),
							IsContentMapperFailureStub: file.IsContentMapperFailureStub(),
						})
					}
					redirectTargetsMap[packageIdFile.PathKey()] = append(redirectTargetsMap[packageIdFile.PathKey()], task.normalizedFilePath)
					if redirectFilesByPath == nil {
						redirectFilesByPath = make(map[tspath.PathKey]*redirectsFile, totalFileCount)
					}
					redirectFilesByPath[task.path] = &redirectsFile{
						index:    len(files) + len(redirectFilesByPath),
						fileName: task.normalizedFilePath,
						path:     task.path,
						target:   packageIdFile.PathKey(),
					}
					filesByPath[task.path] = packageIdFile
					if data.lowestDepth > 0 {
						sourceFilesFoundSearchingNodeModules.Add(task.path)
					}
					continue
				} else if file != nil {
					packageIdToSourceFile[data.packageId] = file
				}
			}

			if subTasks := task.subTasks; len(subTasks) > 0 {
				collectFiles(subTasks, seen)
			}

			// Exclude automatic type directive tasks from include reason processing,
			// as these are internal implementation details and should not contribute
			// to the reasons for including files.
			if task.redirectedParseTask != nil {
				if !loader.opts.canUseProjectReferenceSource() {
					outputFileToProjectReferenceSource[task.redirectedParseTask.path] = task.FileName()
				}
				continue
			}

			if task.isForAutomaticTypeDirective {
				typeResolutionsInFile[task.path] = task.typeResolutionsInFile
				if len(task.processingDiagnostics) > 0 {
					includeData.processingDiagnostics = append(includeData.processingDiagnostics, task.processingDiagnostics...)
				}
				continue
			}

			path := task.path

			if len(task.processingDiagnostics) > 0 {
				includeData.processingDiagnostics = append(includeData.processingDiagnostics, task.processingDiagnostics...)
			}

			if file == nil {
				missingFiles.Add(path)
				continue
			}

			if task.libFile != nil {
				libFiles = append(libFiles, file)
				libFilesMap[path] = task.libFile
			} else {
				files = append(files, file)
			}
			filesByPath[path] = file
			resolvedModules[path] = task.resolutionsInFile
			typeResolutionsInFile[path] = task.typeResolutionsInFile
			sourceFileMetaDatas[path] = task.metadata

			if task.jsxRuntimeImportSpecifier != nil {
				if jsxRuntimeImportSpecifiers == nil {
					jsxRuntimeImportSpecifiers = make(map[tspath.PathKey]*jsxRuntimeImportSpecifier, totalFileCount)
				}
				jsxRuntimeImportSpecifiers[path] = task.jsxRuntimeImportSpecifier
			}
			if task.importHelpersImportSpecifier != nil {
				if importHelpersImportSpecifiers == nil {
					importHelpersImportSpecifiers = make(map[tspath.PathKey]*ast.StringLiteralNode, totalFileCount)
				}
				importHelpersImportSpecifiers[path] = task.importHelpersImportSpecifier
			}
			if data.lowestDepth > 0 {
				sourceFilesFoundSearchingNodeModules.Add(path)
			}
		}
	}

	collectFiles(loader.rootTasks, make(map[*parseTaskData]tspath.RootedFilePath, totalFileCount))
	if ctx.Err() != nil {
		return processedFiles{}
	}
	loader.sortLibs(libFiles)

	allFiles := append(libFiles, files...)
	for _, redirectFile := range redirectFilesByPath {
		redirectFile.index += len(libFiles)
	}

	keys := slices.Collect(loader.pathForLibFileResolutions.Keys())
	slices.Sort(keys)
	for _, key := range keys {
		value, _ := loader.pathForLibFileResolutions.Load(key)
		resolvedModules[key] = module.ModeAwareCache[*module.ResolvedModule]{
			module.ModeAwareCacheKey{Name: value.libraryName, Mode: core.ModuleKindCommonJS}: value.resolution,
		}
		for _, trace := range value.trace {
			loader.host.Trace(trace.Message, trace.Args...)
		}
	}

	return processedFiles{
		finishedProcessing:                   true,
		files:                                allFiles,
		duplicateSourceFiles:                 duplicateSourceFiles,
		filesByPath:                          filesByPath,
		projectReferenceFileMapper:           loader.projectReferences.projectReferenceFileMapper,
		resolvedModules:                      resolvedModules,
		typeResolutionsInFile:                typeResolutionsInFile,
		sourceFileMetaDatas:                  sourceFileMetaDatas,
		jsxRuntimeImportSpecifiers:           jsxRuntimeImportSpecifiers,
		importHelpersImportSpecifiers:        importHelpersImportSpecifiers,
		sourceFilesFoundSearchingNodeModules: sourceFilesFoundSearchingNodeModules,
		libFiles:                             libFilesMap,
		missingFiles:                         missingFiles,
		fileIncludeData:                      *includeData,
		outputFileToProjectReferenceSource:   outputFileToProjectReferenceSource,
		redirectTargetsMap:                   redirectTargetsMap,
		redirectFilesByPath:                  redirectFilesByPath,
		contentMapperDiagnostics:             loader.contentMapperDiagnostics,
	}
}

func (w *filesParser) addIncludeReason(includeProcessor *fileIncludeData, task *parseTask, reason *FileIncludeReason) {
	if task.redirectedParseTask != nil {
		w.addIncludeReason(includeProcessor, task.redirectedParseTask, reason)
	} else if task.loaded {
		if existing, ok := includeProcessor.fileIncludeReasons[task.path]; ok {
			includeProcessor.fileIncludeReasons[task.path] = append(existing, reason)
		} else {
			includeProcessor.fileIncludeReasons[task.path] = []*FileIncludeReason{reason}
		}
	}
}
