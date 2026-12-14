package parser_test

import (
	"bytes"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/json"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"gotest.tools/v3/assert"
)

type tokensJSON struct {
	Keywords map[string]struct {
		Tokens []struct {
			Kind string `json:"kind"`
			Text string `json:"text"`
		} `json:"tokens"`
	} `json:"keywords"`
	Punctuation      map[string]string `json:"punctuation"`
	BinaryPrecedence []struct {
		Name      string `json:"name"`
		Operators []struct {
			Kind string `json:"kind"`
			Text string `json:"text"`
		} `json:"operators"`
	} `json:"binaryPrecedence"`
}

func repoRootForGrammarTests(t *testing.T) string {
	t.Helper()
	wd, err := os.Getwd()
	assert.NilError(t, err)
	return filepath.Clean(filepath.Join(wd, "..", "..", ".."))
}

func TestTokensJSONMatchesGoScannerAndPrecedence(t *testing.T) {
	t.Parallel()
	root := repoRootForGrammarTests(t)
	tokensPath := filepath.Join(root, "tools", "scripts", "tsc", "tokens.json")
	raw, err := os.ReadFile(tokensPath)
	if os.IsNotExist(err) {
		t.Skip("tools/scripts/tsc/tokens.json not present in standalone tsc module checkout")
	}
	assert.NilError(t, err)

	var spec tokensJSON
	assert.NilError(t, json.Unmarshal(raw, &spec))

	for groupName, group := range spec.Keywords {
		for _, kw := range group.Tokens {
			kind := scanner.StringToToken(kw.Text)
			assert.Assert(t, kind != ast.KindUnknown, "group %s keyword %q unknown to scanner", groupName, kw.Text)
			assert.Equal(t, kind.String(), "Kind"+kw.Kind)
			assert.Equal(t, scanner.TokenToString(kind), kw.Text)
		}
	}

	for kindName, text := range spec.Punctuation {
		kind := scanner.StringToToken(text)
		assert.Assert(t, kind != ast.KindUnknown, "punctuation %q unknown to scanner", text)
		assert.Equal(t, kind.String(), "Kind"+kindName)
		assert.Equal(t, scanner.TokenToString(kind), text)
	}

	for _, level := range spec.BinaryPrecedence {
		for _, op := range level.Operators {
			kind := scanner.StringToToken(op.Text)
			assert.Assert(t, kind != ast.KindUnknown, "operator %q unknown to scanner", op.Text)
			assert.Assert(t, ast.GetBinaryOperatorPrecedence(kind) != ast.OperatorPrecedenceInvalid, "operator %q has invalid precedence", op.Text)
		}
	}
}

var treeSitterCorpusCaseRe = regexp.MustCompile(`(?m)^={3,}\n([^\n]+)\n={3,}\n([\s\S]*?)\n-{3,}\n`)

func TestGoParserAcceptsTreeSitterCorpus(t *testing.T) {
	t.Parallel()
	root := repoRootForGrammarTests(t)
	corpora := []struct {
		relPath    string
		scriptKind core.ScriptKind
		ext        string
	}{
		{"packages/typescript/grammars/tree-sitter/typescript/test/corpus/typescript.txt", core.ScriptKindTS, ".ts"},
		{"packages/typescript/grammars/tree-sitter/tsx/test/corpus/tsx.txt", core.ScriptKindTSX, ".tsx"},
	}

	for _, corpus := range corpora {
		raw, err := os.ReadFile(filepath.Join(root, corpus.relPath))
		if os.IsNotExist(err) {
			t.Skip("packages/typescript/grammars not present in standalone tsc module checkout")
		}
		assert.NilError(t, err)
		matches := treeSitterCorpusCaseRe.FindAllStringSubmatch(string(raw), -1)
		assert.Assert(t, len(matches) > 0, "expected corpus cases in %s", corpus.relPath)
		for _, m := range matches {
			title := strings.TrimSpace(m[1])
			code := m[2]
			fileName := tspath.ToRootedFilePath("corpus"+corpus.ext, "/")
			sf := parser.ParseSourceFile(ast.SourceFileParseOptions{
				FileName: fileName,
				PathKey:  tspath.CaseSensitive.PathKey(fileName.AsPath()),
			}, code, corpus.scriptKind)
			assert.Equal(t, len(sf.Diagnostics()), 0, "Go parser reported diagnostics for Tree-sitter corpus case %q (%s): %v", title, corpus.relPath, sf.Diagnostics())
		}
	}
}

