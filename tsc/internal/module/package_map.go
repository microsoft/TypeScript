package module

import (
	"fmt"

	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

type packageMap struct {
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

func (r *DefaultResolver) loadPackageMap() {
	contents, ok := r.fs.ReadFile(r.compilerOptions.PackageMap)
	if !ok {
		panic("specified package map, but does not exist")
	}
	r.packageMap = &packageMap{}
	if err := json.Unmarshal([]byte(contents), r.packageMap); err != nil {
		panic(fmt.Sprintf("failure parsing json: %s", err))
	}
	r.packageMap.pathToKey = make(map[tspath.RootedDirectoryPath]string, len(r.packageMap.Packages))
	for key, pkg := range r.packageMap.Packages {
		path := r.baseDirectory.ResolveDirectory(pkg.Url)
		pkg.rootedURL = path
		// https://github.com/nodejs/node/blob/1beb398481a6ce4f0faa5bda1682cc23e1194d06/lib/internal/modules/package_map.js#L123-L124
		if other, exists := r.packageMap.pathToKey[path]; exists {
			panic(fmt.Sprintf("packages %q and %q have the same URL %q; this will be supported in the future", other, key, path))
		} else {
			r.packageMap.pathToKey[path] = key
		}
	}
}
