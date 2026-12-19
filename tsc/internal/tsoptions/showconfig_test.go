package tsoptions

import (
	"reflect"
	"slices"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/debug"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

// Preserve the reflection-based serializer as an independent check of generated serialization.
func reflectedSerializeCompilerOptions(options *core.CompilerOptions, configFilePath tspath.RootedFilePath, caseSensitivity tspath.CaseSensitivity) *collections.OrderedMap[string, any] {
	result := collections.NewOrderedMapWithSizeHint[string, any](32)
	configDir := configFilePath.Directory()
	optionsValue := reflect.ValueOf(options).Elem()
	for i := range optionsValue.NumField() {
		field := optionsValue.Type().Field(i)
		if !field.IsExported() {
			continue
		}
		option := CommandLineCompilerOptionsMap.Get(field.Name)
		if option == nil || option.Category == diagnostics.Command_line_Options || option.Category == diagnostics.Output_Formatting {
			continue
		}
		fieldValue := optionsValue.Field(i)
		if fieldValue.IsZero() {
			continue
		}
		value := fieldValue.Interface()
		if option.Name == "paths" {
			result.Set(option.Name, serializeCompilerOptionPaths(options.Paths, options.PathsBasePath, configFilePath, caseSensitivity))
			continue
		}
		if enumMap := option.EnumMap(); enumMap != nil {
			for key, enumValue := range enumMap.Entries() {
				if reflect.ValueOf(enumValue).Int() == fieldValue.Int() {
					result.Set(option.Name, key)
					break
				}
			}
			continue
		}
		switch option.Kind {
		case CommandLineOptionTypeListOrElement:
			debug.Assert(false, "listOrElement option should not reach serialization")
		case CommandLineOptionTypeList:
			element := option.Elements()
			if element != nil {
				if element.PathKind.IsRooted() {
					if values, ok := PathValuesAsStrings(value); ok {
						relative := make([]string, len(values))
						for j, path := range values {
							if path != "" {
								relative[j] = serializeCompilerOptionPath(tspath.ToRootedFilePath(path, configDir).AsPath(), configFilePath, caseSensitivity)
							}
						}
						result.Set(option.Name, relative)
						continue
					}
				}
				if enumMap := element.EnumMap(); enumMap != nil {
					values, ok := value.([]string)
					if !ok {
						result.Set(option.Name, value)
						continue
					}
					serialized := make([]string, 0, len(values))
					for _, item := range values {
						for key, enumValue := range enumMap.Entries() {
							if enumValue == item {
								item = key
								break
							}
						}
						serialized = append(serialized, item)
					}
					result.Set(option.Name, serialized)
					continue
				}
			}
			result.Set(option.Name, value)
		case CommandLineOptionTypeString:
			if option.PathKind.IsRooted() {
				if path, ok := PathValueAsString(value); ok {
					value = serializeCompilerOptionPath(tspath.ToRootedFilePath(path, configDir).AsPath(), configFilePath, caseSensitivity)
				}
			}
			result.Set(option.Name, value)
		case CommandLineOptionTypeBoolean:
			tristate := value.(core.Tristate)
			if tristate.IsTrue() {
				result.Set(option.Name, true)
			} else if tristate.IsFalse() {
				result.Set(option.Name, false)
			}
		default:
			result.Set(option.Name, value)
		}
	}
	return result
}

func TestShowConfigSerialization(t *testing.T) {
	t.Parallel()

	configFilePath := tspath.RootedFilePath("/project/tsconfig.json")
	caseSensitivity := tspath.CaseSensitive
	check := func(t *testing.T, options *core.CompilerOptions) {
		t.Helper()
		got := serializeCompilerOptions(options, configFilePath, caseSensitivity)
		want := reflectedSerializeCompilerOptions(options, configFilePath, caseSensitivity)
		want.Delete("listFiles")
		want.Delete("listEmittedFiles")
		if !reflect.DeepEqual(got, want) {
			t.Errorf("Serialization differs:\ngot keys: %+v\nwant keys: %+v", slices.Collect(got.Keys()), slices.Collect(want.Keys()))
			for name, expected := range want.Entries() {
				if actual := got.GetOrZero(name); !reflect.DeepEqual(actual, expected) {
					t.Errorf("%s: got %#v, want %#v", name, actual, expected)
				}
			}
		}
	}
	check(t, &core.CompilerOptions{})
	allOptions := &core.CompilerOptions{}
	for field := range reflect.TypeFor[core.CompilerOptions]().Fields() {
		if !field.IsExported() {
			continue
		}
		values := compilerOptionTestValues(t, field)
		if option := CommandLineCompilerOptionsMap.Get(field.Name); option != nil && option.EnumMap() != nil {
			for value := range option.EnumMap().Values() {
				values = append(values, reflect.ValueOf(value))
			}
		}
		switch field.Type.Kind() {
		case reflect.Int32:
			invalid := reflect.New(field.Type).Elem()
			invalid.SetInt(-1)
			values = append(values, invalid)
		case reflect.Uint8:
			values = append(values, reflect.ValueOf(core.Tristate(255)))
		case reflect.String:
			for _, value := range []string{"/project/src", "../other", "./local"} {
				values = append(values, reflect.ValueOf(value).Convert(field.Type))
			}
		}
		if field.Type.Kind() == reflect.Slice && field.Type.Elem().Kind() == reflect.String {
			items := []string{"lib.es2015.d.ts", "lib.es2016.d.ts", "unknown", "/project/types"}
			value := reflect.MakeSlice(field.Type, len(items), len(items))
			for i, item := range items {
				value.Index(i).Set(reflect.ValueOf(item).Convert(field.Type.Elem()))
			}
			values = append(values, value)
		}
		reflect.ValueOf(allOptions).Elem().FieldByIndex(field.Index).Set(values[len(values)-1])
		t.Run(field.Name, func(t *testing.T) {
			t.Parallel()
			for _, value := range values {
				options := &core.CompilerOptions{}
				reflect.ValueOf(options).Elem().FieldByIndex(field.Index).Set(value)
				check(t, options)
			}
		})
	}
	check(t, allOptions)
	paths := &collections.OrderedMap[string, []string]{}
	paths.Set("@/*", []string{"./src/*", "../shared/*"})
	paths.Set("empty", []string{})
	check(t, &core.CompilerOptions{
		Paths:                paths,
		Plugins:              []core.PluginImport{{Name: "plugin"}},
		MaxNodeModuleJsDepth: new(0),
	})
	check(t, &core.CompilerOptions{
		Paths:         paths,
		PathsBasePath: tspath.RootedDirectoryPath("/project/this-path-should-be-in-config"),
	})
}

func TestSerializeCompilerOptionPaths(t *testing.T) {
	t.Parallel()

	configFilePath := tspath.RootedFilePath("/project/tsconfig.json")
	caseSensitivity := tspath.CaseSensitive
	configDir := configFilePath.Directory()

	t.Run("unchanged when PathsBasePath matches config dir", func(t *testing.T) {
		t.Parallel()
		paths := &collections.OrderedMap[string, []string]{}
		paths.Set("foo", []string{"./bar", "./lib/"})
		got := serializeCompilerOptionPaths(paths, configDir, configFilePath, caseSensitivity)
		if got != paths {
			t.Fatalf("expected original paths map identity when base matches config dir")
		}
	})

	t.Run("unchanged when PathsBasePath empty", func(t *testing.T) {
		t.Parallel()
		paths := &collections.OrderedMap[string, []string]{}
		paths.Set("foo", []string{"./bar"})
		got := serializeCompilerOptionPaths(paths, "", configFilePath, caseSensitivity)
		if got != paths {
			t.Fatalf("expected original paths map identity when PathsBasePath is empty")
		}
	})

	t.Run("rebases relative to extended subdirectory", func(t *testing.T) {
		t.Parallel()
		paths := &collections.OrderedMap[string, []string]{}
		paths.Set("foo", []string{"./bar", "./lib/", "./*/../x", "*", "./*", "src/*", "src*", "/abs/x", ""})
		got := serializeCompilerOptionPaths(
			paths,
			tspath.RootedDirectoryPath("/project/this-path-should-be-in-config"),
			configFilePath,
			caseSensitivity,
		)
		want := map[string][]string{
			"foo": {
				"./this-path-should-be-in-config/bar",
				"./this-path-should-be-in-config/lib/",
				"./this-path-should-be-in-config/*/../x",
				"./this-path-should-be-in-config/*",
				"./this-path-should-be-in-config/*",
				"./this-path-should-be-in-config/src/*",
				"./this-path-should-be-in-config/src*",
				"/abs/x",
				"",
			},
		}
		for key, expected := range want {
			actual := got.GetOrZero(key)
			if !slices.Equal(actual, expected) {
				t.Errorf("%s: got %#v, want %#v", key, actual, expected)
			}
		}
	})

	t.Run("rebases relative to parent extended config", func(t *testing.T) {
		t.Parallel()
		paths := &collections.OrderedMap[string, []string]{}
		paths.Set("@/*", []string{"./src/*"})
		got := serializeCompilerOptionPaths(
			paths,
			tspath.RootedDirectoryPath("/project"),
			tspath.RootedFilePath("/project/pkg/tsconfig.json"),
			caseSensitivity,
		)
		if actual := got.GetOrZero("@/*"); !slices.Equal(actual, []string{"../src/*"}) {
			t.Errorf("@/*: got %#v, want []string{\"../src/*\"}", actual)
		}
	})

	t.Run("unchanged when PathsBasePath differs only by case", func(t *testing.T) {
		t.Parallel()
		paths := &collections.OrderedMap[string, []string]{}
		paths.Set("a", []string{"*", "./bar", "./lib/"})
		got := serializeCompilerOptionPaths(
			paths,
			tspath.RootedDirectoryPath("/Project"),
			tspath.RootedFilePath("/project/tsconfig.json"),
			tspath.CaseInsensitive,
		)
		if got != paths {
			t.Fatalf("expected original paths map identity for case-only PathsBasePath difference, got %#v", got.GetOrZero("a"))
		}
	})
}

func TestSerializeCompilerOptionPathsPreservesWildcardComponents(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		value string
		want  string
	}{
		{"./.*", "./config/.*"},
		{"./..*", "./config/..*"},
		{".*", "./config/.*"},
		{"..*", "./config/..*"},
		{"./.*/../x", "./config/.*/../x"},
		{`.\.*`, "./config/.*"},
	} {
		t.Run(tc.value, func(t *testing.T) {
			t.Parallel()
			paths := &collections.OrderedMap[string, []string]{}
			paths.Set("*", []string{tc.value})
			got := serializeCompilerOptionPaths(paths, "/project/config", "/project/tsconfig.json", tspath.CaseSensitive)
			if actual := got.GetOrZero("*"); !slices.Equal(actual, []string{tc.want}) {
				t.Errorf("got %#v, want []string{%q}", actual, tc.want)
			}
		})
	}
}