func TestGoParserHandlesTextMateCorpusWithoutPanicking(t *testing.T) {
	t.Parallel()
	root := repoRootForGrammarTests(t)
	casesDir := filepath.Join(root, "tsc", "testdata", "tests", "cases", "textmate")
	entries, err := os.ReadDir(casesDir)
	assert.NilError(t, err)

	parsed := 0
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		var kind core.ScriptKind
		switch filepath.Ext(name) {
		case ".ts", ".mts", ".cts":
			kind = core.ScriptKindTS
		case ".tsx":
			kind = core.ScriptKindTSX
		case ".js":
			kind = core.ScriptKindJS
		case ".jsx":
			kind = core.ScriptKindJSX
		default:
			continue
		}
		raw, err := os.ReadFile(filepath.Join(casesDir, name))
		assert.NilError(t, err)
		fileName := tspath.ToRootedFilePath(name, "/")
		sf := parser.ParseSourceFile(ast.SourceFileParseOptions{
			FileName: fileName,
			PathKey:  tspath.CaseSensitive.PathKey(fileName.AsPath()),
		}, string(raw), kind)
		assert.Assert(t, sf != nil)
		parsed++
	}
	assert.Assert(t, parsed >= 400, "expected >= 400 TextMate corpus files, parsed %d", parsed)
}

type tsXMLNode struct {
	Kind     string
	Start    int
	End      int
	Children []*tsXMLNode
}

func lineStartsUTF8(text string) []int {
	starts := []int{0}
	for i := range len(text) {
		if text[i] == '\n' {
			starts = append(starts, i+1)
		}
	}
	return starts
}

func parseTreeSitterXML(xmlBytes []byte, texts map[string]string) (map[string]*tsXMLNode, error) {
	dec := xml.NewDecoder(strings.NewReader(string(xmlBytes)))
	results := make(map[string]*tsXMLNode)
	var curFile string
	var curStarts []int
	var stack []*tsXMLNode

	for {
		tok, err := dec.Token()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, err
		}
		switch el := tok.(type) {
		case xml.StartElement:
			switch el.Name.Local {
			case "sources":
				continue
			case "source":
				for _, a := range el.Attr {
					if a.Name.Local == "name" {
						curFile = a.Value
						curStarts = lineStartsUTF8(texts[curFile])
					}
				}
				stack = stack[:0]
			default:
				var srow, scol, erow, ecol int
				for _, a := range el.Attr {
					v, _ := strconv.Atoi(a.Value)
					switch a.Name.Local {
					case "srow":
						srow = v
					case "scol":
						scol = v
					case "erow":
						erow = v
					case "ecol":
						ecol = v
					}
				}
				start := curStarts[min(srow, len(curStarts)-1)] + scol
				end := curStarts[min(erow, len(curStarts)-1)] + ecol
				node := &tsXMLNode{Kind: el.Name.Local, Start: start, End: end}
				if len(stack) > 0 {
					parent := stack[len(stack)-1]
					parent.Children = append(parent.Children, node)
				} else if curFile != "" {
					results[curFile] = node
				}
				stack = append(stack, node)
			}
		case xml.EndElement:
			if el.Name.Local == "source" {
				curFile = ""
				stack = stack[:0]
			} else if el.Name.Local != "sources" && len(stack) > 0 {
				stack = stack[:len(stack)-1]
			}
		}
	}
	return results, nil
}

