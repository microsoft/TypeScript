package astnav_test

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/astnav"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/repo"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/baseline"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

var testFiles = []string{
	filepath.Join(repo.TestDataPath(), "fixtures/services/mapCode.ts"),
	filepath.Join(repo.TestDataPath(), "fixtures/services/jsxReactTestSuite.tsx"),
	filepath.Join(repo.TestDataPath(), "fixtures/services/jsdocInJs.js"),
}

func TestGetTokenAtPositionBaselineJSON(t *testing.T) {
	t.Parallel()
	baselineGoTokensJSON(t, "GetTokenAtPosition", func(file *ast.SourceFile, pos int) *tokenInfo {
		return toTokenInfo(astnav.GetTokenAtPosition(file, pos))
	})
}

func TestGetTouchingPropertyNameBaselineJSON(t *testing.T) {
	t.Parallel()
	baselineGoTokensJSON(t, "GetTouchingPropertyName", func(file *ast.SourceFile, pos int) *tokenInfo {
		return toTokenInfo(astnav.GetTouchingPropertyName(file, pos))
	})
}

func TestFindPrecedingTokenBaselineJSON(t *testing.T) {
	t.Parallel()
	baselineGoTokensJSON(t, "FindPrecedingToken", func(file *ast.SourceFile, pos int) *tokenInfo {
		return toTokenInfo(astnav.FindPrecedingToken(file, pos))
	})
}

func TestFindNextTokenBaselineJSON(t *testing.T) {
	t.Parallel()
	baselineGoTokensJSON(t, "FindNextToken", func(file *ast.SourceFile, pos int) (result *tokenInfo) {
		defer func() {
			if recover() != nil {
				result = nil
			}
		}()
		token := astnav.GetTokenAtPosition(file, pos)
		return toTokenInfo(astnav.FindNextToken(token, file.AsNode(), file))
	})
}

func TestGetTokenAtPositionPointerEquality(t *testing.T) {
	t.Parallel()
	file := parseTypeScript(`
function foo() {
    return 0;
}
`)
	assert.Equal(t, astnav.GetTokenAtPosition(file, 0), astnav.GetTokenAtPosition(file, 0))
}

func TestFindPrecedingTokenEdgeCases(t *testing.T) {
	t.Parallel()
	for _, test := range []struct {
		name         string
		text         string
		position     int
		positionMark string
		expectedKind ast.Kind
	}{
		{
			name: "after dot followed by comments",
			text: `const re = /\\/g;
re.

// Tests

/** Documentation */
function f() {}`,
			positionMark: "// Tests",
			expectedKind: ast.KindDotToken,
		},
		{
			name:         "after trailing parameter comma",
			text:         `takesCb((n, s, ))`,
			position:     15,
			expectedKind: ast.KindCommaToken,
		},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Parallel()
			position := test.position
			if test.positionMark != "" {
				position = strings.Index(test.text, test.positionMark)
			}
			token := astnav.FindPrecedingToken(parseTypeScript(test.text), position)
			assert.Equal(t, token.Kind, test.expectedKind)
		})
	}
}

func TestFindPrecedingTokenAtEndOfFile(t *testing.T) {
	t.Parallel()
	const text = "const value = 1;"
	token := astnav.FindPrecedingToken(parseTypeScript(text), len(text))
	assert.Equal(t, token.Kind, ast.KindSemicolonToken)
}

func parseTypeScript(text string) *ast.SourceFile {
	return parseFile("/file.ts", text)
}

func parseFile(fileName string, text string) *ast.SourceFile {
	rootedFileName := tspath.RootedFilePathFromAbsolute(fileName)
	return parser.ParseSourceFile(ast.SourceFileParseOptions{
		FileName: rootedFileName,
		PathKey:  tspath.CaseSensitive.PathKey(tspath.ToRootedPath(fileName, "")),
	}, text, core.GetScriptKindFromFileName(rootedFileName))
}

type tokenRun struct {
	StartPos int    `json:"startPos"`
	EndPos   int    `json:"endPos"`
	Kind     string `json:"kind"`
	NodePos  int    `json:"nodePos"`
	NodeEnd  int    `json:"nodeEnd"`
}

func baselineGoTokensJSON(t *testing.T, testName string, getToken func(file *ast.SourceFile, pos int) *tokenInfo) {
	for _, fileName := range testFiles {
		t.Run(filepath.Base(fileName), func(t *testing.T) {
			t.Parallel()
			fileText, err := os.ReadFile(fileName)
			assert.NilError(t, err)
			file := parseFile("/"+filepath.Base(fileName), string(fileText))

			var runs []tokenRun
			var current *tokenRun
			for pos := range fileText {
				token := getToken(file, pos)
				if current != nil && token != nil && current.Kind == token.Kind && current.NodePos == token.Pos && current.NodeEnd == token.End {
					current.EndPos = pos
					continue
				}
				if current != nil {
					runs = append(runs, *current)
				}
				if token == nil {
					current = nil
				} else {
					current = &tokenRun{StartPos: pos, EndPos: pos, Kind: token.Kind, NodePos: token.Pos, NodeEnd: token.End}
				}
			}
			if current != nil {
				runs = append(runs, *current)
			}

			baseline.Run(
				t,
				fmt.Sprintf("%s.%s.baseline.json", testName, filepath.Base(fileName)),
				core.Must(core.StringifyJson(runs, "", "  ")),
				baseline.Options{Subfolder: "astnav"},
			)
		})
	}
}

type tokenInfo struct {
	Kind string `json:"kind"`
	Pos  int    `json:"pos"`
	End  int    `json:"end"`
}

func toTokenInfo(node *ast.Node) *tokenInfo {
	if node == nil {
		return nil
	}
	kind := strings.TrimPrefix(node.Kind.String(), "Kind")
	if kind == "EndOfFile" {
		kind = "EndOfFileToken"
	}
	return &tokenInfo{Kind: kind, Pos: node.Pos(), End: node.End()}
}
