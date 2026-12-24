package tsoptions_test

import (
	"fmt"
	"io"
	"maps"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/diagnosticwriter"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/baseline"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions"
	"github.com/microsoft/TypeScript/tsc/internal/tsoptions/tsoptionstest"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/osvfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/wrapvfs"
	"gotest.tools/v3/assert"
)

type testConfig struct {
	jsonText        string
	configFileName  string
	basePath        tspath.RootedDirectoryPath
	allFileList     map[string]string
	existingOptions *core.CompilerOptions
}

var parseConfigFileTextToJsonTests = []struct {
	title string
	input []string
}{
	{
		title: "returns empty config for file with only whitespaces",
		input: []string{
			"",
			" ",
		},
	},
	{
		title: "returns empty config for file with comments only",
		input: []string{
			"// Comment",
			"/* Comment*/",
		},
	},
	{
		title: "returns empty config when config is empty object",
		input: []string{
			`{}`,
		},
	},
	{
		title: "returns config object without comments",
		input: []string{
			`{ // Excluded files
            "exclude": [
                // Exclude d.ts
                "file.d.ts"
            ]
        }`,
			`{
            /* Excluded
                    Files
            */
            "exclude": [
                /* multiline comments can be in the middle of a line */"file.d.ts"
            ]
        }`,
		},
	},
	{
		title: "keeps string content untouched",
		input: []string{
			`{
            "exclude": [
                "xx//file.d.ts"
            ]
        }`,
			`{
            "exclude": [
                "xx/*file.d.ts*/"
            ]
        }`,
		},
	},
	{
		title: "handles escaped characters in strings correctly",
		input: []string{
			`{
            "exclude": [
                "xx\"//files"
            ]
        }`,
			`{
            "exclude": [
                "xx\\" // end of line comment
            ]
        }`,
		},
	},
	{
		title: "returns object when users correctly specify library",
		input: []string{
			`{
            "compilerOptions": {
                "lib": ["es5"]
            }
        }`,
			`{
            "compilerOptions": {
                "lib": ["es5", "es6"]
            }
        }`,
		},
	},
}

func TestParseConfigFileTextToJson(t *testing.T) {
	t.Parallel()
	for _, rec := range parseConfigFileTextToJsonTests {
		t.Run(rec.title, func(t *testing.T) {
			t.Parallel()
			var baselineContent strings.Builder
			for i, jsonText := range rec.input {
				baselineContent.WriteString("Input::\n")
				baselineContent.WriteString(jsonText)
				baselineContent.WriteString("\n")
				parsed, errors := tsoptions.ParseConfigFileTextToJson("/apath/tsconfig.json", "/apath", jsonText)
				baselineContent.WriteString("Config::\n")
				assert.NilError(t, writeJsonReadableText(&baselineContent, parsed), "Failed to write JSON text")
				baselineContent.WriteString("\n")
				baselineContent.WriteString("Errors::\n")
				diagnosticwriter.FormatDiagnosticsWithColorAndContext(&baselineContent, diagnosticwriter.FromASTDiagnostics(errors), &diagnosticwriter.FormattingOptions{
					NewLine:          "\n",
					CurrentDirectory: "/",
					CaseSensitivity:  tspath.CaseSensitive,
				})
				baselineContent.WriteString("\n")
				if i != len(rec.input)-1 {
					baselineContent.WriteString("\n")
				}
			}
			baseline.Run(t, rec.title+" jsonParse.js", baselineContent.String(), baseline.Options{Subfolder: "config/tsconfigParsing"})
		})
	}
}

type parseJsonConfigTestCase struct {
	title                  string
	includeCompilerOptions bool
	input                  []testConfig
}

