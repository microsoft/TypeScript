package ls

import (
	"context"
	"slices"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/astnav"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/spanmap"
)

const maxSelectionRangeDepth = 1000

type selectionRangeBuilder struct {
	ranges      []lsproto.Range
	oldestIndex int
}

func newSelectionRangeBuilder(capacity int) *selectionRangeBuilder {
	return &selectionRangeBuilder{
		ranges: make([]lsproto.Range, 0, capacity),
	}
}

func (b *selectionRangeBuilder) push(selectionRange lsproto.Range) {
	if len(b.ranges) < cap(b.ranges) {
		b.ranges = append(b.ranges, selectionRange)
		return
	}

	b.ranges[b.oldestIndex] = selectionRange
	b.oldestIndex = (b.oldestIndex + 1) % len(b.ranges)
}

func (b *selectionRangeBuilder) build(result *lsproto.SelectionRange) *lsproto.SelectionRange {
	for i := range b.ranges {
		index := (b.oldestIndex + i) % len(b.ranges)
		result = &lsproto.SelectionRange{
			Range:  b.ranges[index],
			Parent: result,
		}
	}
	return result
}

func (l *LanguageService) ProvideSelectionRanges(ctx context.Context, params *lsproto.SelectionRangeParams) (lsproto.SelectionRangeResponse, error) {
	_, sourceFile := l.getProgramAndFile(params.TextDocument.Uri)
	if sourceFile == nil {
		return lsproto.SelectionRangesOrNull{}, nil
	}

	results := make([]*lsproto.SelectionRange, 0, len(params.Positions))
	for _, position := range params.Positions {
		positions := l.converters.FromLSPPositionForSourceFile(sourceFile, position, spanmap.FeatureSelectionRanges)
		if len(positions) != 1 || !positions[0].Fidelity.IsSingleSegment() {
			return lsproto.SelectionRangesOrNull{}, nil
		}
		selectionRange := getSmartSelectionRange(l, positions[0].Script, int(positions[0].Position))
		if selectionRange != nil {
			results = append(results, selectionRange)
		}
	}

	return lsproto.SelectionRangesOrNull{SelectionRanges: &results}, nil
}

func getSelectionChildren(factory *ast.NodeFactory, node *ast.Node, sourceFile *ast.SourceFile) []*ast.Node {
	if !ast.IsMappedTypeNode(node) {
		return getChildrenFromNonJSDocNode(node, sourceFile)
	}

	children := getChildrenFromNonJSDocNode(node, sourceFile)
	if len(children) < 2 {
		return children
	}

	openBraceToken := children[0]
	closeBraceToken := children[len(children)-1]
	if openBraceToken.Kind != ast.KindOpenBraceToken || closeBraceToken.Kind != ast.KindCloseBraceToken {
		return children
	}

	mappedType := node.AsMappedTypeNode()
	children = children[1 : len(children)-1]

	// Group `-/+readonly` and `-/+?`.
	groupedWithPlusMinusTokens := groupChildren(factory, children, func(child *ast.Node) bool {
		return child == mappedType.ReadonlyToken ||
			child.Kind == ast.KindReadonlyKeyword ||
			child == mappedType.QuestionToken ||
			child.Kind == ast.KindQuestionToken
	})

	// Group the type parameter with its surrounding brackets.
	groupedWithBrackets := groupChildren(factory, groupedWithPlusMinusTokens, func(child *ast.Node) bool {
		return child.Kind == ast.KindOpenBracketToken ||
			child.Kind == ast.KindTypeParameter ||
			child.Kind == ast.KindCloseBracketToken
	})

	// Go exposes the trailing semicolon directly, so keep it in the right-hand
	// group to produce the same effective selection tree as Strada.
	return []*ast.Node{
		openBraceToken,
		createSyntaxList(factory, splitChildren(factory, groupedWithBrackets, func(child *ast.Node) bool {
			return child.Kind == ast.KindColonToken
		}, false)),
		closeBraceToken,
	}
}

