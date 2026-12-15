package tsoptions

import (
	"maps"
	"slices"
	"strings"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/module"
	"github.com/microsoft/TypeScript/tsc/internal/packagejson"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
)

// ContentMapperEntry is an unresolved content mapper configuration entry, matching
// a tsconfig's top-level "contentMappers" element.
type ContentMapperEntry struct {
	Package             string
	Extensions          []string
	Include             []string
	HasOutputExtensions bool
	OutputExtensions    map[string]string
	Options             json.Value
}

// ContentMappersConfig is an unresolved set of content mapper entries and the directory
// from which their packages and relative include patterns resolve.
type ContentMappersConfig struct {
	Directory tspath.RootedDirectoryPath
	Entries   []ContentMapperEntry
}

// ResolveContentMappers resolves and validates content mapper entries against host,
// resolving package specifiers and relative include patterns from directory.
func ResolveContentMappers(
	entries []ContentMapperEntry,
	directory tspath.RootedDirectoryPath,
	compilerOptions *core.CompilerOptions,
	host ParseConfigHost,
) ([]*contentmapper.Mapper, []*ast.Diagnostic) {
	mappers, _, errors := resolveContentMappers(
		entries,
		directory.ResolveFile("tsconfig.json"),
		directory,
		compilerOptions,
		host,
		nil, /*sourceFile*/
		nil, /*entryIndices*/
	)
	return mappers, errors
}

