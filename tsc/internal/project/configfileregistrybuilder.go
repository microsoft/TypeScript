package project

import (
	"fmt"
	"maps"
	"slices"
	"sync"

	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/project/dirty"
	"github.com/microsoft/TypeScript/tsc/internal/project/logging"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
)

var (
	_ tsoptions.ParseConfigHost     = (*configFileRegistryBuilder)(nil)
	_ tsoptions.ExtendedConfigCache = (*configFileRegistryBuilder)(nil)
)

// configFileRegistryBuilder tracks changes made on top of a previous
// configFileRegistry, producing a new clone with `finalize()` after
// all changes have been made.
type configFileRegistryBuilder struct {
	hasRelativePatternCapability bool
	fs                           *sourceFS
	isOpenFile                   func(tspath.PathKey) bool
	extendedConfigCache          *ExtendedConfigCache
	snapshotID                   uint64
	sessionOptions               *SessionOptions
	customConfigFileName         string

	base                        *ConfigFileRegistry
	configs                     *dirty.SyncMap[tspath.PathKey, *configFileEntry]
	configFileNames             *dirty.Map[tspath.PathKey, *configFileNames]
	customConfigFileNameChanged bool
	contentMappersMu            sync.Mutex
	allConfiguredContentMappers *configuredContentMappers
}

func newConfigFileRegistryBuilder(
	hasRelativePatternCapability bool,
	fs *snapshotFSBuilder,
	isOpenFile func(tspath.PathKey) bool,
	oldConfigFileRegistry *ConfigFileRegistry,
	extendedConfigCache *ExtendedConfigCache,
	snapshotID uint64,
	sessionOptions *SessionOptions,
	customConfigFileName string,
	logger *logging.LogTree,
) *configFileRegistryBuilder {
	return &configFileRegistryBuilder{
		hasRelativePatternCapability: hasRelativePatternCapability,
		fs:                           newSourceFS(false, fs),
		isOpenFile:                   isOpenFile,
		base:                         oldConfigFileRegistry,
		sessionOptions:               sessionOptions,
		extendedConfigCache:          extendedConfigCache,
		snapshotID:                   snapshotID,
		customConfigFileName:         customConfigFileName,
		customConfigFileNameChanged:  customConfigFileName != oldConfigFileRegistry.customConfigFileName,
		allConfiguredContentMappers:  oldConfigFileRegistry.contentMappers(),

		configs:         dirty.NewSyncMap(oldConfigFileRegistry.configs),
		configFileNames: dirty.NewMap(oldConfigFileRegistry.configFileNames),
	}
}

// Finalize creates a new configFileRegistry based on the changes made in the builder.
// If no changes were made, it returns the original base registry.
func (c *configFileRegistryBuilder) Finalize() *ConfigFileRegistry {
	var changed bool
	newRegistry := c.base
	ensureCloned := func() {
		if !changed {
			newRegistry = newRegistry.clone()
			changed = true
		}
	}

	if configs, changedConfigs := c.configs.Finalize(); changedConfigs {
		ensureCloned()
		newRegistry.configs = configs
		newRegistry.allConfiguredContentMappers = c.contentMappers()
	}

	if configFileNames, changedNames := c.configFileNames.Finalize(); changedNames {
		ensureCloned()
		newRegistry.configFileNames = configFileNames
	}

	if c.customConfigFileNameChanged {
		ensureCloned()
		newRegistry.customConfigFileName = c.customConfigFileName
	}

	return newRegistry
}

func (c *configFileRegistryBuilder) contentMappers() *configuredContentMappers {
	c.contentMappersMu.Lock()
	defer c.contentMappersMu.Unlock()
	if c.allConfiguredContentMappers == nil {
		var commandLines []*tsoptions.ParsedCommandLine
		c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
			if commandLine := entry.Value().commandLine; commandLine != nil {
				commandLines = append(commandLines, commandLine)
			}
			return true
		})
		c.allConfiguredContentMappers = collectConfiguredContentMappers(commandLines)
	}
	return c.allConfiguredContentMappers
}

func (c *configFileRegistryBuilder) invalidateContentMappers() {
	c.contentMappersMu.Lock()
	c.allConfiguredContentMappers = nil
	c.contentMappersMu.Unlock()
}

