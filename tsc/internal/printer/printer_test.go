package printer_test

import (
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/printer"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/emittestutil"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/parsetestutil"
	"github.com/microsoft/TypeScript/tsc/internal/transformers"
	"github.com/microsoft/TypeScript/tsc/internal/transformers/tstransforms"
)

// Declaration emit drops extra members of mapped types, so this recovery path isn't reachable from compiler baselines.
func TestEmitMappedTypeWithMembers(t *testing.T) {
	t.Parallel()
	file := parsetestutil.ParseTypeScript(`type T = { [a in b]: c; d }`, false /*jsx*/)
	parsetestutil.CheckDiagnostics(t, file)
	emittestutil.CheckEmit(t, nil, file, "type T = {\n    [a in b]: c;\n    d;\n};")
}

func TestEmitJSDoc(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	doc := factory.NewJSDoc(
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocText([]string{"This is a function description"}),
		}),
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocParameterOrPropertyTag(
				ast.KindJSDocParameterTag,
				factory.NewIdentifier("param"),
				factory.NewIdentifier("foo"),
				false, /*isBracketed*/
				nil,   /*typeExpression*/
				false, /*isNameFirst*/
				factory.NewNodeList([]*ast.Node{
					factory.NewJSDocText([]string{"The foo parameter"}),
				}),
			),
		}),
	)
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(doc, nil)
	expected := "/**\n * This is a function description\n * @param foo The foo parameter\n */"
	if actual != expected {
		t.Errorf("unexpected JSDoc output:\n got: %q\nwant: %q", actual, expected)
	}

	file := parsetestutil.ParseTypeScript("/** function description */\nfunction f() {}", false)
	emittestutil.CheckEmit(t, nil, file, "/** function description */\nfunction f() { }")
}

func TestEmitJSDocSingleLine(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDoc(
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocText([]string{"A short description"}),
		}),
		nil, /*tags*/
	)
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	if actual != "/** A short description */" {
		t.Errorf("unexpected single-line JSDoc output: %q", actual)
	}
}

func TestEmitJSDocTypeExpression(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDocTypeExpression(factory.NewKeywordTypeNode(ast.KindNumberKeyword))
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	if actual != "{number}" {
		t.Errorf("unexpected JSDoc type output: %q", actual)
	}
}

func TestEmitJSDocParameterType(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDocParameterOrPropertyTag(
		ast.KindJSDocParameterTag,
		factory.NewIdentifier("param"),
		factory.NewIdentifier("foo"),
		false, /*isBracketed*/
		factory.NewKeywordTypeNode(ast.KindNumberKeyword),
		false, /*isNameFirst*/
		nil,   /*comment*/
	)
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	if actual != "@param {number} foo" {
		t.Errorf("unexpected JSDoc parameter output: %q", actual)
	}
}

func TestEmitJSDocLink(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDoc(
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocText([]string{"See "}),
			factory.NewJSDocLink(factory.NewIdentifier("Foo"), []string{"the docs"}),
		}),
		nil, /*tags*/
	)
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	expected := "/**\n * See {@link Foo the docs}\n */"
	if actual != expected {
		t.Errorf("unexpected JSDoc link output:\n got: %q\nwant: %q", actual, expected)
	}
}

func TestEmitJSDocReviewRegressions(t *testing.T) {
	t.Parallel()

	data := []struct {
		name   string
		input  string
		output string
	}{
		{
			name: "ObjectTypedefProperties",
			input: `/**
 * @typedef {Object} Options
 * @property {number} count
 */
const options = {};`,
			output: "/**\n * @typedef {{ count: number }} Options\n */",
		},
		{
			name: "DocumentedTypedefProperties",
			input: `/**
 * @typedef {Object} Options
 * @property {number} count The item count
 * @property {string} [label] Display {@link Label}
 */
const options = {};`,
			output: "/**\n * @typedef {Object} Options\n * @property {number} count The item count\n * @property {string} [label] Display {@link Label}\n */",
		},
		{
			name: "DocumentedNestedParameterProperties",
			input: `/**
 * @param {Object} opts The options
 * @param {number} opts.count The item count
 */
function f(opts) {}`,
			output: "/**\n * @param opts {Object} The options\n * @param {number} opts.count The item count\n */",
		},
		{
			name: "CallbackSignature",
			input: `/**
 * @callback Handler
 * @param {string} value The value
 * @returns {number} The result
 */
const handler = () => 0;`,
			output: "/**\n * @callback Handler\n * @param {string} value The value\n * @returns {number} The result\n */",
		},
		{
			name: "QualifiedCallback",
			input: `/**
 * @callback Namespace.Handler
 * @param {string} value
 */
const handler = () => 0;`,
			output: "/**\n * @callback Namespace.Handler\n * @param {string} value\n */",
		},
		{
			name: "TemplateModifiersAndDefaults",
			input: `/**
 * @template const T
 * @template [U=string]
 */
function f() {}`,
			output: "/**\n * @template const T\n * @template [U=string]\n */",
		},
		{
			name: "ImportAndQualifiedTypedef",
			input: `/**
 * @typedef {Object} Namespace.Foo
 * @see {Foo}
 * @import { Foo } from "pkg"
 */
const value = 0;`,
			output: "/**\n * @typedef {Object} Namespace.Foo\n * @see {Foo}\n * @import { Foo } from \"pkg\"\n */",
		},
	}

	for _, rec := range data {
		t.Run(rec.name, func(t *testing.T) {
			t.Parallel()
			file := parsetestutil.ParseTypeScript(rec.input, false)
			docs := file.Statements.Nodes[0].JSDoc(file)
			if len(docs) != 1 {
				t.Fatalf("expected 1 JSDoc node, got %d", len(docs))
			}
			actual := printer.NewPrinter(
				printer.PrinterOptions{NewLine: core.NewLineKindLF},
				printer.PrintHandlers{},
				nil,
			).Emit(docs[0], file)
			if actual != rec.output {
				t.Errorf("unexpected JSDoc output:\n got: %q\nwant: %q", actual, rec.output)
			}
		})
	}
}

func TestEmitJSDocTagCommentWithLeadingNewline(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDoc(
		nil,
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocUnknownTag(
				factory.NewIdentifier("example"),
				factory.NewNodeList([]*ast.Node{
					factory.NewJSDocText([]string{"\nconsole.log('example');"}),
				}),
			),
		}),
	)
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	expected := "/**\n * @example\n * console.log('example');\n */"
	if actual != expected {
		t.Errorf("unexpected JSDoc output:\n got: %q\nwant: %q", actual, expected)
	}
}