var parseJsonConfigFileTests = []parseJsonConfigTestCase{
	{
		title: "ignore dotted files and folders",
		input: []testConfig{{
			jsonText:       `{}`,
			configFileName: "tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/test.ts": "", "/apath/.git/a.ts": "", "/apath/.b.ts": "", "/apath/..c.ts": ""},
		}},
	},
	{
		title: "allow dotted files and folders when explicitly requested",
		input: []testConfig{{
			jsonText: `{
                    "files": ["/apath/.git/a.ts", "/apath/.b.ts", "/apath/..c.ts"]
                }`,
			configFileName: "tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/test.ts": "", "/apath/.git/a.ts": "", "/apath/.b.ts": "", "/apath/..c.ts": ""},
		}},
	},
	{
		title: "implicitly exclude common package folders",
		input: []testConfig{{
			jsonText:       `{}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/node_modules/a.ts": "", "/bower_components/b.ts": "", "/jspm_packages/c.ts": "", "/d.ts": "", "/folder/e.ts": ""},
		}},
	},
	{
		title: "generates errors for empty files list",
		input: []testConfig{{
			jsonText: `{
                "files": []
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "handles empty file name in files list",
		input: []testConfig{{
			jsonText: `{
                "files": [""]
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "generates errors for empty files list when no references are provided",
		input: []testConfig{{
			jsonText: `{
                "files": [],
                "references": []
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "generates errors for directory with no .ts files",
		input: []testConfig{{
			jsonText: `{
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.js": ""},
		}},
	},
	{
		title: "generates errors for empty include",
		input: []testConfig{{
			jsonText: `{
                "include": []
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/tests/cases/unittests",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "generates errors for include with parent directory after recursive wildcard",
		input: []testConfig{{
			jsonText: `{
                "include": ["**/../*.ts"]
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/main.ts": ""},
		}},
	},
	{
		title:                  "reports errors for network paths",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
                "extends": ["//server/share/base.json", "\\\\?\\UNC\\server\\share\\base.json"],
                "compilerOptions": {
                    "outDir": "\\\\server\\share\\out",
                    "rootDir": "./src",
                    "typeRoots": ["./types", "\\??\\UNC\\server\\share\\types"],
                    "mapRoot": "//server/share/maps",
                    "declarationDir": "/x/../??/UNC/server/share/decl",
                    "baseUrl": "/??/../apath"
                },
                "files": ["main.ts", "//server/share/a.ts", "../??/UNC/server/share/b.ts"],
                "include": ["src", "\\\\.\\GLOBALROOT\\Device\\Mup\\server\\share"],
                "exclude": ["//server/share/excluded", "../??/*.ts"],
                "references": [{ "path": "//server/share/project" }]
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/main.ts": "", "/apath/src/index.ts": ""},
		}},
	},
	{
		title: "reports errors for network path in string extends",
		input: []testConfig{{
			jsonText:       `{ "extends": "\\\\server\\share\\base.json" }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/main.ts": ""},
		}},
	},
	{
		title: "reports errors for normalized network path in string extends",
		input: []testConfig{{
			jsonText:       `{ "extends": "/x/../??/UNC/server/share/base.json" }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/main.ts": ""},
		}},
	},
	{
		title:                  "parses tsconfig with compilerOptions, files, include, and exclude",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "compilerOptions": {
    "outDir": "./dist",
    "strict": true,
    "noImplicitAny": true,
    "target": "ES2017",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "moduleDetection": "auto",
    "jsx": "react",
	"maxNodeModuleJsDepth": 1,
	"paths": {
      "jquery": ["./vendor/jquery/dist/jquery"]
    }
  },
  "files": ["/apath/src/index.ts", "/apath/src/app.ts"],
  "include": ["/apath/src/**/*"],
  "exclude": ["/apath/node_modules", "/apath/dist"]
}`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/src/index.ts": "", "/apath/src/app.ts": "", "/apath/node_modules/module.ts": "", "/apath/dist/output.js": ""},
		}},
	},
	{
		title: "generates errors when commandline option is in tsconfig",
		input: []testConfig{{
			jsonText: `{
  "compilerOptions": {
    "help": true
  }
}`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "does not generate errors for empty files list when one or more references are provided",
		input: []testConfig{{
			jsonText: `{
                "files": [],
                "references": [{ "path": "/apath" }]
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "exclude outDir unless overridden",
		input: []testConfig{{
			jsonText: `{
                "compilerOptions": {
                    "outDir": "bin"
                }
            }`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/bin/a.ts": "", "/b.ts": ""},
		}, {
			jsonText: `{
                "compilerOptions": {
                    "outDir": "bin"
                },
                "exclude": [ "obj" ]
            }`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/bin/a.ts": "", "/b.ts": ""},
		}},
	},
	{
		title: "exclude declarationDir unless overridden",
		input: []testConfig{{
			jsonText: `{
                "compilerOptions": {
                    "declarationDir": "declarations"
                }
            }`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/declarations/a.d.ts": "", "/a.ts": ""},
		}, {
			jsonText: `{
                "compilerOptions": {
                    "declarationDir": "declarations"
                },
                "exclude": [ "types" ]
            }`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/declarations/a.d.ts": "", "/a.ts": ""},
		}},
	},
	{
		title: "generates errors for empty directory",
		input: []testConfig{{
			jsonText: `{
                "compilerOptions": {
                    "allowJs": true
                }
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{},
		}},
	},
	{
		title: "generates errors for includes with outDir",
		input: []testConfig{{
			jsonText: `{
                "compilerOptions": {
                    "outDir": "./"
                },
                "include": ["**/*"]
            }`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "generates errors when include is not string",
		input: []testConfig{{
			jsonText: `{
  "include": [
    [
      "./**/*.ts"
    ]
  ]
}`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "generates errors when files is not string",
		input: []testConfig{{
			jsonText: `{
  "files": [
    {
      "compilerOptions": {
        "experimentalDecorators": true,
        "allowJs": true
      }
    }
  ]
}`,
			configFileName: "/apath/tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/a.ts": ""},
		}},
	},
	{
		title: "with outDir from base tsconfig",
		input: []testConfig{
			{
				jsonText: `{
  "extends": "./tsconfigWithoutConfigDir.json"
}`,
				configFileName: "tsconfig.json",
				basePath:       "/",
				allFileList: map[string]string{
					"/tsconfigWithoutConfigDir.json": tsconfigWithoutConfigDir,
					"/bin/a.ts":                      "",
					"/b.ts":                          "",
				},
			},
			{
				jsonText: `{
  "extends": "./tsconfigWithConfigDir.json"
}`,
				configFileName: "tsconfig.json",
				basePath:       "/",
				allFileList: map[string]string{
					"/tsconfigWithConfigDir.json": tsconfigWithConfigDir,
					"/bin/a.ts":                   "",
					"/b.ts":                       "",
				},
			},
		},
	},
	{
		title: "returns error when tsconfig have excludes",
		input: []testConfig{{
			jsonText: `{
                    "compilerOptions": {
                        "lib": ["es5"]
                    },
                    "excludes": [
                        "foge.ts"
                    ]
                }`,
			configFileName: "tsconfig.json",
			basePath:       "/apath",
			allFileList:    map[string]string{"/apath/test.ts": "", "/apath/foge.ts": ""},
		}},
	},
	{
		title:                  "parses tsconfig with extends, files, include and other options",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
				"extends": "./tsconfigWithExtends.json",
				"compilerOptions": {
				    "outDir": "./dist",
    				"strict": true,
    				"noImplicitAny": true,
					"baseUrl": "",
				},
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/tsconfigWithExtends.json": tsconfigWithExtends, "/src/index.ts": "", "/src/app.ts": "", "/node_modules/module.ts": "", "/dist/output.js": ""},
		}},
	},
	{
		title:                  "parses tsconfig with extends and configDir",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
				"extends": "./tsconfig.base.json"
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/tsconfig.base.json": tsconfigWithExtendsAndConfigDir, "/src/index.ts": "", "/src/app.ts": "", "/node_modules/module.ts": "", "/dist/output.js": ""},
		}},
	},
	{
		title: "reports error for an unknown option",
		input: []testConfig{{
			jsonText: `{
			    "compilerOptions": {
				"unknown": true
			    }
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/app.ts": ""},
		}},
	},
	{
		title: "reports spelling suggestion for an unknown option",
		input: []testConfig{{
			jsonText: `{
			    "compilerOptions": {
				"targt": 1
			    }
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/app.ts": ""},
		}},
	},
	{
		title: "reports errors for wrong type option and invalid enum value",
		input: []testConfig{{
			jsonText: `{
			    "compilerOptions": {
				"target": "invalid value",
				"removeComments": "should be a boolean",
				"moduleResolution": "invalid value"
			    }
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/app.ts": ""},
		}},
	},
	{
		title:                  "reports errors for incorrectly cased option names",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
			    "compilerOptions": {
				"sourcemap": true,
				"declarationmap": true,
				"nouncheckedindexedaccess": true,
				"exactoptionalpropertytypes": true,
				"verbatimmodulesyntax": true,
				"isolatedmodules": true,
				"nouncheckedsideeffectimports": true,
				"moduledetection": "force",
				"skiplibcheck": true,
				"checkjs": true
			    }
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/app.ts": ""},
		}},
	},
	{
		title:                  "handles empty types array",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
			    "compilerOptions": {
					"types": []
				}
			}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList:    map[string]string{"/app.ts": ""},
		}},
	},
	{
		title:                  "issue 1267 scenario - extended files not picked up",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "extends": "./tsconfig-base/backend.json",
  "compilerOptions": {
    "baseUrl": "./",
    "outDir": "dist",
    "rootDir": "src",
    "resolveJsonModule": true
  },
  "exclude": ["node_modules", "dist"],
  "include": ["src/**/*"]
}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList: map[string]string{
				"/tsconfig-base/backend.json": `{
  "$schema": "https://json.schemastore.org/tsconfig",
  "display": "Backend",
  "compilerOptions": {
    "allowJs": true,
    "module": "nodenext",
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "esnext",
    "lib": ["ESNext"],
    "incremental": false,
    "esModuleInterop": true,
    "noImplicitAny": true,
    "moduleResolution": "nodenext",
    "types": ["node", "vitest/globals"],
    "sourceMap": true,
    "strictPropertyInitialization": false
  },
  "files": [
    "types/ical2json.d.ts",
    "types/express.d.ts",
    "types/multer.d.ts",
    "types/reset.d.ts",
    "types/stripe-custom-typings.d.ts",
    "types/nestjs-modules.d.ts",
    "types/luxon.d.ts",
    "types/nestjs-pino.d.ts"
  ],
  "ts-node": {
    "files": true
  }
}`,
				"/tsconfig-base/types/ical2json.d.ts":             "export {}",
				"/tsconfig-base/types/express.d.ts":               "export {}",
				"/tsconfig-base/types/multer.d.ts":                "export {}",
				"/tsconfig-base/types/reset.d.ts":                 "export {}",
				"/tsconfig-base/types/stripe-custom-typings.d.ts": "export {}",
				"/tsconfig-base/types/nestjs-modules.d.ts":        "export {}",
				"/tsconfig-base/types/luxon.d.ts": `declare module 'luxon' {
  interface TSSettings {
    throwOnInvalid: true
  }
}
export {}`,
				"/tsconfig-base/types/nestjs-pino.d.ts": "export {}",
				"/src/main.ts":                          "export {}",
				"/src/utils.ts":                         "export {}",
			},
		}},
	},
	{
		title:                  "null overrides in extended tsconfig - array fields",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "extends": "./tsconfig-base.json",
  "compilerOptions": {
    "types": null,
    "lib": null,
    "typeRoots": null
  }
}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList: map[string]string{
				"/tsconfig-base.json": `{
  "compilerOptions": {
    "types": ["node", "@types/jest"],
    "lib": ["es2020", "dom"],
    "typeRoots": ["./types", "./node_modules/@types"]
  }
}`,
				"/app.ts": "",
			},
		}},
	},
	{
		title:                  "null overrides in extended tsconfig - string fields",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "extends": "./tsconfig-base.json",
  "compilerOptions": {
    "outDir": null,
    "baseUrl": null,
    "rootDir": null
  }
}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList: map[string]string{
				"/tsconfig-base.json": `{
  "compilerOptions": {
    "outDir": "./dist",
    "baseUrl": "./src",
    "rootDir": "./src"
  }
}`,
				"/app.ts": "",
			},
		}},
	},
	{
		title:                  "null overrides in extended tsconfig - mixed field types",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "extends": "./tsconfig-base.json",
  "compilerOptions": {
    "types": null,
    "outDir": null,
    "strict": false,
    "lib": ["es2022"],
    "allowJs": null
  }
}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList: map[string]string{
				"/tsconfig-base.json": `{
  "compilerOptions": {
    "types": ["node"],
    "lib": ["es2020", "dom"],
    "outDir": "./dist",
    "strict": true,
    "allowJs": true,
    "target": "es2020"
  }
}`,
				"/app.ts": "",
			},
		}},
	},
	{
		title:                  "null overrides with multiple extends levels",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "extends": "./tsconfig-middle.json",
  "compilerOptions": {
    "types": null,
    "lib": null
  }
}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList: map[string]string{
				"/tsconfig-middle.json": `{
  "extends": "./tsconfig-base.json",
  "compilerOptions": {
    "types": ["jest"],
    "outDir": "./build"
  }
}`,
				"/tsconfig-base.json": `{
  "compilerOptions": {
    "types": ["node"],
    "lib": ["es2020"],
    "outDir": "./dist",
    "strict": true
  }
}`,
				"/app.ts": "",
			},
		}},
	},
	{
		title:                  "null overrides in middle level of extends chain",
		includeCompilerOptions: true,
		input: []testConfig{{
			jsonText: `{
  "extends": "./tsconfig-middle.json",
  "compilerOptions": {
    "outDir": "./final"
  }
}`,
			configFileName: "tsconfig.json",
			basePath:       "/",
			allFileList: map[string]string{
				"/tsconfig-middle.json": `{
  "extends": "./tsconfig-base.json",
  "compilerOptions": {
    "types": null,
    "lib": null,
    "outDir": "./middle"
  }
}`,
				"/tsconfig-base.json": `{
  "compilerOptions": {
    "types": ["node"],
    "lib": ["es2020"],
    "outDir": "./base",
    "strict": true
  }
}`,
				"/app.ts": "",
			},
		}},
	},
}

var tsconfigWithExtends = `{
  "files": ["/src/index.ts", "/src/app.ts"],
  "include": ["/src/**/*"],
  "exclude": [],
  "ts-node": {
    "compilerOptions": {
      "module": "commonjs"
    },
    "transpileOnly": true
  }
}`

var tsconfigWithoutConfigDir = `{
  "compilerOptions": {
    "outDir": "bin"
  }
}`

var tsconfigWithConfigDir = `{
  "compilerOptions": {
    "outDir": "${configDir}/bin"
  }
}`

var tsconfigWithExtendsAndConfigDir = `{
  "compilerOptions": {
    "outFile": "${configDir}/outFile",
    "outDir": "${configDir}/outDir",
    "rootDir": "${configDir}/rootDir",
    "tsBuildInfoFile": "${configDir}/tsBuildInfoFile",
    "baseUrl": "${configDir}/baseUrl",
    "declarationDir": "${configDir}/declarationDir",
  }
}`

func TestParseJsonConfigFileContent(t *testing.T) {
	t.Parallel()
	for _, rec := range parseJsonConfigFileTests {
		t.Run(rec.title+" with json api", func(t *testing.T) {
			t.Parallel()
			baselineParseConfigWith(t, rec.title+" with json api.js", rec.includeCompilerOptions, rec.input, getParsedWithJsonApi)
		})
	}
}

func TestParseJsonConfigFileContentAcceptsJsonRepresentations(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{
		"/project/index.ts": "export {};",
	}, tspath.CaseSensitive /*caseSensitivity*/)

	orderedMap, parseErrors := tsoptions.ParseConfigFileTextToJson(
		"/project/tsconfig.json",
		"/project/tsconfig.json",
		`{"compilerOptions":{"strict":true},"files":["index.ts"]}`,
	)
	assert.Equal(t, len(parseErrors), 0)

	orderedMapWithTypedSlices := &collections.OrderedMap[string, any]{}
	orderedMapWithTypedSlices.Set("compilerOptions", map[string]any{"strict": true})
	orderedMapWithTypedSlices.Set("files", []string{"index.ts"})

	tests := map[string]any{
		"ordered map":                   orderedMap,
		"ordered map with typed slices": orderedMapWithTypedSlices,
		"plain map": map[string]any{
			"compilerOptions": map[string]any{"strict": true},
			"files":           []any{"index.ts"},
		},
		"typed slices": map[string]any{
			"compilerOptions": map[string]any{"strict": true},
			"files":           []string{"index.ts"},
		},
	}
	for name, json := range tests {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			parsed := tsoptions.ParseJsonConfigFileContent(
				json,
				tsoptions.NewDefaultParseConfigHost(fs),
				"/project",
				nil,
				"/project/tsconfig.json",
				nil, /*resolutionStack*/
				nil, /*extendedConfigCache*/
			)
			assert.DeepEqual(t, parsed.FileNames(), []tspath.RootedFilePath{tspath.RootedFilePath("/project/index.ts")})
			assert.Assert(t, parsed.CompilerOptions().Strict.IsTrue())
			assert.Equal(t, len(parsed.Errors), 0)
		})
	}
}

func TestParseJsonConfigFileContentPreservesRaw(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{
		"/project/index.ts": "export {};",
	}, tspath.CaseSensitive /*caseSensitivity*/)

	parsed := tsoptions.ParseJsonConfigFileContent(
		map[string]any{
			"files":         []any{"index.ts"},
			"customSetting": map[string]any{"enabled": true},
			"compileOnSave": true,
		},
		tsoptions.NewDefaultParseConfigHost(fs),
		"/project",
		nil,
		"/project/tsconfig.json",
		nil, /*resolutionStack*/
		nil, /*extendedConfigCache*/
	)

	assert.Equal(t, len(parsed.Errors), 0)
	assert.Assert(t, parsed.CompileOnSave != nil && *parsed.CompileOnSave)

	raw := parsed.Raw.(*collections.OrderedMap[string, any])
	assert.DeepEqual(t, slices.Collect(raw.Keys()), []string{"compileOnSave", "customSetting", "files"})
	assert.Assert(t, raw.Has("customSetting"))
}

func TestParseJsonConfigFileContentHandlesNullArrayElements(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{
		"/project/index.ts": "export {};",
	}, tspath.CaseSensitive /*caseSensitivity*/)
	for _, property := range []string{"files", "include", "exclude", "extends"} {
		t.Run(property, func(t *testing.T) {
			t.Parallel()
			parsed := tsoptions.ParseJsonConfigFileContent(
				map[string]any{property: []any{nil}},
				tsoptions.NewDefaultParseConfigHost(fs),
				"/project",
				nil,
				"/project/tsconfig.json",
				nil, /*resolutionStack*/
				nil, /*extendedConfigCache*/
			)
			assert.Assert(t, len(parsed.Errors) > 0)
			assert.Equal(t, parsed.Errors[0].Code(), diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code())
		})
	}
}

func TestParseJsonConfigFileContentDefaultsCompileOnSaveToFalse(t *testing.T) {
	t.Parallel()

	fs := tsoptionstest.NewVFS(map[string]string{
		"/project/index.ts": "export {};",
	}, tspath.CaseSensitive /*caseSensitivity*/)
	parsed := tsoptions.ParseJsonConfigFileContent(
		map[string]any{"files": []any{"index.ts"}},
		tsoptions.NewDefaultParseConfigHost(fs),
		"/project",
		nil,
		"/project/tsconfig.json",
		nil, /*resolutionStack*/
		nil, /*extendedConfigCache*/
	)
	assert.Assert(t, parsed.CompileOnSave != nil)
	assert.Equal(t, *parsed.CompileOnSave, false)
}

func TestParseConfigExtendsInvalidArrayElements(t *testing.T) {
	t.Parallel()
	const text = `{"extends":["./base.json",42,false,{},["./base.json"]],"files":["index.ts"]}`
	fs := tsoptionstest.NewVFS(map[string]string{
		"/project/base.json": `{"compilerOptions":{"strict":true}}`,
		"/project/index.ts":  "export {};",
	}, tspath.CaseSensitive)
	for _, fromSource := range []bool{false, true} {
		t.Run(strconv.FormatBool(fromSource), func(t *testing.T) {
			t.Parallel()
			config := testConfig{
				jsonText:       text,
				configFileName: "/project/tsconfig.json",
			}
			var parsed *tsoptions.ParsedCommandLine
			if fromSource {
				parsed = getParsedWithJsonSourceFileApi(config, fs, "/project")
			} else {
				parsed = getParsedWithJsonApi(config, fs, "/project")
			}
			assert.Equal(t, len(parsed.Errors), 4)
			for i, diagnostic := range parsed.Errors {
				assert.Equal(t, diagnostic.Code(), diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code())
				assert.DeepEqual(t, diagnostic.MessageArgs(), []string{"extends", "string"})
				if fromSource {
					element := []string{"42", "false", "{}", `["./base.json"]`}[i]
					assert.Equal(t, diagnostic.Pos(), strings.Index(text, element))
					assert.Equal(t, diagnostic.Len(), len(element))
				}
			}
			assert.Assert(t, parsed.CompilerOptions().Strict.IsTrue())
		})
	}
}

func getParsedWithJsonApi(config testConfig, fs vfs.FS, basePath tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine {
	configFileName := tspath.ToRootedFilePath(config.configFileName, basePath)
	path := fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName))
	parsed, _ := tsoptions.ParseConfigFileTextToJson(configFileName, path, config.jsonText)
	return tsoptions.ParseJsonConfigFileContent(
		parsed,
		tsoptions.NewDefaultParseConfigHost(fs),
		basePath,
		config.existingOptions,
		configFileName,
		/*resolutionStack*/ nil,
		/*extendedConfigCache*/ nil,
	)
}

func TestParseJsonSourceFileConfigFileContent(t *testing.T) {
	t.Parallel()
	for _, rec := range parseJsonConfigFileTests {
		t.Run(rec.title+" with jsonSourceFile api", func(t *testing.T) {
			t.Parallel()
			baselineParseConfigWith(t, rec.title+" with jsonSourceFile api.js", rec.includeCompilerOptions, rec.input, getParsedWithJsonSourceFileApi)
		})
	}
}

func TestParseJsonSourceFileConfigFileContentReportsInvalidExtendedConfig(t *testing.T) {
	t.Parallel()
	files := map[string]string{
		"/project/tsconfig.json": `{
  "extends": "./bad.json"
}`,
		// The parser recovers from this as object-like JSON, producing expected-token errors for ':', ',', ',', and '}'.
		"/project/bad.json": "{ this is not json",
		"/project/main.ts":  "export const x = 1;",
	}
	fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)
	configFileName := tspath.RootedFilePath("/project/tsconfig.json")
	configFile := tsoptions.NewTsconfigSourceFileFromFilePath(
		configFileName,
		fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName)),
		files[configFileName.AsString()],
	)

	parsed := tsoptions.ParseJsonSourceFileConfigFileContent(
		configFile,
		tsoptions.NewDefaultParseConfigHost(fs),
		"/project",
		nil,
		nil,
		nil,
		nil,
	)

	parseErrors := core.Filter(parsed.Errors, func(diagnostic *ast.Diagnostic) bool {
		return diagnostic.Code() == diagnostics.X_0_expected.Code()
	})
	expectedParseErrorMessages := []string{":", ",", ",", "}"}
	expectedParseErrorPositions := []int{7, 10, 14, 18}
	assert.Equal(t, len(expectedParseErrorMessages), len(parseErrors))
	assert.DeepEqual(t, core.Map(parseErrors, func(diagnostic *ast.Diagnostic) string {
		return diagnostic.MessageArgs()[0]
	}), expectedParseErrorMessages)
	assert.DeepEqual(t, core.Map(parseErrors, (*ast.Diagnostic).Pos), expectedParseErrorPositions)
	for _, diagnostic := range parseErrors {
		assert.Equal(t, diagnostic.File().FileName().AsString(), "/project/bad.json")
	}
}

func TestParseJsonSourceFileConfigFileContentReportsCircularExtendsChain(t *testing.T) {
	t.Parallel()
	files := map[string]string{
		"/project/tsconfig.json": `{ "extends": "./a.json" }`,
		"/project/a.json":        `{ "extends": "./b.json" }`,
		"/project/b.json":        `{ "extends": "./a.json" }`,
		"/project/main.ts":       "export const x = 1;",
	}
	fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)
	configFileName := tspath.RootedFilePath("/project/tsconfig.json")
	configFile := tsoptions.NewTsconfigSourceFileFromFilePath(
		configFileName,
		fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName)),
		files[configFileName.AsString()],
	)

	parsed := tsoptions.ParseJsonSourceFileConfigFileContent(
		configFile,
		tsoptions.NewDefaultParseConfigHost(fs),
		"/project",
		nil,
		nil,
		nil,
		nil,
	)

	circularity := core.Filter(parsed.Errors, func(diagnostic *ast.Diagnostic) bool {
		return diagnostic.Code() == diagnostics.Circularity_detected_while_resolving_configuration_Colon_0.Code()
	})
	assert.DeepEqual(t, core.Map(circularity, (*ast.Diagnostic).MessageArgs), [][]string{
		{"/project/a.json -> /project/b.json -> /project/a.json"},
	})
}

// Extending an empty config file used to panic on nil Statements (#4265).
func TestParseJsonSourceFileConfigFileContentWithEmptyExtendedConfig(t *testing.T) {
	t.Parallel()
	files := map[string]string{
		"/project/tsconfig.json": `{
  "extends": "./base.json"
}`,
		"/project/base.json": "",
		"/project/main.ts":   "export const x = 1;",
	}
	fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)
	configFileName := tspath.RootedFilePath("/project/tsconfig.json")
	configFile := tsoptions.NewTsconfigSourceFileFromFilePath(
		configFileName,
		fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName)),
		files[configFileName.AsString()],
	)

	parsed := tsoptions.ParseJsonSourceFileConfigFileContent(
		configFile,
		tsoptions.NewDefaultParseConfigHost(fs),
		"/project",
		nil,
		nil,
		nil,
		nil,
	)

	assert.Assert(t, parsed != nil)
	assert.DeepEqual(t, parsed.FileNames(), []tspath.RootedFilePath{tspath.RootedFilePath("/project/main.ts")})
}

func TestParseJsonSourceFileConfigFileContentDoesNotDuplicateUnquotedKeyDiagnostics(t *testing.T) {
	t.Parallel()
	parsed := tsoptionstest.GetParsedCommandLine(t, `{
  compilerOptions: {
    strict: true
  }
}`, map[string]string{"/main.ts": "export const x = 1;"}, "/", tspath.CaseSensitive /*caseSensitivity*/)

	diags := parsed.GetConfigFileParsingDiagnostics()
	assert.Equal(t, len(diags), 2)
	expectedLocations := []struct {
		line      int
		character int
	}{
		{line: 1, character: 2},
		{line: 2, character: 4},
	}
	for index, diagnostic := range diags {
		assert.Equal(t, diagnostic.Code(), diagnostics.String_literal_with_double_quotes_expected.Code())
		line, character := scanner.GetECMALineAndUTF16CharacterOfPosition(diagnostic.File(), diagnostic.Pos())
		assert.Equal(t, line, expectedLocations[index].line)
		assert.Equal(t, int(character), expectedLocations[index].character)
	}
}

// Regression for #65079: malformed JSON can recover an empty "files" array without
// a usable property node. Reporting TS18002 must not panic and should fall back to
// an unlocated compiler diagnostic while preserving parse errors.
func TestParseJsonSourceFileConfigFileContentEmptyFilesMissingNode(t *testing.T) {
	t.Parallel()

	parseEmptyFilesConfig := func(t *testing.T, jsonText string) *tsoptions.ParsedCommandLine {
		t.Helper()
		files := map[string]string{
			"/apath/tsconfig.json": jsonText,
			"/apath/a.ts":          "",
		}
		fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)
		configFileName := tspath.RootedFilePath("/apath/tsconfig.json")
		configFile := tsoptions.NewTsconfigSourceFileFromFilePath(
			configFileName,
			fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName)),
			jsonText,
		)
		return tsoptions.ParseJsonSourceFileConfigFileContent(
			configFile,
			tsoptions.NewDefaultParseConfigHost(fs),
			"/apath",
			nil,
			nil,
			nil,
			nil,
		)
	}

	findEmptyFilesDiagnostic := func(errors []*ast.Diagnostic) *ast.Diagnostic {
		return core.Find(errors, func(d *ast.Diagnostic) bool {
			return d.Code() == diagnostics.The_files_list_in_config_file_0_is_empty.Code()
		})
	}

	t.Run("valid empty files list is located", func(t *testing.T) {
		t.Parallel()
		parsed := parseEmptyFilesConfig(t, `{"files":[]}`)
		emptyFiles := findEmptyFilesDiagnostic(parsed.GetConfigFileParsingDiagnostics())
		assert.Assert(t, emptyFiles != nil, "expected TS18002, got: %v", parsed.GetConfigFileParsingDiagnostics())
		assert.Assert(t, emptyFiles.File() != nil, "valid empty files should produce a located diagnostic")
		assert.Assert(t, emptyFiles.Len() > 0)
	})

	for _, tc := range []struct {
		name string
		json string
	}{
		{name: "extra closing bracket", json: `{"files":[]}]}`},
		{name: "issue repro missing bracket", json: `{"files":[}]}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			// Completing without panic is the primary regression signal for #65079.
			parsed := parseEmptyFilesConfig(t, tc.json)

			allDiagnostics := parsed.GetConfigFileParsingDiagnostics()
			emptyFiles := findEmptyFilesDiagnostic(allDiagnostics)
			assert.Assert(t, emptyFiles != nil, "expected TS18002, got: %v", allDiagnostics)
			assert.Assert(t, emptyFiles.File() == nil, "missing files property node should yield an unlocated TS18002")

			parseErrors := core.Filter(allDiagnostics, func(d *ast.Diagnostic) bool {
				return d.Code() != diagnostics.The_files_list_in_config_file_0_is_empty.Code()
			})
			assert.Assert(t, len(parseErrors) > 0, "expected parse diagnostics to be preserved for malformed JSON, got only: %v", allDiagnostics)
		})
	}
}

func TestParseJsonSourceFileConfigFileContentReportsQuestionTokenDiagnostics(t *testing.T) {
	t.Parallel()
	parsed := tsoptionstest.GetParsedCommandLine(t, `{
  compilerOptions?: {
    strict?: true
  }
}`, map[string]string{"/main.ts": "export const x = 1;"}, "/", tspath.CaseSensitive /*caseSensitivity*/)

	var questionTokenDiagnostics []*ast.Diagnostic
	for _, diagnostic := range parsed.GetConfigFileParsingDiagnostics() {
		if diagnostic.Code() == diagnostics.The_0_modifier_can_only_be_used_in_TypeScript_files.Code() {
			questionTokenDiagnostics = append(questionTokenDiagnostics, diagnostic)
		}
	}
	assert.Equal(t, len(questionTokenDiagnostics), 2)
	expectedLocations := []struct {
		line      int
		character int
	}{
		{line: 1, character: 17},
		{line: 2, character: 10},
	}
	for index, diagnostic := range questionTokenDiagnostics {
		line, character := scanner.GetECMALineAndUTF16CharacterOfPosition(diagnostic.File(), diagnostic.Pos())
		assert.Equal(t, line, expectedLocations[index].line)
		assert.Equal(t, int(character), expectedLocations[index].character)
	}
}

func TestParseNullEnumCompilerOptions(t *testing.T) {
	t.Parallel()

	config := testConfig{
		jsonText: `{
			"compilerOptions": {
				"target": null,
				"module": null
			}
		}`,
		configFileName: "tsconfig.json",
		basePath:       "/",
		allFileList:    map[string]string{"/app.ts": ""},
	}
	for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
		"json api":           getParsedWithJsonApi,
		"jsonSourceFile api": getParsedWithJsonSourceFileApi,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()

			allFileLists := make(map[string]string, len(config.allFileList)+1)
			maps.Copy(allFileLists, config.allFileList)
			allFileLists["/tsconfig.json"] = config.jsonText
			fs := tsoptionstest.NewVFS(allFileLists, tspath.CaseSensitive /*caseSensitivity*/)
			parsedConfigFileContent := getParsed(config, fs, config.basePath)
			assert.Equal(t, len(parsedConfigFileContent.Errors), 0)
		})
	}
}

func TestContentMapperOutputExtensionsReset(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name             string
		override         string
		rewrite          bool
		declaration      tspath.RootedFilePath
		outputExtensions map[string]string
	}{
		{"omitted", "", true, "/dist/Card.d.ts", map[string]string{".astro": ".js"}},
		{"null", `, "outputExtensions": null`, false, "/dist/Card.d.astro.ts", nil},
		{"empty object", `, "outputExtensions": {}`, false, "/dist/Card.d.astro.ts", map[string]string{}},
		{"replacement", `, "outputExtensions": {".astro": ".mjs"}`, true, "/dist/Card.d.mts", map[string]string{".astro": ".mjs"}},
	} {
		for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
			"json api":           getParsedWithJsonApi,
			"jsonSourceFile api": getParsedWithJsonSourceFileApi,
		} {
			t.Run(test.name+"/"+name, func(t *testing.T) {
				t.Parallel()
				config := testConfig{
					jsonText: fmt.Sprintf(`{
						"compilerOptions": {
							"declaration": true, "rootDir": "/src", "outDir": "/dist",
							"rewriteRelativeImportExtensions": %t
						},
						"contentMappers": [{ "package": "mapper", "extensions": [".astro"]%s }],
						"files": ["/src/Card.astro"]
					}`, test.rewrite, test.override),
					configFileName:  "tsconfig.json",
					basePath:        "/",
					existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
				}
				files := map[string]string{
					"/tsconfig.json":  config.jsonText,
					"/src/Card.astro": "export {};",
					"/node_modules/mapper/package.json": `{
						"name": "mapper",
						"typescript": { "contentMapper": {
							"exec": ["mapper"], "outputExtensions": {".astro": ".js"}
						} }
					}`,
				}
				config.allFileList = files
				parsed := getParsed(config, tsoptionstest.NewVFS(files, tspath.CaseSensitive), config.basePath)
				assert.Equal(t, len(parsed.Errors), 0)
				assert.Equal(t, len(parsed.ContentMappers()), 1)
				mapper := parsed.ContentMappers()[0]
				assert.DeepEqual(t, mapper.Definition.OutputExtensions, test.outputExtensions)
				assert.Equal(t, len(parsed.ContentMapperExtensionRewrites()) > 0, test.rewrite)
				assert.DeepEqual(t, slices.Collect(parsed.GetOutputFileNames()), []tspath.RootedFilePath{test.declaration})
				mapper.Manifest.DefaultOutputExtensions[".astro"] = ".cjs"
				assert.DeepEqual(t, mapper.Definition.OutputExtensions, test.outputExtensions)
			})
		}
	}
}

func TestContentMappers(t *testing.T) {
	t.Parallel()

	config := testConfig{
		jsonText: `{
			"contentMappers": [
				{ "package": "vue-mapper", "extensions": [".vue"], "options": { "strictTemplates": true } }
			],
			"include": ["src"]
		}`,
		configFileName: "tsconfig.json",
		basePath:       "/",
		allFileList: map[string]string{
			"/src/app.ts":                           "export {}",
			"/src/Component.vue":                    "<template></template>",
			"/node_modules/vue-mapper/package.json": `{ "name": "vue-mapper", "version": "1.2.3", "typescript": { "contentMapper": { "exec": ["node", "./mapper.js"], "dynamicConfig": true } } }`,
		},
		existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
	}
	for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
		"json api":           getParsedWithJsonApi,
		"jsonSourceFile api": getParsedWithJsonSourceFileApi,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()

			allFileLists := make(map[string]string, len(config.allFileList)+1)
			maps.Copy(allFileLists, config.allFileList)
			allFileLists["/tsconfig.json"] = config.jsonText
			fs := tsoptionstest.NewVFS(allFileLists, tspath.CaseSensitive /*caseSensitivity*/)
			parsed := getParsed(config, fs, config.basePath)

			assert.Equal(t, len(parsed.Errors), 0)

			mappers := parsed.ContentMappers()
			assert.Equal(t, len(mappers), 1)
			assert.Equal(t, mappers[0].Package, "vue-mapper")
			assert.DeepEqual(t, mappers[0].Definition.Extensions, []string{".vue"})
			assert.Equal(t, string(mappers[0].Options), `{"strictTemplates":true}`)
			assert.DeepEqual(t, parsed.ContentMapperExtensions(), []string{".vue"})

			// The package.json is resolved during parsing, populating name, version, and exec.
			assert.Equal(t, mappers[0].Name, "vue-mapper")
			assert.Equal(t, mappers[0].Version, "1.2.3")
			assert.DeepEqual(t, mappers[0].Exec, []string{"node", "./mapper.js"})
			assert.Assert(t, mappers[0].DynamicConfig)
			assert.Equal(t, mappers[0].PackageDirectory, tspath.RootedDirectoryPath("/node_modules/vue-mapper"))

			// The .vue file is picked up by the include glob because its extension is registered.
			assert.Assert(t, slices.Contains(parsed.FileNames(), "/src/Component.vue"), "expected /src/Component.vue in %v", parsed.FileNames())
			assert.Assert(t, slices.Contains(parsed.FileNames(), "/src/app.ts"), "expected /src/app.ts in %v", parsed.FileNames())
		})
	}
}