func (c *configFileRegistryBuilder) findOrAcquireConfigForFile(
	configFileName tspath.RootedFilePath,
	configFilePath tspath.PathKey,
	filePath tspath.PathKey,
	loadKind projectLoadKind,
	logger *logging.LogTree,
) *tsoptions.ParsedCommandLine {
	switch loadKind {
	case projectLoadKindFind:
		if entry, ok := c.configs.Load(configFilePath); ok {
			return entry.Value().commandLine
		}
		return nil
	case projectLoadKindCreate:
		return c.acquireConfigForFile(configFileName, configFilePath, filePath, logger)
	default:
		panic(fmt.Sprintf("unknown project load kind: %d", loadKind))
	}
}

// reloadIfNeeded updates the command line of the config file entry based on its
// pending reload state. This function should only be called from within the
// Change() method of a dirty map entry.
func (c *configFileRegistryBuilder) reloadIfNeeded(entry *configFileEntry, fileName tspath.RootedFilePath, path tspath.PathKey, logger *logging.LogTree) bool {
	oldCommandLine := entry.commandLine
	switch entry.pendingReload {
	case PendingReloadFileNames:
		logger.Log("Reloading file names for config: " + fileName.AsString())
		entry.commandLine = entry.commandLine.ReloadFileNamesOfParsedCommandLine(c.fs)
	case PendingReloadFull:
		logger.Log("Loading config file: " + fileName.AsString())
		entry.commandLine, _ = tsoptions.GetParsedCommandLineOfConfigFilePath(fileName, path, nil /*existingOptions*/, nil /*optionsRaw*/, c, c)
		c.updateExtendingConfigs(path, entry.commandLine, oldCommandLine)
		c.updateRootFilesWatch(fileName, entry)
		logger.Log("Finished loading config file")
	default:
		return false
	}
	entry.pendingReload = PendingReloadNone
	return oldCommandLine != entry.commandLine
}

func (c *configFileRegistryBuilder) updateExtendingConfigs(extendingConfigPath tspath.PathKey, newCommandLine *tsoptions.ParsedCommandLine, oldCommandLine *tsoptions.ParsedCommandLine) {
	var newExtendedConfigPaths collections.Set[tspath.PathKey]
	caseSensitivity := c.fs.CaseSensitivity()
	if newCommandLine != nil {
		for _, extendedConfig := range newCommandLine.ExtendedSourceFiles() {
			extendedConfigPath := caseSensitivity.PathKey(tspath.RootedPath(extendedConfig))
			newExtendedConfigPaths.Add(extendedConfigPath)
			entry, loaded := c.configs.LoadOrStore(extendedConfigPath, newExtendedConfigFileEntry(extendedConfig, extendingConfigPath))
			if loaded {
				entry.ChangeIf(
					func(config *configFileEntry) bool {
						_, alreadyRetaining := config.retainingConfigs[extendingConfigPath]
						return !alreadyRetaining
					},
					func(config *configFileEntry) {
						if config.retainingConfigs == nil {
							config.retainingConfigs = make(map[tspath.PathKey]struct{})
						}
						config.retainingConfigs[extendingConfigPath] = struct{}{}
					},
				)
			}
		}
	}
	if oldCommandLine != nil {
		for _, extendedConfig := range oldCommandLine.ExtendedSourceFiles() {
			extendedConfigPath := caseSensitivity.PathKey(tspath.RootedPath(extendedConfig))
			if newExtendedConfigPaths.Has(extendedConfigPath) {
				continue
			}
			if entry, ok := c.configs.Load(extendedConfigPath); ok {
				entry.ChangeIf(
					func(config *configFileEntry) bool {
						_, exists := config.retainingConfigs[extendingConfigPath]
						return exists
					},
					func(config *configFileEntry) {
						delete(config.retainingConfigs, extendingConfigPath)
					},
				)
			}
		}
	}
}