func TestEmitJSDocTypedefRecord(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	numberType := factory.NewJSDocTypeExpression(factory.NewKeywordTypeNode(ast.KindNumberKeyword))
	nestedProperty := factory.NewJSDocParameterOrPropertyTag(
		ast.KindJSDocPropertyTag,
		factory.NewIdentifier("property"),
		factory.NewQualifiedName(factory.NewIdentifier("options"), factory.NewIdentifier("count")),
		true, /*isBracketed*/
		numberType,
		false, /*isNameFirst*/
		nil,   /*comment*/
	)
	nestedType := factory.NewJSDocTypeLiteral([]*ast.Node{nestedProperty}, false)
	optionsProperty := factory.NewJSDocParameterOrPropertyTag(
		ast.KindJSDocPropertyTag,
		factory.NewIdentifier("property"),
		factory.NewIdentifier("options"),
		false, /*isBracketed*/
		factory.NewJSDocTypeExpression(nestedType),
		false, /*isNameFirst*/
		nil,   /*comment*/
	)
	recordType := factory.NewJSDocTypeLiteral([]*ast.Node{optionsProperty}, false)
	typedef := factory.NewJSDocTypedefTag(
		factory.NewIdentifier("typedef"),
		recordType,
		factory.NewIdentifier("Options"),
		nil, /*comment*/
	)
	doc := factory.NewJSDoc(nil, factory.NewNodeList([]*ast.Node{typedef}))
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(doc, nil)
	expected := "/**\n * @typedef {{ options: { count?: number } }} Options\n */"
	if actual != expected {
		t.Errorf("unexpected JSDoc typedef record:\n got: %q\nwant: %q", actual, expected)
	}
}

func TestEmitJSDocNameReference(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDocNameReference(factory.NewIdentifier("Options"))
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	if actual != " {Options}" {
		t.Errorf("unexpected JSDoc name reference output: %q", actual)
	}
}

func TestEmitJSDocPreservesTextWhitespace(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	node := factory.NewJSDoc(
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocText([]string{"  first line\n    indented line\r"}),
		}),
		factory.NewNodeList([]*ast.Node{
			factory.NewJSDocUnknownTag(
				factory.NewIdentifier("example"),
				factory.NewNodeList([]*ast.Node{
					factory.NewJSDocText([]string{"  tag text\n    indented tag\r"}),
				}),
			),
		}),
	)
	actual := printer.NewPrinter(
		printer.PrinterOptions{NewLine: core.NewLineKindLF},
		printer.PrintHandlers{},
		nil,
	).Emit(node, nil)
	expected := "/**\n *   first line\n *     indented line\n * @example   tag text\n *     indented tag\n */"
	if actual != expected {
		t.Errorf("unexpected JSDoc whitespace:\n got: %q\nwant: %q", actual, expected)
	}
}

func TestParenthesizeDecorator(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewClassDeclaration(
				factory.NewModifierList(
					[]*ast.Node{
						factory.NewDecorator(
							factory.NewBinaryExpression(
								nil, /*modifiers*/
								factory.NewIdentifier("a"),
								nil, /*typeNode*/
								factory.NewToken(ast.KindPlusToken),
								factory.NewIdentifier("b"),
							),
						),
					},
				),
				factory.NewIdentifier("C"),
				nil,
				nil,
				factory.NewNodeList([]*ast.Node{}),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "@(a + b)\nclass C {\n}")
}

func TestParenthesizeComputedPropertyName(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewClassDeclaration(
				nil, /*modifiers*/
				factory.NewIdentifier("C"),
				nil, /*typeParameters*/
				nil, /*heritageClauses*/
				factory.NewNodeList([]*ast.Node{
					factory.NewPropertyDeclaration(
						nil, /*modifiers*/
						factory.NewComputedPropertyName(
							// will be parenthesized on emit:
							factory.NewBinaryExpression(
								nil, /*modifiers*/
								factory.NewIdentifier("a"),
								nil, /*typeNode*/
								factory.NewToken(ast.KindCommaToken),
								factory.NewIdentifier("b"),
							),
						),
						nil, /*postfixToken*/
						nil, /*typeNode*/
						nil, /*initializer*/
					),
				}),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "class C {\n    [(a, b)];\n}")
}

func TestParenthesizeArrayLiteral(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewArrayLiteralExpression(
					factory.NewNodeList(
						[]*ast.Node{
							// will be parenthesized on emit:
							factory.NewBinaryExpression(
								nil, /*modifiers*/
								factory.NewIdentifier("a"),
								nil, /*typeNode*/
								factory.NewToken(ast.KindCommaToken),
								factory.NewIdentifier("b"),
							),
						},
					),
					false, /*multiLine*/
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "[(a, b)];")
}

func TestParenthesizePropertyAccess1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewPropertyAccessExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					nil, /*questionDotToken*/
					factory.NewIdentifier("c"),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b).c;")
}

func TestParenthesizePropertyAccess2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewPropertyAccessExpression(
					// will be parenthesized on emit:
					factory.NewPropertyAccessExpression(
						factory.NewIdentifier("a"),
						factory.NewToken(ast.KindQuestionDotToken),
						factory.NewIdentifier("b"),
						ast.NodeFlagsOptionalChain,
					),
					nil, /*questionDotToken*/
					factory.NewIdentifier("c"),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a?.b).c;")
}

func TestParenthesizePropertyAccess3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewPropertyAccessExpression(
					// will be parenthesized on emit:
					factory.NewNewExpression(
						factory.NewIdentifier("a"),
						nil, /*typeArguments*/
						nil, /*arguments*/
					),
					nil, /*questionDotToken*/
					factory.NewIdentifier("b"),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(new a).b;")
}

func TestParenthesizeElementAccess1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewElementAccessExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					nil, /*questionDotToken*/
					factory.NewIdentifier("c"),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b)[c];")
}

func TestParenthesizeElementAccess2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewElementAccessExpression(
					// will be parenthesized on emit:
					factory.NewPropertyAccessExpression(
						factory.NewIdentifier("a"),
						factory.NewToken(ast.KindQuestionDotToken),
						factory.NewIdentifier("b"),
						ast.NodeFlagsOptionalChain,
					),
					nil, /*questionDotToken*/
					factory.NewIdentifier("c"),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a?.b)[c];")
}

