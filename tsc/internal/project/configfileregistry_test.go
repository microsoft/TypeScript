package project

import (
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfsmock"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"gotest.tools/v3/assert"
)

func TestContentMapperWorkspaceDirectoryIdentity(t *testing.T) {
	t.Parallel()

	const root tspath.RootedDirectoryPath = "/workspace/Project"
	for _, test := range []struct {
		name      string
		directory tspath.RootedDirectoryPath
		aliasReal tspath.RootedPath
		allowed   bool
	}{
		{"alternate spelling of same directory", "/workspace/project/mapper", "/workspace/Project", true},
		{"alternate spelling of workspace root itself", "/workspace/project", "/workspace/Project", true},
		{"different directory", "/workspace/project/mapper", "/workspace/project", false},
		{"different directory with node_modules", "/workspace/project/node_modules/mapper", "/workspace/project", false},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			fs := &vfsmock.FSMock{
				CaseSensitivityFunc: func() tspath.CaseSensitivity { return tspath.CaseInsensitive },
				RealpathFunc: func(path tspath.RootedPath) tspath.RootedPath {
					if path == "/workspace/project" {
						return test.aliasReal
					}
					return path
				},
			}
			registry := &configFileRegistryBuilder{
				fs:             newSourceFS(false, newSnapshotFSBuilder(fs, nil, nil, nil, nil, nil, lsproto.PositionEncodingKindUTF16)),
				sessionOptions: &SessionOptions{InitialWorkspaceRoots: []tspath.RootedDirectoryPath{root}},
			}
			assert.Equal(t, registry.IsContentMapperPackageAllowed(test.directory), test.allowed)
		})
	}
}

func TestContentMapperSelectorPatternIntersection(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		include, want string
	}{
		{"**/foo*", "**/foo*.vue"},
		{"**/*.v*", "**/*.v*"},
		{"**/fo?", "**/fo?"},
		{"**/*oml", "**/*oml"},
		{"*v*", "*v*"},
		{"**/[page].vue", "**/?page?.vue"},
		{"**/{page}.vue", "**/?page?.vue"},
		{"[page]", "?page?/**/*.vue"},
	} {
		got, ok := contentMapperSelectorPattern(test.include, ".vue")
		assert.Assert(t, ok)
		assert.Equal(t, got, test.want)
	}
}

func TestContentMapperSelectorIncludes(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name, directory, include, base string
		extended, withoutSourceFile    bool
	}{
		{name: "configDir", directory: "/project", include: "${configDir}/local", base: "/project/local"},
		{name: "inherited", directory: "/project", include: "src", extended: true, base: "/shared/src"},
		{name: "rooted", directory: "/project", include: "/shared/src", base: "/shared/src"},
		{name: "without source file", directory: "/project", include: "src", withoutSourceFile: true, base: "/project/src"},
		{name: "Windows", directory: "c:/project", include: "../shared/src", base: "c:/shared/src"},
		{name: "Windows separators", directory: "c:/project", include: `c:\\shared\\src`, base: "c:/shared/src"},
		{name: "current directory", directory: "/project", include: ".", base: "/project"},
		{name: "trailing current directory", directory: "/project", include: "src/.", base: "/project/src"},
		{name: "filesystem root", directory: "/project", include: "/", base: "/"},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			configText := `{"contentMappers": [{"package": "mapper", "include": ["` + test.include + `"]}]}`
			files := map[string]string{
				test.directory + "/tsconfig.json": configText,
				test.directory + "/index.ts":      "",
				test.directory + "/node_modules/mapper/package.json": `{
					"name": "mapper", "typescript": {"contentMapper": {"exec": ["run"], "extensions": [".toml"]}}
				}`,
			}
			if test.extended {
				// Inherited includes stay relative to the base config, not the extending project.
				files["/shared/base.json"] = configText
				files["/shared/node_modules/mapper/package.json"] = files[test.directory+"/node_modules/mapper/package.json"]
				files[test.directory+"/tsconfig.json"] = `{"extends": "../shared/base.json"}`
			}
			fs := vfstest.FromMap(files, tspath.CaseSensitive)
			config, errors := tsoptions.GetParsedCommandLineOfConfigFile(
				tspath.RootedFilePathFromAbsolute(test.directory+"/tsconfig.json"),
				&core.CompilerOptions{RunExternalCode: core.TSTrue}, nil, tsoptions.NewDefaultParseConfigHost(fs), nil,
			)
			assert.Equal(t, len(errors), 0)
			assert.Equal(t, len(config.Errors), 0)
			if test.withoutSourceFile {
				config.ConfigFile = nil
			}
			got := collectConfiguredContentMappers([]*tsoptions.ParsedCommandLine{config})
			assert.DeepEqual(t, got.selectors, []ContentMapperSelector{{
				Base: tspath.RootedDirectoryPathFromAbsolute(test.base), Pattern: "**/*.toml", Extension: ".toml",
			}})
		})
	}
}