func TestContentMapperOptionDiagnosticLocation(t *testing.T) {
	t.Parallel()
	config := testConfig{
		jsonText: `{
			"contentMappers": [{
				"package": "mapper",
				"extensions": [".vue"],
				"options": { "plugins": [{ "name": 1 }] }
			}]
		}`,
		configFileName: "tsconfig.json",
		basePath:       "/",
		allFileList: map[string]string{
			"/index.ts":                         "export {};",
			"/node_modules/mapper/package.json": `{ "name": "mapper", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["mapper"] } } }`,
		},
		existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
	}
	fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive /*caseSensitivity*/)
	parsed := getParsedWithJsonSourceFileApi(config, fs, config.basePath)
	file, loc := tsoptions.GetContentMapperOptionDiagnosticLocation(parsed, parsed.ContentMappers()[0], []contentmapper.OptionPathSegment{
		{Property: "plugins"},
		{Index: 0, IsIndex: true},
		{Property: "name"},
	})
	assert.Equal(t, file.Text()[loc.Pos():loc.End()], "1")
}

func TestContentMapperOptionDiagnosticLocationInheritedFromExtendedConfig(t *testing.T) {
	t.Parallel()
	config := testConfig{
		jsonText:       `{ "extends": "../base/tsconfig.base.json" }`,
		configFileName: "tsconfig.json",
		basePath:       "/project",
		allFileList: map[string]string{
			"/base/tsconfig.base.json": `{
				"contentMappers": [{
					"package": "mapper",
					"extensions": [".vue"],
					"options": { "plugins": [{ "name": 1 }] }
				}]
			}`,
			"/project/index.ts":                 "export {};",
			"/node_modules/mapper/package.json": `{ "name": "mapper", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["mapper"] } } }`,
		},
		existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
	}
	fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive /*caseSensitivity*/)
	parsed := getParsedWithJsonSourceFileApi(config, fs, config.basePath)
	assert.Equal(t, len(parsed.Errors), 0)
	assert.Equal(t, len(parsed.ContentMappers()), 1)

	// The project's own config file has no "contentMappers" syntax, so the diagnostic has no location,
	// like other program-time config errors from an extended config.
	for name, test := range map[string]struct {
		mapper *contentmapper.Mapper
		path   []contentmapper.OptionPathSegment
	}{
		"nested option": {
			mapper: parsed.ContentMappers()[0],
			path:   []contentmapper.OptionPathSegment{{Property: "plugins"}, {Index: 0, IsIndex: true}, {Property: "name"}},
		},
		"array element": {
			mapper: parsed.ContentMappers()[0],
			path:   []contentmapper.OptionPathSegment{{Property: "plugins"}, {Index: 0, IsIndex: true}},
		},
		"options object": {
			mapper: parsed.ContentMappers()[0],
		},
		"unknown mapper": {
			mapper: &contentmapper.Mapper{},
			path:   []contentmapper.OptionPathSegment{{Property: "plugins"}},
		},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			file, loc := tsoptions.GetContentMapperOptionDiagnosticLocation(parsed, test.mapper, test.path)
			assert.Assert(t, file == nil)
			assert.Equal(t, loc, core.UndefinedTextRange())
		})
	}
}