func resolveContentMappers(
	entries []ContentMapperEntry,
	containingFile tspath.RootedFilePath,
	basePath tspath.RootedDirectoryPath,
	compilerOptions *core.CompilerOptions,
	host ParseConfigHost,
	sourceFile *ast.SourceFile,
	entryIndices []int,
) ([]*contentmapper.Mapper, []string, []*ast.Diagnostic) {
	if len(entries) == 0 {
		return nil, nil, nil
	}
	fs := host.FS()
	var errors []*ast.Diagnostic
	type resolvedMapperMeta struct {
		entryIndex          int
		hasExtensions       bool
		hasOutputExtensions bool
	}
	entryIndex := func(i int) int {
		if entryIndices != nil {
			return entryIndices[i]
		}
		return i
	}
	setLocation := func(diagnostic *ast.Diagnostic, idx int, property string) *ast.Diagnostic {
		if sourceFile == nil {
			return diagnostic
		}
		return setContentMapperDiagnosticLocation(diagnostic, sourceFile, getContentMapperSyntax(sourceFile, idx, property))
	}

	var contentMappers []*contentmapper.Mapper
	mapperMeta := make(map[*contentmapper.Mapper]resolvedMapperMeta, len(entries))
	for i, entry := range entries {
		idx := entryIndex(i)
		if entry.Package == "" {
			errors = append(errors, setLocation(
				ast.NewCompilerDiagnostic(diagnostics.Compiler_option_0_requires_a_value_of_type_1, "contentMapper.package", "string"),
				idx,
				"package",
			))
			continue
		}
		var options json.Value
		if len(entry.Options) > 0 {
			options = entry.Options.Clone()
			if err := options.Compact(); err != nil || options.Kind() != '{' {
				errors = append(errors, setLocation(
					ast.NewCompilerDiagnostic(diagnostics.Compiler_option_0_requires_a_value_of_type_1, "contentMapper.options", "object"),
					idx,
					"options",
				))
				continue
			}
		}
		hasExtensions := entry.Extensions != nil
		mapper := &contentmapper.Mapper{
			Definition: contentmapper.Definition{
				Package:          entry.Package,
				Extensions:       slices.Clone(entry.Extensions),
				Include:          slices.Clone(entry.Include),
				OutputExtensions: maps.Clone(entry.OutputExtensions),
				Options:          options,
			},
		}
		manifest, packageDirectory, diagnostic := resolveContentMapperManifest(host, containingFile, mapper.Package)
		mapper.PackageDirectory = packageDirectory
		if diagnostic != nil {
			errors = append(errors, setLocation(diagnostic, idx, "package"))
		} else {
			mapper.Manifest = manifest
			if !hasExtensions {
				mapper.Extensions = slices.Clone(manifest.DefaultExtensions)
				if mapper.Extensions == nil {
					errors = append(errors, setLocation(
						ast.NewCompilerDiagnostic(diagnostics.Content_mapper_0_must_specify_extensions_in_tsconfig_or_its_package_manifest, mapper.Package),
						idx,
						"package",
					))
					continue
				}
			}
			if !entry.HasOutputExtensions {
				mapper.Definition.OutputExtensions = maps.Clone(manifest.DefaultOutputExtensions)
			}
		}
		for _, spec := range mapper.Include {
			if diagnostic := specToDiagnostic(spec, true, basePath); diagnostic != nil {
				errors = append(errors, setLocation(ast.NewCompilerDiagnostic(diagnostic, spec), idx, "include"))
			}
		}
		if substituted := getSubstitutedStringArrayWithConfigDirTemplate(mapper.Include, basePath); substituted != nil {
			mapper.Include = substituted
		}
		contentMappers = append(contentMappers, mapper)
		mapperMeta[mapper] = resolvedMapperMeta{
			entryIndex:          idx,
			hasExtensions:       hasExtensions,
			hasOutputExtensions: entry.HasOutputExtensions,
		}
	}

	totalContentMapperExtensions := 0
	for _, mapper := range contentMappers {
		totalContentMapperExtensions += len(mapper.Definition.Extensions)
	}
	seenContentMapperExtensions := make(map[string]struct{}, totalContentMapperExtensions)
	contentMapperExtensions := make([]string, 0, totalContentMapperExtensions)
	canonicalExtension := func(extension string) string {
		return fs.CaseSensitivity().Canonicalize(extension)
	}
	for _, mapper := range contentMappers {
		meta := mapperMeta[mapper]
		validExtensions := make([]string, 0, len(mapper.Definition.Extensions))
		seenMapperExtensions := make(map[string]struct{}, len(mapper.Definition.Extensions))
		for _, ext := range mapper.Definition.Extensions {
			var extNode *ast.Node
			if sourceFile != nil {
				extNode = getContentMapperExtensionSyntax(sourceFile, meta.entryIndex, ext)
				if !meta.hasExtensions {
					extNode = getContentMapperSyntax(sourceFile, meta.entryIndex, "package")
				}
			}
			canonicalExt := canonicalExtension(ext)
			switch {
			case !strings.HasPrefix(ext, "."):
				errors = append(errors, setContentMapperDiagnosticLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_file_extension_0_must_begin_with_a, ext), sourceFile, extNode))
			case strings.ContainsAny(ext, "/\\"):
				errors = append(errors, setContentMapperDiagnosticLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_extension_0_must_not_contain_path_separators, ext), sourceFile, extNode))
			case contentmapper.HasReservedSourceExtension(ext):
				errors = append(errors, setContentMapperDiagnosticLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_file_extension_0_cannot_be_registered_because_it_ends_in_a_built_in_extension, ext), sourceFile, extNode))
			default:
				_, seenByMapper := seenMapperExtensions[canonicalExt]
				_, seenByFallback := seenContentMapperExtensions[canonicalExt]
				if seenByMapper || seenByFallback && mapper.Include == nil {
					errors = append(errors, setContentMapperDiagnosticLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_file_extension_0_is_registered_by_more_than_one_content_mapper, ext), sourceFile, extNode))
				} else {
					seenMapperExtensions[canonicalExt] = struct{}{}
					if mapper.Include == nil {
						seenContentMapperExtensions[canonicalExt] = struct{}{}
					}
					contentMapperExtensions = append(contentMapperExtensions, ext)
					validExtensions = append(validExtensions, ext)
				}
			}
		}
		mapper.Definition.Extensions = validExtensions
		for _, sourceExtension := range slices.Sorted(maps.Keys(mapper.Definition.OutputExtensions)) {
			outputExtension := mapper.Definition.OutputExtensions[sourceExtension]
			if strings.ContainsAny(sourceExtension, "/\\") {
				errors = append(errors, setLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_extension_0_must_not_contain_path_separators, sourceExtension), meta.entryIndex, "outputExtensions"))
			} else if !contentmapper.IsValidExtension(sourceExtension) {
				errors = append(errors, setLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_output_extension_0_must_be_non_empty_and_begin_with_a, sourceExtension), meta.entryIndex, "outputExtensions"))
			}
			if strings.ContainsAny(outputExtension, "/\\") {
				errors = append(errors, setLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_extension_0_must_not_contain_path_separators, outputExtension), meta.entryIndex, "outputExtensions"))
			} else if !contentmapper.IsValidExtension(outputExtension) {
				errors = append(errors, setLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_output_extension_0_must_be_non_empty_and_begin_with_a, outputExtension), meta.entryIndex, "outputExtensions"))
			}
			if meta.hasOutputExtensions && !slices.ContainsFunc(validExtensions, func(extension string) bool {
				return canonicalExtension(extension) == canonicalExtension(sourceExtension)
			}) {
				errors = append(errors, setLocation(ast.NewCompilerDiagnostic(diagnostics.Content_mapper_output_extension_mapping_source_0_is_not_registered_by_this_content_mapper, sourceExtension), meta.entryIndex, "outputExtensions"))
			}
		}
	}
	if len(contentMappers) > 0 {
		rewriteRelativeImportExtensions := compilerOptions != nil && compilerOptions.RewriteRelativeImportExtensions.IsTrue()
		resolvedContentMappers := make([]*contentmapper.Mapper, 0, len(contentMappers))
		for _, mapper := range contentMappers {
			if mapper.Name == "" {
				// Manifest resolution failed.
				continue
			}
			for _, sourceExtension := range mapper.Definition.Extensions {
				outputExtension, ok := getContentMapperOutputExtension(mapper.Definition.OutputExtensions, sourceExtension, fs.CaseSensitivity().IsCaseInsensitive())
				identity := sourceExtension == outputExtension || fs.CaseSensitivity().IsCaseInsensitive() && strings.EqualFold(sourceExtension, outputExtension)
				if ok && !identity && !rewriteRelativeImportExtensions {
					errors = append(errors, setLocation(
						ast.NewCompilerDiagnostic(diagnostics.Content_mapper_output_extension_mapping_from_0_to_1_requires_rewriteRelativeImportExtensions_to_be_enabled, sourceExtension, outputExtension),
						mapperMeta[mapper].entryIndex,
						"",
					))
				}
			}
			resolvedContentMappers = append(resolvedContentMappers, mapper)
		}
		contentMappers = resolvedContentMappers
		contentMapperExtensions = core.FlatMap(contentMappers, func(mapper *contentmapper.Mapper) []string {
			return mapper.Definition.Extensions
		})
	}
	type extensionOutput struct {
		extension, output string
		mapper            *contentmapper.Mapper
		mapped            bool
	}
	var extensionOutputs []extensionOutput
	for _, mapper := range contentMappers {
		for _, extension := range mapper.Extensions {
			output, ok := getContentMapperOutputExtension(mapper.Definition.OutputExtensions, extension, fs.CaseSensitivity().IsCaseInsensitive())
			if !ok {
				output = extension
			}
			extensionOutputs = append(extensionOutputs, extensionOutput{
				extension: canonicalExtension(extension), output: canonicalExtension(output), mapper: mapper, mapped: ok,
			})
		}
	}
	for i, extension := range extensionOutputs {
		for _, other := range extensionOutputs[i+1:] {
			if extension.mapper == other.mapper {
				continue
			}
			longer, shorter := extension, other
			if len(longer.extension) < len(shorter.extension) {
				longer, shorter = shorter, longer
			}
			if !strings.HasSuffix(longer.extension, shorter.extension) || longer.mapper.Include == nil && shorter.mapper.Include == nil {
				continue
			}
			// A runtime rewrite cannot select an include filter. Compare resulting names:
			// .part.vue -> .js and .vue -> .js remove different amounts of the source name.
			if longer.output != strings.TrimSuffix(longer.extension, shorter.extension)+shorter.output {
				message := diagnostics.Content_mapper_0_is_also_registered_for_the_extension_1_but_has_a_conflicting_outputExtensions_mapping_Each_registration_for_this_extension_must_produce_the_same_output_file_name
				if !extension.mapped {
					message = diagnostics.Content_mapper_0_is_also_registered_for_the_extension_1_but_has_no_outputExtensions_mapping_Each_registration_for_this_extension_must_produce_the_same_output_file_name
				}
				extensionMeta := mapperMeta[extension.mapper]
				relatedMessage := diagnostics.The_conflicting_mapper_registration_is_declared_here
				if extension.mapped && !extensionMeta.hasOutputExtensions {
					relatedMessage = diagnostics.The_conflicting_mapper_registration_is_declared_here_Its_outputExtensions_setting_is_inherited_from_the_mapper_s_package_json
				}
				diagnostic := setLocation(
					ast.NewCompilerDiagnostic(message, extension.mapper.Package, extension.extension),
					mapperMeta[other.mapper].entryIndex,
					"",
				)
				diagnostic.AddRelatedInfo(setLocation(
					ast.NewCompilerDiagnostic(relatedMessage),
					extensionMeta.entryIndex,
					"",
				))
				errors = append(errors, diagnostic)
			}
		}
	}
	return contentMappers, core.Deduplicate(contentMapperExtensions), errors
}

