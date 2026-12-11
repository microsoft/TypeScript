package module

import (
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/packagejson"
	"github.com/microsoft/TypeScript/tsc/internal/stringutil"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfsmatch"
)

type resolved struct {
	path                         tspath.RootedFilePath
	extension                    string
	packageId                    PackageId
	originalPath                 tspath.RootedFilePath
	resolvedUsingTsExtension     bool
	resolvedUsingExtraExtensions bool
}

func (r *resolved) shouldContinueSearching() bool {
	return r == nil
}

func (r *resolved) isResolved() bool {
	return r != nil && r.path != ""
}

func continueSearching() *resolved {
	return nil
}

func unresolved() *resolved {
	return &resolved{}
}

// resolutionCandidate is a rooted, normalized lookup location. Its FileName
// omits any trailing separator; directoryOnly preserves the resolver behavior
// that skips file lookup for candidates written with directory intent.
type resolutionCandidate struct {
	path          tspath.RootedPath
	directoryPath tspath.RootedDirectoryPath
	directoryOnly bool
}

func resolutionCandidateFromNormalized(path string) resolutionCandidate {
	directoryOnly := tspath.HasTrailingDirectorySeparator(path)
	if directoryOnly && len(path) > tspath.GetRootLength(path) {
		path = tspath.RemoveTrailingDirectorySeparator(path)
	}
	return resolutionCandidate{
		path:          tspath.RootedPathFromNormalized(path),
		directoryOnly: directoryOnly,
	}
}

func resolveResolutionCandidate(path string, paths ...string) resolutionCandidate {
	return resolutionCandidateFromNormalized(tspath.ResolvePath(path, paths...))
}

func resolutionCandidateFromDirectory(directory tspath.RootedDirectoryPath) resolutionCandidate {
	return resolutionCandidate{path: directory.AsPath()}
}

func resolutionCandidateFromFileName(fileName tspath.RootedFilePath) resolutionCandidate {
	return resolutionCandidate{path: fileName.AsPath()}
}

func resolutionCandidateFromDirectoryPath(directory tspath.RootedDirectoryPath, path string) resolutionCandidate {
	filePath := pathForDynamicResolution(directory, path, false)
	directoryPath := pathForDynamicResolution(directory, path, true)
	return resolutionCandidateFromEncodedPaths(directory, filePath, directoryPath, tspath.HasTrailingDirectorySeparator(path))
}

func resolutionCandidateFromDynamicLogicalPath(directory tspath.RootedDirectoryPath, path string) resolutionCandidate {
	empty := path == ""
	directoryOnly := path == "" || tspath.HasTrailingDirectorySeparator(path)
	if path != "" && directoryOnly {
		path = tspath.RemoveTrailingDirectorySeparator(path)
	}
	if empty {
		return resolutionCandidate{path: directory.AsPath(), directoryOnly: true}
	}
	return resolutionCandidateFromEncodedPaths(
		directory,
		tspath.EncodeDynamicRelativeURIPath(path),
		tspath.EncodeDynamicRelativeURIDirectoryPath(path),
		directoryOnly,
	)
}

func resolutionCandidateFromDiskLogicalPath(directory tspath.RootedDirectoryPath, path string, directoryOnly bool) resolutionCandidate {
	if path != "" && directoryOnly {
		path = tspath.RemoveTrailingDirectorySeparator(path)
	}
	if path == "" {
		return resolutionCandidate{path: directory.AsPath(), directoryOnly: directoryOnly}
	}
	return resolutionCandidate{
		path:          directory.ResolveFileFromNormalizedRelative(path).AsPath(),
		directoryOnly: directoryOnly,
	}
}

func resolutionCandidateFromEncodedPaths(directory tspath.RootedDirectoryPath, filePath string, directoryPath string, directoryOnly bool) resolutionCandidate {
	if filePath == directoryPath {
		// File and directory resolution of the same input are identical.
		return resolutionCandidate{
			path:          directory.ResolveFile(filePath).AsPath(),
			directoryOnly: directoryOnly,
		}
	}
	resolvedDirectoryPath := directory.ResolveDirectory(directoryPath)
	if directoryOnly {
		return resolutionCandidate{
			path:          resolvedDirectoryPath.AsPath(),
			directoryOnly: true,
		}
	}
	candidate := resolutionCandidate{
		path: directory.ResolveFile(filePath).AsPath(),
	}
	if resolvedDirectoryPath.AsPath() != candidate.path {
		candidate.directoryPath = resolvedDirectoryPath
	}
	return candidate
}

func pathForDynamicResolution(directory tspath.RootedDirectoryPath, path string, directoryOnly bool) string {
	if tspath.IsEncodedDynamicFileName(directory.AsString()) && !tspath.PathIsAbsolute(path) {
		if directoryOnly {
			return tspath.EncodeDynamicDirectorySpecifier(path)
		}
		return tspath.EncodeDynamicModuleSpecifier(path)
	}
	return path
}

func resolutionCandidateFromRelativePath(directory tspath.RootedDirectoryPath, path tspath.RelativePath) resolutionCandidate {
	directoryOnly := path == "" || path.HasTrailingDirectorySeparator()
	if path != "" && directoryOnly {
		path = path.WithoutTrailingDirectorySeparator()
	}
	if path == "" {
		return resolutionCandidate{path: directory.AsPath(), directoryOnly: true}
	}
	return resolutionCandidate{
		path:          directory.ResolveRelativeFile(path).AsPath(),
		directoryOnly: directoryOnly,
	}
}

func (c resolutionCandidate) AsString() string {
	if c.directoryOnly {
		return tspath.EnsureTrailingDirectorySeparator(c.path.AsString())
	}
	return c.path.AsString()
}

func (c resolutionCandidate) String() string {
	return c.AsString()
}

func (c resolutionCandidate) AsDirectoryPath() tspath.RootedDirectoryPath {
	if c.directoryPath != "" {
		return c.directoryPath
	}
	return tspath.RootedDirectoryPathFromPath(c.path)
}

func (c resolutionCandidate) Directory() tspath.RootedDirectoryPath {
	return c.path.Directory()
}

func (c resolutionCandidate) HasTrailingDirectorySeparator() bool {
	return c.directoryOnly
}

func (c resolutionCandidate) RemoveFileExtension() tspath.FileNameStem {
	return tspath.RootedFilePathFromPath(c.path).RemoveFileExtension()
}

func (c resolutionCandidate) RemoveExtension(extension string) tspath.FileNameStem {
	return tspath.RootedFilePathFromPath(c.path).RemoveExtension(extension)
}

func (c resolutionCandidate) Resolve(path string) resolutionCandidate {
	return resolutionCandidateFromDirectoryPath(tspath.RootedDirectoryPathFromPath(c.path), path)
}

func (c resolutionCandidate) HasDirectoryPrefix(directory tspath.RootedDirectoryPath) bool {
	relative, ok := c.path.RelativeTo(directory)
	return ok && (relative != "" || c.directoryOnly)
}

func (c resolutionCandidate) RelativeToDirectory(directory tspath.RootedDirectoryPath) tspath.RelativePath {
	relative, ok := c.path.RelativeTo(directory)
	if !ok {
		panic("resolution candidate must be within prefix")
	}
	if c.directoryOnly {
		return relative.WithTrailingDirectorySeparator()
	}
	return relative
}

func (c resolutionCandidate) SplitExtension(extraExtensions []string) (tspath.FileNameStem, string) {
	fileName := tspath.RootedFilePathFromPath(c.path)
	extension := fileName.Extension()
	extensionless := c.RemoveFileExtension()
	if extensionless.AsString() == c.path.AsString() {
		extension = fileName.LongestExtension(extraExtensions, tspath.CaseSensitive)
		if extension == "" {
			path := c.path.AsString()
			extension = path[strings.LastIndex(path, "."):]
		}
		extensionless = c.RemoveExtension(extension)
	}
	return extensionless, extension
}

type resolutionKindSpecificLoader = func(extensions extensions, candidate resolutionCandidate) *resolved

type tracer struct {
	traces []DiagAndArgs
}

type DiagAndArgs struct {
	Message *diagnostics.Message
	Args    []any
}

func (t *tracer) write(diag *diagnostics.Message, args ...any) {
	if t != nil {
		t.traces = append(t.traces, DiagAndArgs{Message: diag, Args: args})
	}
}

func (t *tracer) getTraces() []DiagAndArgs {
	if t != nil {
		return t.traces
	}
	return nil
}

type resolutionState struct {
	resolver *DefaultResolver
	tracer   *tracer

	// request fields
	name                                    string
	containingDirectory                     tspath.RootedDirectoryPath
	containingDirectoryHasTrailingSeparator bool
	isConfigLookup                          bool
	features                                NodeResolutionFeatures
	esmMode                                 bool
	conditions                              []string
	extensions                              extensions
	compilerOptions                         *core.CompilerOptions
	contentMapperExtensions                 []string
	contentMapperFileMatcher                *contentmapper.FileMatcher
	resolvePackageDirectoryOnly             bool

	// state fields
	// candidateEndingIsFromConfig is set when the candidate file extension originated from
	// configuration (package.json fields, tsconfig.json paths entries, or wildcard substitutions)
	// rather than from the module specifier written in source code. When true, resolvedUsingTsExtension
	// is suppressed so the checker does not attempt to extract a TS extension from the original specifier.
	candidateEndingIsFromConfig bool
	resolvedPackageDirectory    bool
	diagnostics                 []*ast.Diagnostic
	// unclaimedCandidate is the first existing file skipped because its content mapper
	// extension is outside every mapper's include.
	unclaimedCandidate tspath.RootedFilePath
}

func newResolutionState(
	name string,
	containingDirectory tspath.RootedDirectoryPath,
	isTypeReferenceDirective bool,
	resolutionMode core.ResolutionMode,
	compilerOptions *core.CompilerOptions,
	redirectedReference ResolvedProjectReference,
	resolver *DefaultResolver, traceBuilder *tracer,
) *resolutionState {
	state := &resolutionState{
		name:                     name,
		containingDirectory:      containingDirectory,
		compilerOptions:          GetCompilerOptionsWithRedirect(compilerOptions, redirectedReference),
		resolver:                 resolver,
		tracer:                   traceBuilder,
		contentMapperExtensions:  resolver.contentMappers.Extensions,
		contentMapperFileMatcher: resolver.contentMappers.FileMatcher,
	}
	if redirectedReference != nil && redirectedReference.CompilerOptions() != nil {
		state.contentMapperExtensions = redirectedReference.ContentMapperExtensions()
		state.contentMapperFileMatcher = redirectedReference.ContentMapperFileMatcher()
	}

	if isTypeReferenceDirective {
		state.extensions = extensionsDeclaration
	} else if compilerOptions.NoDtsResolution == core.TSTrue {
		state.extensions = extensionsImplementationFiles
	} else {
		state.extensions = extensionsTypeScript | extensionsJavaScript | extensionsDeclaration
	}

	if !isTypeReferenceDirective && compilerOptions.GetResolveJsonModule() {
		state.extensions |= extensionsJson
	}

	switch compilerOptions.GetModuleResolutionKind() {
	case core.ModuleResolutionKindNode16:
		state.features = NodeResolutionFeaturesNode16Default
		state.esmMode = resolutionMode == core.ModuleKindESNext
		state.conditions = GetConditions(compilerOptions, resolutionMode)
	case core.ModuleResolutionKindNodeNext:
		state.features = NodeResolutionFeaturesNodeNextDefault
		state.esmMode = resolutionMode == core.ModuleKindESNext
		state.conditions = GetConditions(compilerOptions, resolutionMode)
	case core.ModuleResolutionKindBundler:
		state.features = getNodeResolutionFeatures(compilerOptions)
		state.conditions = GetConditions(compilerOptions, resolutionMode)
	}
	return state
}

func (r *resolutionState) containingDirectoryPath() string {
	if r.containingDirectoryHasTrailingSeparator {
		return tspath.EnsureTrailingDirectorySeparator(r.containingDirectory.AsString())
	}
	return r.containingDirectory.AsString()
}

func GetCompilerOptionsWithRedirect(compilerOptions *core.CompilerOptions, redirectedReference ResolvedProjectReference) *core.CompilerOptions {
	if redirectedReference == nil {
		return compilerOptions
	}
	if optionsFromRedirect := redirectedReference.CompilerOptions(); optionsFromRedirect != nil {
		return optionsFromRedirect
	}
	return compilerOptions
}

type DefaultResolver struct {
	*ResolutionData
	fs            vfs.FS
	baseDirectory tspath.RootedDirectoryPath
	// reportDiagnostic: DiagnosticReporter

	moduleResolutionCache           moduleResolutionCache
	typeRefDirectiveResolutionCache typeRefDirectiveResolutionCache

	// Cached representations for `core.CompilerOptions.paths`, keyed by the
	// path mappings themselves. This does not handle other path patterns such
	// as `typesVersions`.
	parsedPatternsForPaths parsedPatternsCache
}

type ResolverOptions struct {
	Host             ResolutionHost
	CompilerOptions  *core.CompilerOptions
	TypingsLocation  tspath.RootedDirectoryPath
	ProjectName      string
	ContentMappers   *ContentMapperResolution
	PackageJsonCache *packagejson.InfoCache
}

// ContentMapperResolution describes the content-mapped files module resolution can load.
type ContentMapperResolution struct {
	// Extensions are the root project's registered content mapper extensions.
	Extensions []string
	// FileMatcher selects the root project's mapper for a file, honoring includes.
	FileMatcher *contentmapper.FileMatcher
	// ProjectReferenceSources are referenced projects' content-mapped source files, which resolve
	// even if the root project's mappers don't claim them.
	ProjectReferenceSources *collections.Set[tspath.PathKey]
	// ProjectReferenceExtensions are the extensions of ProjectReferenceSources. Unlike Extensions,
	// they only resolve imports of those exact sources.
	ProjectReferenceExtensions []string
}

func (r *DefaultResolver) BaseDirectory() tspath.RootedDirectoryPath {
	return r.baseDirectory
}

func NewResolver(opts ResolverOptions) *DefaultResolver {
	return newResolutionData(opts).NewResolver(opts.Host)
}

func (r *DefaultResolver) GetResolutionData() *ResolutionData {
	return r.ResolutionData
}

func (d *ResolutionData) NewResolver(host ResolutionHost) *DefaultResolver {
	fs := host.FS()
	baseDirectory := host.GetCurrentDirectory()
	if baseDirectory == "" {
		panic("resolver must have a rooted base directory")
	}
	if d.packageJsonInfoCache.CaseSensitivity() != fs.CaseSensitivity() {
		panic("package JSON cache and resolver must use the same case sensitivity")
	}
	return &DefaultResolver{
		ResolutionData: d,
		fs:             fs,
		baseDirectory:  baseDirectory,
	}
}

func NewResolverWithOptions(
	host ResolutionHost,
	compilerOptions *core.CompilerOptions,
	typingsLocation tspath.RootedDirectoryPath,
	projectName string,
	opts ResolverOptions,
) *DefaultResolver {
	opts.Host = host
	opts.CompilerOptions = compilerOptions
	opts.TypingsLocation = typingsLocation
	opts.ProjectName = projectName
	return NewResolver(opts)
}

func (r *DefaultResolver) newTraceBuilder() *tracer {
	if r.compilerOptions.TraceResolution == core.TSTrue {
		return &tracer{}
	}
	return nil
}

func (r *DefaultResolver) GetPackageScopeForPath(directory tspath.RootedDirectoryPath) *packagejson.InfoCacheEntry {
	return (&resolutionState{compilerOptions: r.compilerOptions, resolver: r}).getPackageScopeForPath(directory)
}

func (r *DefaultResolver) PackageJsonCacheEntries(f func(key tspath.PathKey, value *packagejson.InfoCacheEntry) bool) {
	r.ResolutionData.PackageJsonCacheEntries(f)
}