func astKindToSnakeCase(k ast.Kind) string {
	s := strings.TrimPrefix(k.String(), "Kind")
	var b strings.Builder
	for i := range len(s) {
		c := s[i]
		if c >= 'A' && c <= 'Z' {
			if i > 0 && ((s[i-1] >= 'a' && s[i-1] <= 'z') || (s[i-1] >= '0' && s[i-1] <= '9') || (i+1 < len(s) && s[i+1] >= 'a' && s[i+1] <= 'z')) {
				b.WriteByte('_')
			}
			b.WriteByte(c + ('a' - 'A'))
		} else {
			b.WriteByte(c)
		}
	}
	return b.String()
}

// checkedParityKinds lists official ast.Kind categories verified directly by
// snake_case(Kind) and exact [start, end] byte range against Tree-sitter's CST.
var checkedParityKinds = map[ast.Kind]bool{
	ast.KindFunctionDeclaration:      true,
	ast.KindClassDeclaration:         true,
	ast.KindInterfaceDeclaration:     true,
	ast.KindTypeAliasDeclaration:     true,
	ast.KindEnumDeclaration:          true,
	ast.KindModuleDeclaration:        true,
	ast.KindImportDeclaration:        true,
	ast.KindExportDeclaration:        true,
	ast.KindVariableStatement:        true,
	ast.KindExpressionStatement:      true,
	ast.KindReturnStatement:          true,
	ast.KindIfStatement:              true,
	ast.KindForStatement:             true,
	ast.KindForInStatement:           true,
	ast.KindWhileStatement:           true,
	ast.KindDoStatement:              true,
	ast.KindSwitchStatement:          true,
	ast.KindTryStatement:             true,
	ast.KindThrowStatement:           true,
	ast.KindArrowFunction:            true,
	ast.KindCallExpression:           true,
	ast.KindNewExpression:            true,
	ast.KindConditionalExpression:    true,
	ast.KindBinaryExpression:         true,
	ast.KindAsExpression:             true,
	ast.KindSatisfiesExpression:      true,
	ast.KindAwaitExpression:          true,
	ast.KindYieldExpression:          true,
	ast.KindTaggedTemplateExpression: true,
	ast.KindPropertyAccessExpression: true,
	ast.KindElementAccessExpression:  true,
	ast.KindArrayLiteralExpression:   true,
	ast.KindObjectLiteralExpression:  true,
	ast.KindUnionType:                true,
	ast.KindIntersectionType:         true,
	ast.KindConditionalType:          true,
	ast.KindTupleType:                true,
	ast.KindJsxElement:               true,
	ast.KindJsxSelfClosingElement:    true,
	ast.KindJsxFragment:              true,
}

func expectedTreeSitterKinds(k ast.Kind) []string {
	primary := astKindToSnakeCase(k)
	switch k {
	case ast.KindFunctionDeclaration, ast.KindClassDeclaration, ast.KindInterfaceDeclaration,
		ast.KindTypeAliasDeclaration, ast.KindEnumDeclaration, ast.KindModuleDeclaration,
		ast.KindVariableStatement:
		// `export <declaration>` wraps the declaration span in export_declaration in Tree-sitter.
		return []string{primary, "export_declaration"}
	case ast.KindArrayLiteralExpression:
		return []string{primary, "array_binding_pattern"}
	case ast.KindObjectLiteralExpression:
		return []string{primary, "object_binding_pattern"}
	default:
		return []string{primary}
	}
}