// resolveContentMapperManifest locates packageName as a directory path relative to containingFile or in
// node_modules (walking up via node module resolution) and reads its package.json to produce the mapper's manifest
// and package directory. It never executes the package. On failure it returns a diagnostic describing why
// the mapper could not be resolved; on success the diagnostic is nil.
type contentMapperResolutionHost struct {
	fs               vfs.FS
	currentDirectory tspath.RootedDirectoryPath
}

func (h *contentMapperResolutionHost) FS() vfs.FS {
	return h.fs
}

func (h *contentMapperResolutionHost) GetCurrentDirectory() tspath.RootedDirectoryPath {
	return h.currentDirectory
}

func resolveContentMapperManifest(host ParseConfigHost, containingFile tspath.RootedFilePath, packageName string) (contentmapper.Manifest, tspath.RootedDirectoryPath, *ast.Diagnostic) {
	fs := host.FS()
	resolver := module.NewResolver(module.ResolverOptions{
		Host:            &contentMapperResolutionHost{fs: fs, currentDirectory: containingFile.Directory()},
		CompilerOptions: &core.CompilerOptions{ModuleResolution: core.ModuleResolutionKindBundler},
	})
	resolved := resolver.ResolvePackageDirectory(packageName, containingFile, core.ResolutionModeNone, nil)
	if resolved == nil || resolved.ResolvedFileName == "" {
		return contentmapper.Manifest{}, "", ast.NewCompilerDiagnostic(diagnostics.The_content_mapper_package_0_could_not_be_resolved, packageName)
	}
	logicalPackageDirectory := resolved.OriginalPath
	if logicalPackageDirectory == "" {
		logicalPackageDirectory = resolved.ResolvedFileName
	}
	logicalPackageDirectoryPath := tspath.RootedDirectoryPathFromPath(tspath.RootedPath(logicalPackageDirectory))
	if !host.IsContentMapperPackageAllowed(logicalPackageDirectoryPath) {
		return contentmapper.Manifest{}, "", ast.NewCompilerDiagnostic(diagnostics.The_content_mapper_package_0_is_outside_the_open_workspace_and_will_not_be_loaded, packageName)
	}
	packageDirectory := tspath.RootedDirectoryPathFromPath(tspath.RootedPath(resolved.ResolvedFileName))

	packageJsonPath := packageDirectory.ResolveFile("package.json")
	contents, ok := fs.ReadFile(packageJsonPath)
	if !ok {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(diagnostics.The_content_mapper_package_0_could_not_be_resolved, packageName)
	}
	fields, err := packagejson.Parse([]byte(contents))
	if err != nil {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(diagnostics.The_package_json_of_the_content_mapper_package_0_could_not_be_parsed, packageName)
	}
	name, _ := fields.Name.GetValue()
	if name == "" {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(diagnostics.The_package_json_of_the_content_mapper_package_0_does_not_specify_a_name, packageName)
	}
	version, _ := fields.Version.GetValue()

	// A content mapper package must declare how to run it: a "typescript.contentMapper" object with a non-empty
	// "exec" array of strings.
	cm, ok := fields.ContentMapper.GetValue()
	if !ok {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(diagnostics.The_package_json_of_the_content_mapper_package_0_does_not_declare_a_typescript_contentMapper_object, packageName)
	}
	exec, ok := cm.Exec.GetValue()
	if !ok || len(exec) == 0 {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(diagnostics.The_typescript_contentMapper_exec_of_the_content_mapper_package_0_must_be_a_non_empty_array_of_strings, packageName)
	}
	compilerOptions, _ := cm.CompilerOptions.GetValue()
	extensions, valid := cm.Extensions.GetValue()
	if cm.Extensions.IsPresent() && !valid {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(
			diagnostics.Compiler_option_0_requires_a_value_of_type_1, "typescript.contentMapper.extensions", "string[]",
		)
	}
	dynamicConfig, _ := cm.DynamicConfig.GetValue()
	outputExtensions, valid := cm.OutputExtensions.GetValue()
	if cm.OutputExtensions.IsPresent() && !valid {
		return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(
			diagnostics.The_typescript_contentMapper_outputExtensions_of_the_content_mapper_package_0_must_be_an_object_with_string_values,
			packageName,
		)
	}
	for _, source := range slices.Sorted(maps.Keys(outputExtensions)) {
		output := outputExtensions[source]
		for _, extension := range []string{source, output} {
			if strings.ContainsAny(extension, "/\\") {
				return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(
					diagnostics.Content_mapper_extension_0_must_not_contain_path_separators,
					extension,
				)
			}
		}
		if !contentmapper.IsValidExtension(source) || !contentmapper.IsValidExtension(output) {
			return contentmapper.Manifest{}, packageDirectory, ast.NewCompilerDiagnostic(
				diagnostics.The_typescript_contentMapper_outputExtensions_of_the_content_mapper_package_0_contains_an_invalid_mapping_from_1_to_2_Extensions_must_be_non_empty_and_begin_with_a,
				packageName,
				source,
				output,
			)
		}
	}
	return contentmapper.Manifest{Name: name, Version: version, Exec: exec, CompilerOptions: compilerOptions, DynamicConfig: dynamicConfig, DefaultOutputExtensions: outputExtensions, DefaultExtensions: extensions}, packageDirectory, nil
}