func (r *tracer) traceResolutionUsingProjectReference(redirectedReference ResolvedProjectReference) {
	if redirectedReference != nil && redirectedReference.CompilerOptions() != nil {
		r.write(diagnostics.Using_compiler_options_of_project_reference_redirect_0, redirectedReference.ConfigName())
	}
}

func (r *DefaultResolver) ResolveTypeReferenceDirective(
	typeReferenceDirectiveName string,
	containingFile tspath.RootedFilePath,
	resolutionMode core.ResolutionMode,
	redirectedReference ResolvedProjectReference,
) (*ResolvedTypeReferenceDirective, []DiagAndArgs) {
	containingDirectory := containingFile.Directory()
	traceBuilder := r.newTraceBuilder()

	fromInferredTypesContainingFile := containingFile.BaseName() == InferredTypesContainingFile

	cacheKey := typeRefDirectiveResolutionCacheKey{
		containingDirectory:             containingDirectory,
		typeReferenceName:               typeReferenceDirectiveName,
		resolutionMode:                  resolutionMode,
		redirectConfigName:              getRedirectConfigName(redirectedReference),
		fromInferredTypesContainingFile: fromInferredTypesContainingFile,
	}

	if traceBuilder == nil {
		if cached, ok := r.typeRefDirectiveResolutionCache.Get(cacheKey); ok {
			return cached, nil
		}
	}

	compilerOptions := GetCompilerOptionsWithRedirect(r.compilerOptions, redirectedReference)

	typeRoots, fromConfig := compilerOptions.GetEffectiveTypeRoots(r.baseDirectory)
	if traceBuilder != nil {
		traceBuilder.write(diagnostics.Resolving_type_reference_directive_0_containing_file_1_root_directory_2, typeReferenceDirectiveName, containingFile.AsString(), strings.Join(core.Map(typeRoots, func(root tspath.RootedDirectoryPath) string { return root.AsString() }), ","))
		traceBuilder.traceResolutionUsingProjectReference(redirectedReference)
	}

	state := newResolutionState(typeReferenceDirectiveName, containingDirectory, true /*isTypeReferenceDirective*/, resolutionMode, compilerOptions, redirectedReference, r, traceBuilder)
	result := state.resolveTypeReferenceDirective(typeRoots, fromConfig, fromInferredTypesContainingFile)

	if traceBuilder != nil {
		traceBuilder.traceTypeReferenceDirectiveResult(typeReferenceDirectiveName, result)
	}

	r.typeRefDirectiveResolutionCache.Set(cacheKey, result)

	return result, traceBuilder.getTraces()
}

func (r *DefaultResolver) ResolveModuleName(moduleName string, containingFile tspath.RootedFilePath, resolutionMode core.ResolutionMode, redirectedReference ResolvedProjectReference) (*ResolvedModule, []DiagAndArgs, error) {
	result, trace := r.resolveModuleName(moduleName, containingFile.AsPath(), containingFile.Directory(), resolutionMode, redirectedReference)
	return result, trace, nil
}

func (r *DefaultResolver) ResolveModuleNameFromDirectory(moduleName string, containingDirectory tspath.RootedDirectoryPath, resolutionMode core.ResolutionMode) (*ResolvedModule, []DiagAndArgs, error) {
	result, trace := r.resolveModuleName(moduleName, containingDirectory.AsPath(), containingDirectory, resolutionMode, nil)
	return result, trace, nil
}

func (r *DefaultResolver) resolveModuleName(moduleName string, containingFile tspath.RootedPath, containingDirectory tspath.RootedDirectoryPath, resolutionMode core.ResolutionMode, redirectedReference ResolvedProjectReference) (*ResolvedModule, []DiagAndArgs) {
	traceBuilder := r.newTraceBuilder()

	cacheKey := moduleResolutionCacheKey{
		containingDirectory: containingDirectory,
		moduleName:          moduleName,
		resolutionMode:      resolutionMode,
		redirectConfigName:  getRedirectConfigName(redirectedReference),
	}

	if traceBuilder == nil {
		if cached, ok := r.moduleResolutionCache.Get(cacheKey); ok {
			return cached, nil
		}
	}

	compilerOptions := GetCompilerOptionsWithRedirect(r.compilerOptions, redirectedReference)
	if traceBuilder != nil {
		traceBuilder.write(diagnostics.Resolving_module_0_from_1, moduleName, containingFile.AsString())
		traceBuilder.traceResolutionUsingProjectReference(redirectedReference)
	}

	moduleResolution := compilerOptions.GetModuleResolutionKind()
	if compilerOptions.ModuleResolution != moduleResolution {
		if traceBuilder != nil {
			traceBuilder.write(diagnostics.Module_resolution_kind_is_not_specified_using_0, moduleResolution.String())
		}
	} else {
		if traceBuilder != nil {
			traceBuilder.write(diagnostics.Explicitly_specified_module_resolution_kind_Colon_0, moduleResolution.String())
		}
	}

	var result *ResolvedModule
	switch moduleResolution {
	case core.ModuleResolutionKindNode16, core.ModuleResolutionKindNodeNext, core.ModuleResolutionKindBundler:
		state := newResolutionState(moduleName, containingDirectory, false /*isTypeReferenceDirective*/, resolutionMode, compilerOptions, redirectedReference, r, traceBuilder)
		result = state.resolveNodeLike()
		if !result.IsResolved() {
			result.UnclaimedContentMapperFile = state.unclaimedCandidate
		}
	default:
		panic(fmt.Sprintf("Unexpected moduleResolution: %d", moduleResolution))
	}

	if traceBuilder != nil {
		if result.IsResolved() {
			if result.PackageId.Name != "" {
				traceBuilder.write(diagnostics.Module_name_0_was_successfully_resolved_to_1_with_Package_ID_2, moduleName, result.ResolvedFileName, result.PackageId.String())
			} else {
				traceBuilder.write(diagnostics.Module_name_0_was_successfully_resolved_to_1, moduleName, result.ResolvedFileName)
			}
		} else {
			traceBuilder.write(diagnostics.Module_name_0_was_not_resolved, moduleName)
		}
	}

	finalResult := r.tryResolveFromTypingsLocation(moduleName, containingDirectory, result, traceBuilder)
	r.moduleResolutionCache.Set(cacheKey, finalResult)

	return finalResult, traceBuilder.getTraces()
}

func (r *DefaultResolver) ResolvePackageDirectory(moduleName string, containingFile tspath.RootedFilePath, resolutionMode core.ResolutionMode, redirectedReference ResolvedProjectReference) *ResolvedModule {
	compilerOptions := GetCompilerOptionsWithRedirect(r.compilerOptions, redirectedReference)
	containingDirectory := containingFile.Directory()
	state := newResolutionState(moduleName, containingDirectory, false /*isTypeReferenceDirective*/, resolutionMode, compilerOptions, redirectedReference, r, nil)
	if tspath.IsExternalModuleNameRelative(moduleName) {
		packageDirectory := containingDirectory.ResolveDirectory(moduleName)
		if r.fs.DirectoryExists(packageDirectory) {
			originalPath, resolvedPath := state.getOriginalAndResolvedFileName(tspath.RootedFilePathFromPath(packageDirectory.AsPath()))
			return state.createResolvedModuleHandlingSymlink(&resolved{path: resolvedPath, originalPath: originalPath})
		}
		return nil
	}
	state.resolvePackageDirectoryOnly = true
	if result := state.loadModuleFromNearestNodeModulesDirectory(false /*typesScopeOnly*/); result != nil && result.path != "" {
		return state.createResolvedModuleHandlingSymlink(result)
	}
	return nil
}

func (r *DefaultResolver) tryResolveFromTypingsLocation(moduleName string, containingDirectory tspath.RootedDirectoryPath, originalResult *ResolvedModule, traceBuilder *tracer) *ResolvedModule {
	if r.typingsLocation == "" ||
		tspath.IsExternalModuleNameRelative(moduleName) ||
		// Like the primary node_modules lookup, skip names containing a colon, which look like
		// absolute URIs or scheme-prefixed specifiers (e.g. "https://esm.sh/pkg?dev", "node:fs",
		// "jsr:@std/path"). These never map to a package directory in the typings cache; "node:"
		// builtins are typed via ambient module declarations in @types/node instead.
		strings.Contains(moduleName, ":") ||
		(originalResult.ResolvedFileName != "" && tspath.ExtensionIsOneOf(originalResult.Extension, tspath.SupportedTSExtensionsWithJsonFlat)) {
		return originalResult
	}

	state := newResolutionState(
		moduleName,
		containingDirectory,
		false,               /*isTypeReferenceDirective*/
		core.ModuleKindNone, // resolutionMode,
		r.compilerOptions,
		nil, // redirectedReference,
		r,
		traceBuilder,
	)
	if traceBuilder != nil {
		traceBuilder.write(diagnostics.Auto_discovery_for_typings_is_enabled_in_project_0_Running_extra_resolution_pass_for_module_1_using_cache_location_2, r.projectName, moduleName, r.typingsLocation.AsString())
	}
	globalResolved := state.loadModuleFromImmediateNodeModulesDirectory(extensionsDeclaration, r.typingsLocation, false)
	if globalResolved == nil {
		return originalResult
	}
	result := state.createResolvedModule(globalResolved, true)
	result.ResolutionDiagnostics = append(originalResult.ResolutionDiagnostics, result.ResolutionDiagnostics...)
	return result
}

func (r *DefaultResolver) resolveConfig(moduleName string, containingFile tspath.RootedFilePath) *ResolvedModule {
	containingDirectory := containingFile.Directory()
	state := newResolutionState(moduleName, containingDirectory, false /*isTypeReferenceDirective*/, core.ModuleKindCommonJS, r.compilerOptions, nil, r, nil)
	state.isConfigLookup = true
	state.extensions = extensionsJson
	return state.resolveNodeLike()
}

func (r *tracer) traceTypeReferenceDirectiveResult(typeReferenceDirectiveName string, result *ResolvedTypeReferenceDirective) {
	if !result.IsResolved() {
		r.write(diagnostics.Type_reference_directive_0_was_not_resolved, typeReferenceDirectiveName)
	} else if result.PackageId.Name != "" {
		r.write(
			diagnostics.Type_reference_directive_0_was_successfully_resolved_to_1_with_Package_ID_2_primary_Colon_3,
			typeReferenceDirectiveName,
			result.ResolvedFileName,
			result.PackageId.String(),
			result.Primary,
		)
	} else {
		r.write(
			diagnostics.Type_reference_directive_0_was_successfully_resolved_to_1_primary_Colon_2,
			typeReferenceDirectiveName,
			result.ResolvedFileName,
			result.Primary,
		)
	}
}

func (r *resolutionState) resolveTypeReferenceDirective(typeRoots []tspath.RootedDirectoryPath, fromConfig bool, fromInferredTypesContainingFile bool) *ResolvedTypeReferenceDirective {
	// Primary lookup
	if len(typeRoots) > 0 {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Resolving_with_primary_search_path_0, strings.Join(core.Map(typeRoots, func(root tspath.RootedDirectoryPath) string { return root.AsString() }), ", "))
		}
		for _, typeRoot := range typeRoots {
			candidate := r.getCandidateFromTypeRoot(typeRoot)
			directoryExists := r.resolver.fs.DirectoryExists(typeRoot)
			if !directoryExists {
				if r.tracer != nil {
					r.tracer.write(diagnostics.Directory_0_does_not_exist_skipping_all_lookups_in_it, typeRoot)
				}
				continue
			}
			if fromConfig {
				// Custom typeRoots resolve as file or directory just like we do modules
				if !candidate.HasTrailingDirectorySeparator() {
					if resolvedFromFile := r.loadModuleFromFile(extensionsDeclaration, candidate); !resolvedFromFile.shouldContinueSearching() {
						packageDirectory := NodeModulePackageRootForFile(resolvedFromFile.path)
						if packageDirectory != "" {
							resolvedFromFile.packageId = r.getPackageId(resolvedFromFile.path, r.getPackageJsonInfo(r.packageDirectory(packageDirectory)))
						}
						return r.createResolvedTypeReferenceDirective(resolvedFromFile, true /*primary*/)
					}
				}
			}
			if resolvedFromDirectory := r.loadNodeModuleFromDirectory(extensionsDeclaration, candidate, true /*considerPackageJson*/); !resolvedFromDirectory.shouldContinueSearching() {
				return r.createResolvedTypeReferenceDirective(resolvedFromDirectory, true /*primary*/)
			}
		}
	} else if r.tracer != nil {
		r.tracer.write(diagnostics.Root_directory_cannot_be_determined_skipping_primary_search_paths)
	}

	// Secondary lookup
	var resolved *resolved
	if !fromConfig || !fromInferredTypesContainingFile {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Looking_up_in_node_modules_folder_initial_location_0, r.containingDirectoryPath())
		}
		if !tspath.IsExternalModuleNameRelative(r.name) {
			resolved = r.loadModuleFromNearestNodeModulesDirectory(false /*typesScopeOnly*/)
		} else {
			candidate := normalizePathForCJSResolution(r.containingDirectory, r.name)
			resolved = r.nodeLoadModuleByRelativeName(extensionsDeclaration, candidate, true /*considerPackageJson*/)
		}
	} else if r.tracer != nil {
		r.tracer.write(diagnostics.Resolving_type_reference_directive_for_program_that_specifies_custom_typeRoots_skipping_lookup_in_node_modules_folder)
	}
	return r.createResolvedTypeReferenceDirective(resolved, false /*primary*/)
}

func (r *resolutionState) getCandidateFromTypeRoot(typeRoot tspath.RootedDirectoryPath) resolutionCandidate {
	nameForLookup := r.name
	if typeRoot.BaseName() == "@types" && typeRoot.AsPath().Directory().BaseName() == "node_modules" {
		nameForLookup = r.mangleScopedPackageName(r.name)
	}
	return resolutionCandidateFromDirectoryPath(typeRoot, nameForLookup)
}

func (r *resolutionState) mangleScopedPackageName(name string) string {
	mangled := MangleScopedPackageName(name)
	if r.tracer != nil && mangled != name {
		r.tracer.write(diagnostics.Scoped_package_detected_looking_in_0, mangled)
	}
	return mangled
}

// resolveFromTypeRoot tries to resolve a module name from the configured typeRoots.
// This is used as a fallback after node_modules resolution fails, for declaration file lookups.
// Returns nil if typeRoots is not configured or if no matching module is found in any typeRoot directory.
func (r *resolutionState) resolveFromTypeRoot() *resolved {
	if r.compilerOptions.TypeRoots == nil {
		return nil
	}
	for _, typeRoot := range r.compilerOptions.TypeRoots {
		candidate := r.getCandidateFromTypeRoot(typeRoot)
		directoryExists := r.resolver.fs.DirectoryExists(typeRoot)
		if !directoryExists {
			if r.tracer != nil {
				r.tracer.write(diagnostics.Directory_0_does_not_exist_skipping_all_lookups_in_it, typeRoot)
			}
			continue
		}
		if !candidate.HasTrailingDirectorySeparator() {
			if resolvedFromFile := r.loadModuleFromFile(extensionsDeclaration, candidate); !resolvedFromFile.shouldContinueSearching() {
				packageDirectory := NodeModulePackageRootForFile(resolvedFromFile.path)
				if packageDirectory != "" {
					resolvedFromFile.packageId = r.getPackageId(resolvedFromFile.path, r.getPackageJsonInfo(r.packageDirectory(packageDirectory)))
				}
				return resolvedFromFile
			}
		}
		if resolved := r.loadNodeModuleFromDirectory(extensionsDeclaration, candidate, true /*considerPackageJson*/); !resolved.shouldContinueSearching() {
			return resolved
		}
	}
	return nil
}