func (c *configFileRegistryBuilder) updateRootFilesWatch(fileName tspath.RootedFilePath, entry *configFileEntry) {
	if entry.rootFilesWatch == nil {
		return
	}

	var ignored map[tspath.RootedDirectoryPath]struct{}
	var globs []string
	var externalDirectories []tspath.RootedDirectoryPath
	var includeWorkspace bool
	var includeTsconfigDir bool
	tsconfigDir := fileName.Directory()
	wildcardDirectories := entry.commandLine.WildcardDirectories()
	caseSensitivity := c.fs.CaseSensitivity()

	workspaceDirectory := c.sessionOptions.CurrentDirectory
	tsconfigDirectory := fileName.Directory()
	for dir := range wildcardDirectories {
		if caseSensitivity.ContainsPath(workspaceDirectory, dir.AsPath()) {
			includeWorkspace = true
		} else if caseSensitivity.ContainsPath(tsconfigDirectory, dir.AsPath()) {
			includeTsconfigDir = true
		} else {
			externalDirectories = append(externalDirectories, dir)
		}
	}
	for _, literalFileName := range entry.commandLine.LiteralFileNames() {
		if caseSensitivity.ContainsFilePath(workspaceDirectory, literalFileName) {
			includeWorkspace = true
		} else if caseSensitivity.ContainsFilePath(tsconfigDirectory, literalFileName) {
			includeTsconfigDir = true
		} else {
			externalDirectories = append(externalDirectories, literalFileName.Directory())
		}
	}

	if includeWorkspace {
		globs = append(globs, getRecursiveGlobPattern(workspaceDirectory))
	}
	if includeTsconfigDir {
		globs = append(globs, getRecursiveGlobPattern(tsconfigDir))
	}
	for _, extendedSourceFile := range entry.commandLine.ExtendedSourceFiles() {
		if includeWorkspace && caseSensitivity.ContainsFilePath(workspaceDirectory, extendedSourceFile) {
			continue
		}
		globs = append(globs, extendedSourceFile.AsString())
	}
	if len(externalDirectories) > 0 {
		commonParents, ignoredExternalDirs := tspath.GetCommonParentDirectories(
			externalDirectories,
			minWatchLocationDepth,
			getPathComponentsForWatching,
			caseSensitivity,
		)
		for _, parent := range commonParents {
			globs = append(globs, getRecursiveGlobPattern(parent))
		}
		ignored = ignoredExternalDirs
	}

	slices.Sort(globs)
	entry.rootFilesWatch = entry.rootFilesWatch.Clone(PatternsAndIgnored{
		patternsInsideWorkspace: globs,
		ignored:                 ignored,
	})
}

// acquireConfigForProject loads a config file entry from the cache, or parses it if not already
// cached, then adds the project (if provided) to `retainingProjects` to keep it alive
// in the cache. Each `acquireConfigForProject` call that passes a `project` should be accompanied
// by an eventual `releaseConfigForProject` call with the same project.
func (c *configFileRegistryBuilder) acquireConfigForProject(fileName tspath.RootedFilePath, path tspath.PathKey, project *Project, logger *logging.LogTree) *tsoptions.ParsedCommandLine {
	entry, _ := c.configs.LoadOrStore(path, newConfigFileEntry(c.hasRelativePatternCapability, fileName))
	var needsRetainProject bool
	var contentMappersChanged bool
	entry.ChangeIf(
		func(config *configFileEntry) bool {
			_, alreadyRetaining := config.retainingProjects[project.ID()]
			needsRetainProject = !alreadyRetaining
			return needsRetainProject || config.pendingReload != PendingReloadNone
		},
		func(config *configFileEntry) {
			if needsRetainProject {
				if config.retainingProjects == nil {
					config.retainingProjects = make(map[ID]struct{})
				}
				config.retainingProjects[project.ID()] = struct{}{}
			}
			contentMappersChanged = c.reloadIfNeeded(config, fileName, path, logger)
		},
	)
	if contentMappersChanged {
		c.invalidateContentMappers()
	}
	return entry.Value().commandLine
}

