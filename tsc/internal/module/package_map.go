package module

import (
	"fmt"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

func LoadPackageMap(host ResolutionHost, opts *core.CompilerOptions) (*PackageMap, error) {
	if opts.PackageMap == "" {
		return nil, nil
	}
	raw, ok := host.FS().ReadFile(opts.PackageMap)
	if !ok {
		return nil, fmt.Errorf("TODO: failed to read package map file")
	}
	pm := &PackageMap{}
	if err := json.Unmarshal([]byte(raw), &pm); err != nil {
		return nil, err
	}
	pm.pathToKey = make(map[tspath.RootedDirectoryPath]string, len(pm.Packages))
	for key, pkg := range pm.Packages {
		path := host.GetCurrentDirectory().ResolveDirectory(pkg.Url)
		pkg.rootedURL = path
		// https://github.com/nodejs/node/blob/1beb398481a6ce4f0faa5bda1682cc23e1194d06/lib/internal/modules/package_map.js#L123-L124
		if other, exists := pm.pathToKey[path]; exists {
			return nil, fmt.Errorf("packages %q and %q have the same URL %q; this will be supported in the future", other, key, path)
		}
		pm.pathToKey[path] = key
	}
	return pm, nil
}

type PackageMap struct {
	Packages map[string]*packageMapPackage `json:"packages"`

	pathToKey map[tspath.RootedDirectoryPath]string
}

type packageMapPackage struct {
	Url          string            `json:"url"`
	Dependencies map[string]string `json:"dependencies"`

	rootedURL tspath.RootedDirectoryPath
}

func (r *resolutionState) loadModuleFromPackageMap() *ResolvedModule {
	importerPackageKey, ok := r.containingDirectory.ForEachAncestorDirectory(func(parent tspath.RootedDirectoryPath) (string, bool) {
		key, ok := r.resolver.packageMap.pathToKey[parent]
		if ok {
			return key, true
		}
		return "", false
	})
	if !ok {
		return r.createResolvedModule(unresolved(), false)
	}
	importedPackageName, importedRest := ParsePackageName(r.name)
	candidateKey, ok := r.resolver.packageMap.Packages[importerPackageKey].Dependencies[importedPackageName]
	if !ok {
		return r.createResolvedModule(unresolved(), false)
	}
	candidatePackage, ok := r.resolver.packageMap.Packages[candidateKey]
	if !ok {
		return r.createResolvedModule(unresolved(), false)
	}
	candidatePath := candidatePackage.rootedURL.ResolveFile(importedRest)
	var candidate resolutionCandidate
	if candidatePath.Directory().AsString() == candidatePath.AsString() {
		candidate = resolutionCandidateFromDirectory(candidatePath.Directory())
	} else {
		candidate = resolutionCandidateFromFileName(candidatePath)
	}
	resolved := r.nodeLoadModuleByRelativeName(r.extensions, candidate, true)
	return r.createResolvedModule(resolved, resolved != nil)
}