func TestContentMapperOptionDiagnosticLocationWithExtends(t *testing.T) {
	t.Parallel()
	contentMappers := func(name string) string {
		return `"contentMappers": [{ "package": "mapper", "extensions": [".vue"], "options": { "plugins": [{ "name": "` + name + `" }] } }]`
	}
	for name, test := range map[string]struct {
		jsonText string
		files    map[string]string
		wantFile tspath.RootedFilePath
		want     string
	}{
		"two levels of extends": {
			jsonText: `{ "extends": "../config/middle.json" }`,
			files: map[string]string{
				"/config/middle.json": `{ "extends": "./base.json" }`,
				"/config/base.json":   `{ ` + contentMappers("base") + ` }`,
			},
		},
		"earlier entry of an extends list": {
			jsonText: `{ "extends": ["../config/base.json", "../config/other.json"] }`,
			files: map[string]string{
				"/config/base.json":  `{ ` + contentMappers("base") + ` }`,
				"/config/other.json": `{ "compilerOptions": { "strict": true } }`,
			},
		},
		"overridden in the child": {
			jsonText: `{ "extends": "../config/base.json", ` + contentMappers("child") + ` }`,
			files: map[string]string{
				"/config/base.json": `{ ` + contentMappers("base") + ` }`,
			},
			wantFile: "/project/tsconfig.json",
			want:     `"child"`,
		},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			config := testConfig{
				jsonText:       test.jsonText,
				configFileName: "tsconfig.json",
				basePath:       "/project",
				allFileList: map[string]string{
					"/project/index.ts":                 "export {};",
					"/node_modules/mapper/package.json": `{ "name": "mapper", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["mapper"] } } }`,
				},
				existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
			}
			maps.Copy(config.allFileList, test.files)
			fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive /*caseSensitivity*/)
			parsed := getParsedWithJsonSourceFileApi(config, fs, config.basePath)
			assert.Equal(t, len(parsed.Errors), 0)
			assert.Equal(t, len(parsed.ContentMappers()), 1)
			file, loc := tsoptions.GetContentMapperOptionDiagnosticLocation(parsed, parsed.ContentMappers()[0], []contentmapper.OptionPathSegment{
				{Property: "plugins"},
				{Index: 0, IsIndex: true},
				{Property: "name"},
			})
			if test.wantFile == "" {
				assert.Assert(t, file == nil)
				assert.Equal(t, loc, core.UndefinedTextRange())
				return
			}
			assert.Assert(t, file != nil)
			assert.Equal(t, file.FileName(), test.wantFile)
			assert.Equal(t, file.Text()[loc.Pos():loc.End()], test.want)
		})
	}
}

