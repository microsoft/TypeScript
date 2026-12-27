package lsp

import (
	"io"
	"slices"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/project"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

func stringSlice(values ...string) *[]string { return &values }

func TestContentMapperNodeExecutablePath(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name    string
		options string
		command []string
		want    []string
	}{
		{"default", `{}`, []string{"node", "mapper.js"}, []string{"node", "mapper.js"}},
		{"empty path", `{"nodeExecutablePath":""}`, []string{"node", "mapper.js"}, []string{"node", "mapper.js"}},
		{"override", `{"nodeExecutablePath":"/VS Code/Code"}`, []string{"node", "--no-warnings", "mapper.js"}, []string{"/VS Code/Code", "--no-warnings", "mapper.js"}},
		{"explicit path", `{"nodeExecutablePath":"/VS Code/Code"}`, []string{"/custom/node", "mapper.js"}, []string{"/custom/node", "mapper.js"}},
		{"other command", `{"nodeExecutablePath":"/VS Code/Code"}`, []string{"mapper", "serve"}, []string{"mapper", "serve"}},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			options := &lsproto.InitializationOptions{}
			assert.NilError(t, json.Unmarshal([]byte(test.options), options))
			var stderr strings.Builder
			called := false
			server := &Server{
				initializationOptions: options,
				spawn: func(command []string, dir string, writer io.Writer) (io.ReadWriteCloser, error) {
					called = true
					assert.DeepEqual(t, command, test.want)
					assert.Equal(t, dir, "/project")
					assert.Assert(t, writer == &stderr)
					return nil, io.EOF
				},
			}
			original := slices.Clone(test.command)
			_, err := server.contentMapperSpawner().Spawn(test.command, "/project", &stderr)
			assert.Assert(t, called)
			assert.ErrorIs(t, err, io.EOF)
			assert.DeepEqual(t, test.command, original)
		})
	}
}

func TestContentMapperDocumentPattern(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		base             tspath.RootedDirectoryPath
		baseURI, pattern string
	}{
		{"/project/local", "file:///project/local", "**/*.toml"},
		{"c:/shared/src", "file:///c%3A/shared/src", "**/*.toml"},
		{"/project", "file:///project", "file.toml"},
		{"/", "file:///", "**/*.toml"},
	} {
		selector := project.ContentMapperSelector{Base: test.base, Pattern: test.pattern}
		got := contentMapperDocumentPattern(selector, true)
		assert.Assert(t, got.Pattern == nil)
		assert.Equal(t, string(*got.RelativePattern.BaseUri.URI), test.baseURI)
		assert.Equal(t, got.RelativePattern.Pattern, test.pattern)
		got = contentMapperDocumentPattern(selector, false)
		assert.Assert(t, got.RelativePattern == nil)
		assert.Equal(t, *got.Pattern, tspath.CombinePaths(test.base.AsString(), test.pattern))
	}
	for _, supported := range []bool{false, true} {
		got := contentMapperDocumentPattern(project.ContentMapperSelector{Pattern: "**/*.toml"}, supported)
		assert.Equal(t, *got.Pattern, "**/*.toml")
		assert.Assert(t, got.RelativePattern == nil)
	}
}

func TestContentMapperLoggerRequiresTrace(t *testing.T) {
	t.Parallel()
	var output strings.Builder
	server := &Server{stderr: &output}
	server.logger = newLogger(server)
	logger := server.contentMapperLogger()
	logger("hidden")
	assert.Equal(t, output.String(), "")
	server.logger.SetVerbosity(lsproto.LogVerbosityTrace)
	logger("visible")
	assert.Assert(t, strings.Contains(output.String(), "visible"))
}

func TestParseContentMapperContributions(t *testing.T) {
	t.Parallel()
	version := "2.3.4"
	cwd := "/workspace/mapper"
	compilerOptions := []string{"strict"}
	outputExtensions := map[string]string{".vue": ".js"}
	options := map[string]any{"mode": "embedded"}
	contributions, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{
		{
			ContributorId: "publisher.extension",
			Extensions:    stringSlice(".vue"),
			InferredProjectContribution: &lsproto.InferredProjectContentMapperContribution{
				Options: &options,
				Manifest: &lsproto.ContentMapperManifest{
					Name:             "Vue mapper",
					Version:          &version,
					Exec:             []string{"node", "mapper.js"},
					Cwd:              &cwd,
					CompilerOptions:  &compilerOptions,
					Extensions:       stringSlice(".toml"),
					OutputExtensions: &outputExtensions,
				},
			},
		},
		{
			ContributorId: "publisher.extension",
			Extensions:    stringSlice(".svelte"),
		},
	})
	assert.NilError(t, err)
	assert.Equal(t, len(contributions.Mappers), 1)
	assert.DeepEqual(t, contributions.Extensions, []string{".vue"})
	mapper := contributions.Mappers[0]
	assert.Equal(t, mapper.Identity(), "publisher.extension[0] (Vue mapper@2.3.4)")
	assert.Equal(t, mapper.PackageDirectory.AsString(), cwd)
	assert.DeepEqual(t, mapper.Manifest.DefaultExtensions, []string{".toml"})
	assert.DeepEqual(t, mapper.Definition.Extensions, []string{".vue"})
	assert.DeepEqual(t, mapper.Manifest.DefaultOutputExtensions, map[string]string{".vue": ".js"})
	assert.DeepEqual(t, mapper.Definition.OutputExtensions, map[string]string{".vue": ".js"})
	outputExtensions[".vue"] = ".mjs"
	assert.Equal(t, mapper.Definition.OutputExtensions[".vue"], ".js")
	mapper.Manifest.DefaultOutputExtensions[".vue"] = ".cjs"
	assert.Equal(t, mapper.Definition.OutputExtensions[".vue"], ".js")
	assert.Equal(t, string(mapper.Definition.Options), `{"mode":"embedded"}`)
}