// acquireConfigForFile loads a config file entry from the cache, or parses it if not already
// cached, then adds the open file to `retainingOpenFiles` to keep it alive in the cache.
// Each `acquireConfigForFile` call that passes an `openFilePath`
// should be accompanied by an eventual `releaseConfigForOpenFile` call with the same open file.
func (c *configFileRegistryBuilder) acquireConfigForFile(configFileName tspath.RootedFilePath, configFilePath tspath.PathKey, filePath tspath.PathKey, logger *logging.LogTree) *tsoptions.ParsedCommandLine {
	entry, _ := c.configs.LoadOrStore(configFilePath, newConfigFileEntry(c.hasRelativePatternCapability, configFileName))
	var needsRetainOpenFile bool
	var contentMappersChanged bool
	entry.ChangeIf(
		func(config *configFileEntry) bool {
			if c.isOpenFile(filePath) {
				_, alreadyRetaining := config.retainingOpenFiles[filePath]
				needsRetainOpenFile = !alreadyRetaining
			}
			return needsRetainOpenFile || config.pendingReload != PendingReloadNone
		},
		func(config *configFileEntry) {
			if needsRetainOpenFile {
				if config.retainingOpenFiles == nil {
					config.retainingOpenFiles = make(map[tspath.PathKey]struct{})
				}
				config.retainingOpenFiles[filePath] = struct{}{}
			}
			contentMappersChanged = c.reloadIfNeeded(config, configFileName, configFilePath, logger)
		},
	)
	if contentMappersChanged {
		c.invalidateContentMappers()
	}
	return entry.Value().commandLine
}

// releaseConfigForProject removes the project from the config entry. Once no projects
// or files are associated with the config entry, it will be removed on the next call to `cleanup`.
func (c *configFileRegistryBuilder) releaseConfigForProject(configFilePath tspath.PathKey, projectID ID) {
	if entry, ok := c.configs.Load(configFilePath); ok {
		entry.ChangeIf(
			func(config *configFileEntry) bool {
				_, exists := config.retainingProjects[projectID]
				return exists
			},
			func(config *configFileEntry) {
				delete(config.retainingProjects, projectID)
			},
		)
	}
}

func (c *configFileRegistryBuilder) retainConfigForProject(configFilePath tspath.PathKey, projectID ID) {
	if entry, ok := c.configs.Load(configFilePath); ok {
		entry.ChangeIf(
			func(config *configFileEntry) bool {
				_, exists := config.retainingProjects[projectID]
				return !exists
			},
			func(config *configFileEntry) {
				if config.retainingProjects == nil {
					config.retainingProjects = make(map[ID]struct{})
				}
				config.retainingProjects[projectID] = struct{}{}
			},
		)
	}
}

// didCloseFile removes the open file from the config entry. Once no projects
// or files are associated with the config entry, it will be removed on the next call to `cleanup`.
func (c *configFileRegistryBuilder) didCloseFile(path tspath.PathKey) {
	if path.IsDynamic() {
		return
	}
	c.configFileNames.Delete(path)
	c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
		entry.ChangeIf(
			func(config *configFileEntry) bool {
				_, ok := config.retainingOpenFiles[path]
				return ok
			},
			func(config *configFileEntry) {
				delete(config.retainingOpenFiles, path)
			},
		)
		return true
	})
}

type changeFileResult struct {
	affectedProjects map[ID]struct{}
	affectedFiles    map[tspath.PathKey]struct{}
}

func (r changeFileResult) IsEmpty() bool {
	return len(r.affectedProjects) == 0 && len(r.affectedFiles) == 0
}

func (c *configFileRegistryBuilder) DidChangeCustomConfigFileName(logger *logging.LogTree) bool {
	if !c.customConfigFileNameChanged {
		return false
	}

	c.configFileNames.Clear()
	return true
}

func (c *configFileRegistryBuilder) invalidateCache(logger *logging.LogTree) changeFileResult {
	var affectedProjects map[ID]struct{}
	var affectedFiles map[tspath.PathKey]struct{}

	logger.Log("Too many files changed; marking all configs for reload")
	c.configFileNames.Range(func(entry *dirty.MapEntry[tspath.PathKey, *configFileNames]) bool {
		if affectedFiles == nil {
			affectedFiles = make(map[tspath.PathKey]struct{})
		}
		affectedFiles[entry.Key()] = struct{}{}
		return true
	})
	c.configFileNames.Clear()

	c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
		entry.Change(func(entry *configFileEntry) {
			affectedProjects = core.CopyMapInto(affectedProjects, entry.retainingProjects)
			if entry.pendingReload != PendingReloadFull {
				text, ok := c.fs.ReadFile(entry.fileName)
				if !ok || entry.commandLine == nil || text != entry.commandLine.ConfigFile.SourceFile.Text() {
					entry.pendingReload = PendingReloadFull
				} else {
					entry.pendingReload = PendingReloadFileNames
				}
			}
		})
		return true
	})

	return changeFileResult{
		affectedProjects: affectedProjects,
		affectedFiles:    affectedFiles,
	}
}