func TestContentMapperOptionDiagnosticLocationWithoutContentMappersSyntax(t *testing.T) {
	t.Parallel()
	config := testConfig{
		jsonText:       `{}`,
		configFileName: "tsconfig.json",
		basePath:       "/",
		allFileList: map[string]string{
			"/index.ts": "export {};",
		},
	}
	fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive /*caseSensitivity*/)
	parsed := getParsedWithJsonSourceFileApi(config, fs, config.basePath)
	mapper := &contentmapper.Mapper{}
	parsed.ParsedConfig.ContentMappers = []*contentmapper.Mapper{mapper}
	for name, path := range map[string][]contentmapper.OptionPathSegment{
		"property": {{Property: "plugins"}},
		"index":    {{Index: 0, IsIndex: true}},
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			file, loc := tsoptions.GetContentMapperOptionDiagnosticLocation(parsed, mapper, path)
			assert.Assert(t, file == nil)
			assert.Equal(t, loc, core.UndefinedTextRange())
		})
	}
}

func TestContentMappersAreInheritedFromExtendedConfig(t *testing.T) {
	t.Parallel()
	config := testConfig{
		jsonText:       `{ "extends": "./base.json" }`,
		configFileName: "tsconfig.json",
		basePath:       "/project",
		allFileList: map[string]string{
			"/project/base.json":                            `{ "contentMappers": [{ "package": "vue-mapper", "extensions": [".vue"] }], "include": ["src"] }`,
			"/project/src/index.ts":                         "export {};",
			"/project/src/component.vue":                    "<template></template>",
			"/project/node_modules/vue-mapper/package.json": `{ "name": "vue-mapper", "version": "1.2.3", "typescript": { "contentMapper": { "exec": ["node", "./mapper.js"] } } }`,
		},
		existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
	}
	for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
		"json api":           getParsedWithJsonApi,
		"jsonSourceFile api": getParsedWithJsonSourceFileApi,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive /*caseSensitivity*/)
			parsed := getParsed(config, fs, config.basePath)
			assert.Equal(t, len(parsed.Errors), 0)
			assert.Equal(t, len(parsed.ContentMappers()), 1)
			assert.Equal(t, parsed.ContentMappers()[0].Package, "vue-mapper")
			assert.DeepEqual(t, parsed.ContentMapperExtensions(), []string{".vue"})
			assert.Assert(t, slices.Contains(parsed.FileNames(), "/project/src/component.vue"))
		})
	}
}

func TestInheritedContentMapperPackagePathIsResolvedFromDeclaringConfig(t *testing.T) {
	t.Parallel()
	config := testConfig{
		jsonText:       `{ "extends": "../config/middle.json" }`,
		configFileName: "tsconfig.json",
		basePath:       "/repo/app",
		allFileList: map[string]string{
			"/repo/config/middle.json": `{ "extends": "./base.json" }`,
			"/repo/config/base.json": `{ "contentMappers": [
				{ "package": "./mapper", "extensions": [".vue"] },
				{ "package": "named-mapper", "extensions": [".view"] }
			] }`,
			"/repo/config/mapper/package.json": `{
				"name": "config-mapper",
				"typescript": { "contentMapper": { "exec": ["run"] } }
			}`,
			"/repo/config/node_modules/named-mapper/package.json": `{
				"name": "config-named-mapper",
				"typescript": { "contentMapper": { "exec": ["run"] } }
			}`,
			"/repo/app/mapper/package.json": `{
				"name": "app-mapper",
				"typescript": { "contentMapper": { "exec": ["run"] } }
			}`,
			"/repo/app/node_modules/named-mapper/package.json": `{
				"name": "app-named-mapper",
				"typescript": { "contentMapper": { "exec": ["run"] } }
			}`,
			"/repo/app/index.ts": "",
		},
		existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
	}

	for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
		"json api":           getParsedWithJsonApi,
		"jsonSourceFile api": getParsedWithJsonSourceFileApi,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive /*caseSensitivity*/)
			parsed := getParsed(config, fs, config.basePath)
			assert.Equal(t, len(parsed.Errors), 0)
			assert.Equal(t, len(parsed.ContentMappers()), 2)
			assert.Equal(t, parsed.ContentMappers()[0].PackageDirectory, tspath.RootedDirectoryPath("/repo/config/mapper"))
			assert.Equal(t, parsed.ContentMappers()[0].Manifest.Name, "config-mapper")
			assert.Equal(t, parsed.ContentMappers()[1].Package, "named-mapper")
			assert.Equal(t, parsed.ContentMappers()[1].PackageDirectory, tspath.RootedDirectoryPath("/repo/config/node_modules/named-mapper"))
			assert.Equal(t, parsed.ContentMappers()[1].Manifest.Name, "config-named-mapper")
		})
	}
}