func (r *resolutionState) getPackageScopeForPath(directory tspath.RootedDirectoryPath) *packagejson.InfoCacheEntry {
	packageDirectory := r.resolver.packageJsonInfoCache.PackageDirectory(directory)
	return packagejson.ForEachAncestorDirectoryStoppingAtGlobalCache(
		r.resolver.typingsLocation,
		packageDirectory,
		func(directory packagejson.PackageDirectory) (*packagejson.InfoCacheEntry, bool) {
			result := r.getPackageJsonInfo(directory)
			return result, result != nil
		},
	)
}

func (r *resolutionState) resolveNodeLike() *ResolvedModule {
	if r.tracer != nil {
		conditions := strings.Join(core.Map(r.conditions, func(c string) string { return `'` + c + `'` }), ", ")
		if r.esmMode {
			r.tracer.write(diagnostics.Resolving_in_0_mode_with_conditions_1, "ESM", conditions)
		} else {
			r.tracer.write(diagnostics.Resolving_in_0_mode_with_conditions_1, "CJS", conditions)
		}
	}
	result := r.resolveNodeLikeWorker()
	if r.resolvedPackageDirectory &&
		!r.isConfigLookup &&
		r.features&NodeResolutionFeaturesExports != 0 &&
		r.extensions&(extensionsTypeScript|extensionsDeclaration) != 0 &&
		!tspath.IsExternalModuleNameRelative(r.name) &&
		result.IsResolved() &&
		result.IsExternalLibraryImport &&
		!extensionIsOk(extensionsTypeScript|extensionsDeclaration, result.Extension) &&
		slices.Contains(r.conditions, "import") {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Resolution_of_non_relative_name_failed_trying_with_modern_Node_resolution_features_disabled_to_see_if_npm_library_needs_configuration_update)
		}
		r.features = r.features & ^NodeResolutionFeaturesExports
		r.extensions = r.extensions & (extensionsTypeScript | extensionsDeclaration)
		diagnosticsCount := len(r.diagnostics)
		if diagnosticResult := r.resolveNodeLikeWorker(); diagnosticResult.IsResolved() && diagnosticResult.IsExternalLibraryImport {
			result.AlternateResult = diagnosticResult.ResolvedFileName
		}
		r.diagnostics = r.diagnostics[:diagnosticsCount]
	}
	return result
}

func (r *resolutionState) resolveNodeLikeWorker() *ResolvedModule {
	if resolved := r.tryLoadModuleUsingOptionalResolutionSettings(); !resolved.shouldContinueSearching() {
		return r.createResolvedModuleHandlingSymlink(resolved)
	}

	if !tspath.IsExternalModuleNameRelative(r.name) {
		if r.features&NodeResolutionFeaturesImports != 0 && strings.HasPrefix(r.name, "#") {
			if resolved := r.loadModuleFromImports(); !resolved.shouldContinueSearching() {
				return r.createResolvedModuleHandlingSymlink(resolved)
			}
		}
		if r.features&NodeResolutionFeaturesSelfName != 0 {
			if resolved := r.loadModuleFromSelfNameReference(); !resolved.shouldContinueSearching() {
				return r.createResolvedModuleHandlingSymlink(resolved)
			}
		}
		if strings.Contains(r.name, ":") {
			if r.tracer != nil {
				r.tracer.write(diagnostics.Skipping_module_0_that_looks_like_an_absolute_URI_target_file_types_Colon_1, r.name, r.extensions.String())
			}
			return r.createResolvedModule(nil, false)
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.Loading_module_0_from_node_modules_folder_target_file_types_Colon_1, r.name, r.extensions.String())
		}
		if resolved := r.loadModuleFromNearestNodeModulesDirectory(false /*typesScopeOnly*/); !resolved.shouldContinueSearching() {
			return r.createResolvedModuleHandlingSymlink(resolved)
		}
		if r.extensions&extensionsDeclaration != 0 {
			if resolved := r.resolveFromTypeRoot(); !resolved.shouldContinueSearching() {
				return r.createResolvedModuleHandlingSymlink(resolved)
			}
		}
	} else {
		candidate := normalizePathForCJSResolution(r.containingDirectory, r.name)
		resolved := r.nodeLoadModuleByRelativeName(r.extensions, candidate, true)
		return r.createResolvedModule(
			resolved,
			resolved != nil && resolved.path.ContainsLowercaseDirectorySequence("/node_modules/"),
		)
	}
	return r.createResolvedModule(nil, false)
}

func (r *resolutionState) loadModuleFromSelfNameReference() *resolved {
	scope := r.getPackageScopeForPath(r.containingDirectory)
	if !scope.Exists() || scope.Contents.Exports.IsFalsy() {
		// !!! falsy check seems wrong?
		return continueSearching()
	}
	name, ok := scope.Contents.Name.GetValue()
	if !ok {
		return continueSearching()
	}
	parts := tspath.GetPathComponents(r.name)
	nameParts := tspath.GetPathComponents(name)
	if len(parts) < len(nameParts) || !slices.Equal(nameParts, parts[:len(nameParts)]) {
		return continueSearching()
	}
	trailingParts := parts[len(nameParts):]
	var subpath string
	if len(trailingParts) > 0 {
		subpath = tspath.CombinePaths(".", trailingParts...)
	} else {
		subpath = "."
	}
	// Maybe TODO: splitting extensions into two priorities should be unnecessary, except
	// https://github.com/microsoft/TypeScript/issues/50762 makes the behavior different.
	// As long as that bug exists, we need to do two passes here in self-name loading
	// in order to be consistent with (non-self) library-name loading in
	// `loadModuleFromNearestNodeModulesDirectoryWorker`, which uses two passes in order
	// to prioritize `@types` packages higher up the directory tree over untyped
	// implementation packages. See the selfNameModuleAugmentation.ts test for why this
	// matters.
	//
	// However, there's an exception. If the user has `allowJs` and `declaration`, we need
	// to ensure that self-name imports of their own package can resolve back to their
	// input JS files via `tryLoadInputFileForPath` at a higher priority than their output
	// declaration files, so we need to do a single pass with all extensions for that case.
	if r.compilerOptions.GetAllowJS() && !r.containingDirectory.ContainsLowercaseDirectorySequence("/node_modules/") {
		return r.loadModuleFromExports(scope, r.extensions, subpath)
	}
	priorityExtensions := r.extensions & (extensionsTypeScript | extensionsDeclaration)
	secondaryExtensions := r.extensions & ^(extensionsTypeScript | extensionsDeclaration)
	if resolved := r.loadModuleFromExports(scope, priorityExtensions, subpath); !resolved.shouldContinueSearching() {
		return resolved
	}
	return r.loadModuleFromExports(scope, secondaryExtensions, subpath)
}

func (r *resolutionState) loadModuleFromImports() *resolved {
	if r.name == "#" || (strings.HasPrefix(r.name, "#/") && (r.features&NodeResolutionFeaturesImportsPatternRoot) == 0) {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Invalid_import_specifier_0_has_no_possible_resolutions, r.name)
		}
		return continueSearching()
	}
	directoryPath := r.containingDirectory
	scope := r.getPackageScopeForPath(directoryPath)
	if !scope.Exists() {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Directory_0_has_no_containing_package_json_scope_Imports_will_not_resolve, directoryPath.AsString())
		}
		return continueSearching()
	}
	if scope.Contents.Imports.Type != packagejson.JSONValueTypeObject {
		// !!! Old compiler only checks for undefined, but then assumes `imports` is an object if present.
		// Maybe should have a new diagnostic for imports of an invalid type. Also, array should be handled?
		if r.tracer != nil {
			r.tracer.write(diagnostics.X_package_json_scope_0_has_no_imports_defined, scope.PackageDirectory)
		}
		return continueSearching()
	}

	if result := r.loadModuleFromExportsOrImports(r.extensions, r.name, scope.Contents.Imports.AsObject(), scope /*isImports*/, true); !result.shouldContinueSearching() {
		return result
	}

	if r.tracer != nil {
		r.tracer.write(diagnostics.Import_specifier_0_does_not_exist_in_package_json_scope_at_path_1, r.name, scope.PackageDirectory)
	}
	return continueSearching()
}

func (r *resolutionState) loadModuleFromExports(packageInfo *packagejson.InfoCacheEntry, ext extensions, subpath string) *resolved {
	// !!! This is ported exactly, but the falsy check seems wrong
	if !packageInfo.Exists() || packageInfo.Contents.Exports.IsFalsy() {
		return continueSearching()
	}

	if subpath == "." {
		var mainExport packagejson.ExportsOrImports
		switch packageInfo.Contents.Exports.Type {
		case packagejson.JSONValueTypeString, packagejson.JSONValueTypeArray:
			mainExport = packageInfo.Contents.Exports
		case packagejson.JSONValueTypeObject:
			if packageInfo.Contents.Exports.IsConditions() {
				mainExport = packageInfo.Contents.Exports
			} else if dot, ok := packageInfo.Contents.Exports.AsObject().Get("."); ok {
				mainExport = dot
			}
		}
		if mainExport.Type != packagejson.JSONValueTypeNotPresent {
			return r.loadModuleFromTargetExportOrImport(ext, subpath, packageInfo, false /*isImports*/, mainExport, "", false /*isPattern*/, ".")
		}
	} else if packageInfo.Contents.Exports.Type == packagejson.JSONValueTypeObject && packageInfo.Contents.Exports.IsSubpaths() {
		if result := r.loadModuleFromExportsOrImports(ext, subpath, packageInfo.Contents.Exports.AsObject(), packageInfo, false /*isImports*/); !result.shouldContinueSearching() {
			return result
		}
	}

	if r.tracer != nil {
		r.tracer.write(diagnostics.Export_specifier_0_does_not_exist_in_package_json_scope_at_path_1, subpath, packageInfo.PackageDirectory)
	}
	return continueSearching()
}

func (r *resolutionState) loadModuleFromExportsOrImports(
	extensions extensions,
	moduleName string,
	lookupTable *collections.OrderedMap[string, packagejson.ExportsOrImports],
	scope *packagejson.InfoCacheEntry,
	isImports bool,
) *resolved {
	if !strings.HasSuffix(moduleName, "/") && !strings.Contains(moduleName, "*") {
		if target, ok := lookupTable.Get(moduleName); ok {
			return r.loadModuleFromTargetExportOrImport(extensions, moduleName, scope, isImports, target, "", false /*isPattern*/, moduleName)
		}
	}

	expandingKeys := make([]string, 0, lookupTable.Size())
	for key := range lookupTable.Keys() {
		if strings.Count(key, "*") == 1 || strings.HasSuffix(key, "/") {
			expandingKeys = append(expandingKeys, key)
		}
	}
	slices.SortFunc(expandingKeys, ComparePatternKeys)

	for _, potentialTarget := range expandingKeys {
		if r.features&NodeResolutionFeaturesExportsPatternTrailers != 0 && matchesPatternWithTrailer(potentialTarget, moduleName) {
			target, _ := lookupTable.Get(potentialTarget)
			starPos := strings.Index(potentialTarget, "*")
			subpath := moduleName[len(potentialTarget[:starPos]) : len(moduleName)-(len(potentialTarget)-1-starPos)]
			return r.loadModuleFromTargetExportOrImport(extensions, moduleName, scope, isImports, target, subpath, true, potentialTarget)
		} else if strings.HasSuffix(potentialTarget, "*") && strings.HasPrefix(moduleName, potentialTarget[:len(potentialTarget)-1]) {
			target, _ := lookupTable.Get(potentialTarget)
			subpath := moduleName[len(potentialTarget)-1:]
			return r.loadModuleFromTargetExportOrImport(extensions, moduleName, scope, isImports, target, subpath, true, potentialTarget)
		} else if strings.HasPrefix(moduleName, potentialTarget) {
			target, _ := lookupTable.Get(potentialTarget)
			subpath := moduleName[len(potentialTarget):]
			return r.loadModuleFromTargetExportOrImport(extensions, moduleName, scope, isImports, target, subpath, false, potentialTarget)
		}
	}

	return continueSearching()
}

func (r *resolutionState) loadModuleFromTargetExportOrImport(extensions extensions, moduleName string, scope *packagejson.InfoCacheEntry, isImports bool, target packagejson.ExportsOrImports, subpath string, isPattern bool, key string) *resolved {
	switch target.Type {
	case packagejson.JSONValueTypeString:
		targetString, _ := target.Value.(string)
		if !isPattern && len(subpath) > 0 && !strings.HasSuffix(targetString, "/") {
			if r.tracer != nil {
				r.tracer.write(diagnostics.X_package_json_scope_0_has_invalid_type_for_target_of_specifier_1, scope.PackageDirectory, moduleName)
			}
			return continueSearching()
		}
		if !strings.HasPrefix(targetString, "./") {
			if isImports && !strings.HasPrefix(targetString, "../") && !strings.HasPrefix(targetString, "/") && !tspath.IsRootedDiskPath(targetString) {
				combinedLookup := targetString + subpath
				if isPattern {
					combinedLookup = strings.ReplaceAll(targetString, "*", subpath)
				}
				scopeContainingDirectory := tspath.EnsureTrailingDirectorySeparator(scope.PackageDirectory.AsDirectoryPath().AsString())
				if r.tracer != nil {
					r.tracer.write(diagnostics.Using_0_subpath_1_with_target_2, "imports", key, combinedLookup)
					r.tracer.write(diagnostics.Resolving_module_0_from_1, combinedLookup, scopeContainingDirectory)
				}
				name, containingDirectory, containingDirectoryHasTrailingSeparator := r.name, r.containingDirectory, r.containingDirectoryHasTrailingSeparator
				r.name = combinedLookup
				r.containingDirectory = scope.PackageDirectory.AsDirectoryPath()
				r.containingDirectoryHasTrailingSeparator = true
				defer func() {
					r.name, r.containingDirectory, r.containingDirectoryHasTrailingSeparator = name, containingDirectory, containingDirectoryHasTrailingSeparator
				}()
				if result := r.resolveNodeLike(); result.IsResolved() {
					return &resolved{
						path:                     result.ResolvedFileName,
						extension:                result.Extension,
						packageId:                result.PackageId,
						originalPath:             result.OriginalPath,
						resolvedUsingTsExtension: result.ResolvedUsingTsExtension,
					}
				}
				return continueSearching()
			}
			if r.tracer != nil {
				r.tracer.write(diagnostics.X_package_json_scope_0_has_invalid_type_for_target_of_specifier_1, scope.PackageDirectory, moduleName)
			}
			return continueSearching()
		}
		var parts []string
		if tspath.PathIsRelative(targetString) {
			parts = tspath.GetPathComponents(targetString)[1:]
		} else {
			parts = tspath.GetPathComponents(targetString)
		}
		partsAfterFirst := parts[1:]
		if slices.Contains(partsAfterFirst, "..") || slices.Contains(partsAfterFirst, ".") || slices.Contains(partsAfterFirst, "node_modules") {
			if r.tracer != nil {
				r.tracer.write(diagnostics.X_package_json_scope_0_has_invalid_type_for_target_of_specifier_1, scope.PackageDirectory, moduleName)
			}
			return continueSearching()
		}
		// TODO: Assert that `resolvedTarget` is actually within the package directory? That's what the spec says.... but I'm not sure we need
		// to be in the business of validating everyone's import and export map correctness.
		subpathParts := tspath.GetPathComponents(subpath)
		if slices.Contains(subpathParts, "..") || slices.Contains(subpathParts, ".") || slices.Contains(subpathParts, "node_modules") {
			if r.tracer != nil {
				r.tracer.write(diagnostics.X_package_json_scope_0_has_invalid_type_for_target_of_specifier_1, scope.PackageDirectory, moduleName)
			}
			return continueSearching()
		}

		var targetPath string
		if isPattern {
			targetPath = strings.ReplaceAll(targetString, "*", subpath)
		} else {
			targetPath = targetString + subpath
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.Using_0_subpath_1_with_target_2, core.IfElse(isImports, "imports", "exports"), key, targetPath)
		}
		finalPath := resolutionCandidateFromDirectoryPath(scope.PackageDirectory.AsDirectoryPath(), targetPath)
		if inputLink := r.tryLoadInputFileForPath(finalPath, subpath, scope.PackageDirectory.ResolveFile("package.json"), isImports); !inputLink.shouldContinueSearching() {
			inputLink.packageId = r.getPackageId(inputLink.path, scope)
			return inputLink
		}
		if result := r.loadFileNameFromPackageJSONField(extensions, finalPath, targetString); !result.shouldContinueSearching() {
			result.packageId = r.getPackageId(result.path, scope)
			return result
		}
		return continueSearching()

	case packagejson.JSONValueTypeObject:
		if r.tracer != nil {
			r.tracer.write(diagnostics.Entering_conditional_exports)
		}
		for condition := range target.AsObject().Keys() {
			if r.conditionMatches(condition) {
				if r.tracer != nil {
					r.tracer.write(diagnostics.Matched_0_condition_1, core.IfElse(isImports, "imports", "exports"), condition)
				}
				subTarget, _ := target.AsObject().Get(condition)
				if result := r.loadModuleFromTargetExportOrImport(extensions, moduleName, scope, isImports, subTarget, subpath, isPattern, key); !result.shouldContinueSearching() {
					if result.isResolved() && r.tracer != nil {
						r.tracer.write(diagnostics.Resolved_under_condition_0, condition)
					}
					if r.tracer != nil {
						r.tracer.write(diagnostics.Exiting_conditional_exports)
					}
					return result
				} else if r.tracer != nil {
					r.tracer.write(diagnostics.Failed_to_resolve_under_condition_0, condition)
				}
			} else {
				if r.tracer != nil {
					r.tracer.write(diagnostics.Saw_non_matching_condition_0, condition)
				}
			}
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.Exiting_conditional_exports)
		}
		return continueSearching()
	case packagejson.JSONValueTypeArray:
		if len(target.AsArray()) == 0 {
			if r.tracer != nil {
				r.tracer.write(diagnostics.X_package_json_scope_0_has_invalid_type_for_target_of_specifier_1, scope.PackageDirectory, moduleName)
			}
			return continueSearching()
		}
		for _, elem := range target.AsArray() {
			if result := r.loadModuleFromTargetExportOrImport(extensions, moduleName, scope, isImports, elem, subpath, isPattern, key); !result.shouldContinueSearching() {
				return result
			}
		}

	case packagejson.JSONValueTypeNull:
		if r.tracer != nil {
			r.tracer.write(diagnostics.X_package_json_scope_0_explicitly_maps_specifier_1_to_null, scope.PackageDirectory, moduleName)
		}
		return unresolved()
	}

	if r.tracer != nil {
		r.tracer.write(diagnostics.X_package_json_scope_0_has_invalid_type_for_target_of_specifier_1, scope.PackageDirectory, moduleName)
	}
	return continueSearching()
}