func TestParenthesizeElementAccess3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewElementAccessExpression(
					// will be parenthesized on emit:
					factory.NewNewExpression(
						factory.NewIdentifier("a"),
						nil, /*typeArguments*/
						nil, /*arguments*/
					),
					nil, /*questionDotToken*/
					factory.NewIdentifier("b"),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(new a)[b];")
}

func TestParenthesizeCall1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewCallExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNodeList([]*ast.Node{}),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b)();")
}

func TestParenthesizeCall2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewCallExpression(
					// will be parenthesized on emit:
					factory.NewPropertyAccessExpression(
						factory.NewIdentifier("a"),
						factory.NewToken(ast.KindQuestionDotToken),
						factory.NewIdentifier("b"),
						ast.NodeFlagsOptionalChain,
					),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNodeList([]*ast.Node{}),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a?.b)();")
}

func TestParenthesizeCall3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewCallExpression(
					// will be parenthesized on emit:
					factory.NewNewExpression(
						factory.NewIdentifier("C"),
						nil, /*typeArguments*/
						nil, /*arguments*/
					),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNodeList([]*ast.Node{}),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(new C)();")
}

func TestParenthesizeCall4(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewCallExpression(
					factory.NewIdentifier("a"),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNodeList([]*ast.Node{
						factory.NewBinaryExpression(
							nil, /*modifiers*/
							factory.NewIdentifier("b"),
							nil, /*typeNode*/
							factory.NewToken(ast.KindCommaToken),
							factory.NewIdentifier("c"),
						),
					}),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "a((b, c));")
}

func TestParenthesizeNew1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewNewExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					nil, /*typeArguments*/
					factory.NewNodeList([]*ast.Node{}),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "new (a, b)();")
}

func TestParenthesizeNew2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewNewExpression(
					// will be parenthesized on emit:
					factory.NewCallExpression(
						factory.NewIdentifier("C"),
						nil, /*questionDotToken*/
						nil, /*typeArguments*/
						factory.NewNodeList([]*ast.Node{}),
						ast.NodeFlagsNone,
					),
					nil, /*typeArguments*/
					nil, /*arguments*/
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "new (C());")
}

func TestParenthesizeNew3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewNewExpression(
					factory.NewIdentifier("C"),
					nil, /*typeArguments*/
					factory.NewNodeList([]*ast.Node{
						factory.NewBinaryExpression(
							nil, /*modifiers*/
							factory.NewIdentifier("a"),
							nil, /*typeNode*/
							factory.NewToken(ast.KindCommaToken),
							factory.NewIdentifier("b"),
						),
					}),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "new C((a, b));")
}

func TestParenthesizeTaggedTemplate1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewTaggedTemplateExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNoSubstitutionTemplateLiteral("", ast.TokenFlagsNone),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b) ``;")
}

func TestParenthesizeTaggedTemplate2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewTaggedTemplateExpression(
					// will be parenthesized on emit:
					factory.NewPropertyAccessExpression(
						factory.NewIdentifier("a"),
						factory.NewToken(ast.KindQuestionDotToken),
						factory.NewIdentifier("b"),
						ast.NodeFlagsOptionalChain,
					),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNoSubstitutionTemplateLiteral("", ast.TokenFlagsNone),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a?.b) ``;")
}

func TestParenthesizeTypeAssertion1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewTypeAssertion(
					factory.NewTypeReferenceNode(
						factory.NewIdentifier("T"),
						nil, /*typeArguments*/
					),
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindPlusToken),
						factory.NewIdentifier("b"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "<T>(a + b);")
}

func TestParenthesizeArrowFunction1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewArrowFunction(
					nil, /*modifiers*/
					nil, /*typeParameters*/
					factory.NewNodeList([]*ast.Node{}),
					nil, /*returnType*/
					nil, /*fullSignature*/
					nil, /*equalsGreaterThanToken*/
					// will be parenthesized on emit:
					factory.NewObjectLiteralExpression(
						factory.NewNodeList([]*ast.Node{}),
						false, /*multiLine*/
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "() => ({});")
}

func TestParenthesizeArrowFunction2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewArrowFunction(
					nil, /*modifiers*/
					nil, /*typeParameters*/
					factory.NewNodeList([]*ast.Node{}),
					nil, /*returnType*/
					nil, /*fullSignature*/
					factory.NewToken(ast.KindEqualsGreaterThanToken),
					// will be parenthesized on emit:
					factory.NewPropertyAccessExpression(
						factory.NewObjectLiteralExpression(
							factory.NewNodeList([]*ast.Node{}),
							false, /*multiLine*/
						),
						nil, /*questionDotToken*/
						factory.NewIdentifier("a"),
						ast.NodeFlagsNone,
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "() => ({}.a);")
}

func TestParenthesizeDelete(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewDeleteExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindPlusToken),
						factory.NewIdentifier("b"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "delete (a + b);")
}

func TestParenthesizeVoid(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewVoidExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindPlusToken),
						factory.NewIdentifier("b"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "void (a + b);")
}

func TestParenthesizeTypeOf(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewTypeOfExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindPlusToken),
						factory.NewIdentifier("b"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "typeof (a + b);")
}

func TestParenthesizeAwait(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewAwaitExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindPlusToken),
						factory.NewIdentifier("b"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "await (a + b);")
}