func groupChildren(factory *ast.NodeFactory, children []*ast.Node, groupOn func(*ast.Node) bool) []*ast.Node {
	var result []*ast.Node
	var group []*ast.Node
	for _, child := range children {
		if groupOn(child) {
			group = append(group, child)
		} else {
			if len(group) > 0 {
				result = append(result, createSyntaxList(factory, group))
				group = nil
			}
			result = append(result, child)
		}
	}
	if len(group) > 0 {
		result = append(result, createSyntaxList(factory, group))
	}
	return result
}

func splitChildren(
	factory *ast.NodeFactory,
	children []*ast.Node,
	pivotOn func(*ast.Node) bool,
	separateTrailingSemicolon bool,
) []*ast.Node {
	if len(children) < 2 {
		return children
	}

	splitTokenIndex := -1
	for i, child := range children {
		if pivotOn(child) {
			splitTokenIndex = i
			break
		}
	}
	if splitTokenIndex == -1 {
		return children
	}

	leftChildren := children[:splitTokenIndex]
	splitToken := children[splitTokenIndex]
	lastToken := children[len(children)-1]
	separateLastToken := separateTrailingSemicolon && lastToken.Kind == ast.KindSemicolonToken
	rightEnd := len(children)
	if separateLastToken {
		rightEnd--
	}
	rightChildren := children[splitTokenIndex+1 : rightEnd]

	result := make([]*ast.Node, 0, 4)
	if len(leftChildren) > 0 {
		result = append(result, createSyntaxList(factory, leftChildren))
	}
	result = append(result, splitToken)
	if len(rightChildren) > 0 {
		result = append(result, createSyntaxList(factory, rightChildren))
	}
	if separateLastToken {
		result = append(result, lastToken)
	}
	return result
}

func createSyntaxList(factory *ast.NodeFactory, children []*ast.Node) *ast.Node {
	list := factory.NewSyntaxList(children)
	list.Loc = core.NewTextRange(children[0].Pos(), children[len(children)-1].End())
	return list
}

func isListOpener(node *ast.Node) bool {
	return node.Kind == ast.KindOpenBraceToken ||
		node.Kind == ast.KindOpenBracketToken ||
		node.Kind == ast.KindOpenParenToken ||
		node.Kind == ast.KindJsxOpeningElement
}

func isListCloser(node *ast.Node) bool {
	return node.Kind == ast.KindCloseBraceToken ||
		node.Kind == ast.KindCloseBracketToken ||
		node.Kind == ast.KindCloseParenToken ||
		node.Kind == ast.KindJsxClosingElement
}