func (r *resolutionState) tryLoadInputFileForPath(finalCandidate resolutionCandidate, entry string, packagePath tspath.RootedFilePath, isImports bool) *resolved {
	if finalCandidate.directoryOnly {
		return continueSearching()
	}
	finalPath := finalCandidate.path
	finalFileName := tspath.RootedFilePathFromPath(finalPath)
	caseSensitivity := r.resolver.fs.CaseSensitivity()
	// Replace any references to outputs for files in the program with the input files to support package self-names used with outDir
	if !r.isConfigLookup &&
		(r.compilerOptions.DeclarationDir != "" || r.compilerOptions.OutDir != "") &&
		!finalFileName.ContainsLowercaseDirectorySequence("/node_modules/") &&
		(r.compilerOptions.ConfigFilePath == "" || caseSensitivity.ContainsFilePath(
			packagePath.Directory(),
			r.compilerOptions.ConfigFilePath,
		)) {

		// Note: this differs from Strada's tryLoadInputFileForPath in that it
		// does not attempt to perform "guesses", instead requring a clear root indicator.

		var rootDir tspath.RootedDirectoryPath
		if r.compilerOptions.RootDir != "" {
			// A `rootDir` compiler option strongly indicates the root location
			rootDir = r.compilerOptions.RootDir
		} else if r.compilerOptions.ConfigFilePath != "" {
			// When no explicit rootDir is set, treat the config file's directory as the project root, which establishes the common source directory, so no other locations need to be checked.
			rootDir = r.compilerOptions.ConfigFilePath.Directory()
		} else {
			diagnostic := ast.NewDiagnostic(
				nil,
				core.TextRange{},
				core.IfElse(
					isImports,
					diagnostics.The_project_root_is_ambiguous_but_is_required_to_resolve_import_map_entry_0_in_file_1_Supply_the_rootDir_compiler_option_to_disambiguate,
					diagnostics.The_project_root_is_ambiguous_but_is_required_to_resolve_export_map_entry_0_in_file_1_Supply_the_rootDir_compiler_option_to_disambiguate,
				),
				core.IfElse(entry == "", ".", entry), // replace empty string with `.` - the reverse of the operation done when entries are built - so main entrypoint errors don't look weird
				packagePath.AsString(),
			)
			r.diagnostics = append(r.diagnostics, diagnostic)
			return unresolved()
		}

		candidateDirectories := r.getOutputDirectories()
		for _, candidateDir := range candidateDirectories {
			if pathFragment, ok := caseSensitivity.RelativeFilePathFromDirectory(candidateDir, finalFileName); ok {
				// The matched export is looking up something in either the out declaration or js dir, now map the written path back into the source dir and source extension
				possibleInputBase := rootDir.ResolveRelativeFile(pathFragment)
				jsAndDtsExtensions := []string{tspath.ExtensionMjs, tspath.ExtensionCjs, tspath.ExtensionJs, tspath.ExtensionJson, tspath.ExtensionDmts, tspath.ExtensionDcts, tspath.ExtensionDts}
				for _, ext := range jsAndDtsExtensions {
					if possibleInputBase.ExtensionIs(ext) {
						inputExts := possibleInputBase.PossibleOriginalInputExtensions()
						for _, possibleExt := range inputExts {
							if !extensionIsOk(r.extensions, possibleExt) {
								continue
							}
							possibleInputWithInputExtension := possibleInputBase.ChangeExtension(possibleExt)
							if r.resolver.fs.FileExists(possibleInputWithInputExtension) {
								resolved := r.loadFileNameFromPackageJSONField(r.extensions, resolutionCandidateFromFileName(possibleInputWithInputExtension), "")
								if !resolved.shouldContinueSearching() {
									return resolved
								}
							}
						}
					}
				}
			}
		}
	}
	return continueSearching()
}

func (r *resolutionState) getOutputDirectories() []tspath.RootedDirectoryPath {
	var candidateDirectories []tspath.RootedDirectoryPath
	if r.compilerOptions.DeclarationDir != "" {
		candidateDirectories = append(candidateDirectories, r.compilerOptions.DeclarationDir)
	}
	if r.compilerOptions.OutDir != "" && r.compilerOptions.OutDir != r.compilerOptions.DeclarationDir {
		candidateDirectories = append(candidateDirectories, r.compilerOptions.OutDir)
	}
	return candidateDirectories
}

func (r *resolutionState) loadModuleFromNearestNodeModulesDirectory(typesScopeOnly bool) *resolved {
	mode := core.ResolutionModeCommonJS
	if r.esmMode || r.conditionMatches("import") {
		mode = core.ResolutionModeESM
	}
	// Do (up to) two passes through node_modules:
	//   1. For each ancestor node_modules directory, try to find:
	//      i.  TS/DTS files in the implementation package
	//      ii. DTS files in the @types package
	//   2. For each ancestor node_modules directory, try to find:
	//      i.  JS files in the implementation package
	priorityExtensions := r.extensions & (extensionsTypeScript | extensionsDeclaration)
	secondaryExtensions := r.extensions & ^(extensionsTypeScript | extensionsDeclaration)
	// (1)
	if priorityExtensions != 0 {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Searching_all_ancestor_node_modules_directories_for_preferred_extensions_Colon_0, priorityExtensions.String())
		}
		if result := r.loadModuleFromNearestNodeModulesDirectoryWorker(priorityExtensions, mode, typesScopeOnly); !result.shouldContinueSearching() {
			return result
		}
	}
	// (2)
	if secondaryExtensions != 0 && !typesScopeOnly {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Searching_all_ancestor_node_modules_directories_for_fallback_extensions_Colon_0, secondaryExtensions.String())
		}
		return r.loadModuleFromNearestNodeModulesDirectoryWorker(secondaryExtensions, mode, typesScopeOnly)
	}
	return continueSearching()
}

func (r *resolutionState) loadModuleFromNearestNodeModulesDirectoryWorker(ext extensions, mode core.ResolutionMode, typesScopeOnly bool) *resolved {
	result, _ := r.containingDirectory.ForEachAncestorDirectory(
		func(directory tspath.RootedDirectoryPath) (result *resolved, stop bool) {
			// !!! stop at global cache
			if directory.AsPath().BaseName() != "node_modules" {
				result := r.loadModuleFromImmediateNodeModulesDirectory(ext, directory, typesScopeOnly)
				return result, !result.shouldContinueSearching()
			}
			return continueSearching(), false
		},
	)
	return result
}

func (r *resolutionState) loadModuleFromImmediateNodeModulesDirectory(extensions extensions, directory tspath.RootedDirectoryPath, typesScopeOnly bool) *resolved {
	nodeModulesFolder := directory.ResolveDirectory("node_modules")
	if !r.resolver.fs.DirectoryExists(nodeModulesFolder) {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Directory_0_does_not_exist_skipping_all_lookups_in_it, nodeModulesFolder)
		}
		return continueSearching()
	}

	if !typesScopeOnly {
		if packageResult := r.loadModuleFromSpecificNodeModulesDirectory(extensions, r.name, nodeModulesFolder); !packageResult.shouldContinueSearching() {
			return packageResult
		}
	}

	if extensions&extensionsDeclaration != 0 {
		nodeModulesAtTypes := nodeModulesFolder.ResolveDirectory("@types")
		if !r.resolver.fs.DirectoryExists(nodeModulesAtTypes) {
			if r.tracer != nil {
				r.tracer.write(diagnostics.Directory_0_does_not_exist_skipping_all_lookups_in_it, nodeModulesAtTypes)
			}
			return continueSearching()
		}
		return r.loadModuleFromSpecificNodeModulesDirectory(extensionsDeclaration, r.mangleScopedPackageName(r.name), nodeModulesAtTypes)
	}

	return continueSearching()
}

func (r *resolutionState) loadModuleFromSpecificNodeModulesDirectory(ext extensions, moduleName string, nodeModulesDirectory tspath.RootedDirectoryPath) *resolved {
	// Strip any trailing directory separator so that imports like `pkg/` and `pkg`
	// produce identical `candidate` and `packageDirectory` strings. Otherwise the
	// `package.json` info cache (which is keyed by normalized path but stores the
	// caller's `PackageDirectory` verbatim) can hand back, under concurrent
	// inserts, an entry whose `PackageDirectory` doesn't match `candidate`,
	// causing `loadNodeModuleFromDirectoryWorker`'s `ComparePaths(candidate, ...)`
	// check to fail and skip loading the package's `main`/`types` entry.
	// https://github.com/microsoft/TypeScript/tsc/issues/3526
	candidate := resolutionCandidateFromDirectoryPath(nodeModulesDirectory, moduleName)
	candidateDirectory := candidate.AsDirectoryPath()
	packageName, rest := ParsePackageName(moduleName)
	var packageDirectory tspath.RootedDirectoryPath
	if packageName == "" {
		packageDirectory = candidateDirectory
	} else {
		packageDirectory = nodeModulesDirectory.ResolveDirectory(pathForDynamicResolution(nodeModulesDirectory, packageName, true))
	}

	if r.resolvePackageDirectoryOnly {
		if r.resolver.fs.DirectoryExists(packageDirectory) {
			return &resolved{path: tspath.RootedFilePathFromPath(packageDirectory.AsPath())}
		}
		return continueSearching()
	}

	var rootPackageInfo *packagejson.InfoCacheEntry
	// First look for a nested package.json, as in `node_modules/foo/bar/package.json`
	packageInfo := r.getPackageJsonInfo(r.packageDirectory(candidateDirectory))
	// But only if we're not respecting export maps (if we are, we might redirect around this location)
	if rest != "" && packageInfo.Exists() {
		if r.features&NodeResolutionFeaturesExports != 0 {
			rootPackageInfo = r.getPackageJsonInfo(r.packageDirectory(packageDirectory))
		}
		if !rootPackageInfo.Exists() || rootPackageInfo.Contents.Exports.Type == packagejson.JSONValueTypeNotPresent {
			if fromFile := r.loadModuleFromFile(ext, candidate); !fromFile.shouldContinueSearching() {
				return fromFile
			}

			if fromDirectory := r.loadNodeModuleFromDirectoryWorker(ext, candidateDirectory, packageInfo); !fromDirectory.shouldContinueSearching() {
				fromDirectory.packageId = r.getPackageId(fromDirectory.path, packageInfo)
				return fromDirectory
			}
		}
	}

	loader := func(extensions extensions, candidate resolutionCandidate) *resolved {
		if rest != "" || !r.esmMode {
			if fromFile := r.loadModuleFromFile(extensions, candidate); !fromFile.shouldContinueSearching() {
				fromFile.packageId = r.getPackageId(fromFile.path, packageInfo)
				return fromFile
			}
		}
		if fromDirectory := r.loadNodeModuleFromDirectoryWorker(extensions, candidate.AsDirectoryPath(), packageInfo); !fromDirectory.shouldContinueSearching() {
			fromDirectory.packageId = r.getPackageId(fromDirectory.path, packageInfo)
			return fromDirectory
		}
		if rest == "" && packageInfo.Exists() &&
			(packageInfo.Contents.Exports.Type == packagejson.JSONValueTypeNotPresent || packageInfo.Contents.Exports.Type == packagejson.JSONValueTypeNull) &&
			r.esmMode {
			// EsmMode disables index lookup in `loadNodeModuleFromDirectoryWorker` generally, however non-relative package resolutions still assume
			// a default `index.js` entrypoint if no `main` or `exports` are present
			indexCandidate := resolutionCandidateFromDirectoryPath(candidate.AsDirectoryPath(), "index.js")
			if indexResult := r.loadModuleFromFile(extensions, indexCandidate); !indexResult.shouldContinueSearching() {
				indexResult.packageId = r.getPackageId(indexResult.path, packageInfo)
				return indexResult
			}
		}
		return continueSearching()
	}

	if rest != "" {
		packageInfo = rootPackageInfo
		if packageInfo == nil {
			// Previous `packageInfo` may have been from a nested package.json; ensure we have the one from the package root now.
			packageInfo = r.getPackageJsonInfo(r.packageDirectory(packageDirectory))
		}
	}
	if packageInfo != nil {
		r.resolvedPackageDirectory = true
		if r.features&NodeResolutionFeaturesExports != 0 &&
			packageInfo.Exists() &&
			!packageInfo.Contents.Exports.IsFalsy() {
			// package exports are higher priority than file/directory/typesVersions lookups and (and, if there's exports present*, blocks them)
			// *Well, weirdly enough a top-level `"exports": null` does NOT block fallback resolution.
			// https://github.com/microsoft/TypeScript/pull/49327
			return r.loadModuleFromExports(packageInfo, ext, tspath.CombinePaths(".", rest))
		}
		if rest != "" && packageInfo.Exists() {
			versionPaths := packageInfo.Contents.GetVersionPaths(r.getTraceFunc())
			if versionPaths.Exists() {
				if r.tracer != nil {
					r.tracer.write(diagnostics.X_package_json_has_a_typesVersions_entry_0_that_matches_compiler_version_1_looking_for_a_pattern_to_match_module_name_2, versionPaths.Version, core.Version(), rest)
				}
				pathPatterns := TryParsePatterns(versionPaths.GetPaths())
				if fromPaths := r.tryLoadModuleUsingPaths(ext, rest, packageDirectory, versionPaths.GetPaths(), pathPatterns, loader); !fromPaths.shouldContinueSearching() {
					return fromPaths
				}
			}
		}
	}
	return loader(ext, candidate)
}

