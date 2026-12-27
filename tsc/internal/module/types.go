package module

import (
	"fmt"
	"math/bits"
	"strings"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
)

type ResolutionHost interface {
	FS() vfs.FS
	GetCurrentDirectory() tspath.RootedDirectoryPath
}

type Resolver interface {
	BaseDirectory() tspath.RootedDirectoryPath
	ResolveModuleName(
		moduleName string,
		containingFile tspath.RootedFilePath,
		resolutionMode core.ResolutionMode,
		redirectedReference ResolvedProjectReference,
	) (*ResolvedModule, []DiagAndArgs, error)
	ResolveModuleNameFromDirectory(
		moduleName string,
		containingDirectory tspath.RootedDirectoryPath,
		resolutionMode core.ResolutionMode,
	) (*ResolvedModule, []DiagAndArgs, error)
	ResolveTypeReferenceDirective(
		typeReferenceDirectiveName string,
		containingFile tspath.RootedFilePath,
		resolutionMode core.ResolutionMode,
		redirectedReference ResolvedProjectReference,
	) (*ResolvedTypeReferenceDirective, []DiagAndArgs)
	GetResolutionData() *ResolutionData
}

type ModeAwareCacheKey struct {
	Name string
	Mode core.ResolutionMode
}

type ResolvedProjectReference interface {
	ConfigName() tspath.RootedFilePath
	CompilerOptions() *core.CompilerOptions
	ContentMapperExtensions() []string
	ContentMapperFileMatcher() *contentmapper.FileMatcher
}

type NodeResolutionFeatures int32

const (
	NodeResolutionFeaturesImports NodeResolutionFeatures = 1 << iota
	NodeResolutionFeaturesSelfName
	NodeResolutionFeaturesExports
	NodeResolutionFeaturesExportsPatternTrailers
	// allowing `#/` root imports in package.json imports field
	// not supported until mass adoption - https://github.com/nodejs/node/pull/60864
	NodeResolutionFeaturesImportsPatternRoot

	NodeResolutionFeaturesNone            NodeResolutionFeatures = 0
	NodeResolutionFeaturesAll                                    = NodeResolutionFeaturesImports | NodeResolutionFeaturesSelfName | NodeResolutionFeaturesExports | NodeResolutionFeaturesExportsPatternTrailers | NodeResolutionFeaturesImportsPatternRoot
	NodeResolutionFeaturesNode16Default                          = NodeResolutionFeaturesImports | NodeResolutionFeaturesSelfName | NodeResolutionFeaturesExports | NodeResolutionFeaturesExportsPatternTrailers
	NodeResolutionFeaturesNodeNextDefault                        = NodeResolutionFeaturesAll
	NodeResolutionFeaturesBundlerDefault                         = NodeResolutionFeaturesImports | NodeResolutionFeaturesSelfName | NodeResolutionFeaturesExports | NodeResolutionFeaturesExportsPatternTrailers | NodeResolutionFeaturesImportsPatternRoot
)

type PackageId struct {
	Name             string
	SubModuleName    string
	Version          string
	PeerDependencies string
}

func (p *PackageId) String() string {
	return fmt.Sprintf("%s@%s%s", p.PackageName(), p.Version, p.PeerDependencies)
}

func (p *PackageId) PackageName() string {
	if p.SubModuleName != "" {
		return p.Name + "/" + p.SubModuleName
	}
	return p.Name
}

type ResolvedModule struct {
	ResolutionDiagnostics        []*ast.Diagnostic
	ResolvedFileName             tspath.RootedFilePath
	ResolvedPath                 tspath.PathKey
	OriginalPath                 tspath.RootedFilePath
	Extension                    string
	ResolvedUsingTsExtension     bool
	ResolvedUsingExtraExtensions bool
	IsExternalLibraryImport      bool
	IsCustomResolution           bool
	PackageId                    PackageId
	AlternateResult              tspath.RootedFilePath
	// UnclaimedContentMapperFile is a file found during a failed resolution that was skipped
	// because its content mapper extension is outside every mapper's include.
	UnclaimedContentMapperFile tspath.RootedFilePath
}

func (r *ResolvedModule) IsResolved() bool {
	return r != nil && r.ResolvedFileName != ""
}

type ResolvedTypeReferenceDirective struct {
	ResolutionDiagnostics   []*ast.Diagnostic
	Primary                 bool
	ResolvedFileName        tspath.RootedFilePath
	ResolvedPath            tspath.PathKey
	OriginalPath            tspath.RootedFilePath
	PackageId               PackageId
	IsExternalLibraryImport bool
}

func (r *ResolvedTypeReferenceDirective) IsResolved() bool {
	return r.ResolvedFileName != ""
}

type extensions int32

const (
	extensionsTypeScript extensions = 1 << iota
	extensionsJavaScript
	extensionsDeclaration
	extensionsJson

	extensionsImplementationFiles = extensionsTypeScript | extensionsJavaScript
)

func (e extensions) String() string {
	result := make([]string, 0, bits.OnesCount(uint(e)))
	if e&extensionsTypeScript != 0 {
		result = append(result, "TypeScript")
	}
	if e&extensionsJavaScript != 0 {
		result = append(result, "JavaScript")
	}
	if e&extensionsDeclaration != 0 {
		result = append(result, "Declaration")
	}
	if e&extensionsJson != 0 {
		result = append(result, "JSON")
	}
	return strings.Join(result, ", ")
}

func (e extensions) Array() []string {
	result := []string{}
	if e&extensionsTypeScript != 0 {
		result = append(result, tspath.SupportedTSImplementationExtensions...)
	}
	if e&extensionsJavaScript != 0 {
		result = append(result, tspath.SupportedJSExtensionsFlat...)
	}
	if e&extensionsDeclaration != 0 {
		result = append(result, tspath.SupportedDeclarationExtensions...)
	}
	if e&extensionsJson != 0 {
		result = append(result, tspath.ExtensionJson)
	}
	return result
}