func (c *configFileRegistryBuilder) isConfigBaseName(baseName string) bool {
	return baseName == "tsconfig.json" || baseName == "jsconfig.json" ||
		(c.customConfigFileName != "" && baseName == c.customConfigFileName)
}

func (c *configFileRegistryBuilder) DidChangeFiles(summary FileChangeSummary, logger *logging.LogTree) changeFileResult {
	if summary.InvalidateAll {
		return c.invalidateCache(logger)
	}
	var affectedProjects map[ID]struct{}
	var affectedFiles map[tspath.PathKey]struct{}
	var shouldInvalidateCache bool

	logger.Log("Summarizing file changes")
	hasExcessiveChanges := summary.HasExcessiveWatchEvents() && summary.IncludesWatchChangeOutsideNodeModules
	createdFiles := make(map[tspath.PathKey]tspath.RootedPath, summary.Created.Len())
	deletedFiles := make(map[tspath.PathKey]tspath.RootedPath, summary.Deleted.Len())
	createdOrDeletedConfigFiles := make(map[tspath.PathKey]struct{})
	createdOrChangedOrDeletedFiles := make(map[tspath.PathKey]struct{}, summary.Changed.Len()+summary.Created.Len()+summary.Deleted.Len())
	for uri := range summary.Changed.Keys() {
		fileName := uri.FileName()
		if tspath.ContainsIgnoredPath(fileName.AsPath()) {
			continue
		}
		path := c.fs.caseSensitivity.PathKey(tspath.RootedPath(fileName))
		baseName := path.BaseName()
		if c.isConfigBaseName(baseName) {
			createdOrDeletedConfigFiles[path] = struct{}{}
		}
		createdOrChangedOrDeletedFiles[path] = struct{}{}
	}
	for uri := range summary.Deleted.Keys() {
		filePath := uri.Path()
		if tspath.ContainsIgnoredPath(filePath) {
			continue
		}
		path := c.fs.caseSensitivity.PathKey(filePath)
		deletedFiles[path] = filePath
		baseName := path.BaseName()
		if c.isConfigBaseName(baseName) {
			createdOrDeletedConfigFiles[path] = struct{}{}
		}
		createdOrChangedOrDeletedFiles[path] = struct{}{}
	}
	for uri := range summary.Created.Keys() {
		filePath := uri.Path()
		if tspath.ContainsIgnoredPath(filePath) {
			continue
		}
		path := c.fs.caseSensitivity.PathKey(filePath)
		createdFiles[path] = filePath
		baseName := path.BaseName()
		if c.isConfigBaseName(baseName) {
			createdOrDeletedConfigFiles[path] = struct{}{}
		}
		createdOrChangedOrDeletedFiles[path] = struct{}{}
	}

	// Handle closed files - this ranges over config entries and could be combined
	// with the file change handling, but a separate loop is simpler and a snapshot
	// change with both closing and watch changes seems rare.
	for uri := range summary.Closed.Keys() {
		fileName := uri.FileName()
		path := c.fs.caseSensitivity.PathKey(tspath.RootedPath(fileName))
		c.didCloseFile(path)
	}

	// Handle changes to stored config files and their content mapper package manifests.
	logger.Log("Checking if any changed files are configuration files")
	for path := range createdOrChangedOrDeletedFiles {
		if entry, ok := c.configs.Load(path); ok {
			if hasExcessiveChanges {
				return c.invalidateCache(logger)
			}

			affectedProjects = core.CopyMapInto(affectedProjects, c.handleConfigChange(entry, logger))
			for extendingConfigPath := range entry.Value().retainingConfigs {
				if extendingConfigEntry, ok := c.configs.Load(extendingConfigPath); ok {
					affectedProjects = core.CopyMapInto(affectedProjects, c.handleConfigChange(extendingConfigEntry, logger))
				}
			}
			// This was a config file, so assume it's not also a root file
			delete(createdFiles, path)
		} else if path.BaseName() == "package.json" {
			manifestChanged := false
			c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
				if contentMapperManifestPath(entry.Value().commandLine, path) {
					affectedProjects = core.CopyMapInto(affectedProjects, c.handleConfigChange(entry, logger))
					manifestChanged = true
				}
				return true
			})
			if manifestChanged {
				c.invalidateContentMappers()
			}
		}
	}

	// Handle created/deleted files named "tsconfig.json" or "jsconfig.json"
	for path := range createdOrDeletedConfigFiles {
		if hasExcessiveChanges {
			return c.invalidateCache(logger)
		}
		directoryPath := path.Parent()
		c.configFileNames.Range(func(entry *dirty.MapEntry[tspath.PathKey, *configFileNames]) bool {
			if directoryPath.ContainsPath(entry.Key()) {
				if affectedFiles == nil {
					affectedFiles = make(map[tspath.PathKey]struct{})
				}
				affectedFiles[entry.Key()] = struct{}{}
				entry.Delete()
			}
			return true
		})
	}

	// Handle deletions of wildcard-included root files
	for path, filePath := range deletedFiles {
		c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
			entry.ChangeIf(
				func(config *configFileEntry) bool {
					if config.pendingReload != PendingReloadNone || config.commandLine == nil {
						return false
					}
					if config.commandLine.FilePaths().Has(path) {
						// If the file is included in FileNames() but not matched by literal "files", it must be
						// included via wildcard, which means a reload of filenames will remove it from the list.
						// (Files explicitly specified in "files" are always included in the ParsedCommandLine,
						// triggering a missing root file error during program construction.)
						return config.commandLine.GetMatchedFileSpec(tspath.RootedFilePathFromPath(filePath)) == ""
					}
					return false
				},
				func(config *configFileEntry) {
					config.pendingReload = PendingReloadFileNames
					if affectedProjects == nil {
						affectedProjects = make(map[ID]struct{})
					}
					maps.Copy(affectedProjects, config.retainingProjects)
					logger.Logf("Root files for config %s changed", entry.Key())
					shouldInvalidateCache = hasExcessiveChanges
				},
			)
			return !shouldInvalidateCache
		})
		if shouldInvalidateCache {
			return c.invalidateCache(logger)
		}
	}

	// Handle possible root file creation
	if len(createdFiles) > 0 {
		c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
			entry.ChangeIf(
				func(config *configFileEntry) bool {
					if config.commandLine == nil || config.rootFilesWatch == nil || config.pendingReload != PendingReloadNone {
						return false
					}
					logger.Logf("Checking if any of %d created files match root files for config %s", len(createdFiles), entry.Key())
					for path, filePath := range createdFiles {
						if config.commandLine.PossiblyMatchesFileName(tspath.RootedFilePathFromPath(filePath)) {
							return true
						}
						if config.commandLine.PossiblyMatchesDirectoryName(path) && c.fs.DirectoryExists(tspath.RootedDirectoryPathFromPath(filePath)) {
							// If we got a creation event for a directory, it's probably a symlink. We don't need to
							// test realpath here; this is enough confidence to trigger a filename reload.
							return true
						}
					}
					return false
				},
				func(config *configFileEntry) {
					config.pendingReload = PendingReloadFileNames
					if affectedProjects == nil {
						affectedProjects = make(map[ID]struct{})
					}
					maps.Copy(affectedProjects, config.retainingProjects)
					logger.Logf("Root files for config %s changed", entry.Key())
					shouldInvalidateCache = hasExcessiveChanges
				},
			)
			return !shouldInvalidateCache
		})
		if shouldInvalidateCache {
			return c.invalidateCache(logger)
		}
	}

	return changeFileResult{
		affectedProjects: affectedProjects,
		affectedFiles:    affectedFiles,
	}
}