func TestParseContentMapperContributionsRejectsConflictingInlineMappers(t *testing.T) {
	t.Parallel()
	inferredProjectContribution := func(name string) *lsproto.InferredProjectContentMapperContribution {
		return &lsproto.InferredProjectContentMapperContribution{Manifest: &lsproto.ContentMapperManifest{Name: name, Exec: []string{name}}}
	}
	_, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{
		{ContributorId: "first", Extensions: stringSlice(".vue"), InferredProjectContribution: inferredProjectContribution("first")},
		{ContributorId: "second", Extensions: stringSlice(".vue"), InferredProjectContribution: inferredProjectContribution("second")},
	})
	assert.ErrorContains(t, err, `both claim extension ".vue"`)
}

func TestParseContentMapperContributionsUsesCaseInsensitiveExtensions(t *testing.T) {
	t.Parallel()
	inferredProjectContribution := func(name string) *lsproto.InferredProjectContentMapperContribution {
		return &lsproto.InferredProjectContentMapperContribution{Manifest: &lsproto.ContentMapperManifest{Name: name, Exec: []string{name}}}
	}
	_, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{
		{ContributorId: "first", Extensions: stringSlice(".vue"), InferredProjectContribution: inferredProjectContribution("first")},
		{ContributorId: "second", Extensions: stringSlice(".VUE"), InferredProjectContribution: inferredProjectContribution("second")},
	})
	assert.ErrorContains(t, err, `both claim extension ".VUE"`)

	_, err = parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
		ContributorId: "built-in",
		Extensions:    stringSlice(".TS"),
	}})
	assert.ErrorContains(t, err, `invalid extension ".TS"`)
}

func TestParseContentMapperContributionsDefaultsOptionsToObject(t *testing.T) {
	t.Parallel()
	contributions, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
		ContributorId: "publisher.extension",
		Extensions:    stringSlice(".vue"),
		InferredProjectContribution: &lsproto.InferredProjectContentMapperContribution{
			Manifest: &lsproto.ContentMapperManifest{Name: "mapper", Exec: []string{"mapper"}},
		},
	}})
	assert.NilError(t, err)
	assert.Equal(t, string(contributions.Mappers[0].Definition.Options), `{}`)
}

func TestParseContentMapperContributionsUsesManifestExtensions(t *testing.T) {
	t.Parallel()
	contributions, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
		ContributorId: "mapper",
		InferredProjectContribution: &lsproto.InferredProjectContentMapperContribution{
			Manifest: &lsproto.ContentMapperManifest{
				Name: "mapper", Exec: []string{"mapper"}, Extensions: stringSlice(".toml"),
			},
		},
	}})
	assert.NilError(t, err)
	assert.DeepEqual(t, contributions.Extensions, []string{".toml"})
	assert.DeepEqual(t, contributions.Mappers[0].Definition.Extensions, []string{".toml"})
	assert.DeepEqual(t, contributions.Mappers[0].Manifest.DefaultExtensions, []string{".toml"})
}

func TestParseContentMapperContributionsCompoundExtensions(t *testing.T) {
	t.Parallel()
	for _, extension := range []string{".y.z", ".component.tsx.vue"} {
		contributions, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
			ContributorId: "mapper",
			Extensions:    stringSlice(extension),
			InferredProjectContribution: &lsproto.InferredProjectContentMapperContribution{
				Manifest: &lsproto.ContentMapperManifest{Name: "mapper", Exec: []string{"mapper"}},
			},
		}})
		assert.NilError(t, err)
		assert.DeepEqual(t, contributions.Extensions, []string{extension})
	}
	for _, nativeExtension := range core.Flatten(tspath.AllSupportedExtensionsWithJson) {
		for _, extension := range []string{".component" + nativeExtension, ".component" + strings.ToUpper(nativeExtension)} {
			_, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
				ContributorId: "mapper", Extensions: stringSlice(extension),
			}})
			assert.ErrorContains(t, err, "invalid extension")
		}
	}
}

func TestParseContentMapperContributionsRejectsInvalidOutputExtensions(t *testing.T) {
	t.Parallel()
	for _, compilerOptions := range []*[]string{nil, new([]string{}), new([]string{"strict"})} {
		outputExtensions := map[string]string{".vue": "js"}
		_, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
			ContributorId: "publisher.extension",
			Extensions:    stringSlice(".vue"),
			InferredProjectContribution: &lsproto.InferredProjectContentMapperContribution{
				Manifest: &lsproto.ContentMapperManifest{
					Name: "mapper", Exec: []string{"mapper"},
					CompilerOptions: compilerOptions, OutputExtensions: &outputExtensions,
				},
			},
		}})
		assert.ErrorContains(t, err, `invalid output extension mapping`)
	}
}

func TestParseContentMapperContributionsRejectsExtensionPaths(t *testing.T) {
	t.Parallel()
	for _, extension := range []string{".vue/foo", `.vue\foo`} {
		_, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
			ContributorId: "mapper", Extensions: stringSlice(extension),
		}})
		assert.ErrorContains(t, err, "invalid extension")
		for _, outputExtensions := range []map[string]string{{extension: ".js"}, {".vue": extension}} {
			_, err := parseContentMapperContributions([]*lsproto.ContentMapperContribution{{
				ContributorId: "mapper", Extensions: stringSlice(".vue"),
				InferredProjectContribution: &lsproto.InferredProjectContentMapperContribution{
					Manifest: &lsproto.ContentMapperManifest{Name: "mapper", Exec: []string{"mapper"}, OutputExtensions: &outputExtensions},
				},
			}})
			assert.ErrorContains(t, err, "invalid output extension mapping")
		}
	}
}