func TestContentMappersRegisterWithoutRunExternalCode(t *testing.T) {
	t.Parallel()

	config := testConfig{
		jsonText:       `{ "contentMappers": [{ "package": "vue-mapper", "extensions": [".vue"] }] }`,
		configFileName: "tsconfig.json",
		basePath:       "/",
		allFileList: map[string]string{
			"/app.ts":  "export {}",
			"/App.vue": "<template />",
			"/node_modules/vue-mapper/package.json": `{
				"name": "vue-mapper",
				"typescript": { "contentMapper": { "exec": ["run"] } }
			}`,
		},
		// existingOptions omitted: --runExternalCode is not set.
	}
	for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
		"json api":           getParsedWithJsonApi,
		"jsonSourceFile api": getParsedWithJsonSourceFileApi,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			allFileLists := map[string]string{"/tsconfig.json": config.jsonText}
			maps.Copy(allFileLists, config.allFileList)
			fs := tsoptionstest.NewVFS(allFileLists, tspath.CaseSensitive /*caseSensitivity*/)
			parsed := getParsed(config, fs, config.basePath)
			assert.Equal(t, len(parsed.Errors), 0, "unexpected errors: %v", parsed.Errors)
			assert.Equal(t, len(parsed.ContentMappers()), 1)
			assert.DeepEqual(t, parsed.ContentMapperExtensions(), []string{".vue"})
			assert.Assert(t, slices.Contains(parsed.FileNames(), "/App.vue"), "expected /App.vue in %v", parsed.FileNames())
		})
	}
}

func TestUnresolvedContentMapperDoesNotRegisterExtensions(t *testing.T) {
	t.Parallel()

	config := testConfig{
		jsonText:        `{ "contentMappers": [{ "package": "missing-mapper", "extensions": [".vue"] }], "include": ["src"] }`,
		configFileName:  "tsconfig.json",
		basePath:        "/",
		allFileList:     map[string]string{"/src/app.ts": "export {}", "/src/Component.vue": "<template />"},
		existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
	}
	for name, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
		"json api":           getParsedWithJsonApi,
		"jsonSourceFile api": getParsedWithJsonSourceFileApi,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			fs := tsoptionstest.NewVFS(config.allFileList, tspath.CaseSensitive)
			parsed := getParsed(config, fs, config.basePath)

			assert.Equal(t, len(parsed.ContentMappers()), 0)
			assert.Equal(t, len(parsed.ContentMapperExtensions()), 0)
			assert.Assert(t, !slices.Contains(parsed.FileNames(), "/src/Component.vue"))
			assert.Assert(t, slices.Contains(parsed.FileNames(), "/src/app.ts"))
		})
	}
}