func (c *configFileRegistryBuilder) handleConfigChange(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry], logger *logging.LogTree) map[ID]struct{} {
	var affectedProjects map[ID]struct{}
	changed := entry.ChangeIf(
		func(config *configFileEntry) bool { return config.pendingReload != PendingReloadFull },
		func(config *configFileEntry) { config.pendingReload = PendingReloadFull },
	)
	if changed {
		logger.Logf("Config file %s changed", entry.Key())
		affectedProjects = maps.Clone(entry.Value().retainingProjects)
	}

	return affectedProjects
}

func contentMapperManifestPath(commandLine *tsoptions.ParsedCommandLine, path tspath.PathKey) bool {
	if commandLine == nil {
		return false
	}
	for _, mapper := range commandLine.ContentMappers() {
		if mapper.Package != "" && mapper.ContributionID == "" && mapper.PackageDirectory != "" &&
			commandLine.CaseSensitivity().PathKey(tspath.RootedPath(mapper.PackageDirectory.ResolveFile("package.json"))) == path {
			return true
		}
	}
	return false
}

func (c *configFileRegistryBuilder) computeConfigFileName(fileName tspath.RootedFilePath, skipSearchInDirectoryOfFile bool, logger *logging.LogTree) tspath.RootedFilePath {
	searchDirectory := fileName.Directory()
	// Prefer custom config file if provided; search ancestors with correct skip behavior.
	if c.customConfigFileName != "" {
		skip := skipSearchInDirectoryOfFile
		if result, _ := searchDirectory.ForEachAncestorDirectory(func(directory tspath.RootedDirectoryPath) (result tspath.RootedFilePath, stop bool) {
			if !skip {
				customPath := directory.ResolveFile(c.customConfigFileName)
				if c.fs.FileExists(customPath) {
					return customPath, true
				}
			}
			if directory.AsPath().BaseName() == "node_modules" {
				return "", true
			}
			skip = false
			return "", false
		}); result != "" {
			logger.Logf("computeConfigFileName:: File: %s:: Result: %s", fileName, result)
			return result
		}
	}

	// When searching for ancestor of a config file, determine which config types to skip
	// in the starting directory. This matches TSServer's forEachConfigFileLocation behavior:
	// - For ancestor of tsconfig.json: skip tsconfig.json but still check jsconfig.json
	// - For ancestor of jsconfig.json: skip both tsconfig.json and jsconfig.json
	skipTsconfig := skipSearchInDirectoryOfFile
	skipJsconfig := skipSearchInDirectoryOfFile && fileName.BaseName() != "tsconfig.json"
	result, _ := searchDirectory.ForEachAncestorDirectory(func(directory tspath.RootedDirectoryPath) (result tspath.RootedFilePath, stop bool) {
		if !skipTsconfig {
			tsconfigPath := directory.ResolveFile("tsconfig.json")
			if c.fs.FileExists(tsconfigPath) {
				return tsconfigPath, true
			}
		}
		if !skipJsconfig {
			jsconfigPath := directory.ResolveFile("jsconfig.json")
			if c.fs.FileExists(jsconfigPath) {
				return jsconfigPath, true
			}
		}
		if directory.AsPath().BaseName() == "node_modules" {
			return "", true
		}
		skipTsconfig = false
		skipJsconfig = false
		return "", false
	})
	logger.Logf("computeConfigFileName:: File: %s:: Result: %s", fileName, result)
	if result == "" {
		return ""
	}
	return result
}