func TestSerializeCompilerOptionPathsKeepsCancelledPrefixRelative(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		value string
		want  string
	}{
		{"../*", "./*"},
		{"./../*", "./*"},
		{"../", "./"},
		{"../.*", "./.*"},
		{"../..*", "./..*"},
	} {
		t.Run(tc.value, func(t *testing.T) {
			t.Parallel()
			paths := &collections.OrderedMap[string, []string]{}
			paths.Set("*", []string{tc.value})
			got := serializeCompilerOptionPaths(paths, "/project/config", "/project/tsconfig.json", tspath.CaseSensitive)
			if actual := got.GetOrZero("*"); !slices.Equal(actual, []string{tc.want}) {
				t.Errorf("got %#v, want []string{%q}", actual, tc.want)
			}
		})
	}
}

func TestShowConfigEnumSerialization(t *testing.T) {
	t.Parallel()

	for _, option := range OptionsDeclarations {
		enumMap := option.EnumMap()
		if enumMap == nil {
			continue
		}
		t.Run(option.Name, func(t *testing.T) {
			t.Parallel()
			seen := make(map[any]string)
			for name, value := range enumMap.Entries() {
				if _, ok := seen[value]; !ok {
					seen[value] = name
				}
				if got := serializeCompilerOptionEnum(value); got != seen[value] {
					t.Errorf("%v: got %q, want first alias %q", value, got, seen[value])
				}
			}
		})
	}
}
