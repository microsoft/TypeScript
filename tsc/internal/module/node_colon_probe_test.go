package module

import (
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
)

// uriProbeFS records filesystem lookups whose path looks like a URI-style
// package segment (the waste described in microsoft/TypeScript#48431).
type uriProbeFS struct {
	vfs.FS
	uriProbes     []string
	fsPackageHits int
}

func (f *uriProbeFS) record(path string) {
	if strings.Contains(path, "node:") || strings.Contains(path, "http:") {
		f.uriProbes = append(f.uriProbes, path)
	}
	if strings.Contains(path, "/node_modules/fs") || strings.Contains(path, "/node_modules/@types/fs") {
		f.fsPackageHits++
	}
}

func (f *uriProbeFS) FileExists(path tspath.RootedFilePath) bool {
	f.record(path.AsString())
	return f.FS.FileExists(path)
}

func (f *uriProbeFS) DirectoryExists(path tspath.RootedDirectoryPath) bool {
	f.record(path.AsString())
	return f.FS.DirectoryExists(path)
}

func newURIProbeFixture(t *testing.T) (*uriProbeFS, *resolutionTestInputs, *core.CompilerOptions) {
	t.Helper()
	base := vfstest.FromMap(map[string]string{
		"/project/main.ts": "",
		"/project/node_modules/@types/node/package.json": `{"name":"@types/node","version":"1.0.0","types":"index.d.ts"}`,
		"/project/node_modules/@types/node/index.d.ts":   "declare module \"fs\" {}\ndeclare module \"node:fs\" { export * from \"fs\"; }\n",
		"/project/node_modules/@types/node/fs.d.ts":      "export const chmod: number;",
		// Linux-style colon package that must NOT be used for node: resolution.
		"/project/node_modules/node:fs/package.json":     `{"name":"node:fs","types":"index.d.ts"}`,
		"/project/node_modules/node:fs/index.d.ts":       "export const fromDisk: number;",
		"/typings/node_modules/@types/node/package.json": `{"name":"@types/node","version":"1.0.0","types":"index.d.ts"}`,
		"/typings/node_modules/@types/node/index.d.ts":   "declare module \"fs\" {}\ndeclare module \"node:fs\" { export * from \"fs\"; }\n",
	}, tspath.CaseSensitive)
	fs := &uriProbeFS{FS: base}
	host := &resolutionTestInputs{fs: fs, cwd: "/project"}
	opts := &core.CompilerOptions{
		ModuleResolution: core.ModuleResolutionKindNodeNext,
		Module:           core.ModuleKindNodeNext,
		TraceResolution:  core.TSTrue,
	}
	return fs, host, opts
}

func assertNoURIProbes(t *testing.T, fs *uriProbeFS) {
	t.Helper()
	if len(fs.uriProbes) != 0 {
		t.Fatalf("unexpected URI-like filesystem probes:\n%s", strings.Join(fs.uriProbes, "\n"))
	}
}