func (r *resolutionState) createResolvedModuleHandlingSymlink(resolved *resolved) *ResolvedModule {
	isExternalLibraryImport := resolved != nil && resolved.path.ContainsLowercaseDirectorySequence("/node_modules/")
	if isExternalLibraryImport && resolved.originalPath == "" && r.shouldResolveSymlink(resolved.path) {
		originalPath, resolvedFileName := r.getOriginalAndResolvedFileName(resolved.path)
		if originalPath != "" {
			resolved.path = resolvedFileName
			resolved.originalPath = originalPath
		}
	}
	return r.createResolvedModule(resolved, isExternalLibraryImport)
}

// shouldResolveSymlink reports whether a module resolved at fileName is loaded under its realpath.
func (r *resolutionState) shouldResolveSymlink(fileName tspath.RootedFilePath) bool {
	return r.compilerOptions.PreserveSymlinks != core.TSTrue &&
		fileName.ContainsLowercaseDirectorySequence("/node_modules/") &&
		!tspath.IsExternalModuleNameRelative(r.name)
}

func (r *resolutionState) createResolvedModule(resolved *resolved, isExternalLibraryImport bool) *ResolvedModule {
	var resolvedModule ResolvedModule
	resolvedModule.ResolutionDiagnostics = r.diagnostics

	if resolved != nil {
		if resolved.isResolved() {
			resolvedModule.ResolvedFileName = resolved.path
			resolvedModule.ResolvedPath = r.resolver.fs.CaseSensitivity().PathKey(tspath.RootedPath(resolved.path))
			if resolved.originalPath != "" {
				resolvedModule.OriginalPath = resolved.originalPath
			}
		}
		resolvedModule.IsExternalLibraryImport = isExternalLibraryImport
		resolvedModule.ResolvedUsingTsExtension = resolved.resolvedUsingTsExtension
		resolvedModule.ResolvedUsingExtraExtensions = resolved.resolvedUsingExtraExtensions
		resolvedModule.Extension = resolved.extension
		resolvedModule.PackageId = resolved.packageId
	}
	return &resolvedModule
}

func (r *resolutionState) createResolvedTypeReferenceDirective(resolved *resolved, primary bool) *ResolvedTypeReferenceDirective {
	var resolvedTypeReferenceDirective ResolvedTypeReferenceDirective
	resolvedTypeReferenceDirective.ResolutionDiagnostics = r.diagnostics

	if resolved.isResolved() {
		if !tspath.ExtensionIsTs(resolved.extension) {
			panic("expected a TypeScript file extension")
		}
		resolvedTypeReferenceDirective.ResolvedFileName = resolved.path
		resolvedTypeReferenceDirective.Primary = primary
		resolvedTypeReferenceDirective.PackageId = resolved.packageId
		resolvedTypeReferenceDirective.IsExternalLibraryImport = resolved.path.ContainsLowercaseDirectorySequence("/node_modules/")

		if r.compilerOptions.PreserveSymlinks != core.TSTrue {
			originalPath, resolvedFileName := r.getOriginalAndResolvedFileName(resolved.path)
			if originalPath != "" {
				resolvedTypeReferenceDirective.ResolvedFileName = resolvedFileName
				resolvedTypeReferenceDirective.OriginalPath = originalPath
			}
		}
		resolvedTypeReferenceDirective.ResolvedPath = r.resolver.fs.CaseSensitivity().PathKey(tspath.RootedPath(resolvedTypeReferenceDirective.ResolvedFileName))
	}
	return &resolvedTypeReferenceDirective
}

func (r *resolutionState) getOriginalAndResolvedFileName(fileName tspath.RootedFilePath) (tspath.RootedFilePath, tspath.RootedFilePath) {
	resolvedFileName := r.realPath(fileName)
	caseSensitivity := r.resolver.fs.CaseSensitivity()
	if caseSensitivity.CompareFilePaths(fileName, resolvedFileName) == 0 {
		// If the fileName and realpath are differing only in casing, prefer fileName
		// so that we can issue correct errors for casing under forceConsistentCasingInFileNames
		return "", fileName
	}
	return fileName, resolvedFileName
}

func (r *resolutionState) tryLoadModuleUsingOptionalResolutionSettings() *resolved {
	if resolved := r.tryLoadModuleUsingPathsIfEligible(); !resolved.shouldContinueSearching() {
		return resolved
	}

	if !tspath.IsExternalModuleNameRelative(r.name) {
		// No more tryLoadModuleUsingBaseUrl.
		return continueSearching()
	} else {
		return r.tryLoadModuleUsingRootDirs()
	}
}

func (r *resolutionState) getParsedPatternsForPaths() *ParsedPatterns {
	return r.resolver.getParsedPatternsForPaths(r.compilerOptions)
}

func (r *resolutionState) tryLoadModuleUsingPathsIfEligible() *resolved {
	if r.compilerOptions.Paths.Size() > 0 && !tspath.PathIsRelative(r.name) {
		if r.tracer != nil {
			r.tracer.write(diagnostics.X_paths_option_is_specified_looking_for_a_pattern_to_match_module_name_0, r.name)
		}
	} else {
		return continueSearching()
	}
	baseDirectory := r.compilerOptions.GetPathsBasePath(r.resolver.baseDirectory)
	pathPatterns := r.getParsedPatternsForPaths()
	return r.tryLoadModuleUsingPaths(
		r.extensions,
		r.name,
		baseDirectory,
		r.compilerOptions.Paths,
		pathPatterns,
		func(extensions extensions, candidate resolutionCandidate) *resolved {
			return r.nodeLoadModuleByRelativeName(extensions, candidate, true /*considerPackageJson*/)
		},
	)
}

func (r *resolutionState) tryLoadModuleUsingPaths(extensions extensions, moduleName string, containingDirectory tspath.RootedDirectoryPath, paths *collections.OrderedMap[string, []string], pathPatterns *ParsedPatterns, loader resolutionKindSpecificLoader) *resolved {
	if matchedPattern := MatchPatternOrExact(pathPatterns, moduleName); matchedPattern.IsValid() {
		matchedStar := matchedPattern.MatchedText(moduleName)
		if r.tracer != nil {
			r.tracer.write(diagnostics.Module_name_0_matched_pattern_1, moduleName, matchedPattern.Text)
		}
		for _, subst := range paths.GetOrZero(matchedPattern.Text) {
			path := strings.Replace(subst, "*", matchedStar, 1)
			candidate := resolutionCandidateFromDirectoryPath(containingDirectory, path)
			if r.tracer != nil {
				r.tracer.write(diagnostics.Trying_substitution_0_candidate_module_location_Colon_1, subst, path)
			}
			// A path mapping may have an extension
			extensionFromSubst := tspath.TryGetExtensionFromPath(subst)
			if extensionFromSubst != "" {
				if path, ok := r.tryFile(candidate, extensionFromSubst); ok {
					return &resolved{
						path:      path,
						extension: extensionFromSubst,
					}
				}
			}
			// When the substitution path has an explicit extension, the extension came from the
			// paths config, not the module specifier. Suppress resolvedUsingTsExtension in that case.
			saveCandidateEndingIsFromConfig := r.candidateEndingIsFromConfig
			if extensionFromSubst != "" {
				r.candidateEndingIsFromConfig = true
			}
			resolved := loader(extensions, candidate)
			r.candidateEndingIsFromConfig = saveCandidateEndingIsFromConfig
			if !resolved.shouldContinueSearching() {
				return resolved
			}
		}
	}
	return continueSearching()
}

func (r *resolutionState) tryLoadModuleUsingRootDirs() *resolved {
	rootDirs := r.compilerOptions.GetEffectiveRootDirs()
	if len(rootDirs) == 0 {
		return continueSearching()
	}

	if r.tracer != nil {
		r.tracer.write(diagnostics.X_rootDirs_option_is_set_using_it_to_resolve_relative_module_name_0, r.name)
	}

	candidate := resolutionCandidateFromDirectoryPath(r.containingDirectory, r.name)

	var matchedRootDir tspath.RootedDirectoryPath
	for _, rootDir := range rootDirs {
		isLongestMatchingPrefix := candidate.HasDirectoryPrefix(rootDir) &&
			(matchedRootDir == "" || len(matchedRootDir) < len(rootDir))

		if r.tracer != nil {
			r.tracer.write(diagnostics.Checking_if_0_is_the_longest_matching_prefix_for_1_2, tspath.EnsureTrailingDirectorySeparator(rootDir.AsString()), candidate, isLongestMatchingPrefix)
		}

		if isLongestMatchingPrefix {
			matchedRootDir = rootDir
		}
	}

	if matchedRootDir != "" {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Longest_matching_prefix_for_0_is_1, candidate, tspath.EnsureTrailingDirectorySeparator(matchedRootDir.AsString()))
		}
		suffix := candidate.RelativeToDirectory(matchedRootDir)

		// first - try to load from a initial location
		if r.tracer != nil {
			r.tracer.write(diagnostics.Loading_0_from_the_root_dir_1_candidate_location_2, suffix.AsString(), tspath.EnsureTrailingDirectorySeparator(matchedRootDir.AsString()), candidate)
		}
		loader := func(extensions extensions, candidate resolutionCandidate) *resolved {
			return r.nodeLoadModuleByRelativeName(extensions, candidate, true /*considerPackageJson*/)
		}
		if resolvedFileName := loader(r.extensions, candidate); !resolvedFileName.shouldContinueSearching() {
			return resolvedFileName
		}

		if r.tracer != nil {
			r.tracer.write(diagnostics.Trying_other_entries_in_rootDirs)
		}
		// then try to resolve using remaining entries in rootDirs
		for _, rootDir := range rootDirs {
			if rootDir == matchedRootDir {
				// skip the initially matched entry
				continue
			}
			logicalSuffix := suffix.AsString()
			directoryOnly := suffix == "" || suffix.HasTrailingDirectorySeparator()
			var candidate resolutionCandidate
			if tspath.IsEncodedDynamicFileName(rootDir.AsString()) {
				if tspath.IsEncodedDynamicFileName(matchedRootDir.AsString()) {
					logicalSuffix = tspath.DecodeDynamicURIPath(logicalSuffix)
				}
				candidate = resolutionCandidateFromDynamicLogicalPath(rootDir, logicalSuffix)
			} else if tspath.IsEncodedDynamicFileName(matchedRootDir.AsString()) {
				var ok bool
				logicalSuffix, ok = tspath.DecodeDynamicURIPathForDisk(logicalSuffix)
				if !ok {
					continue
				}
				candidate = resolutionCandidateFromDiskLogicalPath(rootDir, logicalSuffix, directoryOnly)
			} else {
				candidate = resolutionCandidateFromRelativePath(rootDir, suffix)
			}
			if r.tracer != nil {
				r.tracer.write(diagnostics.Loading_0_from_the_root_dir_1_candidate_location_2, suffix.AsString(), rootDir.AsString(), candidate)
			}
			if resolvedFileName := loader(r.extensions, candidate); !resolvedFileName.shouldContinueSearching() {
				return resolvedFileName
			}
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.Module_resolution_using_rootDirs_has_failed)
		}
	}
	return continueSearching()
}

func (r *resolutionState) nodeLoadModuleByRelativeName(extensions extensions, candidate resolutionCandidate, considerPackageJson bool) *resolved {
	if r.tracer != nil {
		r.tracer.write(diagnostics.Loading_module_as_file_Slash_folder_candidate_module_location_0_target_file_types_Colon_1, candidate, extensions.String())
	}
	if !candidate.HasTrailingDirectorySeparator() {
		parentOfCandidate := candidate.Directory()
		if !r.resolver.fs.DirectoryExists(parentOfCandidate) {
			if r.tracer != nil {
				r.tracer.write(diagnostics.Directory_0_does_not_exist_skipping_all_lookups_in_it, parentOfCandidate)
			}
			return continueSearching()
		}
		resolvedFromFile := r.loadModuleFromFile(extensions, candidate)
		if resolvedFromFile != nil {
			if considerPackageJson {
				if packageDirectory := NodeModulePackageRootForFile(resolvedFromFile.path); packageDirectory != "" {
					resolvedFromFile.packageId = r.getPackageId(resolvedFromFile.path, r.getPackageJsonInfo(r.packageDirectory(packageDirectory)))
				}
			}
			return resolvedFromFile
		}
	}
	if !r.resolver.fs.DirectoryExists(candidate.AsDirectoryPath()) {
		if r.tracer != nil {
			r.tracer.write(diagnostics.Directory_0_does_not_exist_skipping_all_lookups_in_it, candidate)
		}
		return continueSearching()
	}
	// esm mode relative imports shouldn't do any directory lookups (either inside `package.json`
	// files or implicit `index.js`es). This is a notable departure from cjs norms, where `./foo/pkg`
	// could have been redirected by `./foo/pkg/package.json` to an arbitrary location!
	if !r.esmMode {
		return r.loadNodeModuleFromDirectory(extensions, candidate, considerPackageJson)
	}
	return continueSearching()
}

func (r *resolutionState) loadModuleFromFile(extensions extensions, candidate resolutionCandidate) *resolved {
	// ./foo.js -> ./foo.ts
	resolvedByReplacingExtension := r.loadModuleFromFileNoImplicitExtensions(extensions, candidate)
	if resolvedByReplacingExtension != nil {
		return resolvedByReplacingExtension
	}

	// ./foo -> ./foo.ts
	if !r.esmMode {
		return r.tryAddingExtensions(tspath.RootedFilePathFromPath(candidate.path).AsStem(), candidate.Directory(), extensions, "")
	}

	return continueSearching()
}