func isBinaryOperator(token ast.Kind) bool {
	switch token {
	case ast.KindCommaToken,
		ast.KindLessThanToken,
		ast.KindGreaterThanToken,
		ast.KindLessThanEqualsToken,
		ast.KindGreaterThanEqualsToken,
		ast.KindEqualsEqualsToken,
		ast.KindEqualsEqualsEqualsToken,
		ast.KindExclamationEqualsToken,
		ast.KindExclamationEqualsEqualsToken,
		ast.KindPlusToken,
		ast.KindMinusToken,
		ast.KindAsteriskToken,
		ast.KindAsteriskAsteriskToken,
		ast.KindSlashToken,
		ast.KindPercentToken,
		ast.KindLessThanLessThanToken,
		ast.KindGreaterThanGreaterThanToken,
		ast.KindGreaterThanGreaterThanGreaterThanToken,
		ast.KindAmpersandToken,
		ast.KindBarToken,
		ast.KindCaretToken,
		ast.KindAmpersandAmpersandToken,
		ast.KindBarBarToken,
		ast.KindQuestionQuestionToken,
		ast.KindEqualsToken,
		ast.KindPlusEqualsToken,
		ast.KindMinusEqualsToken,
		ast.KindAsteriskEqualsToken,
		ast.KindAsteriskAsteriskEqualsToken,
		ast.KindSlashEqualsToken,
		ast.KindPercentEqualsToken,
		ast.KindLessThanLessThanEqualsToken,
		ast.KindGreaterThanGreaterThanEqualsToken,
		ast.KindGreaterThanGreaterThanGreaterThanEqualsToken,
		ast.KindAmpersandEqualsToken,
		ast.KindBarEqualsToken,
		ast.KindBarBarEqualsToken,
		ast.KindAmpersandAmpersandEqualsToken,
		ast.KindQuestionQuestionEqualsToken,
		ast.KindCaretEqualsToken,
		ast.KindInKeyword,
		ast.KindInstanceOfKeyword:
		return true
	}
	return false
}

func makeSide(label string, kind ast.Kind, factory *ast.NodeFactory) *ast.Node {
	switch {
	case kind == ast.KindIdentifier || kind == ast.KindUnknown:
		return factory.NewIdentifier(label)
	case kind == ast.KindArrowFunction:
		return factory.NewArrowFunction(
			nil, /*modifiers*/
			nil, /*typeParameters*/
			factory.NewNodeList([]*ast.Node{}),
			nil, /*returnType*/
			nil, /*fullSignature*/
			factory.NewToken(ast.KindEqualsGreaterThanToken),
			factory.NewBlock(factory.NewNodeList([]*ast.Node{}), false /*multiLine*/),
		)
	case isBinaryOperator(kind):
		return factory.NewBinaryExpression(
			nil, /*modifiers*/
			factory.NewIdentifier(label+"l"),
			nil, /*typeNode*/
			factory.NewToken(kind),
			factory.NewIdentifier(label+"r"),
		)
	default:
		panic("unsupported kind")
	}
}

func TestParenthesizeBinary(t *testing.T) {
	t.Parallel()

	data := []struct {
		left     ast.Kind
		operator ast.Kind
		right    ast.Kind
		output   string
	}{
		{operator: ast.KindCommaToken, output: "l, r"},
		{operator: ast.KindCommaToken, left: ast.KindPlusToken, output: "ll + lr, r"},
		{operator: ast.KindAsteriskToken, left: ast.KindPlusToken, output: "(ll + lr) * r"},
		{operator: ast.KindAsteriskToken, right: ast.KindPlusToken, output: "l * (rl + rr)"},
		{operator: ast.KindPlusToken, left: ast.KindAsteriskToken, output: "ll * lr + r"},
		{operator: ast.KindPlusToken, right: ast.KindAsteriskToken, output: "l + rl * rr"},
		{operator: ast.KindSlashToken, left: ast.KindAsteriskToken, output: "ll * lr / r"},
		{operator: ast.KindSlashToken, left: ast.KindAsteriskAsteriskToken, output: "ll ** lr / r"},
		{operator: ast.KindAsteriskAsteriskToken, left: ast.KindAsteriskToken, output: "(ll * lr) ** r"},
		{operator: ast.KindAsteriskAsteriskToken, left: ast.KindAsteriskAsteriskToken, output: "(ll ** lr) ** r"},
		{operator: ast.KindAsteriskToken, right: ast.KindAsteriskToken, output: "l * rl * rr"},
		{operator: ast.KindBarToken, right: ast.KindBarToken, output: "l | rl | rr"},
		{operator: ast.KindAmpersandToken, right: ast.KindAmpersandToken, output: "l & rl & rr"},
		{operator: ast.KindCaretToken, right: ast.KindCaretToken, output: "l ^ rl ^ rr"},
		{operator: ast.KindAmpersandAmpersandToken, right: ast.KindArrowFunction, output: "l && (() => { })"},
	}
	for _, rec := range data {
		t.Run(rec.output, func(t *testing.T) {
			t.Parallel()

			var factory ast.NodeFactory
			file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
				[]*ast.Node{
					factory.NewExpressionStatement(
						factory.NewBinaryExpression(
							nil, /*modifiers*/
							makeSide("l", rec.left, &factory),
							nil, /*typeNode*/
							factory.NewToken(rec.operator),
							makeSide("r", rec.right, &factory),
						),
					),
				},
			), factory.NewToken(ast.KindEndOfFile))

			parsetestutil.MarkSyntheticRecursive(file)
			emittestutil.CheckEmit(t, nil, file.AsSourceFile(), rec.output+";")
		})
	}
}

func TestParenthesizeConditional1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewConditionalExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					factory.NewToken(ast.KindQuestionToken),
					factory.NewIdentifier("c"),
					factory.NewToken(ast.KindColonToken),
					factory.NewIdentifier("d"),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b) ? c : d;")
}

func TestParenthesizeConditional2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewConditionalExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindEqualsToken),
						factory.NewIdentifier("b"),
					),
					factory.NewToken(ast.KindQuestionToken),
					factory.NewIdentifier("c"),
					factory.NewToken(ast.KindColonToken),
					factory.NewIdentifier("d"),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a = b) ? c : d;")
}

func TestParenthesizeConditional3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewConditionalExpression(
					// will be parenthesized on emit:
					factory.NewArrowFunction(
						nil, /*modifiers*/
						nil, /*typeParameters*/
						factory.NewNodeList([]*ast.Node{}),
						nil, /*returnType*/
						nil, /*fullSignature*/
						factory.NewToken(ast.KindEqualsGreaterThanToken),
						factory.NewBlock(
							factory.NewNodeList([]*ast.Node{}),
							false, /*multiLine*/
						),
					),
					factory.NewToken(ast.KindQuestionToken),
					factory.NewIdentifier("a"),
					factory.NewToken(ast.KindColonToken),
					factory.NewIdentifier("b"),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(() => { }) ? a : b;")
}