func (c *configFileRegistryBuilder) getConfigFileNameForFile(fileName tspath.RootedFilePath, path tspath.PathKey, logger *logging.LogTree) tspath.RootedFilePath {
	if fileName.IsDynamic() {
		return ""
	}

	if entry, ok := c.configFileNames.Get(path); ok {
		return entry.Value().nearestConfigFileName
	}

	configName := c.computeConfigFileName(fileName, false, logger)
	if c.isOpenFile(path) {
		c.configFileNames.Add(path, &configFileNames{
			nearestConfigFileName: configName,
		})
	}
	return configName
}

func (c *configFileRegistryBuilder) forEachConfigFileNameFor(path tspath.PathKey, cb func(configFileName tspath.RootedFilePath)) {
	if path.IsDynamic() {
		return
	}

	if entry, ok := c.configFileNames.Get(path); ok {
		configFileName := entry.Value().nearestConfigFileName
		for configFileName != "" {
			cb(configFileName)
			if ancestorConfigName, found := entry.Value().ancestors[configFileName]; found {
				configFileName = ancestorConfigName
			} else {
				return
			}
		}
	}
}

func (c *configFileRegistryBuilder) getAncestorConfigFileName(fileName tspath.RootedFilePath, path tspath.PathKey, configFileName tspath.RootedFilePath, logger *logging.LogTree) tspath.RootedFilePath {
	if fileName.IsDynamic() {
		return ""
	}

	entry, ok := c.configFileNames.Get(path)
	if !ok {
		return ""
	}

	if ancestorConfigName, found := entry.Value().ancestors[configFileName]; found {
		return ancestorConfigName
	}

	// Look for config in parent folders of config file
	result := c.computeConfigFileName(configFileName, true, logger)

	if c.isOpenFile(path) {
		entry.Change(func(value *configFileNames) {
			if value.ancestors == nil {
				value.ancestors = make(map[tspath.RootedFilePath]tspath.RootedFilePath)
			}
			value.ancestors[configFileName] = result
		})
	}
	return result
}

