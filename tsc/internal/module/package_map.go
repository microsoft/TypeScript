package module

import (
	"fmt"
	"net/url"
	"path/filepath"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
)

func LoadPackageMap(fs vfs.FS, opts *core.CompilerOptions) (*PackageMap, error) {
	if opts.PackageMap == "" {
		return nil, nil
	}
	raw, ok := fs.ReadFile(opts.PackageMap)
	if !ok {
		return nil, fmt.Errorf("TODO: failed to read package map file")
	}
	pm := &PackageMap{}
	if err := json.Unmarshal([]byte(raw), &pm); err != nil {
		return nil, err
	}
	pm.pathToKey = make(map[tspath.PathKey]string, len(pm.Packages))
	for key, pkg := range pm.Packages {
		url, err := fileURLToPath(pkg.Url)
		if err != nil {
			return nil, err
		}
		if tspath.PathIsAbsolute(url) {
			pkg.rootedURL = tspath.RootedDirectoryPathFromAbsolute(url)
		} else {
			pkg.rootedURL = tspath.ToRootedDirectoryPath(url, opts.PackageMap.Directory())
		}
		pathKey := fs.CaseSensitivity().PathKey(pkg.rootedURL.AsPath())
		// https://github.com/nodejs/node/blob/1beb398481a6ce4f0faa5bda1682cc23e1194d06/lib/internal/modules/package_map.js#L123-L124
		if other, exists := pm.pathToKey[pathKey]; exists {
			return nil, fmt.Errorf("packages %q and %q have the same URL %q; this will be supported in the future", other, key, pathKey)
		}
		pm.pathToKey[pathKey] = key
	}
	return pm, nil
}

func fileURLToPath(raw string) (string, error) {
	url, err := url.Parse(raw)
	if err != nil {
		return "", err
	}
	if url.Scheme != "" && url.Scheme != "file" {
		return "", fmt.Errorf("unsupported URL scheme %q for %q", url.Scheme, raw)
	}
	if filepath.Ext(url.Path) == "" {
		return url.Path, nil
	}
	return filepath.Dir(url.Path), nil
}

type PackageMap struct {
	Packages map[string]*packageMapPackage `json:"packages"`

	pathToKey map[tspath.PathKey]string
}

type packageMapPackage struct {
	Url          string            `json:"url"`
	Dependencies map[string]string `json:"dependencies"`

	rootedURL tspath.RootedDirectoryPath
}

func (r *resolutionState) loadModuleFromPackageMap() *resolved {
	importerPackageKey, ok := r.containingDirectory.ForEachAncestorDirectory(func(parent tspath.RootedDirectoryPath) (string, bool) {
		key, ok := r.resolver.packageMap.pathToKey[r.resolver.fs.CaseSensitivity().PathKey(parent.AsPath())]
		if ok {
			return key, true
		}
		return "", false
	})
	if !ok {
		return unresolved()
	}
	deps := r.resolver.packageMap.Packages[importerPackageKey].Dependencies
	importedPackageName, importedRest := ParsePackageName(r.name)
	candidateKey, ok := deps[GetTypesPackageName(importedPackageName)]
	if !ok {
		candidateKey, ok = deps[importedPackageName]
	}
	if !ok {
		return unresolved()
	}
	candidatePackage, ok := r.resolver.packageMap.Packages[candidateKey]
	if !ok {
		return unresolved()
	}

	return r.loadModuleFromSpecificNodeModulesDirectory(r.extensions, importedRest, candidatePackage.rootedURL)
}