func TestParenthesizeConditional4(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewConditionalExpression(
					// will be parenthesized on emit:
					factory.NewYieldExpression(nil, nil),
					factory.NewToken(ast.KindQuestionToken),
					factory.NewIdentifier("a"),
					factory.NewToken(ast.KindColonToken),
					factory.NewIdentifier("b"),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(yield) ? a : b;")
}

func TestParenthesizeConditional5(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewConditionalExpression(
					factory.NewIdentifier("a"),
					factory.NewToken(ast.KindQuestionToken),
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("b"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("c"),
					),
					factory.NewToken(ast.KindColonToken),
					factory.NewIdentifier("d"),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "a ? (b, c) : d;")
}

func TestParenthesizeConditional6(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewConditionalExpression(
					factory.NewIdentifier("a"),
					factory.NewToken(ast.KindQuestionToken),
					factory.NewIdentifier("b"),
					factory.NewToken(ast.KindColonToken),
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("c"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("d"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "a ? b : (c, d);")
}

func TestParenthesizeYield1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewYieldExpression(
					nil, /*asteriskToken*/
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "yield (a, b);")
}

// !!! test ASI avoidance from emitExpressionNoASI
////func TestParenthesizeYield2(t *testing.T) {
////}

func TestParenthesizeSpreadElement1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewArrayLiteralExpression(
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewSpreadElement(
								// will be parenthesized on emit:
								factory.NewBinaryExpression(
									nil, /*modifiers*/
									factory.NewIdentifier("a"),
									nil, /*typeNode*/
									factory.NewToken(ast.KindCommaToken),
									factory.NewIdentifier("b"),
								),
							),
						},
					),
					false, /*multiLine*/
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "[...(a, b)];")
}

func TestEmitTrailingArrayHoles(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewArrayLiteralExpression(
					factory.NewNodeList([]*ast.Node{
						factory.NewNumericLiteral("1", ast.TokenFlagsNone),
						factory.NewOmittedExpression(),
					}),
					false, /*multiLine*/
				),
			),
			factory.NewVariableStatement(nil, factory.NewVariableDeclarationList(
				factory.NewNodeList([]*ast.Node{
					factory.NewVariableDeclaration(
						factory.NewBindingPattern(ast.KindArrayBindingPattern, factory.NewNodeList([]*ast.Node{
							factory.NewBindingElement(nil, nil, factory.NewIdentifier("a"), nil),
							factory.NewBindingElement(nil, nil, nil, nil),
						})),
						nil, /*exclamationToken*/
						nil, /*typeNode*/
						factory.NewIdentifier("b"),
					),
				}),
				ast.NodeFlagsConst,
			)),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "[1, ,];\nconst [a, ,] = b;")
}

func TestParenthesizeSpreadElement2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewCallExpression(
					factory.NewIdentifier("a"),
					nil, /*questionDotToken*/
					nil, /*typeArguments*/
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewSpreadElement(
								// will be parenthesized on emit:
								factory.NewBinaryExpression(
									nil, /*modifiers*/
									factory.NewIdentifier("b"),
									nil, /*typeNode*/
									factory.NewToken(ast.KindCommaToken),
									factory.NewIdentifier("c"),
								),
							),
						},
					),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "a(...(b, c));")
}

func TestParenthesizeSpreadElement3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewNewExpression(
					factory.NewIdentifier("a"),
					nil, /*typeArguments*/
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewSpreadElement(
								// will be parenthesized on emit:
								factory.NewBinaryExpression(
									nil, /*modifiers*/
									factory.NewIdentifier("b"),
									nil, /*typeNode*/
									factory.NewToken(ast.KindCommaToken),
									factory.NewIdentifier("c"),
								),
							),
						},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "new a(...(b, c));")
}

func TestParenthesizeExpressionWithTypeArguments(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewExpressionWithTypeArguments(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewTypeReferenceNode(
								factory.NewIdentifier("c"),
								nil,
							),
						},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b)<c>;")
}

func TestParenthesizeAsExpression(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewAsExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					factory.NewTypeReferenceNode(
						factory.NewIdentifier("c"),
						nil,
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b) as c;")
}

func TestParenthesizeSatisfiesExpression(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewSatisfiesExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					factory.NewTypeReferenceNode(
						factory.NewIdentifier("c"),
						nil,
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b) satisfies c;")
}

func TestParenthesizeNonNullExpression(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewNonNullExpression(
					// will be parenthesized on emit:
					factory.NewBinaryExpression(
						nil, /*modifiers*/
						factory.NewIdentifier("a"),
						nil, /*typeNode*/
						factory.NewToken(ast.KindCommaToken),
						factory.NewIdentifier("b"),
					),
					ast.NodeFlagsNone,
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(a, b)!;")
}

func TestParenthesizeExpressionStatement1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewObjectLiteralExpression(
					factory.NewNodeList(
						[]*ast.Node{},
					),
					false, /*multiLine*/
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "({});")
}

func TestParenthesizeExpressionStatement2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewFunctionExpression(
					nil, /*modifiers*/
					nil, /*asteriskToken*/
					nil, /*name*/
					nil, /*typeParameters*/
					factory.NewNodeList(
						[]*ast.Node{},
					),
					nil, /*returnType*/
					nil, /*fullSignature*/
					factory.NewBlock(
						factory.NewNodeList([]*ast.Node{}),
						false, /*multiLine*/
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "(function () { });")
}