func (c *configFileRegistryBuilder) FS() vfs.FS {
	return c.fs
}

func (c *configFileRegistryBuilder) IsContentMapperPackageAllowed(packageDirectory tspath.RootedDirectoryPath) bool {
	if c.sessionOptions.InitialWorkspaceRoots == nil {
		return true
	}
	path := packageDirectory.AsPath()
	caseSensitivity := c.fs.CaseSensitivity()
	return slices.ContainsFunc(c.sessionOptions.InitialWorkspaceRoots, func(root tspath.RootedDirectoryPath) bool {
		if tspath.CaseSensitive.ContainsPath(root, path) {
			return true
		}
		// If some ancestor of the package directory matches the root only when
		// ignoring case (e.g. /a/root for root /a/Root), the two may be different
		// directories on a case-sensitive file system. Allow the package only if
		// that ancestor and the root have the same realpath.
		//
		// We compare the ancestor rather than the package directory itself so
		// that a mapper symlinked from inside the workspace to outside it is
		// still allowed.
		//
		// Realpath doesn't correct casing on every platform (e.g. macOS), so
		// this can reject a differently-cased path to the same directory.
		for ancestor := path; ; {
			if caseSensitivity.ComparePaths(ancestor, root.AsPath()) == 0 {
				return c.fs.Realpath(root.AsPath()) == c.fs.Realpath(ancestor)
			}
			parent := ancestor.Directory().AsPath()
			if parent == ancestor {
				return false
			}
			ancestor = parent
		}
	})
}

// GetExtendedConfig implements tsoptions.ExtendedConfigCache.
func (c *configFileRegistryBuilder) GetExtendedConfig(fileName tspath.RootedFilePath, path tspath.PathKey, resolutionStack []tspath.PathKey, fs vfs.FS) *tsoptions.ExtendedConfigCacheEntry {
	var content string
	fh := c.fs.GetFileByPath(fileName, path)
	if fh != nil {
		content = fh.Content()
	}

	args := ExtendedConfigParseArgs{
		FileName:        fileName,
		Content:         content,
		FS:              c.fs.source,
		ResolutionStack: resolutionStack,
		ConfigFS:        fs,
		Cache:           c,
	}
	entry := c.extendedConfigCache.LoadAndAcquire(path, c.snapshotID, args)
	var extendedPaths []tspath.PathKey
	for _, extendedFileName := range entry.ExtendedFileNames() {
		extendedPath := fs.CaseSensitivity().PathKey(extendedFileName.AsPath())
		if !slices.Contains(resolutionStack, extendedPath) {
			extendedPaths = append(extendedPaths, extendedPath)
		}
	}
	if !core.Every(extendedPaths, c.extendedConfigCache.Has) || !core.Every(extendedPaths, func(extendedPath tspath.PathKey) bool {
		return c.extendedConfigCache.TryAddOwner(extendedPath, c.snapshotID)
	}) {
		return c.extendedConfigCache.ParseAndAcquire(path, c.snapshotID, args, entry).ExtendedConfigCacheEntry
	}
	return entry.ExtendedConfigCacheEntry
}

func (c *configFileRegistryBuilder) Cleanup() {
	changed := false
	c.configs.Range(func(entry *dirty.SyncMapEntry[tspath.PathKey, *configFileEntry]) bool {
		entry.DeleteIf(func(value *configFileEntry) bool {
			shouldDelete := len(value.retainingProjects) == 0 && len(value.retainingOpenFiles) == 0 && len(value.retainingConfigs) == 0
			changed = changed || shouldDelete
			return shouldDelete
		})
		return true
	})
	if changed {
		c.invalidateContentMappers()
	}
}