func TestContentMappersValidation(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name           string
		contentMappers string
		expectedCode   int32
	}{
		{
			name:           "extension without leading dot",
			contentMappers: `[{ "package": "vue-mapper", "extensions": ["vue"] }]`,
			expectedCode:   diagnostics.Content_mapper_file_extension_0_must_begin_with_a.Code(),
		},
		{
			name:           "source extension contains slash",
			contentMappers: `[{ "package": "x", "extensions": [".vue/foo"] }]`,
			expectedCode:   diagnostics.Content_mapper_extension_0_must_not_contain_path_separators.Code(),
		},
		{
			name:           "source extension contains backslash",
			contentMappers: `[{ "package": "x", "extensions": [".vue\\foo"] }]`,
			expectedCode:   diagnostics.Content_mapper_extension_0_must_not_contain_path_separators.Code(),
		},
		{
			name:           "output extension key contains slash",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "outputExtensions": {".vue/foo": ".js"} }]`,
			expectedCode:   diagnostics.Content_mapper_extension_0_must_not_contain_path_separators.Code(),
		},
		{
			name:           "output extension key contains backslash",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "outputExtensions": {".vue\\foo": ".js"} }]`,
			expectedCode:   diagnostics.Content_mapper_extension_0_must_not_contain_path_separators.Code(),
		},
		{
			name:           "output extension value contains slash",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "outputExtensions": {".vue": ".js/foo"} }]`,
			expectedCode:   diagnostics.Content_mapper_extension_0_must_not_contain_path_separators.Code(),
		},
		{
			name:           "output extension value contains backslash",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "outputExtensions": {".vue": ".js\\foo"} }]`,
			expectedCode:   diagnostics.Content_mapper_extension_0_must_not_contain_path_separators.Code(),
		},
		{
			name:           "built-in extension",
			contentMappers: `[{ "package": "x", "extensions": [".ts"] }]`,
			expectedCode:   diagnostics.Content_mapper_file_extension_0_cannot_be_registered_because_it_ends_in_a_built_in_extension.Code(),
		},
		{
			name:           "missing extensions",
			contentMappers: `[{ "package": "x" }]`,
			expectedCode:   diagnostics.Content_mapper_0_must_specify_extensions_in_tsconfig_or_its_package_manifest.Code(),
		},
		{
			name:           "duplicate extension across mappers",
			contentMappers: `[{ "package": "a", "extensions": [".vue"] }, { "package": "b", "extensions": [".vue"] }]`,
			expectedCode:   diagnostics.Content_mapper_file_extension_0_is_registered_by_more_than_one_content_mapper.Code(),
		},
		{
			name:           "extensions is not an array",
			contentMappers: `[{ "package": "x", "extensions": ".vue" }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "extensions contains a non-string",
			contentMappers: `[{ "package": "x", "extensions": [".vue", 1] }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "package is not a string",
			contentMappers: `[{ "package": ["x"], "extensions": [".vue"] }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "missing package",
			contentMappers: `[{ "extensions": [".vue"] }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "options is not an object",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "options": ["strict"] }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "include is not an array",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "include": "src" }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "include contains a non-string",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "include": [1] }]`,
			expectedCode:   diagnostics.Compiler_option_0_requires_a_value_of_type_1.Code(),
		},
		{
			name:           "include ends in recursion",
			contentMappers: `[{ "package": "x", "extensions": [".vue"], "include": ["src/**"] }]`,
			expectedCode:   diagnostics.File_specification_cannot_end_in_a_recursive_directory_wildcard_Asterisk_Asterisk_Colon_0.Code(),
		},
		{
			name: "incompatible output extensions",
			contentMappers: `[
				{ "package": "a", "extensions": [".vue"], "outputExtensions": {".vue": ".js"}, "include": ["src"] },
				{ "package": "b", "extensions": [".vue"] }
			]`,
			expectedCode: diagnostics.Content_mapper_0_is_also_registered_for_the_extension_1_but_has_a_conflicting_outputExtensions_mapping_Each_registration_for_this_extension_must_produce_the_same_output_file_name.Code(),
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			config := testConfig{
				jsonText:        `{ "contentMappers": ` + test.contentMappers + ` }`,
				configFileName:  "tsconfig.json",
				basePath:        "/",
				allFileList:     map[string]string{"/app.ts": "export {}"},
				existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
			}
			if test.name == "duplicate extension across mappers" || test.name == "incompatible output extensions" {
				config.allFileList["/node_modules/a/package.json"] = `{ "name": "a", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["a"] } } }`
				config.allFileList["/node_modules/b/package.json"] = `{ "name": "b", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["b"] } } }`
			}
			if test.name == "missing extensions" {
				config.allFileList["/node_modules/x/package.json"] = `{ "name": "x", "typescript": { "contentMapper": { "exec": ["x"] } } }`
			}
			for apiName, getParsed := range map[string]func(testConfig, vfs.FS, tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine{
				"json api":           getParsedWithJsonApi,
				"jsonSourceFile api": getParsedWithJsonSourceFileApi,
			} {
				t.Run(apiName, func(t *testing.T) {
					t.Parallel()
					allFileLists := map[string]string{"/tsconfig.json": config.jsonText}
					maps.Copy(allFileLists, config.allFileList)
					fs := tsoptionstest.NewVFS(allFileLists, tspath.CaseSensitive /*caseSensitivity*/)
					parsed := getParsed(config, fs, config.basePath)
					diagnostic := core.Find(parsed.Errors, func(d *ast.Diagnostic) bool {
						return d.Code() == test.expectedCode
					})
					assert.Assert(t, diagnostic != nil, "expected diagnostic %d, got errors: %v", test.expectedCode, parsed.Errors)
					switch test.name {
					case "built-in extension":
						assert.Equal(t, len(parsed.ContentMappers()), 0)
						assert.Equal(t, len(parsed.ContentMapperExtensions()), 0)
					case "duplicate extension across mappers":
						assert.Equal(t, len(parsed.ContentMappers()), 2)
						assert.DeepEqual(t, parsed.ContentMappers()[0].Definition.Extensions, []string{".vue"})
						assert.Equal(t, len(parsed.ContentMappers()[1].Definition.Extensions), 0)
						assert.DeepEqual(t, parsed.ContentMapperExtensions(), []string{".vue"})
					case "missing extensions", "extensions is not an array", "extensions contains a non-string", "package is not a string", "missing package", "options is not an object":
						assert.Equal(t, len(parsed.ContentMappers()), 0)
					}

					// With the jsonSourceFile API the diagnostic is located at the offending tsconfig syntax.
					if apiName == "jsonSourceFile api" {
						assert.Assert(t, diagnostic.File() != nil, "expected diagnostic %d to have a source file", test.expectedCode)
						assert.Assert(t, diagnostic.Len() > 0, "expected diagnostic %d to have a non-empty location", test.expectedCode)
					}
				})
			}
		})
	}
}

func TestContentMapperExtensionValidationUsesHostCaseSensitivity(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name            string
		caseSensitivity tspath.CaseSensitivity
		contentMappers  string
		expectedCode    int32
	}{
		{
			name:            "built-in extension on case-insensitive host",
			caseSensitivity: tspath.CaseInsensitive,
			contentMappers:  `[{ "package": "mapper", "extensions": [".TS"] }]`,
			expectedCode:    diagnostics.Content_mapper_file_extension_0_cannot_be_registered_because_it_ends_in_a_built_in_extension.Code(),
		},
		{
			name:            "duplicate extension on case-insensitive host",
			caseSensitivity: tspath.CaseInsensitive,
			contentMappers:  `[{ "package": "a", "extensions": [".vue"] }, { "package": "b", "extensions": [".VUE"] }]`,
			expectedCode:    diagnostics.Content_mapper_file_extension_0_is_registered_by_more_than_one_content_mapper.Code(),
		},
		{
			name:            "built-in extension on case-sensitive host",
			caseSensitivity: tspath.CaseSensitive,
			contentMappers:  `[{ "package": "mapper", "extensions": [".TS"] }]`,
			expectedCode:    diagnostics.Content_mapper_file_extension_0_cannot_be_registered_because_it_ends_in_a_built_in_extension.Code(),
		},
		{
			name:            "mapper extension casing is distinct on case-sensitive host",
			caseSensitivity: tspath.CaseSensitive,
			contentMappers:  `[{ "package": "a", "extensions": [".vue"] }, { "package": "b", "extensions": [".VUE"] }]`,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			files := map[string]string{
				"/tsconfig.json":                    `{ "contentMappers": ` + test.contentMappers + ` }`,
				"/app.ts":                           "export {};",
				"/node_modules/mapper/package.json": `{ "name": "mapper", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["mapper"] } } }`,
				"/node_modules/a/package.json":      `{ "name": "a", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["a"] } } }`,
				"/node_modules/b/package.json":      `{ "name": "b", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["b"] } } }`,
			}
			fs := tsoptionstest.NewVFS(files, test.caseSensitivity)
			config := testConfig{
				jsonText:        files["/tsconfig.json"],
				configFileName:  "tsconfig.json",
				basePath:        "/",
				allFileList:     files,
				existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
			}
			parsed := getParsedWithJsonSourceFileApi(config, fs, config.basePath)
			if test.expectedCode == 0 {
				assert.Equal(t, len(parsed.Errors), 0, "unexpected errors: %v", parsed.Errors)
			} else {
				found := slices.ContainsFunc(parsed.Errors, func(diagnostic *ast.Diagnostic) bool {
					return diagnostic.Code() == test.expectedCode
				})
				assert.Assert(t, found, "expected diagnostic %d, got errors: %v", test.expectedCode, parsed.Errors)
			}
		})
	}
}

func TestContentMapperCompoundExtensionValidation(t *testing.T) {
	t.Parallel()
	for _, caseSensitivity := range []tspath.CaseSensitivity{tspath.CaseInsensitive, tspath.CaseSensitive} {
		extensions := []string{".y.z", ".component.tsx.vue"}
		for _, extension := range core.Flatten(tspath.AllSupportedExtensionsWithJson) {
			extensions = append(extensions, ".component"+extension, ".component"+strings.ToUpper(extension))
		}
		for _, extension := range extensions {
			t.Run(fmt.Sprintf("%s/caseSensitive=%t", extension, caseSensitivity.IsCaseSensitive()), func(t *testing.T) {
				t.Parallel()
				files := map[string]string{
					"/tsconfig.json": fmt.Sprintf(`{ "contentMappers": [{ "package": "mapper", "extensions": [%q] }] }`, extension),
					"/app.ts":        "export {};",
					"/node_modules/mapper/package.json": `{
						"name": "mapper",
						"typescript": { "contentMapper": { "exec": ["mapper"] } }
					}`,
				}
				fs := tsoptionstest.NewVFS(files, caseSensitivity)
				config := testConfig{
					jsonText: files["/tsconfig.json"], configFileName: "tsconfig.json", basePath: "/",
					allFileList: files, existingOptions: &core.CompilerOptions{RunExternalCode: core.TSTrue},
				}
				parsed := getParsedWithJsonSourceFileApi(config, fs, config.basePath)
				if extension == ".y.z" || extension == ".component.tsx.vue" {
					assert.Equal(t, len(parsed.Errors), 0)
					assert.DeepEqual(t, parsed.ContentMapperExtensions(), []string{extension})
				} else {
					assert.Equal(t, len(parsed.Errors), 1)
					assert.Equal(t, parsed.Errors[0].Code(), diagnostics.Content_mapper_file_extension_0_cannot_be_registered_because_it_ends_in_a_built_in_extension.Code())
					assert.Equal(t, len(parsed.ContentMapperExtensions()), 0)
				}
			})
		}
	}
}

func getParsedWithJsonSourceFileApi(config testConfig, fs vfs.FS, basePath tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine {
	configFileName := tspath.ToRootedFilePath(config.configFileName, basePath)
	path := fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName))
	parsed := parser.ParseSourceFile(ast.SourceFileParseOptions{
		FileName: configFileName,
		PathKey:  path,
	}, config.jsonText, core.ScriptKindJSON)
	tsConfigSourceFile := &tsoptions.TsConfigSourceFile{
		SourceFile: parsed,
	}
	return tsoptions.ParseJsonSourceFileConfigFileContent(
		tsConfigSourceFile,
		tsoptions.NewDefaultParseConfigHost(fs),
		basePath,
		config.existingOptions,
		nil,
		/*resolutionStack*/ nil,
		/*extendedConfigCache*/ nil,
	)
}

func baselineParseConfigWith(t *testing.T, baselineFileName string, includeCompilerOptions bool, input []testConfig, getParsed func(config testConfig, fs vfs.FS, basePath tspath.RootedDirectoryPath) *tsoptions.ParsedCommandLine) {
	var baselineContent strings.Builder
	for i, config := range input {
		basePath := config.basePath
		if basePath == "" {
			basePath = tspath.ToRootedFilePath(config.configFileName, "/").Directory()
		}
		configFileName := basePath.ResolveFile(config.configFileName).AsString()
		allFileLists := make(map[string]string, len(config.allFileList)+1)
		maps.Copy(allFileLists, config.allFileList)
		allFileLists[configFileName] = config.jsonText
		fs := tsoptionstest.NewVFS(allFileLists, tspath.CaseSensitive /*caseSensitivity*/)
		parsedConfigFileContent := getParsed(config, fs, basePath)

		baselineContent.WriteString("Fs::\n")
		if err := printFS(&baselineContent, fs, "/"); err != nil {
			t.Fatal(err)
		}
		baselineContent.WriteString("\n")
		baselineContent.WriteString("configFileName:: ")
		baselineContent.WriteString(config.configFileName)
		baselineContent.WriteString("\n")
		if includeCompilerOptions {
			baselineContent.WriteString("CompilerOptions::\n")
			assert.NilError(t, json.MarshalIndentWrite(&baselineContent, parsedConfigFileContent.ParsedConfig.CompilerOptions, "", "  "))
			baselineContent.WriteString("\n")
			baselineContent.WriteString("\n")

			if parsedConfigFileContent.ParsedConfig.TypeAcquisition != nil {
				baselineContent.WriteString("TypeAcquisition::\n")
				assert.NilError(t, json.MarshalIndentWrite(&baselineContent, parsedConfigFileContent.ParsedConfig.TypeAcquisition, "", "  "))
				baselineContent.WriteString("\n")
				baselineContent.WriteString("\n")
			}
		}
		baselineContent.WriteString("FileNames::\n")
		baselineContent.WriteString(strings.Join(core.Map(parsedConfigFileContent.ParsedConfig.FileNames, func(fileName tspath.RootedFilePath) string {
			return fileName.AsString()
		}), ","))
		baselineContent.WriteString("\n")
		baselineContent.WriteString("Errors::\n")
		diagnosticwriter.FormatDiagnosticsWithColorAndContext(&baselineContent, diagnosticwriter.FromASTDiagnostics(parsedConfigFileContent.Errors), &diagnosticwriter.FormattingOptions{
			NewLine:          "\r\n",
			CurrentDirectory: basePath,
			CaseSensitivity:  tspath.CaseSensitive,
		})
		baselineContent.WriteString("\n")
		if i != len(input)-1 {
			baselineContent.WriteString("\n")
		}
	}
	baseline.Run(t, baselineFileName, baselineContent.String(), baseline.Options{Subfolder: "config/tsconfigParsing"})
}

func writeJsonReadableText(output io.Writer, input any) error {
	return json.MarshalIndentWrite(output, input, "", "  ")
}

func TestParseTypeAcquisition(t *testing.T) {
	t.Parallel()
	cases := []struct {
		title      string
		configName string
		config     string
	}{
		{
			title: "Convert correctly format tsconfig.json to typeAcquisition ",
			config: `{
	"typeAcquisition": {
		"enable": true,
		"include": ["0.d.ts", "1.d.ts"],
		"exclude": ["0.js", "1.js"],
	},
}`,
			configName: "tsconfig.json",
		},
		{
			title: "Convert incorrect format tsconfig.json to typeAcquisition ",
			config: `{
	"typeAcquisition": {
		"enableAutoDiscovy": true,
	}
}`, configName: "tsconfig.json",
		},
		{
			title:  "Convert default tsconfig.json to typeAcquisition ",
			config: `{}`, configName: "tsconfig.json",
		},
		{
			title: "Convert tsconfig.json with only enable property to typeAcquisition ",
			config: `{
	"typeAcquisition": {
		"enable": true,
	},
}`, configName: "tsconfig.json",
		},

		// jsconfig.json
		{
			title: "Convert jsconfig.json to typeAcquisition ",
			config: `{
	"typeAcquisition": {
		"enable": false,
		"include": ["0.d.ts"],
		"exclude": ["0.js"],
	},
}`,
			configName: "jsconfig.json",
		},
		{title: "Convert default jsconfig.json to typeAcquisition ", config: `{}`, configName: "jsconfig.json"},
		{
			title: "Convert incorrect format jsconfig.json to typeAcquisition ",
			config: `{
	"typeAcquisition": {
		"enableAutoDiscovy": true,
	},
}`,
			configName: "jsconfig.json",
		},
		{
			title: "Convert jsconfig.json with only enable property to typeAcquisition ",
			config: `{
	"typeAcquisition": {
		"enable": false,
	},
}`,
			configName: "jsconfig.json",
		},
	}
	for _, test := range cases {
		withJsonApiName := test.title + " with json api"
		input := []testConfig{
			{
				jsonText:       test.config,
				configFileName: test.configName,
				basePath:       "/apath",
				allFileList: map[string]string{
					"/apath/a.ts": "",
					"/apath/b.ts": "",
				},
			},
		}
		t.Run(withJsonApiName, func(t *testing.T) {
			t.Parallel()
			baselineParseConfigWith(t, withJsonApiName+".js", true, input, getParsedWithJsonApi)
		})
		withJsonSourceFileApiName := test.title + " with jsonSourceFile api"
		t.Run(withJsonSourceFileApiName, func(t *testing.T) {
			t.Parallel()
			baselineParseConfigWith(t, withJsonSourceFileApiName+".js", true, input, getParsedWithJsonSourceFileApi)
		})
	}
}

func printFS(output io.Writer, files vfs.FS, root tspath.RootedDirectoryPath) error {
	return vfs.WalkDir(files, root.AsPath(), func(path tspath.RootedPath, entry vfs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.Type().IsRegular() {
			if content, ok := files.ReadFile(tspath.RootedFilePathFromPath(path)); !ok {
				return fmt.Errorf("failed to read file %s", path)
			} else if _, err := fmt.Fprintf(output, "//// [%s]\r\n%s\r\n\r\n", path, content); err != nil {
				return err
			}
		}
		return nil
	})
}

func parseSrcCompiler(tb testing.TB) *tsoptions.ParsedCommandLine {
	tb.Helper()

	compilerDir := tspath.RootedDirectoryPathFromAbsolute(filepath.Join(repo.TestDataPath(), "fixtures/compiler"))
	tsconfigFileName := compilerDir.ResolveFile("tsconfig.json")
	fs := osvfs.FS()
	jsonText, ok := fs.ReadFile(tsconfigFileName)
	assert.Assert(tb, ok)
	configFile := tsoptions.NewTsconfigSourceFileFromFilePath(
		tsconfigFileName,
		fs.CaseSensitivity().PathKey(tspath.RootedPath(tsconfigFileName)),
		jsonText,
	)
	parsed := tsoptions.ParseJsonSourceFileConfigFileContent(
		configFile,
		tsoptions.NewDefaultParseConfigHost(fs),
		compilerDir,
		nil,
		nil,
		nil,
		nil,
	)
	assert.Equal(tb, len(parsed.Errors), 0, "Expected no errors in parsed command line")
	return parsed
}

func TestParseSrcCompiler(t *testing.T) {
	t.Parallel()

	parsed := parseSrcCompiler(t)
	opts := parsed.CompilerOptions()
	assert.DeepEqual(t, opts.Types, []string{})
	assert.Equal(t, opts.Module, core.ModuleKindNodeNext)
	assert.Equal(t, opts.ModuleResolution, core.ModuleResolutionKindNodeNext)
	assert.Equal(t, opts.Target, core.ScriptTargetES2020)
	assert.Equal(t, len(parsed.FileNames()), 79)
	configDirectory := opts.ConfigFilePath.Directory()
	for _, file := range []string{"checker.ts", "diagnosticInformationMap.generated.ts", "node.d.ts", "program.ts"} {
		assert.Assert(t, slices.Contains(parsed.FileNames(), configDirectory.ResolveFile(file)))
	}
}

func BenchmarkParseSrcCompiler(b *testing.B) {
	compilerDir := tspath.RootedDirectoryPathFromAbsolute(filepath.Join(repo.TestDataPath(), "fixtures/compiler"))
	tsconfigFileName := compilerDir.ResolveFile("tsconfig.json")
	fs := osvfs.FS()
	jsonText, ok := fs.ReadFile(tsconfigFileName)
	assert.Assert(b, ok)
	configFile := tsoptions.NewTsconfigSourceFileFromFilePath(
		tsconfigFileName,
		fs.CaseSensitivity().PathKey(tspath.RootedPath(tsconfigFileName)),
		jsonText,
	)

	b.ReportAllocs()
	for b.Loop() {
		tsoptions.ParseJsonSourceFileConfigFileContent(
			configFile,
			tsoptions.NewDefaultParseConfigHost(fs),
			compilerDir,
			nil,
			nil,
			nil,
			nil,
		)
	}
}

// memoCache is a minimal memoizing ExtendedConfigCache used by tests to simulate
// cache hits across multiple parses of configs that extend a common base.
type memoCache struct {
	m map[tspath.PathKey]*tsoptions.ExtendedConfigCacheEntry
}

func (mc *memoCache) GetExtendedConfig(fileName tspath.RootedFilePath, path tspath.PathKey, resolutionStack []tspath.PathKey, fs vfs.FS) *tsoptions.ExtendedConfigCacheEntry {
	if mc.m == nil {
		mc.m = make(map[tspath.PathKey]*tsoptions.ExtendedConfigCacheEntry)
	}
	if e, ok := mc.m[path]; ok {
		return e
	}
	e := tsoptions.ParseExtendedConfig(fileName, path, resolutionStack, fs, mc)
	mc.m[path] = e
	return e
}

var _ tsoptions.ExtendedConfigCache = (*memoCache)(nil)

// TestExtendedConfigErrorsAppearOnCacheHit verifies that diagnostics produced while parsing an
// extended config are still reported when the extended config comes from the cache.
func TestExtendedConfigErrorsAppearOnCacheHit(t *testing.T) {
	t.Parallel()

	t.Run("single config parsed twice", func(t *testing.T) {
		t.Parallel()
		files := map[string]string{
			"/tsconfig.json": `{
  "extends": "./base.json"
}`,
			// 'excludes' instead of 'exclude' triggers diagnostic
			"/base.json": `{
  "excludes": ["**/*.ts"]
}`,
			"/app.ts": "export {}",
		}

		fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)

		parseConfig := func(configFileName tspath.RootedFilePath, cache tsoptions.ExtendedConfigCache) *tsoptions.ParsedCommandLine {
			cfgPath := fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName))
			jsonText, ok := fs.ReadFile(configFileName)
			assert.Assert(t, ok, "missing %s in test fs", configFileName)
			tsConfigSourceFile := &tsoptions.TsConfigSourceFile{
				SourceFile: parser.ParseSourceFile(ast.SourceFileParseOptions{FileName: configFileName, PathKey: cfgPath}, jsonText, core.ScriptKindJSON),
			}
			return tsoptions.ParseJsonSourceFileConfigFileContent(
				tsConfigSourceFile,
				tsoptions.NewDefaultParseConfigHost(fs),
				"/",
				nil,
				nil,
				nil,
				cache,
			)
		}

		cache := &memoCache{}
		first := parseConfig("/tsconfig.json", cache)
		assert.Assert(t, len(first.Errors) > 0, "expected diagnostics on first parse, got 0")
		second := parseConfig("/tsconfig.json", cache)
		assert.Assert(t, len(second.Errors) > 0, "expected diagnostics on second parse (cache hit), got 0")
	})

	t.Run("two configs share same base", func(t *testing.T) {
		t.Parallel()
		files := map[string]string{
			"/base.json": `{
  "excludes": ["**/*.ts"]
}`,
			"/projA/tsconfig.json": `{
  "extends": "../base.json"
}`,
			"/projB/tsconfig.json": `{
  "extends": "../base.json"
}`,
			"/projA/app.ts": "export {}",
			"/projB/app.ts": "export {}",
		}

		fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)

		parseConfig := func(configFileName tspath.RootedFilePath, cache tsoptions.ExtendedConfigCache) *tsoptions.ParsedCommandLine {
			cfgPath := fs.CaseSensitivity().PathKey(tspath.RootedPath(configFileName))
			jsonText, ok := fs.ReadFile(configFileName)
			assert.Assert(t, ok, "missing %s in test fs", configFileName)
			tsConfigSourceFile := &tsoptions.TsConfigSourceFile{
				SourceFile: parser.ParseSourceFile(ast.SourceFileParseOptions{FileName: configFileName, PathKey: cfgPath}, jsonText, core.ScriptKindJSON),
			}
			return tsoptions.ParseJsonSourceFileConfigFileContent(
				tsConfigSourceFile,
				tsoptions.NewDefaultParseConfigHost(fs),
				"/",
				nil,
				nil,
				nil,
				cache,
			)
		}

		cache := &memoCache{}
		first := parseConfig("/projA/tsconfig.json", cache)
		assert.Assert(t, len(first.Errors) > 0, "expected diagnostics for projA parse, got 0")
		second := parseConfig("/projB/tsconfig.json", cache)
		assert.Assert(t, len(second.Errors) > 0, "expected diagnostics for projB parse (cache hit on base), got 0")
	})
}

func TestExtendedConfigConfigDirPathsAreNotCached(t *testing.T) {
	t.Parallel()

	files := map[string]string{
		"/tsconfig.base.json": `{
  "compilerOptions": {
    "paths": {
      "@pkg/*": ["${configDir}/src/*"]
    }
  }
}`,
		"/packages/a/tsconfig.json": `{
  "extends": "../../tsconfig.base.json"
}`,
		"/packages/b/tsconfig.json": `{
  "extends": "../../tsconfig.base.json"
}`,
		"/packages/a/index.ts": "export {}",
		"/packages/b/index.ts": "export {}",
	}

	fs := tsoptionstest.NewVFS(files, tspath.CaseSensitive /*caseSensitivity*/)
	cache := &memoCache{}

	parseConfig := func(configFileName tspath.RootedFilePath) *tsoptions.ParsedCommandLine {
		parsed, errors := tsoptions.GetParsedCommandLineOfConfigFile(configFileName, nil, nil, tsoptions.NewDefaultParseConfigHost(fs), cache)
		assert.Assert(t, len(errors) == 0, "unexpected errors parsing %s: %v", configFileName, errors)
		return parsed
	}

	parseConfig("/packages/a/tsconfig.json")
	paths := parseConfig("/packages/b/tsconfig.json").CompilerOptions().Paths
	assert.DeepEqual(t, paths.GetOrZero("@pkg/*"), []string{"/packages/b/src/*"})
}

func TestParseJsonConfigFileContentSingleThreadedReadsDirectoriesSerially(t *testing.T) {
	t.Parallel()

	files := map[string]string{}
	for i := range 16 {
		files[fmt.Sprintf("/project/dir%d/index.ts", i)] = ""
	}
	base := tsoptionstest.NewVFS(files, tspath.CaseSensitive)
	var inFlight, maxInFlight atomic.Int32
	fs := wrapvfs.Wrap(base, wrapvfs.Replacements{
		GetAccessibleEntries: func(path tspath.RootedDirectoryPath) vfs.Entries {
			n := inFlight.Add(1)
			for {
				current := maxInFlight.Load()
				if n <= current || maxInFlight.CompareAndSwap(current, n) {
					break
				}
			}
			// Give concurrent readers time to overlap.
			time.Sleep(time.Millisecond)
			defer inFlight.Add(-1)
			return base.GetAccessibleEntries(path)
		},
	})

	parsed := tsoptions.ParseJsonConfigFileContent(
		map[string]any{},
		tsoptions.NewDefaultParseConfigHost(fs),
		"/project",
		&core.CompilerOptions{SingleThreaded: core.TSTrue},
		"/project/tsconfig.json",
		nil, /*resolutionStack*/
		nil, /*extendedConfigCache*/
	)

	assert.Equal(t, len(parsed.FileNames()), 16)
	assert.Equal(t, maxInFlight.Load(), int32(1))
}
