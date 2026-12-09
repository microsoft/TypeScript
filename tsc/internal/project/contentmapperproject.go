package project

import (
	"errors"
	"slices"

	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

// contentMapperProjects is the contentmapper.Project for an editor program. It wraps one
// mapper project per configuration (the root config and any referenced configs) that declares
// content mappers.
//
// Editor programs use useSourceOfProjectReference, so a referenced project's content-mapped
// sources are loaded and transformed directly rather than through its .d.ts outputs. Those
// sources must be transformed with the referenced config's mappers and options, so a
// single project for the root config isn't enough. Transforms are routed to the project that
// owns the mapper; all projects are retained for the lifetime of the consuming program.
type contentMapperProjects struct {
	projects []contentmapper.Project
	byMapper map[*contentmapper.Mapper]contentmapper.Project
	packages []tspath.RootedFilePath
}

// newContentMapperProjects acquires a mapper project for root and each config transitively
// referenced from it that declares content mappers. It returns nil if there are none.
func newContentMapperProjects(
	host contentmapper.Host,
	root *tsoptions.ParsedCommandLine,
	getReference func(tspath.RootedFilePath) *tsoptions.ParsedCommandLine,
) contentmapper.Project {
	projects := &contentMapperProjects{byMapper: make(map[*contentmapper.Mapper]contentmapper.Project)}
	seen := collections.Set[tspath.RootedFilePath]{}
	var addConfig func(*tsoptions.ParsedCommandLine)
	addConfig = func(commandLine *tsoptions.ParsedCommandLine) {
		if commandLine == nil || !seen.AddIfAbsent(commandLine.ConfigName()) {
			return
		}
		if mappers := commandLine.ContentMappers(); len(mappers) > 0 {
			project := host.Project(contentmapper.ProjectSpec{
				ConfigFileName: commandLine.ConfigName(), Mappers: mappers, CompilerOptions: commandLine.CompilerOptions(),
			})
			if project == nil {
				return
			}
			projects.projects = append(projects.projects, project)
			for _, mapper := range mappers {
				projects.byMapper[mapper] = project
				if mapper.Package != "" && mapper.ContributionID == "" && mapper.PackageDirectory != "" {
					projects.packages = append(projects.packages, mapper.PackageDirectory.ResolveFile("package.json"))
				}
			}
		}
		for _, ref := range commandLine.ResolvedProjectReferencePaths() {
			addConfig(getReference(ref))
		}
	}
	addConfig(root)
	if len(projects.projects) == 0 {
		return nil
	}
	return projects
}

func (p *contentMapperProjects) Identity(mapper *contentmapper.Mapper) (string, error) {
	if project := p.byMapper[mapper]; project != nil {
		return project.Identity(mapper)
	}
	return "", nil
}

func (p *contentMapperProjects) Transform(mapper *contentmapper.Mapper, request contentmapper.Request) (contentmapper.Result, error) {
	project := p.byMapper[mapper]
	if project == nil {
		return contentmapper.Result{}, contentmapper.ErrProjectUnavailable
	}
	return project.Transform(mapper, request)
}

func (p *contentMapperProjects) Identities() ([]string, error) {
	var result []string
	for _, project := range p.projects {
		identities, err := project.Identities()
		if err != nil {
			return nil, err
		}
		result = append(result, identities...)
	}
	slices.Sort(result)
	return slices.Compact(result), nil
}

func (p *contentMapperProjects) WatchedFiles() ([]tspath.RootedFilePath, error) {
	result := slices.Clone(p.packages)
	var errs []error
	for _, project := range p.projects {
		files, err := project.WatchedFiles()
		if err != nil {
			errs = append(errs, err)
		}
		result = append(result, files...)
	}
	slices.Sort(result)
	return slices.Compact(result), errors.Join(errs...)
}

func (p *contentMapperProjects) Diagnostics() []contentmapper.OptionDiagnostic {
	var result []contentmapper.OptionDiagnostic
	for _, project := range p.projects {
		result = append(result, project.Diagnostics()...)
	}
	return result
}

func (p *contentMapperProjects) Refresh() error {
	var errs []error
	for _, project := range p.projects {
		errs = append(errs, project.Refresh())
	}
	return errors.Join(errs...)
}

func (p *contentMapperProjects) Close() error {
	var errs []error
	for _, project := range p.projects {
		errs = append(errs, project.Close())
	}
	return errors.Join(errs...)
}