func TestGoAndTreeSitterASTParity(t *testing.T) {
	t.Parallel()
	if runtime.GOOS == "wasip1" {
		t.Skip("subprocess execution not supported under wasip1")
	}
	root := repoRootForGrammarTests(t)
	tsBinName := "tree-sitter"
	if runtime.GOOS == "windows" {
		tsBinName = "tree-sitter.cmd"
	}
	tsBin := filepath.Join(root, "node_modules", ".bin", tsBinName)
	if _, err := os.Stat(tsBin); err != nil {
		t.Skip("tree-sitter CLI not installed in node_modules")
	}

	// Ensure generated Tree-sitter parser.c exists for both dialects.
	for _, dialect := range []string{"typescript", "tsx"} {
		dir := filepath.Join(root, "packages", "typescript", "grammars", "tree-sitter", dialect)
		if _, err := os.Stat(filepath.Join(dir, "src", "parser.c")); err != nil {
			cmd := exec.Command(tsBin, "generate")
			cmd.Dir = dir
			out, err := cmd.CombinedOutput()
			assert.NilError(t, err, "tree-sitter generate failed in %s:\n%s", dir, string(out))
		}
	}

	type testCase struct {
		name       string
		code       string
		scriptKind core.ScriptKind
		dialect    string
		ext        string
	}
	var cases []testCase

	// 1. All Tree-sitter corpus cases (TS + TSX).
	for _, corpus := range []struct {
		relPath    string
		scriptKind core.ScriptKind
		dialect    string
		ext        string
	}{
		{"packages/typescript/grammars/tree-sitter/typescript/test/corpus/typescript.txt", core.ScriptKindTS, "typescript", ".ts"},
		{"packages/typescript/grammars/tree-sitter/tsx/test/corpus/tsx.txt", core.ScriptKindTSX, "tsx", ".tsx"},
	} {
		raw, err := os.ReadFile(filepath.Join(root, corpus.relPath))
		assert.NilError(t, err)
		for i, m := range treeSitterCorpusCaseRe.FindAllStringSubmatch(string(raw), -1) {
			cases = append(cases, testCase{
				name:       fmt.Sprintf("%s_%02d_%s", corpus.dialect, i, strings.TrimSpace(m[1])),
				code:       m[2],
				scriptKind: corpus.scriptKind,
				dialect:    corpus.dialect,
				ext:        corpus.ext,
			})
		}
	}

	// 2. Real TypeScript files from this repo plus a deterministic slice of error-free compiler/conformance TS & TSX tests.
	for _, rel := range []string{
		"tools/scripts/tsc/generate-tokens.ts",
		"tools/scripts/tsc/generate.ts",
		"tools/scripts/tsc/schema.ts",
	} {
		raw, err := os.ReadFile(filepath.Join(root, rel))
		assert.NilError(t, err)
		cases = append(cases, testCase{
			name:       rel,
			code:       string(raw),
			scriptKind: core.ScriptKindTS,
			dialect:    "typescript",
			ext:        ".ts",
		})
	}

	errorBasenames := make(map[string]bool)
	for _, sub := range []string{"tsc/testdata/baselines/reference/compiler", "tsc/testdata/baselines/reference/conformance"} {
		_ = filepath.WalkDir(filepath.Join(root, sub), func(p string, d os.DirEntry, err error) error {
			if err != nil || d.IsDir() || !strings.HasSuffix(d.Name(), ".errors.txt") {
				return nil
			}
			base := strings.TrimSuffix(d.Name(), ".errors.txt")
			if idx := strings.IndexByte(base, '('); idx >= 0 {
				base = base[:idx]
			}
			errorBasenames[base] = true
			return nil
		})
	}
	tsSampled := 0
	for _, sub := range []string{"tsc/testdata/tests/cases/compiler", "tsc/testdata/tests/cases/conformance"} {
		_ = filepath.WalkDir(filepath.Join(root, sub), func(p string, d os.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return nil
			}
			ext := filepath.Ext(d.Name())
			if ext != ".ts" && ext != ".tsx" {
				return nil
			}
			if ext == ".ts" && tsSampled >= 200 {
				return nil
			}
			base := strings.TrimSuffix(d.Name(), ext)
			if errorBasenames[base] || base == "bom-utf16be" || base == "scannerStringLiteralWithContainingNullCharacter1" {
				return nil
			}
			raw, err := os.ReadFile(p)
			if err != nil || bytes.IndexByte(raw, 0) >= 0 || strings.Contains(strings.ToLower(string(raw)), "@filename:") {
				return nil
			}
			kind := core.ScriptKindTS
			dialect := "typescript"
			if ext == ".tsx" {
				kind = core.ScriptKindTSX
				dialect = "tsx"
			} else {
				tsSampled++
			}
			rel, _ := filepath.Rel(root, p)
			cases = append(cases, testCase{
				name:       rel,
				code:       string(raw),
				scriptKind: kind,
				dialect:    dialect,
				ext:        ext,
			})
			return nil
		})
	}

	tmpDir := t.TempDir()
	for _, dialect := range []string{"typescript", "tsx"} {
		var paths []string
		texts := make(map[string]string)
		byPath := make(map[string]testCase)
		for i, c := range cases {
			if c.dialect != dialect {
				continue
			}
			p := filepath.Join(tmpDir, fmt.Sprintf("%s_%03d%s", dialect, i, c.ext))
			assert.NilError(t, os.WriteFile(p, []byte(c.code), 0o644))
			paths = append(paths, p)
			texts[p] = c.code
			byPath[p] = c
		}
		if len(paths) == 0 {
			continue
		}
		listFile := filepath.Join(tmpDir, dialect+"_paths.txt")
		assert.NilError(t, os.WriteFile(listFile, []byte(strings.Join(paths, "\n")+"\n"), 0o644))

		grammarDir := filepath.Join(root, "packages", "typescript", "grammars", "tree-sitter", dialect)
		cmd := exec.Command(tsBin, "parse", "--xml", "--paths", listFile)
		cmd.Dir = grammarDir
		out, err := cmd.Output()
		assert.NilError(t, err, "tree-sitter parse --xml failed for %s", dialect)

		xmlStart := strings.Index(string(out), "<?xml")
		assert.Assert(t, xmlStart >= 0, "expected XML output from tree-sitter parse --xml")
		trees, err := parseTreeSitterXML(out[xmlStart:], texts)
		assert.NilError(t, err)

		for _, p := range paths {
			c := byPath[p]
			tree := trees[p]
			assert.Assert(t, tree != nil, "missing Tree-sitter XML tree for %s", c.name)

			// Index every Tree-sitter node by [start, end] -> set of kinds, and assert no ERROR/MISSING nodes.
			type span struct{ start, end int }
			tsSpans := make(map[span][]string)
			var walkTS func(n *tsXMLNode)
			walkTS = func(n *tsXMLNode) {
				assert.Assert(t, n.Kind != "ERROR" && n.Kind != "MISSING", "Tree-sitter %s node in %s at [%d,%d]", n.Kind, c.name, n.Start, n.End)
				s := span{n.Start, n.End}
				tsSpans[s] = append(tsSpans[s], n.Kind)
				for _, ch := range n.Children {
					walkTS(ch)
				}
			}
			walkTS(tree)

			// Parse with Go's parser and verify statement count, statement ranges, and mapped node ranges.
			fileName := tspath.ToRootedFilePath("parity"+c.ext, "/")
			sf := parser.ParseSourceFile(ast.SourceFileParseOptions{
				FileName: fileName,
				PathKey:  tspath.CaseSensitive.PathKey(fileName.AsPath()),
			}, c.code, c.scriptKind)
			assert.Equal(t, len(sf.Diagnostics()), 0, "Go parser diagnostics in %s: %v", c.name, sf.Diagnostics())

			// Compare top-level non-comment statement count and ranges.
			var tsTopStmts []*tsXMLNode
			for _, ch := range tree.Children {
				if ch.Kind == "comment" || ch.Kind == "hash_bang_line" || ch.Kind == "empty_statement" {
					continue
				}
				tsTopStmts = append(tsTopStmts, ch)
			}
			var goTopStmts []*ast.Node
			for _, st := range sf.Statements.Nodes {
				if st.Kind == ast.KindEmptyStatement {
					continue
				}
				goTopStmts = append(goTopStmts, st)
			}
			assert.Equal(t, len(tsTopStmts), len(goTopStmts), "top-level statement count mismatch in %s (TS=%d, Go=%d)", c.name, len(tsTopStmts), len(goTopStmts))
			for idx, goStmt := range goTopStmts {
				goStart := scanner.SkipTrivia(c.code, goStmt.Pos())
				goEnd := goStmt.End()
				tsStmt := tsTopStmts[idx]
				startMatches := tsStmt.Start == goStart || (strings.HasPrefix(c.code[goStart:goEnd], "declare") && tsStmt.Start == scanner.SkipTrivia(c.code, goStart+len("declare")))
				assert.Assert(t, startMatches, "statement[%d] start mismatch in %s (Go %v@%d vs TS %s@%d)", idx, c.name, goStmt.Kind, goStart, tsStmt.Kind, tsStmt.Start)
				// Allow 1-byte tolerance only when ASI/semicolon attachment differs on trailing ';'.
				endMatches := tsStmt.End == goEnd || (goEnd > tsStmt.End && strings.TrimSpace(c.code[tsStmt.End:goEnd]) == ";") || (tsStmt.End > goEnd && strings.TrimSpace(c.code[goEnd:tsStmt.End]) == ";")
				assert.Assert(t, endMatches, "statement[%d] end mismatch in %s: Go %v [%d,%d] %q vs TS %s [%d,%d] %q",
					idx, c.name, goStmt.Kind, goStart, goEnd, c.code[goStart:goEnd], tsStmt.Kind, tsStmt.Start, tsStmt.End, c.code[tsStmt.Start:tsStmt.End])
			}

			// Verify mapped structural Go nodes and non-keyword identifiers exist at the exact same [start, end] range.
			var checkNode func(n *ast.Node) bool
			checkNode = func(n *ast.Node) bool {
				if n == nil {
					return false
				}
				if n.Kind == ast.KindModuleDeclaration && n.Parent != nil && n.Parent.Kind == ast.KindModuleDeclaration {
					n.ForEachChild(checkNode)
					return false
				}
				if n.Kind == ast.KindIdentifier {
					start := scanner.SkipTrivia(c.code, n.Pos())
					end := n.End()
					if end > start {
						identText := c.code[start:end]
						if scanner.StringToToken(identText) == ast.KindUnknown && identText != "target" && identText != "meta" {
							got := tsSpans[span{start, end}]
							assert.Assert(t, len(got) > 0, "identifier range mismatch in %s for %q at [%d,%d]", c.name, identText, start, end)
						}
					}
				}
				if checkedParityKinds[n.Kind] {
					expectedKinds := expectedTreeSitterKinds(n.Kind)
					start := scanner.SkipTrivia(c.code, n.Pos())
					end := n.End()
					got := tsSpans[span{start, end}]
					if len(got) == 0 && end > start && c.code[end-1] == ';' {
						got = tsSpans[span{start, end - 1}]
					}
					if len(got) == 0 && end < len(c.code) && c.code[end] == ';' {
						got = tsSpans[span{start, end + 1}]
					}
					// `declare <decl>` in Go includes `declare` in the declaration span while Tree-sitter starts after `declare`.
					if len(got) == 0 && strings.HasPrefix(c.code[start:end], "declare") {
						afterDeclare := scanner.SkipTrivia(c.code, start+len("declare"))
						got = tsSpans[span{afterDeclare, end}]
						if len(got) == 0 && end > afterDeclare && c.code[end-1] == ';' {
							got = tsSpans[span{afterDeclare, end - 1}]
						}
					}
					matched := false
					for _, g := range got {
						if slices.Contains(expectedKinds, g) {
							matched = true
							break
						}
					}
					assert.Assert(t, matched, "node parity mismatch in %s for Go %v at [%d,%d] %q: expected one of %v, Tree-sitter had %v",
						c.name, n.Kind, start, end, c.code[start:min(end, start+60)], expectedKinds, got)
				}
				n.ForEachChild(checkNode)
				return false
			}
			sf.AsNode().ForEachChild(checkNode)
		}
	}
}