func TestNodeColonModuleSkipsNodeModulesProbes(t *testing.T) {
	t.Parallel()

	t.Run("ResolveModuleName", func(t *testing.T) {
		t.Parallel()
		fs, host, opts := newURIProbeFixture(t)
		resolver := NewResolver(ResolverOptions{Host: host, CompilerOptions: opts})
		resolved, traces, err := resolver.ResolveModuleName("node:fs", "/project/main.ts", core.ModuleKindESNext, nil)
		if err != nil {
			t.Fatal(err)
		}
		if resolved.IsResolved() {
			t.Fatalf("expected unresolved module name (ambient types are separate), got %q", resolved.ResolvedFileName)
		}
		sawURISkip := false
		for _, tr := range traces {
			if tr.Message == diagnostics.Skipping_module_0_that_looks_like_an_absolute_URI_target_file_types_Colon_1 {
				sawURISkip = true
				break
			}
		}
		if !sawURISkip {
			t.Fatalf("expected absolute-URI skip trace, got %#v", traces)
		}
		assertNoURIProbes(t, fs)
	})

	t.Run("ResolveModuleNameHTTP", func(t *testing.T) {
		t.Parallel()
		fs, host, opts := newURIProbeFixture(t)
		resolver := NewResolver(ResolverOptions{Host: host, CompilerOptions: opts})
		resolved, _, err := resolver.ResolveModuleName("http://example.com/mod", "/project/main.ts", core.ModuleKindESNext, nil)
		if err != nil {
			t.Fatal(err)
		}
		if resolved.IsResolved() {
			t.Fatalf("expected unresolved HTTP module name, got %q", resolved.ResolvedFileName)
		}
		assertNoURIProbes(t, fs)
	})

	t.Run("ResolveModuleNameWithTypingsLocation", func(t *testing.T) {
		t.Parallel()
		fs, host, opts := newURIProbeFixture(t)
		resolver := NewResolver(ResolverOptions{
			Host:            host,
			CompilerOptions: opts,
			TypingsLocation: "/typings",
			ProjectName:     "probe",
		})
		resolved, _, err := resolver.ResolveModuleName("node:fs", "/project/main.ts", core.ModuleKindESNext, nil)
		if err != nil {
			t.Fatal(err)
		}
		if resolved.IsResolved() {
			t.Fatalf("expected unresolved, got %q", resolved.ResolvedFileName)
		}
		assertNoURIProbes(t, fs)
	})

	t.Run("ResolvePackageDirectory", func(t *testing.T) {
		t.Parallel()
		fs, host, opts := newURIProbeFixture(t)
		resolver := NewResolver(ResolverOptions{Host: host, CompilerOptions: opts})
		resolved := resolver.ResolvePackageDirectory("node:fs", "/project/main.ts", core.ResolutionModeNone, nil)
		if resolved != nil && resolved.IsResolved() {
			t.Fatalf("expected no package directory resolution for node:fs, got %q", resolved.ResolvedFileName)
		}
		assertNoURIProbes(t, fs)
	})

	t.Run("ResolveTypeReferenceDirective", func(t *testing.T) {
		t.Parallel()
		fs, host, opts := newURIProbeFixture(t)
		resolver := NewResolver(ResolverOptions{Host: host, CompilerOptions: opts})
		resolved, traces := resolver.ResolveTypeReferenceDirective("node:fs", "/project/main.ts", core.ResolutionModeNone, nil)
		if resolved.IsResolved() {
			t.Fatalf("expected unresolved type reference directive, got %q", resolved.ResolvedFileName)
		}
		sawURISkip := false
		for _, tr := range traces {
			if tr.Message == diagnostics.Skipping_module_0_that_looks_like_an_absolute_URI_target_file_types_Colon_1 {
				sawURISkip = true
				break
			}
		}
		if !sawURISkip {
			t.Fatalf("expected absolute-URI skip trace, got %#v", traces)
		}
		assertNoURIProbes(t, fs)
	})

	t.Run("ResolveTypeReferenceDirectiveRelativeWithColon", func(t *testing.T) {
		t.Parallel()
		base := vfstest.FromMap(map[string]string{
			"/project/main.ts":             "",
			"/project/foo:bar.d.ts":        "export const fromRelative: number;",
			"/types/disk:pkg/index.d.ts":   "export const fromDiskRoot: number;",
			"/types/disk:pkg/package.json": `{"name":"disk:pkg","types":"index.d.ts"}`,
		}, tspath.CaseSensitive)
		host := &resolutionTestInputs{fs: base, cwd: "/project"}
		opts := &core.CompilerOptions{
			ModuleResolution: core.ModuleResolutionKindNodeNext,
			Module:           core.ModuleKindNodeNext,
		}
		resolver := NewResolver(ResolverOptions{Host: host, CompilerOptions: opts})

		relative, _ := resolver.ResolveTypeReferenceDirective("./foo:bar", "/project/main.ts", core.ResolutionModeNone, nil)
		if !relative.IsResolved() {
			t.Fatal("expected relative type reference with colon to resolve from disk")
		}
		if relative.ResolvedFileName.AsString() != "/project/foo:bar.d.ts" {
			t.Fatalf("unexpected relative resolution: %q", relative.ResolvedFileName)
		}

		rooted, _ := resolver.ResolveTypeReferenceDirective("/types/disk:pkg", "/project/main.ts", core.ResolutionModeNone, nil)
		if !rooted.IsResolved() {
			t.Fatal("expected rooted disk-path type reference with colon to resolve")
		}
		if rooted.ResolvedFileName.AsString() != "/types/disk:pkg/index.d.ts" {
			t.Fatalf("unexpected rooted resolution: %q", rooted.ResolvedFileName)
		}
	})

	t.Run("UnprefixedFsStillSearchesNodeModules", func(t *testing.T) {
		t.Parallel()
		fs, host, opts := newURIProbeFixture(t)
		resolver := NewResolver(ResolverOptions{Host: host, CompilerOptions: opts})
		_, _, err := resolver.ResolveModuleName("fs", "/project/main.ts", core.ModuleKindESNext, nil)
		if err != nil {
			t.Fatal(err)
		}
		assertNoURIProbes(t, fs)
		if fs.fsPackageHits == 0 {
			t.Fatal(`expected bare "fs" resolution to probe node_modules/fs or @types/fs`)
		}
	})
}