func (r *resolutionState) loadModuleFromFileNoImplicitExtensions(extensions extensions, candidate resolutionCandidate) *resolved {
	base := candidate.path.BaseName()
	if !strings.Contains(base, ".") {
		return continueSearching() // extensionless import, no lookups performed, since we don't support extensionless files
	}
	if r.extensions&extensionsTypeScript != 0 && len(r.resolver.allContentMapperExtensions) > 0 {
		extensionless, extension := candidate.SplitExtension(r.resolver.allContentMapperExtensions)
		if !slices.Contains(r.contentMapperExtensions, extension) && slices.Contains(r.resolver.allContentMapperExtensions, extension) {
			// Only a referenced project registers this extension, so only its exact mapped sources resolve.
			// Other files resolve as if the extension were not registered.
			if resolved := r.tryMappedProjectReferenceSource(extensionless, extension); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
	}
	extensionless, extension := candidate.SplitExtension(r.contentMapperExtensions)
	if r.tracer != nil {
		r.tracer.write(diagnostics.File_name_0_has_a_1_extension_stripping_it, candidate, extension)
	}
	return r.tryAddingExtensions(extensionless, candidate.Directory(), extensions, extension)
}

func (r *resolutionState) tryAddingExtensions(extensionless tspath.FileNameStem, directory tspath.RootedDirectoryPath, extensions extensions, originalExtension string) *resolved {
	if directory != "" && !r.resolver.fs.DirectoryExists(directory) {
		return continueSearching()
	}

	switch originalExtension {
	case tspath.ExtensionMjs, tspath.ExtensionMts, tspath.ExtensionDmts:
		if extensions&extensionsTypeScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionMts, extensionless, originalExtension == tspath.ExtensionMts || originalExtension == tspath.ExtensionDmts); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsDeclaration != 0 {
			if resolved := r.tryExtension(tspath.ExtensionDmts, extensionless, originalExtension == tspath.ExtensionMts || originalExtension == tspath.ExtensionDmts); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsJavaScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionMjs, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		return continueSearching()
	case tspath.ExtensionCjs, tspath.ExtensionCts, tspath.ExtensionDcts:
		if extensions&extensionsTypeScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionCts, extensionless, originalExtension == tspath.ExtensionCts || originalExtension == tspath.ExtensionDcts); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsDeclaration != 0 {
			if resolved := r.tryExtension(tspath.ExtensionDcts, extensionless, originalExtension == tspath.ExtensionCts || originalExtension == tspath.ExtensionDcts); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsJavaScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionCjs, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		return continueSearching()
	case tspath.ExtensionJson:
		if extensions&extensionsDeclaration != 0 {
			if resolved := r.tryExtension(".d.json.ts", extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsJson != 0 {
			if resolved := r.tryExtension(tspath.ExtensionJson, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		return continueSearching()
	case tspath.ExtensionTsx, tspath.ExtensionJsx:
		// basically idendical to the ts/js case below, but prefers matching tsx and jsx files exactly before falling back to the ts or js file path
		// (historically, we disallow having both a a.ts and a.tsx file in the same compilation, since their outputs clash)
		// TODO: We should probably error if `"./a.tsx"` resolved to `"./a.ts"`, right?
		if extensions&extensionsTypeScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionTsx, extensionless, originalExtension == tspath.ExtensionTsx); !resolved.shouldContinueSearching() {
				return resolved
			}
			if resolved := r.tryExtension(tspath.ExtensionTs, extensionless, originalExtension == tspath.ExtensionTsx); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsDeclaration != 0 {
			if resolved := r.tryExtension(tspath.ExtensionDts, extensionless, originalExtension == tspath.ExtensionTsx); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsJavaScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionJsx, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
			if resolved := r.tryExtension(tspath.ExtensionJs, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		return continueSearching()
	case tspath.ExtensionTs, tspath.ExtensionDts, tspath.ExtensionJs, "":
		if extensions&extensionsTypeScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionTs, extensionless, originalExtension == tspath.ExtensionTs || originalExtension == tspath.ExtensionDts); !resolved.shouldContinueSearching() {
				return resolved
			}
			if resolved := r.tryExtension(tspath.ExtensionTsx, extensionless, originalExtension == tspath.ExtensionTs || originalExtension == tspath.ExtensionDts); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsDeclaration != 0 {
			if resolved := r.tryExtension(tspath.ExtensionDts, extensionless, originalExtension == tspath.ExtensionTs || originalExtension == tspath.ExtensionDts); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if extensions&extensionsJavaScript != 0 {
			if resolved := r.tryExtension(tspath.ExtensionJs, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
			if resolved := r.tryExtension(tspath.ExtensionJsx, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		if r.isConfigLookup {
			if resolved := r.tryExtension(tspath.ExtensionJson, extensionless, false); !resolved.shouldContinueSearching() {
				return resolved
			}
		}
		return continueSearching()
	default:
		isExtraExtension := r.extensions&extensionsTypeScript != 0 && slices.Contains(r.contentMapperExtensions, originalExtension)
		if isExtraExtension {
			// A fully specified import of an extraExtension resolves directly to the file.
			if resolved := r.tryExtension(originalExtension, extensionless, false); !resolved.shouldContinueSearching() {
				resolved.resolvedUsingExtraExtensions = true
				return resolved
			}
		}
		fileName := extensionless.AppendSuffix(originalExtension)
		if extensions&extensionsDeclaration != 0 && !fileName.IsDeclarationFile() {
			// Overlapping registrations can emit declaration names using different extensions.
			for extension := originalExtension; extension != ""; extension = tspath.GetLongestExtensionFromPath(extension[1:], r.contentMapperExtensions, tspath.CaseSensitive) {
				if resolved := r.tryExtension(".d"+extension+".ts", fileName.RemoveExtension(extension), false); !resolved.shouldContinueSearching() {
					return resolved
				}
			}
		}
		return continueSearching()
	}
}

func (r *resolutionState) tryExtension(extension string, extensionless tspath.FileNameStem, resolvedUsingTsExtension bool) *resolved {
	fileName := resolutionCandidateFromFileName(extensionless.AppendSuffix(extension))
	if path, ok := r.tryFile(fileName, extension); ok {
		return &resolved{
			path:                     path,
			extension:                extension,
			resolvedUsingTsExtension: !r.candidateEndingIsFromConfig && resolvedUsingTsExtension,
		}
	}
	return continueSearching()
}

func (r *resolutionState) tryFile(fileName resolutionCandidate, extension string) (tspath.RootedFilePath, bool) {
	if fileName.directoryOnly {
		return "", false
	}
	isExtraExtension := slices.Contains(r.resolver.allContentMapperExtensions, extension)
	if !isExtraExtension {
		extension = tspath.RootedFilePathFromPath(fileName.path).Extension()
	}
	if len(r.compilerOptions.ModuleSuffixes) == 0 {
		candidate := tspath.RootedFilePathFromPath(fileName.path)
		if r.tryFileLookup(candidate) {
			return candidate, true
		}
		return "", false
	}

	fileNameNoExtension := fileName.RemoveExtension(extension)
	for _, suffix := range r.compilerOptions.ModuleSuffixes {
		path := fileNameNoExtension.AppendSuffix(suffix + extension)
		if r.tryFileLookup(path) {
			return path, true
		}
	}
	return "", false
}

func (r *resolutionState) tryFileLookup(fileName tspath.RootedFilePath) bool {
	if r.resolver.fs.FileExists(fileName) {
		if unclaimed := r.unclaimedContentMapperFile(fileName); unclaimed != "" {
			if r.contentMapperFileMatcher.HasRegisteredExtension(unclaimed) {
				if r.tracer != nil {
					r.tracer.write(diagnostics.File_0_has_a_registered_content_mapper_extension_but_does_not_match_any_content_mapper_s_include, unclaimed)
				}
				if r.unclaimedCandidate == "" {
					r.unclaimedCandidate = unclaimed
				}
			}
			return false
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.File_0_exists_use_it_as_a_name_resolution_result, fileName)
		}
		return true
	} else if r.tracer != nil {
		r.tracer.write(diagnostics.File_0_does_not_exist, fileName)
	}
	return false
}

// tryMappedProjectReferenceSource is like tryExtension, but only accepts referenced projects' mapped
// sources, so files claimed by the root project are left to the root project's extension split.
func (r *resolutionState) tryMappedProjectReferenceSource(extensionless tspath.FileNameStem, extension string) *resolved {
	suffixes := r.compilerOptions.ModuleSuffixes
	if len(suffixes) == 0 {
		suffixes = []string{""}
	}
	for _, suffix := range suffixes {
		path := extensionless.AppendSuffix(suffix + extension)
		if !r.resolver.fs.FileExists(path) {
			if r.tracer != nil {
				r.tracer.write(diagnostics.File_0_does_not_exist, path)
			}
			continue
		}
		if !r.isMappedProjectReferenceSource(r.loadedPath(path)) {
			continue
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.File_0_exists_use_it_as_a_name_resolution_result, path)
		}
		return &resolved{path: path, extension: extension, resolvedUsingExtraExtensions: true}
	}
	return continueSearching()
}

// unclaimedContentMapperFile returns the path the existing file would be loaded under if it has a
// content mapper extension but neither the importing project's mappers nor a referenced project's
// mapped sources claim it.
func (r *resolutionState) unclaimedContentMapperFile(fileName tspath.RootedFilePath) tspath.RootedFilePath {
	matcher := r.contentMapperFileMatcher
	if fileName.LongestExtension(r.resolver.allContentMapperExtensions, tspath.CaseSensitive) == "" {
		return ""
	}
	fileName = r.loadedPath(fileName)
	if matcher == nil && fileName.LongestExtension(r.contentMapperExtensions, tspath.CaseSensitive) != "" ||
		matcher.GetMapperForFileName(fileName) != nil ||
		r.isMappedProjectReferenceSource(fileName) {
		return ""
	}
	return fileName
}

// loadedPath returns the path a file is loaded under, which is the realpath when resolution
// resolves symlinks. Includes and referenced sources match this path.
func (r *resolutionState) loadedPath(fileName tspath.RootedFilePath) tspath.RootedFilePath {
	if r.shouldResolveSymlink(fileName) {
		return r.realPath(fileName)
	}
	return fileName
}

func (r *resolutionState) isMappedProjectReferenceSource(loadedPath tspath.RootedFilePath) bool {
	return r.resolver.contentMappers.ProjectReferenceSources.Has(r.resolver.fs.CaseSensitivity().PathKey(loadedPath.AsPath()))
}

func (r *resolutionState) loadNodeModuleFromDirectory(extensions extensions, candidate resolutionCandidate, considerPackageJson bool) *resolved {
	candidateDirectory := candidate.AsDirectoryPath()
	var packageInfo *packagejson.InfoCacheEntry
	if considerPackageJson {
		packageInfo = r.getPackageJsonInfo(r.packageDirectory(candidateDirectory))
	}

	return r.loadNodeModuleFromDirectoryWorker(extensions, candidateDirectory, packageInfo)
}

func (r *resolutionState) loadNodeModuleFromDirectoryWorker(ext extensions, candidate tspath.RootedDirectoryPath, packageInfo *packagejson.InfoCacheEntry) *resolved {
	var (
		packageFile  resolutionCandidate
		versionPaths packagejson.VersionPaths
	)
	if packageInfo.Exists() {
		versionPaths = packageInfo.Contents.GetVersionPaths(r.getTraceFunc())
		caseSensitivity := r.resolver.fs.CaseSensitivity()
		if caseSensitivity.ComparePaths(candidate.AsPath(), packageInfo.PackageDirectory.AsDirectoryPath().AsPath()) == 0 {
			if file, ok := r.getPackageFile(ext, packageInfo); ok {
				packageFile = file
			}
		}
	}

	loader := func(extensions extensions, candidate resolutionCandidate) *resolved {
		if fromFile := r.loadFileNameFromPackageJSONField(extensions, candidate, packageFile.AsString()); !fromFile.shouldContinueSearching() {
			return fromFile
		}

		// Even if `extensions == extensionsDeclaration`, we can still look up a .ts file as a result of package.json "types"
		// !!! should we not set this before the filename lookup above?
		expandedExtensions := extensions
		if extensions == extensionsDeclaration {
			expandedExtensions = extensionsTypeScript | extensionsDeclaration
		}

		// Disable `esmMode` for the resolution of the package path for CJS-mode packages (so the `main` field can omit extensions)
		saveESMMode := r.esmMode
		saveCandidateEndingIsFromConfig := r.candidateEndingIsFromConfig
		r.candidateEndingIsFromConfig = true
		if packageInfo.Exists() && packageInfo.Contents.Type.Value != "module" {
			r.esmMode = false
		}
		result := r.nodeLoadModuleByRelativeName(expandedExtensions, candidate, false /*considerPackageJson*/)
		r.esmMode = saveESMMode
		r.candidateEndingIsFromConfig = saveCandidateEndingIsFromConfig
		return result
	}

	var indexPath resolutionCandidate
	if r.isConfigLookup {
		indexPath = resolutionCandidateFromFileName(candidate.ResolveFile("tsconfig"))
	} else {
		indexPath = resolutionCandidateFromFileName(candidate.ResolveFile("index"))
	}

	if versionPaths.Exists() && (packageFile.path == "" || tspath.CaseInsensitive.ContainsPath(candidate, packageFile.path)) {
		modulePath := indexPath.path
		if packageFile.path != "" {
			modulePath = packageFile.path
		}
		relativeModulePath, ok := tspath.CaseInsensitive.RelativePathFromDirectory(candidate, tspath.RootedFilePathFromPath(modulePath))
		if !ok {
			panic("package module path must have the same root as its candidate directory")
		}
		moduleName := relativeModulePath.AsString()
		if tspath.IsEncodedDynamicFileName(candidate.AsString()) {
			moduleName = tspath.DecodeDynamicURIPath(moduleName)
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.X_package_json_has_a_typesVersions_entry_0_that_matches_compiler_version_1_looking_for_a_pattern_to_match_module_name_2, versionPaths.Version, core.Version(), moduleName)
		}
		pathPatterns := TryParsePatterns(versionPaths.GetPaths())
		if result := r.tryLoadModuleUsingPaths(ext, moduleName, candidate, versionPaths.GetPaths(), pathPatterns, loader); !result.shouldContinueSearching() {
			if result.packageId.Name != "" {
				// !!! are these asserts really necessary?
				panic("expected packageId to be empty")
			}
			return result
		}
	}

	if packageFile.path != "" {
		if packageFileResult := loader(ext, packageFile); !packageFileResult.shouldContinueSearching() {
			if packageFileResult.packageId.Name != "" {
				// !!! are these asserts really necessary?
				panic("expected packageId to be empty")
			}
			return packageFileResult
		}
	}

	// ESM mode resolutions don't do package 'index' lookups
	if !r.esmMode {
		if !r.resolver.fs.DirectoryExists(candidate) {
			return continueSearching()
		}
		return r.loadModuleFromFile(ext, indexPath)
	}
	return continueSearching()
}

// This function is only ever called with paths written in package.json files - never
// module specifiers written in source files - and so it always allows the
// candidate to end with a TS extension (but will also try substituting a JS extension for a TS extension).
func (r *resolutionState) loadFileNameFromPackageJSONField(extensions extensions, candidate resolutionCandidate, packageJSONValue string) *resolved {
	if candidate.directoryOnly {
		return continueSearching()
	}
	fileName := tspath.RootedFilePathFromPath(candidate.path)
	if extensions&extensionsTypeScript != 0 && fileName.HasImplementationTSFileExtension() || extensions&extensionsDeclaration != 0 && fileName.IsDeclarationFile() {
		if path, ok := r.tryFile(candidate, fileName.Extension()); ok {
			extension := path.TryExtractTSExtension()
			// resolvedUsingTsExtension should be true when the pattern ends with * and the
			// candidate file ends in a TS extension. This means the * matched a TS extension
			// from the module specifier. For example:
			// - import "pkg/foo.ts" with pattern "./*" -> true
			// - import "pkg/foo.ts.omg" with pattern "./*.omg" -> true (star matched .ts)
			// - import "pkg/foo" with pattern "./*.ts" -> false (extension in pattern, not specifier)
			resolvedUsingTsExtension := strings.HasSuffix(packageJSONValue, "*") && extension != ""
			return &resolved{
				path:                     path,
				extension:                extension,
				resolvedUsingTsExtension: resolvedUsingTsExtension,
			}
		}
		return continueSearching()
	}

	if r.isConfigLookup && extensions&extensionsJson != 0 && fileName.ExtensionIs(tspath.ExtensionJson) {
		if path, ok := r.tryFile(candidate, tspath.ExtensionJson); ok {
			return &resolved{
				path:      path,
				extension: tspath.ExtensionJson,
			}
		}
	}

	return r.loadModuleFromFileNoImplicitExtensions(extensions, candidate)
}

func (r *resolutionState) getPackageFile(extensions extensions, packageInfo *packagejson.InfoCacheEntry) (resolutionCandidate, bool) {
	if !packageInfo.Exists() {
		return resolutionCandidate{}, false
	}
	if r.isConfigLookup {
		return r.getPackageJSONPathField("tsconfig", &packageInfo.Contents.TSConfig, packageInfo.PackageDirectory.AsDirectoryPath())
	}
	if extensions&extensionsDeclaration != 0 {
		if packageFile, ok := r.getPackageJSONPathField("typings", &packageInfo.Contents.Typings, packageInfo.PackageDirectory.AsDirectoryPath()); ok {
			return packageFile, ok
		}
		if packageFile, ok := r.getPackageJSONPathField("types", &packageInfo.Contents.Types, packageInfo.PackageDirectory.AsDirectoryPath()); ok {
			return packageFile, ok
		}
	}
	if extensions&(extensionsImplementationFiles|extensionsDeclaration) != 0 {
		return r.getPackageJSONPathField("main", &packageInfo.Contents.Main, packageInfo.PackageDirectory.AsDirectoryPath())
	}
	return resolutionCandidate{}, false
}

func (r *resolutionState) getPackageJsonInfo(packageDirectory packagejson.PackageDirectory) *packagejson.InfoCacheEntry {
	if existing := r.resolver.packageJsonInfoCache.Get(packageDirectory); existing != nil {
		if existing.Contents != nil {
			if r.tracer != nil {
				r.tracer.write(diagnostics.File_0_exists_according_to_earlier_cached_lookups, packageDirectory.ResolveFile("package.json"))
			}
			return existing.WithPackageDirectory(packageDirectory)
		} else {
			if existing.DirectoryExists && r.tracer != nil {
				r.tracer.write(diagnostics.File_0_does_not_exist_according_to_earlier_cached_lookups, packageDirectory.ResolveFile("package.json"))
			}
			return nil
		}
	}

	packageJsonFileName := packageDirectory.ResolveFile("package.json")
	directoryExists := r.resolver.fs.DirectoryExists(packageDirectory.AsDirectoryPath())
	if directoryExists && r.resolver.fs.FileExists(packageJsonFileName) {
		// Ignore error
		contents, _ := r.resolver.fs.ReadFile(packageJsonFileName)
		packageJsonContent, err := packagejson.Parse([]byte(contents))
		if r.tracer != nil {
			r.tracer.write(diagnostics.Found_package_json_at_0, packageJsonFileName)
		}
		result := &packagejson.InfoCacheEntry{
			PackageDirectory: packageDirectory,
			DirectoryExists:  true,
			Contents: &packagejson.PackageJson{
				Fields:    packageJsonContent,
				Parseable: err == nil,
			},
		}
		result = r.resolver.packageJsonInfoCache.Set(packageDirectory, result)
		return result.WithPackageDirectory(packageDirectory)
	} else {
		if directoryExists && r.tracer != nil {
			r.tracer.write(diagnostics.File_0_does_not_exist, packageJsonFileName)
		}
		_ = r.resolver.packageJsonInfoCache.Set(packageDirectory, &packagejson.InfoCacheEntry{
			PackageDirectory: packageDirectory,
			DirectoryExists:  directoryExists,
		})
	}
	return nil
}

func (r *resolutionState) packageDirectory(directory tspath.RootedDirectoryPath) packagejson.PackageDirectory {
	return r.resolver.packageJsonInfoCache.PackageDirectory(directory)
}

func (r *resolutionState) getPackageId(resolvedFileName tspath.RootedFilePath, packageInfo *packagejson.InfoCacheEntry) PackageId {
	if packageInfo.Exists() {
		packageJsonContent := packageInfo.Contents
		if name, ok := packageJsonContent.Name.GetValue(); ok {
			if version, ok := packageJsonContent.Version.GetValue(); ok {
				var subModuleName string
				if relative, ok := resolvedFileName.RelativeTo(packageInfo.PackageDirectory.AsDirectoryPath()); ok {
					subModuleName = relative.AsString()
				}
				return PackageId{
					Name:             name,
					Version:          version,
					SubModuleName:    subModuleName,
					PeerDependencies: r.readPackageJsonPeerDependencies(packageInfo),
				}
			}
		}
	}
	return PackageId{}
}

func (r *resolutionState) readPackageJsonPeerDependencies(packageJsonInfo *packagejson.InfoCacheEntry) string {
	peerDependencies := packageJsonInfo.Contents.PeerDependencies
	ok := r.validatePackageJSONField("peerDependencies", &peerDependencies)
	if !ok || len(peerDependencies.Value) == 0 {
		return ""
	}
	if r.tracer != nil {
		r.tracer.write(diagnostics.X_package_json_has_a_peerDependencies_field)
	}
	packageDirectory := r.realPath(tspath.RootedFilePathFromPath(packageJsonInfo.PackageDirectory.AsDirectoryPath().AsPath()))
	_, nodeModules, ok := packageDirectory.SplitAtLastComponent("node_modules")
	if !ok {
		return ""
	}
	names := slices.AppendSeq(make([]string, 0, len(peerDependencies.Value)), maps.Keys(peerDependencies.Value))
	slices.Sort(names)
	builder := strings.Builder{}
	for _, name := range names {
		peerPackageJson := r.getPackageJsonInfo(r.packageDirectory(nodeModules.ResolveDirectory(pathForDynamicResolution(nodeModules, name, true))))
		if peerPackageJson.Exists() {
			version := peerPackageJson.Contents.Version.Value
			builder.WriteString("+")
			builder.WriteString(name)
			builder.WriteString("@")
			builder.WriteString(version)
			if r.tracer != nil {
				r.tracer.write(diagnostics.Found_peerDependency_0_with_1_version, name, version)
			}
		} else if r.tracer != nil {
			r.tracer.write(diagnostics.Failed_to_find_peerDependency_0, name)
		}
	}
	return builder.String()
}

func (r *resolutionState) realPath(path tspath.RootedFilePath) tspath.RootedFilePath {
	rp := r.resolver.fs.Realpath(path.AsPath())
	if r.tracer != nil {
		r.tracer.write(diagnostics.Resolving_real_path_for_0_result_1, path, rp)
	}
	return tspath.RootedFilePathFromPath(rp)
}

func (r *resolutionState) validatePackageJSONField(fieldName string, field packagejson.TypeValidatedField) bool {
	if field.IsPresent() {
		if field.IsValid() {
			return true
		}
		if r.tracer != nil {
			r.tracer.write(diagnostics.Expected_type_of_0_field_in_package_json_to_be_1_got_2, fieldName, field.ExpectedJSONType(), field.ActualJSONType())
		}
	}
	if r.tracer != nil {
		r.tracer.write(diagnostics.X_package_json_does_not_have_a_0_field, fieldName)
	}
	return false
}

func (r *resolutionState) getPackageJSONPathField(fieldName string, field *packagejson.Expected[string], directory tspath.RootedDirectoryPath) (resolutionCandidate, bool) {
	if !r.validatePackageJSONField(fieldName, field) {
		return resolutionCandidate{}, false
	}
	if field.Value == "" {
		if r.tracer != nil {
			r.tracer.write(diagnostics.X_package_json_had_a_falsy_0_field, fieldName)
		}
		return resolutionCandidate{}, false
	}
	path := resolutionCandidateFromDirectoryPath(directory, field.Value)
	if r.tracer != nil {
		r.tracer.write(diagnostics.X_package_json_has_0_field_1_that_references_2, fieldName, field.Value, path)
	}
	return path, true
}

func (r *resolutionState) conditionMatches(condition string) bool {
	if condition == "default" || slices.Contains(r.conditions, condition) {
		return true
	}
	if !slices.Contains(r.conditions, "types") {
		return false // only apply versioned types conditions if the types condition is applied
	}
	return IsApplicableVersionedTypesKey(condition)
}

func (r *resolutionState) getTraceFunc() func(m *diagnostics.Message, args ...any) {
	if r.tracer != nil {
		return r.tracer.write
	}
	return nil
}

func GetConditions(options *core.CompilerOptions, resolutionMode core.ResolutionMode) []string {
	moduleResolution := options.GetModuleResolutionKind()
	if resolutionMode == core.ModuleKindNone && moduleResolution == core.ModuleResolutionKindBundler {
		resolutionMode = core.ModuleKindESNext
	}
	conditions := make([]string, 0, 3+len(options.CustomConditions))
	if resolutionMode == core.ModuleKindESNext {
		conditions = append(conditions, "import")
	} else {
		conditions = append(conditions, "require")
	}

	if options.NoDtsResolution != core.TSTrue {
		conditions = append(conditions, "types")
	}
	if moduleResolution != core.ModuleResolutionKindBundler {
		conditions = append(conditions, "node")
	}
	conditions = core.Concatenate(conditions, options.CustomConditions)
	return conditions
}

func getNodeResolutionFeatures(options *core.CompilerOptions) NodeResolutionFeatures {
	features := NodeResolutionFeaturesNone

	switch options.GetModuleResolutionKind() {
	case core.ModuleResolutionKindNode16:
		features = NodeResolutionFeaturesNode16Default
	case core.ModuleResolutionKindNodeNext:
		features = NodeResolutionFeaturesNodeNextDefault
	case core.ModuleResolutionKindBundler:
		features = NodeResolutionFeaturesBundlerDefault
	}
	if options.ResolvePackageJsonExports == core.TSTrue {
		features |= NodeResolutionFeaturesExports
	} else if options.ResolvePackageJsonExports == core.TSFalse {
		features &^= NodeResolutionFeaturesExports
	}
	if options.ResolvePackageJsonImports == core.TSTrue {
		features |= NodeResolutionFeaturesImports
	} else if options.ResolvePackageJsonImports == core.TSFalse {
		features &^= NodeResolutionFeaturesImports
	}
	return features
}

func moveToNextDirectorySeparatorIfAvailable(path string, prevSeparatorIndex int, isFolder bool) int {
	offset := prevSeparatorIndex + 1
	nextSeparatorIndex := -1
	if offset <= len(path) {
		nextSeparatorIndex = strings.Index(path[offset:], "/")
	}
	if nextSeparatorIndex == -1 {
		if isFolder {
			return len(path)
		}
		return prevSeparatorIndex
	}
	return nextSeparatorIndex + offset
}

type ParsedPatterns struct {
	matchableStringSet collections.Set[string]
	patterns           []core.Pattern
}

func (r *DefaultResolver) getParsedPatternsForPaths(compilerOptions *core.CompilerOptions) *ParsedPatterns {
	return r.parsedPatternsForPaths.Get(compilerOptions.Paths)
}

func TryParsePatterns(pathMappings *collections.OrderedMap[string, []string]) *ParsedPatterns {
	paths := pathMappings.Keys()

	numPatterns := 0
	numMatchables := 0
	for path := range paths {
		if pattern := core.TryParsePattern(path); pattern.IsValid() {
			if pattern.StarIndex == -1 {
				numMatchables++
			} else {
				numPatterns++
			}
		}
	}

	var patterns []core.Pattern
	var matchableStringSet collections.Set[string]
	if numPatterns != 0 {
		patterns = make([]core.Pattern, 0, numPatterns)
	}
	if numMatchables != 0 {
		matchableStringSet = *collections.NewSetWithSizeHint[string](numMatchables)
	}

	for path := range paths {
		if pattern := core.TryParsePattern(path); pattern.IsValid() {
			if pattern.StarIndex == -1 {
				matchableStringSet.Add(path)
			} else {
				patterns = append(patterns, pattern)
			}
		}
	}
	return &ParsedPatterns{
		matchableStringSet: matchableStringSet,
		patterns:           patterns,
	}
}

func MatchPatternOrExact(patterns *ParsedPatterns, candidate string) core.Pattern {
	if patterns.matchableStringSet.Has(candidate) {
		return core.Pattern{
			Text:      candidate,
			StarIndex: -1,
		}
	}
	if len(patterns.patterns) == 0 {
		return core.Pattern{}
	}
	return core.FindBestPatternMatch(patterns.patterns, core.Identity, candidate)
}

// If you import from "." inside a containing directory "/foo", the result of `tspath.NormalizePath`
// would be "/foo", but this loses the information that `foo` is a directory and we intended
// to look inside of it. The Node CommonJS resolution algorithm doesn't call this out
// (https://nodejs.org/api/modules.html#all-together), but it seems that module paths ending
// in `.` are actually normalized to `./` before proceeding with the resolution algorithm.
func normalizePathForCJSResolution(containingDirectory tspath.RootedDirectoryPath, moduleName string) resolutionCandidate {
	trimmedModuleName := strings.TrimRight(moduleName, `/\`)
	lastSeparator := strings.LastIndexAny(trimmedModuleName, `/\`)
	lastPart := trimmedModuleName[lastSeparator+1:]
	candidate := resolutionCandidateFromDirectoryPath(containingDirectory, moduleName)
	directoryOnly := len(trimmedModuleName) != len(moduleName) ||
		lastPart == "." ||
		lastPart == ".." ||
		tspath.HasTrailingDirectorySeparator(candidate.path.AsString())
	candidate.directoryOnly = directoryOnly
	return candidate
}

func matchesPatternWithTrailer(target string, name string) bool {
	if strings.HasSuffix(target, "*") {
		return false
	}
	before, after, ok := strings.Cut(target, "*")
	if !ok {
		return false
	}
	return strings.HasPrefix(name, before) && strings.HasSuffix(name, after)
}

/** True if `extension` is one of the supported `extensions`. */
func extensionIsOk(extensions extensions, extension string) bool {
	return (extensions&extensionsJavaScript != 0 && (extension == tspath.ExtensionJs || extension == tspath.ExtensionJsx || extension == tspath.ExtensionMjs || extension == tspath.ExtensionCjs) ||
		(extensions&extensionsTypeScript != 0 && (extension == tspath.ExtensionTs || extension == tspath.ExtensionTsx || extension == tspath.ExtensionMts || extension == tspath.ExtensionCts)) ||
		(extensions&extensionsDeclaration != 0 && (extension == tspath.ExtensionDts || extension == tspath.ExtensionDmts || extension == tspath.ExtensionDcts)) ||
		(extensions&extensionsJson != 0 && extension == tspath.ExtensionJson))
}

type fileSystemResolutionHost struct {
	fs               vfs.FS
	currentDirectory tspath.RootedDirectoryPath
}

func (h *fileSystemResolutionHost) FS() vfs.FS {
	return h.fs
}

func (h *fileSystemResolutionHost) GetCurrentDirectory() tspath.RootedDirectoryPath {
	return h.currentDirectory
}

func ResolveConfig(moduleName string, containingFile tspath.RootedFilePath, fs vfs.FS) *ResolvedModule {
	resolver := NewResolver(ResolverOptions{
		Host:            &fileSystemResolutionHost{fs: fs, currentDirectory: containingFile.Directory()},
		CompilerOptions: &core.CompilerOptions{ModuleResolution: core.ModuleResolutionKindNodeNext},
	})
	return resolver.resolveConfig(moduleName, containingFile)
}

func GetAutomaticTypeDirectiveNames(options *core.CompilerOptions, baseDirectory tspath.RootedDirectoryPath, fs vfs.FS) []string {
	if !options.UsesWildcardTypes() {
		if options.Types != nil {
			return options.Types
		}
		return []string{}
	}

	// Walk the primary type lookup locations
	var wildcardMatches []string
	typeRoots, _ := options.GetEffectiveTypeRoots(baseDirectory)
	for _, root := range typeRoots {
		if fs.DirectoryExists(root) {
			for _, typeDirectivePath := range fs.GetAccessibleEntries(root).Directories {
				typeDirectiveDirectory := root.ResolveDirectory(typeDirectivePath)
				packageJsonPath := typeDirectiveDirectory.ResolveFile("package.json")
				isNotNeededPackage := false
				if fs.FileExists(packageJsonPath) {
					contents, _ := fs.ReadFile(packageJsonPath)
					packageJsonContent, _ := packagejson.Parse([]byte(contents))
					// `types-publisher` sometimes creates packages with `"typings": null` for packages that don't provide their own types.
					// See `createNotNeededPackageJSON` in the types-publisher` repo.
					isNotNeededPackage = packageJsonContent.Typings.Null
				}
				if !isNotNeededPackage {
					baseFileName := typeDirectiveDirectory.AsPath().BaseName()
					if !strings.HasPrefix(baseFileName, ".") {
						wildcardMatches = append(wildcardMatches, baseFileName)
					}
				}
			}
		}
	}

	// Order potentially matters in program construction, so substitute
	// in the wildcard in the position it was specified in the types array
	var result []string
	for _, t := range options.Types {
		if t == "*" {
			result = append(result, wildcardMatches...)
		} else {
			result = append(result, t)
		}
	}
	return core.Deduplicate(result)
}

type Ending int

const (
	// EndingFixed indicates that the module specifier cannot be changed without changing its resolution.
	EndingFixed Ending = iota
	// EndingExtensionChangeable indicates that the module specifier's extension portion was inferred from a
	// file on disk, so an interchangeable one could be used instead (e.g. replacing .d.ts with .js).
	EndingExtensionChangeable
	// EndingChangeable indicates that the module specifier's file name and extension portion were inferred
	// from a file on disk without being matched as part of an 'exports' pattern, so can be changed according
	// to the importer's module resolution rules (e.g. an /index.d.ts may be dropped entirely in CommonJS settings).
	EndingChangeable
)

type ResolvedEntrypoint struct {
	// OriginalFileName is the symlink path if the entrypoint was discovered at a symlink. Empty otherwise.
	OriginalFileName tspath.RootedFilePath
	// ResolvedFileName is the real path to the entrypoint file.
	ResolvedFileName tspath.RootedFilePath
	ResolvedPath     tspath.PathKey
	ModuleSpecifier  tspath.ModuleSpecifier
	// Ending indicates whether the file name and extension portion of ModuleSpecifier is fixed or can be changed.
	Ending Ending
	// IncludeConditions are the conditions that a resolver must have to reach this entrypoint.
	IncludeConditions *collections.Set[string]
	// ExcludeConditions are the conditions that a resolver must not have to reach this entrypoint.
	ExcludeConditions *collections.Set[string]
}

func (e *ResolvedEntrypoint) SymlinkOrRealpath() tspath.RootedFilePath {
	if e.OriginalFileName != "" {
		return e.OriginalFileName
	}
	return e.ResolvedFileName
}

func (r *DefaultResolver) GetEntrypointsFromPackageJsonInfo(packageJson *packagejson.InfoCacheEntry, packageName string, enableDirectorySearch bool) []*ResolvedEntrypoint {
	extensions := extensionsTypeScript | extensionsDeclaration
	features := NodeResolutionFeaturesAll
	state := &resolutionState{
		resolver:                 r,
		extensions:               extensions,
		features:                 features,
		compilerOptions:          r.compilerOptions,
		contentMapperExtensions:  r.contentMappers.Extensions,
		contentMapperFileMatcher: r.contentMappers.FileMatcher,
	}
	dynamicPackage := tspath.IsEncodedDynamicFileName(packageJson.PackageDirectory.String())
	sourcePackageName := packageName
	if dynamicPackage {
		sourcePackageName = tspath.DynamicURIPathToModuleSpecifier(packageName)
	}
	if packageJson.Exists() && packageJson.Contents.Exports.IsPresent() {
		entrypoints := state.loadEntrypointsFromExportMap(packageJson, sourcePackageName, packageJson.Contents.Exports)
		return entrypoints
	}

	var result []*ResolvedEntrypoint
	mainResolution := state.loadNodeModuleFromDirectoryWorker(
		extensions,
		packageJson.PackageDirectory.AsDirectoryPath(),
		packageJson,
	)

	if mainResolution.isResolved() {
		result = append(result, r.createResolvedEntrypointHandlingSymlink(
			mainResolution.path,
			tspath.ToModuleSpecifier(sourcePackageName),
			nil,
			nil,
			EndingFixed,
		))
	}

	if enableDirectorySearch {
		otherFiles := vfsmatch.ReadDirectory(
			r.fs,
			packageJson.PackageDirectory.AsDirectoryPath(),
			extensions.Array(),
			[]string{"node_modules"},
			[]string{"**/*"},
			vfsmatch.UnlimitedDepth,
		)

		caseSensitivity := r.fs.CaseSensitivity()
		for _, file := range otherFiles {
			if mainResolution.isResolved() && caseSensitivity.CompareFilePaths(file, mainResolution.path) == 0 {
				continue
			}

			relative, _ := caseSensitivity.RelativeFilePathFromDirectory(packageJson.PackageDirectory.AsDirectoryPath(), file)
			relativeSpecifier := relative.AsString()
			if dynamicPackage {
				relativeSpecifier = tspath.DynamicURIPathToModuleSpecifier(relativeSpecifier)
			}
			result = append(result, r.createResolvedEntrypointHandlingSymlink(
				file,
				tspath.ToModuleSpecifier(sourcePackageName+"/"+relativeSpecifier),
				nil,
				nil,
				EndingChangeable,
			))
		}
	}

	if len(result) > 0 {
		return result
	}
	return nil
}

func (r *DefaultResolver) createResolvedEntrypointHandlingSymlink(fileName tspath.RootedFilePath, moduleSpecifier tspath.ModuleSpecifier, includeConditions *collections.Set[string], excludeConditions *collections.Set[string], ending Ending) *ResolvedEntrypoint {
	var originalFileName tspath.RootedFilePath
	resolvedFileName := fileName
	if realPath := r.fs.Realpath(fileName.AsPath()); realPath != fileName.AsPath() {
		originalFileName = fileName
		resolvedFileName = tspath.RootedFilePathFromPath(realPath)
	}
	return &ResolvedEntrypoint{
		OriginalFileName:  originalFileName,
		ResolvedFileName:  resolvedFileName,
		ResolvedPath:      r.fs.CaseSensitivity().PathKey(tspath.RootedPath(resolvedFileName)),
		ModuleSpecifier:   moduleSpecifier,
		IncludeConditions: includeConditions,
		ExcludeConditions: excludeConditions,
		Ending:            ending,
	}
}

func (r *resolutionState) loadEntrypointsFromExportMap(
	packageJson *packagejson.InfoCacheEntry,
	packageName string,
	exports packagejson.ExportsOrImports,
) []*ResolvedEntrypoint {
	var loadEntrypointsFromTargetExports func(subpath string, sets []conditionSet, exports packagejson.ExportsOrImports)
	var entrypoints []*ResolvedEntrypoint

	// addEntrypoint records that every resolver described by one of `sets` reaches fileName through moduleSpecifier.
	addEntrypoint := func(fileName tspath.RootedFilePath, moduleSpecifier tspath.ModuleSpecifier, sets []conditionSet, ending Ending) {
		entrypoint := r.resolver.createResolvedEntrypointHandlingSymlink(fileName, moduleSpecifier, sets[0].include, sets[0].exclude, ending)
		entrypoints = append(entrypoints, entrypoint)
		for _, set := range sets[1:] {
			alternative := *entrypoint
			alternative.IncludeConditions = set.include
			alternative.ExcludeConditions = set.exclude
			entrypoints = append(entrypoints, &alternative)
		}
	}

	loadEntrypointsFromTargetExports = func(subpath string, sets []conditionSet, exports packagejson.ExportsOrImports) {
		if exports.Type == packagejson.JSONValueTypeString && strings.HasPrefix(exports.AsString(), "./") {
			if strings.ContainsRune(exports.AsString(), '*') {
				if strings.IndexByte(exports.AsString(), '*') != strings.LastIndexByte(exports.AsString(), '*') {
					return
				}
				dynamicPackage := tspath.IsEncodedDynamicFileName(packageJson.PackageDirectory.String())
				includePatterns := []string{tspath.ChangeFullExtension(strings.Replace(exports.AsString(), "*", "**/*", 1), ".*")}
				if dynamicPackage {
					includePatterns = []string{"**/*"}
				}
				patternPath := strings.TrimPrefix(exports.AsString(), "./")
				leadingSlice, trailingSlice, _ := strings.Cut(patternPath, "*")
				files := vfsmatch.ReadDirectory(
					r.resolver.fs,
					packageJson.PackageDirectory.AsDirectoryPath(),
					r.extensions.Array(),
					nil,
					includePatterns,
					vfsmatch.UnlimitedDepth,
				)
				for _, file := range files {
					relativeFile, ok := r.resolver.fs.CaseSensitivity().RelativeFilePathFromDirectory(
						packageJson.PackageDirectory.AsDirectoryPath(),
						file,
					)
					if !ok {
						continue
					}
					logicalFile := relativeFile.AsString()
					if dynamicPackage {
						logicalFile = tspath.DecodeDynamicURIPath(logicalFile)
					}
					matchedStar, ok := r.getMatchedStarForPatternEntrypoint(logicalFile, leadingSlice, trailingSlice, dynamicPackage)
					if !ok {
						continue
					}
					if dynamicPackage {
						matchedStar = tspath.EncodeDynamicLogicalModuleSpecifier(matchedStar)
					}
					resolvedSubpath := strings.Replace(subpath, "*", matchedStar, 1)
					resolvedSubpath = strings.TrimPrefix(resolvedSubpath, "./")
					if resolvedSubpath == "" {
						continue
					}
					moduleSpecifier := tspath.ToModuleSpecifier(packageName + "/" + resolvedSubpath)
					addEntrypoint(
						file,
						moduleSpecifier,
						sets,
						core.IfElse(strings.HasSuffix(exports.AsString(), "*"), EndingExtensionChangeable, EndingFixed),
					)
				}
			} else {
				partsAfterFirst := tspath.GetPathComponents(exports.AsString())[2:]
				if slices.Contains(partsAfterFirst, "..") || slices.Contains(partsAfterFirst, ".") || slices.Contains(partsAfterFirst, "node_modules") {
					return
				}
				resolvedTarget := resolutionCandidateFromDirectoryPath(packageJson.PackageDirectory.AsDirectoryPath(), exports.AsString())
				if result := r.loadFileNameFromPackageJSONField(r.extensions, resolvedTarget, exports.AsString()); result.isResolved() {
					addEntrypoint(
						result.path,
						tspath.ToModuleSpecifier(tspath.ResolvePath(packageName, subpath)),
						sets,
						core.IfElse(strings.HasSuffix(exports.AsString(), "*"), EndingExtensionChangeable, EndingFixed),
					)
				}
			}
		} else if exports.Type == packagejson.JSONValueTypeArray {
			for _, element := range exports.AsArray() {
				loadEntrypointsFromTargetExports(subpath, sets, element)
			}
		} else if exports.Type == packagejson.JSONValueTypeObject {
			// A runtime resolver commits to the first condition it has, unless that condition's target yields
			// nothing for it (as a nested conditions object with no matching branch does), in which case it
			// moves on to the next condition. So a target is only reachable by resolvers that get past every
			// preceding condition, by either lacking it or falling through its target. That applies to
			// "default" as much as to any named condition.
			reachable := sets
			for condition, export := range exports.AsObject().Entries() {
				isTypesCondition := condition == "types" || IsApplicableVersionedTypesKey(condition)
				conditionAlwaysMatches := condition == "default" || isTypesCondition
				// The "types" conditions don't exist at runtime, so a resolver that has an earlier condition
				// still falls through to a "types" target when the earlier one yields no declaration file.
				candidates := core.IfElse(isTypesCondition, sets, reachable)
				var matching []conditionSet
				for _, set := range candidates {
					if set.exclude.Has(condition) {
						continue
					}
					if !conditionAlwaysMatches {
						set.include = set.include.UnionedWith(collections.NewSetFromItems(condition))
					}
					matching = append(matching, set)
				}
				if len(matching) > 0 {
					loadEntrypointsFromTargetExports(subpath, matching, export)
				}
				if conditionAlwaysMatches {
					break
				}
				next := intersectConditionSets(reachable, passConditionSets(condition, export))
				if len(next) > maxConditionSets {
					// Too many alternatives to track: ignore this condition's shadowing rather than risk
					// hiding a reachable target.
					continue
				}
				reachable = next
				if len(reachable) == 0 {
					break
				}
			}
		}
	}

	allResolvers := []conditionSet{{}}
	switch exports.Type {
	case packagejson.JSONValueTypeArray:
		for _, element := range exports.AsArray() {
			loadEntrypointsFromTargetExports(".", allResolvers, element)
		}
	case packagejson.JSONValueTypeObject:
		if exports.IsSubpaths() {
			for subpath, export := range exports.AsObject().Entries() {
				loadEntrypointsFromTargetExports(subpath, allResolvers, export)
			}
		} else {
			loadEntrypointsFromTargetExports(".", allResolvers, exports)
		}
	default:
		loadEntrypointsFromTargetExports(".", allResolvers, exports)
	}

	return entrypoints
}

// conditionSet describes the resolvers that have every condition in include and none in exclude.
// A nil set places no constraint.
type conditionSet struct {
	include *collections.Set[string]
	exclude *collections.Set[string]
}

func (s conditionSet) isUnconstrained() bool {
	return s.include.Len() == 0 && s.exclude.Len() == 0
}

// maxConditionSets bounds how many alternative condition sets are tracked for one target. Past it,
// shadowing is ignored, which may treat a shadowed target as reachable but never hides a reachable one.
const maxConditionSets = 32

// intersectConditionSets returns the resolvers described both by one of a and by one of b.
func intersectConditionSets(a []conditionSet, b []conditionSet) []conditionSet {
	var result []conditionSet
	for _, x := range a {
		for _, y := range b {
			set := conditionSet{include: x.include.UnionedWith(y.include), exclude: x.exclude.UnionedWith(y.exclude)}
			// No resolver both has and lacks a condition.
			if !set.include.Intersects(set.exclude) {
				result = append(result, set)
			}
		}
	}
	return result
}

// passConditionSets returns the resolvers that get past `condition` in a conditions object at runtime:
// those that don't have it, and those for which its target falls through.
func passConditionSets(condition string, target packagejson.ExportsOrImports) []conditionSet {
	fallThrough := fallThroughConditionSets(target)
	if condition == "default" {
		return fallThrough
	}
	if slices.ContainsFunc(fallThrough, conditionSet.isUnconstrained) {
		return []conditionSet{{}}
	}
	return append(
		[]conditionSet{{exclude: collections.NewSetFromItems(condition)}},
		intersectConditionSets([]conditionSet{{include: collections.NewSetFromItems(condition)}}, fallThrough)...,
	)
}

// fallThroughConditionSets returns the resolvers for which runtime resolution of target yields nothing,
// so that resolution moves on to the next condition. A string target never falls through: it either
// resolves, whether or not the file it names exists, or is invalid and fails resolution. Neither does
// null, which blocks the subpath.
func fallThroughConditionSets(target packagejson.ExportsOrImports) []conditionSet {
	result := []conditionSet{{}}
	switch target.Type {
	case packagejson.JSONValueTypeArray:
		// An array falls through only if each of its elements does.
		for _, element := range target.AsArray() {
			result = intersectConditionSets(result, fallThroughConditionSets(element))
			if len(result) == 0 || len(result) > maxConditionSets {
				break
			}
		}
	case packagejson.JSONValueTypeObject:
		// An object falls through only if each of its conditions is passed. The "types" conditions don't
		// exist at runtime, so they are always passed.
		for condition, value := range target.AsObject().Entries() {
			if condition == "types" || IsApplicableVersionedTypesKey(condition) {
				continue
			}
			result = intersectConditionSets(result, passConditionSets(condition, value))
			if condition == "default" || len(result) == 0 || len(result) > maxConditionSets {
				break
			}
		}
	default:
		return nil
	}
	if len(result) > maxConditionSets {
		// Too many alternatives to track: assume the target can fall through for anyone.
		return []conditionSet{{}}
	}
	return result
}

func (r *resolutionState) getMatchedStarForPatternEntrypoint(file string, leadingSlice string, trailingSlice string, forceCaseSensitive bool) (string, bool) {
	caseSensitivity := r.resolver.fs.CaseSensitivity()
	isCaseSensitive := forceCaseSensitive || caseSensitivity.IsCaseSensitive()
	if stringutil.HasPrefixAndSuffixWithoutOverlap(file, leadingSlice, trailingSlice, isCaseSensitive) {
		return file[len(leadingSlice) : len(file)-len(trailingSlice)], true
	}

	if jsExtension := TryGetJSExtensionForFile(file, r.compilerOptions); len(jsExtension) > 0 {
		swapped := tspath.ChangeFullExtension(file, jsExtension)
		if stringutil.HasPrefixAndSuffixWithoutOverlap(swapped, leadingSlice, trailingSlice, isCaseSensitive) {
			return swapped[len(leadingSlice) : len(swapped)-len(trailingSlice)], true
		}
	}

	return "", false
}