func getSmartSelectionRange(l *LanguageService, sourceFile *ast.SourceFile, pos int) *lsproto.SelectionRange {
	factory := &ast.NodeFactory{}
	// Traversal discovers ranges from broadest to most specific, so retain the newest ranges nearest to the cursor
	ranges := newSelectionRangeBuilder(maxSelectionRangeDepth - 1)
	var root *lsproto.SelectionRange
	var lastRange lsproto.Range
	if sourceFile.ContentMapper() == "" {
		fullRange, _ := l.converters.ToLSPRange(sourceFile, core.NewTextRange(sourceFile.Pos(), sourceFile.End()))
		root = &lsproto.SelectionRange{Range: fullRange}
		lastRange = fullRange
	}

	nodeContainsPosition := func(node *ast.Node) bool {
		if node == nil {
			return false
		}
		start := scanner.GetTokenPosOfNode(node, sourceFile, true /*includeJSDoc*/)
		end := node.End()
		return start <= pos && pos < end
	}

	positionShouldSnapToNode := func(node *ast.Node) bool {
		if pos < node.End() {
			return true
		}
		if node.End() == pos {
			touchingPropertyName := astnav.GetTouchingPropertyName(sourceFile, pos)
			return touchingPropertyName != nil && touchingPropertyName.Pos() < node.End()
		}
		return false
	}

	pushSelectionRange := func(start, end int) {
		if start == end {
			return
		}

		if !(start <= pos && pos <= end) {
			return
		}

		lspRange, fidelity := l.converters.ToLSPRangeForFeature(sourceFile, core.NewTextRange(start, end), spanmap.FeatureSelectionRanges)
		if fidelity.IsNone() {
			return
		}

		if lastRange == lspRange {
			return
		}
		lastRange = lspRange

		ranges.push(lspRange)
	}

	pushSelectionCommentRange := func(start, end int) {
		pushSelectionRange(start, end)

		commentPos := start
		text := sourceFile.Text()
		for commentPos < end && commentPos < len(text) && text[commentPos] == '/' {
			commentPos++
		}
		pushSelectionRange(commentPos, end)
	}

	positionsAreOnSameLine := func(pos1, pos2 int) bool {
		if pos1 == pos2 {
			return true
		}
		lineStarts := sourceFile.ECMALineMap()
		return scanner.ComputeLineOfPosition(lineStarts, pos1) == scanner.ComputeLineOfPosition(lineStarts, pos2)
	}

	shouldSkipNode := func(node *ast.Node, parent *ast.Node) bool {
		if ast.IsBlock(node) {
			return true
		}

		if ast.IsTemplateSpan(node) || ast.IsTemplateHead(node) || ast.IsTemplateTail(node) {
			return true
		}

		if parent != nil && ast.IsVariableDeclarationList(node) && ast.IsVariableStatement(parent) {
			return true
		}

		// Skip lone variable declarations
		if parent != nil && ast.IsVariableDeclaration(node) && ast.IsVariableDeclarationList(parent) {
			decl := parent.AsVariableDeclarationList()
			if decl != nil && len(decl.Declarations.Nodes) == 1 {
				return true
			}
		}

		if ast.IsJSDocTypeExpression(node) || ast.IsJSDocSignature(node) || ast.IsJSDocTypeLiteral(node) {
			return true
		}

		return false
	}

	var current *ast.Node
	for current = sourceFile.AsNode(); current != nil; {
		var next *ast.Node
		parent := current

		visit := func(node *ast.Node) *ast.Node {
			if node != nil && next == nil {
				var foundComment *ast.CommentRange
				for comment := range scanner.GetTrailingCommentRanges(factory, sourceFile.Text(), node.End()) {
					foundComment = &comment
					break
				}
				if foundComment != nil && foundComment.Kind == ast.KindSingleLineCommentTrivia {
					pushSelectionCommentRange(foundComment.Pos(), foundComment.End())
				}

				if nodeContainsPosition(node) {
					// Add range for multi-line function bodies before skipping the block
					if ast.IsBlock(node) && ast.IsFunctionLikeDeclaration(parent) {
						if !positionsAreOnSameLine(astnav.GetStartOfNode(node, sourceFile, false), node.End()) {
							start := astnav.GetStartOfNode(node, sourceFile, false)
							end := node.End()
							pushSelectionRange(start, end)
						}
					}

					// Synthesize a stop for '${ ... }' since '${' and '}' actually belong to siblings.
					if ast.IsTemplateSpan(parent) {
						templateSpan := parent.AsTemplateSpan()
						if templateSpan.Literal != nil {
							// Start from just before the '${' and end after the '}'
							// The '${' is 2 characters before the expression start
							spanStart := node.Pos() - 2
							// The '}' is the first character of the template literal (middle or tail)
							spanEnd := astnav.GetStartOfNode(templateSpan.Literal, sourceFile, false) + 1
							// Validate the positions are reasonable
							text := sourceFile.Text()
							if spanStart >= 0 && spanEnd <= len(text) && spanStart < spanEnd {
								pushSelectionRange(spanStart, spanEnd)
							}
						}
					}

					if !shouldSkipNode(node, parent) {
						start := astnav.GetStartOfNode(node, sourceFile, false)
						end := node.End()
						pushSelectionRange(start, end)

						if ast.IsMappedTypeNode(node) {
							for selectionParent := node; ; {
								var selectionChild *ast.Node
								children := getSelectionChildren(factory, selectionParent, sourceFile)
								for i, child := range children {
									childStart := scanner.GetTokenPosOfNode(child, sourceFile, true /*includeJSDoc*/)
									if childStart > pos {
										break
									}
									if positionShouldSnapToNode(child) {
										rangeStart, rangeEnd := childStart, child.End()
										if ast.IsSyntaxList(child) && i > 0 && i+1 < len(children) && isListOpener(children[i-1]) && isListCloser(children[i+1]) {
											openerStart := astnav.GetStartOfNode(children[i-1], sourceFile, false)
											closerStart := astnav.GetStartOfNode(children[i+1], sourceFile, false)
											if !positionsAreOnSameLine(openerStart, closerStart) {
												rangeStart, rangeEnd = children[i-1].End(), closerStart
											}
										}
										pushSelectionRange(rangeStart, rangeEnd)
										selectionChild = child
										break
									}
								}
								if selectionChild == nil || !ast.IsSyntaxList(selectionChild) {
									break
								}
								selectionParent = selectionChild
							}
						}

						// String literals should have a stop both inside and outside their quotes.
						if ast.IsStringLiteral(node) || node.Kind == ast.KindTemplateExpression || node.Kind == ast.KindNoSubstitutionTemplateLiteral {
							// Only add inner content range if there's actually content (handles unterminated literals)
							if start+1 < end-1 {
								pushSelectionRange(start+1, end-1)
							}
						}
					}

					next = node
				}
			}
			return node
		}

		visitNodes := func(nodes *ast.NodeList, v *ast.NodeVisitor) *ast.NodeList {
			if nodes != nil && len(nodes.Nodes) > 0 {
				shouldSkipList := parent != nil && (ast.IsVariableDeclarationList(parent) || ast.IsTemplateExpression(parent))

				if !shouldSkipList {
					start := astnav.GetStartOfNode(nodes.Nodes[0], sourceFile, false)
					end := nodes.Nodes[len(nodes.Nodes)-1].End()

					if start <= pos && pos < end {
						// Blocks with braces, brackets, parens, or JSX tags on separate lines should be
						// selected from open to close, including whitespace but not including the braces/etc. themselves.
						if !ast.IsSourceFile(parent) && !ast.IsJSDocNode(parent) && parent.Flags&ast.NodeFlagsReparsed == 0 {
							children := getChildrenFromNonJSDocNode(parent, sourceFile)
							first := slices.Index(children, nodes.Nodes[0])
							next := slices.IndexFunc(children, func(child *ast.Node) bool { return child.Pos() >= nodes.End() })
							if first > 0 && next >= 0 {
								prevNode, nextNode := children[first-1], children[next]
								if isListOpener(prevNode) && isListCloser(nextNode) &&
									!positionsAreOnSameLine(astnav.GetStartOfNode(prevNode, sourceFile, false), astnav.GetStartOfNode(nextNode, sourceFile, false)) {
									start = prevNode.End()
									end = astnav.GetStartOfNode(nextNode, sourceFile, false)
								}
							}
						}
						pushSelectionRange(start, end)
					}
				}
			}
			return v.VisitNodes(nodes)
		}

		// Visit JSDoc nodes first if they exist
		for _, jsdoc := range current.JSDoc(sourceFile) {
			visit(jsdoc)
		}

		tempVisitor := ast.NewNodeVisitor(visit, nil, ast.NodeVisitorHooks{
			VisitNodes: visitNodes,
		})

		current.VisitEachChild(tempVisitor)
		current = next
	}
	return ranges.build(root)
}
