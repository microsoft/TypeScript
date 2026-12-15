package module

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func TestStaticResolver(t *testing.T) {
	t.Parallel()

	fs := vfstest.FromMap(map[string]string{
		"/repo/node_modules/fallback/package.json": `{"name":"fallback","types":"index.d.ts"}`,
		"/repo/node_modules/fallback/index.d.ts":   "export {};",
	}, tspath.CaseSensitive)
	fallback := NewResolver(ResolverOptions{
		Host: &resolutionTestInputs{fs: fs, cwd: "/repo"},
		CompilerOptions: &core.CompilerOptions{
			Module:           core.ModuleKindESNext,
			ModuleResolution: core.ModuleResolutionKindBundler,
		},
	})
	esm := core.ResolutionModeESM
	resolutions, err := NewStaticResolutions(
		[]StaticResolutionEntry{
			{ModuleName: "provided", Result: &ResolvedModule{ResolvedFileName: "/global.d.ts"}},
			{ModuleName: "provided", ContainingDirectory: "/repo/src", Result: &ResolvedModule{ResolvedFileName: "/directory.d.ts"}},
			{ModuleName: "provided", ResolutionMode: &esm, Result: &ResolvedModule{ResolvedFileName: "/esm.d.ts"}},
			{ModuleName: "provided", ContainingDirectory: "/repo/src", ResolutionMode: &esm, Result: &ResolvedModule{ResolvedFileName: "/directory-esm.d.ts"}},
			{ModuleName: "unresolved"},
		},
		true,
		"/repo",
		tspath.CaseSensitive,
	)
	assert.NilError(t, err)
	resolver := NewStaticResolver(fallback, resolutions)

	tests := []struct {
		name             string
		containingFile   tspath.RootedFilePath
		mode             core.ResolutionMode
		resolvedFileName tspath.RootedFilePath
	}{
		{name: "provided", containingFile: "/repo/src/index.ts", mode: core.ResolutionModeESM, resolvedFileName: "/directory-esm.d.ts"},
		{name: "provided", containingFile: "/repo/src/index.ts", mode: core.ResolutionModeCommonJS, resolvedFileName: "/directory.d.ts"},
		{name: "provided", containingFile: "/repo/other/index.ts", mode: core.ResolutionModeESM, resolvedFileName: "/esm.d.ts"},
		{name: "provided", containingFile: "/repo/other/index.ts", mode: core.ResolutionModeCommonJS, resolvedFileName: "/global.d.ts"},
		{name: "fallback", containingFile: "/repo/src/index.ts", mode: core.ResolutionModeESM, resolvedFileName: "/repo/node_modules/fallback/index.d.ts"},
		{name: "unresolved", containingFile: "/repo/src/index.ts", mode: core.ResolutionModeESM},
	}
	for _, test := range tests {
		result, _, err := resolver.ResolveModuleName(test.name, test.containingFile, test.mode, nil)
		assert.NilError(t, err)
		if test.resolvedFileName == "" {
			assert.Assert(t, result == nil)
		} else {
			assert.Equal(t, result.ResolvedFileName, test.resolvedFileName)
		}
	}
}

func TestStaticResolverContentMapperExtensions(t *testing.T) {
	t.Parallel()

	fs := vfstest.FromMap(map[string]string{
		"/repo/src/widget.comp":   "<script>export const x = 1;</script>",
		"/repo/other/widget.comp": "<script>export const x = 2;</script>",
	}, tspath.CaseSensitive)
	host := &resolutionTestInputs{fs: fs, cwd: "/repo"}
	resolutions, err := NewStaticResolutions(
		[]StaticResolutionEntry{
			{
				ModuleName: "@ws/widget",
				Result: &ResolvedModule{
					ResolvedFileName: "/repo/src/widget.comp",
					ResolvedPath:     tspath.CaseSensitive.PathKey("/repo/src/widget.comp"),
				},
			},
			{
				ModuleName: "@ws/other",
				Result: &ResolvedModule{
					ResolvedFileName: "/repo/other/widget.comp",
					ResolvedPath:     tspath.CaseSensitive.PathKey("/repo/other/widget.comp"),
				},
			},
		},
		false,
		"/repo",
		tspath.CaseSensitive,
	)
	assert.NilError(t, err)

	withMappers := NewStaticResolver(NewResolver(ResolverOptions{
		Host: host,
		CompilerOptions: &core.CompilerOptions{
			Module:           core.ModuleKindPreserve,
			ModuleResolution: core.ModuleResolutionKindBundler,
		},
		ContentMappers: &ContentMapperResolution{
			Extensions: []string{".comp"},
			FileMatcher: contentmapper.NewFileMatcher([]*contentmapper.Mapper{{
				Definition: contentmapper.Definition{
					Extensions: []string{".comp"},
					Include:    []string{"src"},
				},
			}}, "/repo", tspath.CaseSensitive),
		},
	}), resolutions)

	claimed, _, err := withMappers.ResolveModuleName("@ws/widget", "/repo/src/main.ts", core.ResolutionModeESM, nil)
	assert.NilError(t, err)
	assert.Assert(t, claimed != nil)
	assert.Equal(t, claimed.ResolvedFileName, tspath.RootedFilePath("/repo/src/widget.comp"))
	assert.Equal(t, claimed.Extension, ".comp")
	assert.Equal(t, claimed.ResolvedUsingExtraExtensions, true)

	unclaimed, _, err := withMappers.ResolveModuleName("@ws/other", "/repo/src/main.ts", core.ResolutionModeESM, nil)
	assert.NilError(t, err)
	assert.Assert(t, unclaimed != nil)
	assert.Equal(t, unclaimed.Extension, "")
	assert.Equal(t, unclaimed.ResolvedUsingExtraExtensions, false)

	// Reusing the same StaticResolutions without content mappers must not observe mutated state.
	withoutMappers := NewStaticResolver(NewResolver(ResolverOptions{
		Host: host,
		CompilerOptions: &core.CompilerOptions{
			Module:           core.ModuleKindPreserve,
			ModuleResolution: core.ModuleResolutionKindBundler,
		},
	}), resolutions)
	plain, _, err := withoutMappers.ResolveModuleName("@ws/widget", "/repo/src/main.ts", core.ResolutionModeESM, nil)
	assert.NilError(t, err)
	assert.Assert(t, plain != nil)
	assert.Equal(t, plain.Extension, "")
	assert.Equal(t, plain.ResolvedUsingExtraExtensions, false)
}