func TestParenthesizeExpressionStatement3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExpressionStatement(
				factory.NewClassExpression(
					nil, /*modifiers*/
					nil, /*name*/
					nil, /*typeParameters*/
					nil, /*heritageClauses*/
					factory.NewNodeList(
						[]*ast.Node{},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "class {\n};")
}

func TestParenthesizeExpressionDefault1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExportAssignment(
				nil,   /*modifiers*/
				false, /*isExportEquals*/
				nil,   /*typeNode*/
				// will be parenthesized on emit:
				factory.NewClassExpression(
					nil, /*modifiers*/
					nil, /*name*/
					nil, /*typeParameters*/
					nil, /*heritageClauses*/
					factory.NewNodeList(
						[]*ast.Node{},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "export default (class {\n});")
}

func TestParenthesizeExpressionDefault2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExportAssignment(
				nil,   /*modifiers*/
				false, /*isExportEquals*/
				nil,   /*typeNode*/
				// will be parenthesized on emit:
				factory.NewFunctionExpression(
					nil, /*modifiers*/
					nil, /*asteriskToken*/
					nil, /*name*/
					nil, /*typeParameters*/
					factory.NewNodeList(
						[]*ast.Node{},
					),
					nil, /*returnType*/
					nil, /*fullSignature*/
					factory.NewBlock(
						factory.NewNodeList(
							[]*ast.Node{},
						),
						false, /*multiLine*/
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "export default (function () { });")
}

func TestParenthesizeExpressionDefault3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewExportAssignment(
				nil,   /*modifiers*/
				false, /*isExportEquals*/
				nil,   /*typeNode*/
				// will be parenthesized on emit:
				factory.NewBinaryExpression(
					nil, /*modifiers*/
					factory.NewIdentifier("a"),
					nil, /*typeNode*/
					factory.NewToken(ast.KindCommaToken),
					factory.NewIdentifier("b"),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "export default (a, b);")
}

func TestParenthesizeArrayType(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewArrayTypeNode(
					// will be parenthesized on emit:
					factory.NewUnionTypeNode(
						factory.NewNodeList(
							[]*ast.Node{
								factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
								factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
							},
						),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = (a | b)[];")
}

func TestParenthesizeOptionalType(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewTupleTypeNode(
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewOptionalTypeNode(
								// will be parenthesized on emit:
								factory.NewUnionTypeNode(
									factory.NewNodeList(
										[]*ast.Node{
											factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
											factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
										},
									),
								),
							),
						},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = [\n    (a | b)?\n];")
}

func TestParenthesizeUnionType1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewUnionTypeNode(
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
							// will be parenthesized on emit:
							factory.NewFunctionTypeNode(
								nil, /*typeParameters*/
								factory.NewNodeList(
									[]*ast.Node{},
								),
								factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
							),
						},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = a | (() => b);")
}

func TestParenthesizeUnionType2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewUnionTypeNode(
					factory.NewNodeList(
						[]*ast.Node{
							// will be parenthesized on emit:
							factory.NewInferTypeNode(
								factory.NewTypeParameterDeclaration(
									nil,
									factory.NewIdentifier("a"),
									factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
									nil, /*expression*/
									nil, /*defaultType*/
								),
							),
							factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
						},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = (infer a extends b) | c;")
}

func TestParenthesizeIntersectionType(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewIntersectionTypeNode(
					factory.NewNodeList(
						[]*ast.Node{
							factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
							// will be parenthesized on emit:
							factory.NewUnionTypeNode(
								factory.NewNodeList(
									[]*ast.Node{
										factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
										factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
									},
								),
							),
						},
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = a & (b | c);")
}

func TestParenthesizeReadonlyTypeOperator1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewTypeOperatorNode(
					ast.KindReadonlyKeyword,
					// will be parenthesized on emit:
					factory.NewUnionTypeNode(
						factory.NewNodeList(
							[]*ast.Node{
								factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
								factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
							},
						),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = readonly (a | b);")
}

func TestParenthesizeReadonlyTypeOperator2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewTypeOperatorNode(
					ast.KindReadonlyKeyword,
					// will be parenthesized on emit:
					factory.NewTypeOperatorNode(
						ast.KindKeyOfKeyword,
						factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = readonly (keyof a);")
}

func TestParenthesizeKeyofTypeOperator(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewTypeOperatorNode(
					ast.KindKeyOfKeyword,
					// will be parenthesized on emit:
					factory.NewUnionTypeNode(
						factory.NewNodeList(
							[]*ast.Node{
								factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
								factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
							},
						),
					),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = keyof (a | b);")
}

func TestParenthesizeIndexedAccessType(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewIndexedAccessTypeNode(
					// will be parenthesized on emit:
					factory.NewUnionTypeNode(
						factory.NewNodeList(
							[]*ast.Node{
								factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
								factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
							},
						),
					),
					factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = (a | b)[c];")
}

func TestParenthesizeConditionalType1(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewConditionalTypeNode(
					// will be parenthesized on emit:
					factory.NewFunctionTypeNode(
						nil, /*typeParameters*/
						factory.NewNodeList(
							[]*ast.Node{},
						),
						factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
					),
					factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
					factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
					factory.NewTypeReferenceNode(factory.NewIdentifier("d"), nil /*typeArguments*/),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = (() => a) extends b ? c : d;")
}

func TestParenthesizeConditionalType2(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewConditionalTypeNode(
					factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
					// will be parenthesized on emit:
					factory.NewConditionalTypeNode(
						factory.NewTypeReferenceNode(factory.NewIdentifier("b"), nil /*typeArguments*/),
						factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
						factory.NewTypeReferenceNode(factory.NewIdentifier("d"), nil /*typeArguments*/),
						factory.NewTypeReferenceNode(factory.NewIdentifier("e"), nil /*typeArguments*/),
					),
					factory.NewTypeReferenceNode(factory.NewIdentifier("f"), nil /*typeArguments*/),
					factory.NewTypeReferenceNode(factory.NewIdentifier("g"), nil /*typeArguments*/),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = a extends (b extends c ? d : e) ? f : g;")
}

func TestParenthesizeConditionalType3(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
		[]*ast.Node{
			factory.NewTypeAliasDeclaration(
				nil,                        /*modifiers*/
				factory.NewIdentifier("_"), /*name*/
				nil,                        /*typeParameters*/
				factory.NewConditionalTypeNode(
					factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
					factory.NewFunctionTypeNode(
						nil, /*typeParameters*/
						factory.NewNodeList(
							[]*ast.Node{},
						),
						// will be parenthesized on emit:
						factory.NewInferTypeNode(
							factory.NewTypeParameterDeclaration(
								nil,
								factory.NewIdentifier("b"),
								factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
								nil, /*expression*/
								nil, /*defaultType*/
							),
						),
					),
					factory.NewTypeReferenceNode(factory.NewIdentifier("d"), nil /*typeArguments*/),
					factory.NewTypeReferenceNode(factory.NewIdentifier("e"), nil /*typeArguments*/),
				),
			),
		},
	), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = a extends () => (infer b extends c) ? d : e;")
}

func TestParenthesizeConditionalType4(t *testing.T) {
	t.Parallel()

	var factory ast.NodeFactory
	file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList([]*ast.Node{
		factory.NewTypeAliasDeclaration(
			nil,                        /*modifiers*/
			factory.NewIdentifier("_"), /*name*/
			nil,                        /*typeParameters*/
			factory.NewConditionalTypeNode(
				factory.NewTypeReferenceNode(factory.NewIdentifier("a"), nil /*typeArguments*/),
				factory.NewFunctionTypeNode(
					nil, /*typeParameters*/
					factory.NewNodeList(
						[]*ast.Node{},
					),
					// will be parenthesized on emit:
					factory.NewUnionTypeNode(
						factory.NewNodeList(
							[]*ast.Node{
								factory.NewInferTypeNode(
									factory.NewTypeParameterDeclaration(
										nil,
										factory.NewIdentifier("b"),
										factory.NewTypeReferenceNode(factory.NewIdentifier("c"), nil /*typeArguments*/),
										nil, /*expression*/
										nil, /*defaultType*/
									),
								),
								factory.NewTypeReferenceNode(factory.NewIdentifier("d"), nil /*typeArguments*/),
							},
						),
					),
				),
				factory.NewTypeReferenceNode(factory.NewIdentifier("e"), nil /*typeArguments*/),
				factory.NewTypeReferenceNode(factory.NewIdentifier("f"), nil /*typeArguments*/),
			),
		),
	}), factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, nil, file.AsSourceFile(), "type _ = a extends () => (infer b extends c) | d ? e : f;")
}

func TestNameGeneration(t *testing.T) {
	t.Parallel()
	ec := printer.NewEmitContext()
	file := ec.Factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", ec.Factory.NewNodeList([]*ast.Node{
		ec.Factory.NewVariableStatement(nil, ec.Factory.NewVariableDeclarationList(
			ec.Factory.NewNodeList([]*ast.Node{
				ec.Factory.NewVariableDeclaration(ec.Factory.NewTempVariable(), nil, nil, nil),
			}),
			ast.NodeFlagsNone,
		)),
		ec.Factory.NewFunctionDeclaration(
			nil,
			nil,
			ec.Factory.NewIdentifier("f"),
			nil,
			ec.Factory.NewNodeList([]*ast.Node{}),
			nil,
			nil,
			ec.Factory.NewBlock(ec.Factory.NewNodeList([]*ast.Node{
				ec.Factory.NewVariableStatement(nil, ec.Factory.NewVariableDeclarationList(
					ec.Factory.NewNodeList([]*ast.Node{
						ec.Factory.NewVariableDeclaration(ec.Factory.NewTempVariable(), nil, nil, nil),
					}),
					ast.NodeFlagsNone,
				)),
			}), true),
		),
	}), ec.Factory.NewToken(ast.KindEndOfFile))

	parsetestutil.MarkSyntheticRecursive(file)
	emittestutil.CheckEmit(t, ec, file.AsSourceFile(), "var _a;\nfunction f() {\n    var _a;\n}")
}

func TestNoTrailingCommaAfterTransform(t *testing.T) {
	t.Parallel()

	file := parsetestutil.ParseTypeScript("[a!]", false /*jsx*/)
	emitContext := printer.NewEmitContext()

	var visitor *ast.NodeVisitor
	visitor = emitContext.NewNodeVisitor(func(node *ast.Node) *ast.Node {
		switch node.Kind {
		case ast.KindNonNullExpression:
			node = node.Expression()
		default:
			node = node.VisitEachChild(visitor)
		}
		return node
	})
	file = visitor.VisitSourceFile(file)

	emittestutil.CheckEmit(t, emitContext, file.AsSourceFile(), "[a];")
}

func TestTrailingCommaAfterTransform(t *testing.T) {
	t.Parallel()

	file := parsetestutil.ParseTypeScript("[a!,]", false /*jsx*/)
	emitContext := printer.NewEmitContext()

	var visitor *ast.NodeVisitor
	visitor = emitContext.NewNodeVisitor(func(node *ast.Node) *ast.Node {
		switch node.Kind {
		case ast.KindNonNullExpression:
			node = node.Expression()
		default:
			node = node.VisitEachChild(visitor)
		}
		return node
	})
	file = visitor.VisitSourceFile(file)

	emittestutil.CheckEmit(t, emitContext, file.AsSourceFile(), "[a,];")
}

func TestPartiallyEmittedExpression(t *testing.T) {
	t.Parallel()

	compilerOptions := &core.CompilerOptions{}

	file := parsetestutil.ParseTypeScript(`return ((container.parent
    .left as PropertyAccessExpression)
    .expression as PropertyAccessExpression)
    .expression;`, false /*jsx*/)

	emitContext := printer.NewEmitContext()
	file = tstransforms.NewTypeEraserTransformer(&transformers.TransformOptions{CompilerOptions: compilerOptions, Context: emitContext}).TransformSourceFile(file)
	emittestutil.CheckEmit(t, emitContext, file.AsSourceFile(), `return container.parent
    .left
    .expression
    .expression;`)
}

func TestSyntheticLeadingCommentsIntroducingNewLine(t *testing.T) {
	t.Parallel()

	type testCase struct {
		name    string
		comment printer.SynthesizedComment
		operand string
	}
	tests := []testCase{
		{
			name:    "inline",
			comment: printer.SynthesizedComment{Kind: ast.KindMultiLineCommentTrivia, Text: " comment "},
			operand: "/* comment */ x",
		},
		{
			name:    "leading newline",
			comment: printer.SynthesizedComment{Kind: ast.KindMultiLineCommentTrivia, Text: " comment ", HasLeadingNewLine: true},
			operand: "(\n/* comment */ x)",
		},
		{
			name:    "trailing newline",
			comment: printer.SynthesizedComment{Kind: ast.KindMultiLineCommentTrivia, Text: " comment ", HasTrailingNewLine: true},
			operand: "(/* comment */\nx)",
		},
		{
			name:    "single line",
			comment: printer.SynthesizedComment{Kind: ast.KindSingleLineCommentTrivia, Text: " comment"},
			operand: "(\n// comment\nx)",
		},
	}
	for _, lineBreak := range []struct {
		name string
		text string
	}{
		{name: "LF", text: "\n"},
		{name: "CR", text: "\r"},
		{name: "CRLF", text: "\r\n"},
		{name: "LS", text: "\u2028"},
		{name: "PS", text: "\u2029"},
	} {
		tests = append(tests, testCase{
			name:    lineBreak.name,
			comment: printer.SynthesizedComment{Kind: ast.KindMultiLineCommentTrivia, Text: " first" + lineBreak.text + "second "},
			operand: "(/* first\nsecond */ x)",
		})
	}

	for _, keyword := range []string{"return", "throw"} {
		for _, test := range tests {
			t.Run(keyword+"/"+test.name, func(t *testing.T) {
				t.Parallel()
				emitContext := printer.NewEmitContext()
				operand := emitContext.Factory.NewIdentifier("x")
				emitContext.SetSyntheticLeadingComments(operand, []printer.SynthesizedComment{test.comment})
				var statement *ast.Node
				if keyword == "throw" {
					statement = emitContext.Factory.NewThrowStatement(operand)
				} else {
					statement = emitContext.Factory.NewReturnStatement(operand)
				}
				p := printer.NewPrinter(printer.PrinterOptions{NewLine: core.NewLineKindLF}, printer.PrintHandlers{}, emitContext)
				if got, want := p.Emit(statement, nil), keyword+" "+test.operand+";"; got != want {
					t.Fatalf("Emit() = %q, want %q", got, want)
				}
			})
		}
	}
}

func TestParenthesizeBinaryExpressionMixingNullishCoalescing(t *testing.T) {
	t.Parallel()

	tests := []struct {
		title   string
		innerOp ast.Kind
		outerOp ast.Kind
		side    string
		output  string
	}{
		// inner ?? on left side of || or &&
		{title: "BarBarWithLeftQuestionQuestion", innerOp: ast.KindQuestionQuestionToken, outerOp: ast.KindBarBarToken, side: "left", output: "(a ?? b) || c;"},
		{title: "AmpersandAmpersandWithLeftQuestionQuestion", innerOp: ast.KindQuestionQuestionToken, outerOp: ast.KindAmpersandAmpersandToken, side: "left", output: "(a ?? b) && c;"},
		// inner ?? on right side of || or &&
		{title: "BarBarWithRightQuestionQuestion", innerOp: ast.KindQuestionQuestionToken, outerOp: ast.KindBarBarToken, side: "right", output: "a || (b ?? c);"},
		{title: "AmpersandAmpersandWithRightQuestionQuestion", innerOp: ast.KindQuestionQuestionToken, outerOp: ast.KindAmpersandAmpersandToken, side: "right", output: "a && (b ?? c);"},
		// inner || or && on left side of ??
		{title: "QuestionQuestionWithLeftBarBar", innerOp: ast.KindBarBarToken, outerOp: ast.KindQuestionQuestionToken, side: "left", output: "(a || b) ?? c;"},
		{title: "QuestionQuestionWithLeftAmpersandAmpersand", innerOp: ast.KindAmpersandAmpersandToken, outerOp: ast.KindQuestionQuestionToken, side: "left", output: "(a && b) ?? c;"},
		// inner || or && on right side of ??
		{title: "QuestionQuestionWithRightBarBar", innerOp: ast.KindBarBarToken, outerOp: ast.KindQuestionQuestionToken, side: "right", output: "a ?? (b || c);"},
		{title: "QuestionQuestionWithRightAmpersandAmpersand", innerOp: ast.KindAmpersandAmpersandToken, outerOp: ast.KindQuestionQuestionToken, side: "right", output: "a ?? (b && c);"},
	}

	for _, tt := range tests {
		t.Run(tt.title, func(t *testing.T) {
			t.Parallel()
			var factory ast.NodeFactory
			innerExpr := factory.NewBinaryExpression(
				nil, /*modifiers*/
				factory.NewIdentifier("a"),
				nil, /*typeNode*/
				factory.NewToken(tt.innerOp),
				factory.NewIdentifier("b"),
			)
			var outerExpr *ast.Node
			if tt.side == "left" {
				outerExpr = factory.NewBinaryExpression(
					nil,       /*modifiers*/
					innerExpr, /*left: (a innerOp b)*/
					nil,       /*typeNode*/
					factory.NewToken(tt.outerOp),
					factory.NewIdentifier("c"),
				)
			} else {
				outerExpr = factory.NewBinaryExpression(
					nil, /*modifiers*/
					factory.NewIdentifier("a"),
					nil, /*typeNode*/
					factory.NewToken(tt.outerOp),
					innerExpr, /*right: (b innerOp c)*/
				)
				// adjust identifiers for right side
				innerExpr.AsBinaryExpression().Left = factory.NewIdentifier("b")
				innerExpr.AsBinaryExpression().Right = factory.NewIdentifier("c")
			}
			file := factory.NewSourceFile(ast.SourceFileParseOptions{FileName: "/file.ts", PathKey: "/file.ts"}, "", factory.NewNodeList(
				[]*ast.Node{
					factory.NewExpressionStatement(outerExpr),
				},
			), factory.NewToken(ast.KindEndOfFile))

			parsetestutil.MarkSyntheticRecursive(file)
			emittestutil.CheckEmit(t, nil, file.AsSourceFile(), tt.output)
		})
	}
}

func TestOmitTrailingSemicolon(t *testing.T) {
	t.Parallel()

	factory := ast.NewNodeFactory(ast.NodeFactoryHooks{})
	methodSignature := factory.NewMethodSignatureDeclaration(
		nil, /*modifiers*/
		factory.NewIdentifier("m"),
		nil, /*postfixToken*/
		nil, /*typeParameters*/
		factory.NewNodeList(nil),
		factory.NewKeywordTypeNode(ast.KindVoidKeyword),
	)
	file := parsetestutil.ParseTypeScript("interface I {}", false)

	defaultPrinter := printer.NewPrinter(printer.PrinterOptions{NewLine: core.NewLineKindLF}, printer.PrintHandlers{}, nil)
	if got := defaultPrinter.Emit(methodSignature, file); got != "m(): void;" {
		t.Fatalf("default Emit() = %q, want %q", got, "m(): void;")
	}

	omitPrinter := printer.NewPrinter(printer.PrinterOptions{NewLine: core.NewLineKindLF, OmitTrailingSemicolon: true}, printer.PrintHandlers{}, nil)
	if got := omitPrinter.Emit(methodSignature, file); got != "m(): void" {
		t.Fatalf("omit Emit() = %q, want %q", got, "m(): void")
	}

	forFile := parsetestutil.ParseTypeScript("for (;;) {}", false)
	got := strings.TrimSuffix(omitPrinter.EmitSourceFile(forFile), "\n")
	if got != "for (;;) { }" {
		t.Fatalf("omit EmitSourceFile(for) = %q, want %q", got, "for (;;) { }")
	}
}
