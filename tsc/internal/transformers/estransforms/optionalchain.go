package estransforms

import (
	"slices"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/debug"
	"github.com/microsoft/TypeScript/tsc/internal/printer"
	"github.com/microsoft/TypeScript/tsc/internal/transformers"
)

type optionalChainTransformer struct {
	transformers.Transformer
	lowering optionalChainLowering
}

func (ch *optionalChainTransformer) visit(node *ast.Node) *ast.Node {
	if node.SubtreeFacts()&ast.SubtreeContainsOptionalChaining == 0 {
		return node
	}
	switch node.Kind {
	case ast.KindCallExpression:
		return ch.visitCallExpression(node.AsCallExpression())
	case ast.KindPropertyAccessExpression,
		ast.KindElementAccessExpression:
		if node.Flags&ast.NodeFlagsOptionalChain != 0 {
			return ch.lowering.visitOptionalExpression(node, false, false)
		}
		return ch.Visitor().VisitEachChild(node)
	case ast.KindDeleteExpression:
		return ch.visitDeleteExpression(node.AsDeleteExpression())
	default:
		return ch.Visitor().VisitEachChild(node)
	}
}

func (ch *optionalChainTransformer) visitCallExpression(node *ast.CallExpression) *ast.Node {
	if node.Flags&ast.NodeFlagsOptionalChain != 0 {
		// If `node` is an optional chain, then it is the outermost chain of an optional expression.
		return ch.lowering.visitOptionalExpression(node.AsNode(), false, false)
	}
	if ast.IsParenthesizedExpression(node.Expression) && ast.SkipParentheses(node.Expression).Flags&ast.NodeFlagsOptionalChain != 0 {
		// capture thisArg for calls of parenthesized optional chains like `(foo?.bar)()`
		return ch.lowering.visitCallOfOptionalChain(node)
	}
	return ch.Visitor().VisitEachChild(node.AsNode())
}

func (ch *optionalChainTransformer) visitDeleteExpression(node *ast.DeleteExpression) *ast.Node {
	if ast.SkipParentheses(node.Expression).Flags&ast.NodeFlagsOptionalChain != 0 {
		return ch.lowering.visitNonOptionalExpression(node.Expression, false, true)
	}
	return ch.Visitor().VisitEachChild(node.AsNode())
}

func newOptionalChainTransformer(opts *transformers.TransformOptions) *transformers.Transformer {
	tx := &optionalChainTransformer{}
	tx.lowering = optionalChainLowering{tx: &tx.Transformer}
	return tx.NewTransformer(tx.visit, opts.Context)
}

// privateNameAccessTransformer transforms accesses of private names into helper calls.
type privateNameAccessTransformer interface {
	// accessPrivateIdentifier returns the private name that `name` accesses, or nil if it is not transformed.
	accessPrivateIdentifier(name *ast.Node) *privateIdentifierInfo
	createPrivateIdentifierAccessHelper(info *privateIdentifierInfo, receiver *ast.Expression) *ast.Expression
}

// optionalChainLowering lowers optional chains into conditional expressions, e.g. `a?.b` into
// `a === null || a === void 0 ? void 0 : a.b`. It is used by the ES2020 transform to lower every optional
// chain, and by the class fields transform to lower optional chains containing private names that are
// transformed into helper calls, as such a helper call cannot be short-circuited by a `?.` token.
type optionalChainLowering struct {
	tx *transformers.Transformer
	// privateNames transforms accesses of private names in lowered optional chains, if any.
	privateNames privateNameAccessTransformer
}

// getTransformedPrivateName returns the transformed private name accessed by `node`, if any.
func (oc *optionalChainLowering) getTransformedPrivateName(node *ast.Node) *privateIdentifierInfo {
	if oc.privateNames != nil && ast.IsPropertyAccessExpression(node) && ast.IsPrivateIdentifier(node.Name()) {
		return oc.privateNames.accessPrivateIdentifier(node.Name())
	}
	return nil
}

// captureThisArg captures `expression` in a temporary variable when it cannot safely be reused as the
// `this` argument of a later call. In class fields lowering, even an identifier can change during
// property-key or getter evaluation.
func (oc *optionalChainLowering) captureThisArg(expression *ast.Expression) (*ast.Expression, *ast.Expression) {
	if transformers.IsSimpleCopiableExpression(expression) && (oc.privateNames == nil || !ast.IsIdentifier(expression) || oc.tx.EmitContext().HasAutoGenerateInfo(expression)) {
		return expression, expression
	}
	thisArg := oc.tx.Factory().NewTempVariable()
	oc.tx.EmitContext().AddVariableDeclaration(thisArg)
	return oc.tx.Factory().NewAssignmentExpression(thisArg, expression), thisArg
}

func (oc *optionalChainLowering) cloneThisArg(thisArg *ast.Expression) *ast.Expression {
	if oc.tx.EmitContext().HasAutoGenerateInfo(thisArg) {
		return thisArg
	}
	clone := thisArg.Clone(oc.tx.Factory())
	oc.tx.EmitContext().AddEmitFlags(clone, printer.EFNoComments)
	return clone
}

// Get Function.prototype.call without using a potentially shadowed global identifier.
func (oc *optionalChainLowering) functionPrototypeCall() *ast.Expression {
	factory := oc.tx.Factory()
	emptyFunction := factory.NewArrowFunction(
		nil, /*modifiers*/
		nil, /*typeParameters*/
		factory.NewNodeList(nil),
		nil, /*returnType*/
		nil, /*fullSignature*/
		factory.NewToken(ast.KindEqualsGreaterThanToken),
		factory.NewBlock(factory.NewNodeList(nil), false),
	)
	return factory.NewPropertyAccessExpression(emptyFunction, nil, factory.NewIdentifier("call"), ast.NodeFlagsNone)
}

// Bind the intrinsic rather than the target: this captures the reference without looking up any
// properties on the target or checking its callability before the arguments or substitutions run.
func (oc *optionalChainLowering) bindCallTarget(target *ast.Expression, thisArg *ast.Expression) *ast.Expression {
	return oc.tx.Factory().NewFunctionBindCall(oc.functionPrototypeCall(), target, []*ast.Node{oc.cloneThisArg(thisArg)})
}

func (oc *optionalChainLowering) callWithReceiver(target *ast.Expression, thisArg *ast.Expression, args []*ast.Node) *ast.Expression {
	if oc.privateNames != nil {
		// Call the target itself, not its `call` property, and check callability only after evaluating args.
		return oc.tx.Factory().NewFunctionCallCall(oc.functionPrototypeCall(), target, append([]*ast.Node{thisArg}, args...))
	}
	return oc.tx.Factory().NewFunctionCallCall(target, thisArg, args)
}

func (oc *optionalChainLowering) createNullishConditional(left *ast.Expression, capturedLeft *ast.Expression, whenNull *ast.Expression, whenNotNull *ast.Expression) *ast.Expression {
	factory := oc.tx.Factory()
	return factory.NewConditionalExpression(
		createNotNullCondition(oc.tx.EmitContext(), left, capturedLeft, true /*invert*/),
		factory.NewToken(ast.KindQuestionToken),
		whenNull,
		factory.NewToken(ast.KindColonToken),
		whenNotNull,
	)
}

// visitPropertyName visits the name of a property access. Identifier names are not visited, to prevent them
// from being substituted, e.g. with class aliases.
func (oc *optionalChainLowering) visitPropertyName(name *ast.Node) *ast.Node {
	if ast.IsIdentifier(name) {
		return name
	}
	return oc.tx.Visitor().VisitNode(name)
}

// createMemberAccess creates a non-optional access of `receiver` for the property or element access `node`,
// where `info` is the transformed private name that `node` accesses, if any.
func (oc *optionalChainLowering) createMemberAccess(node *ast.Node, receiver *ast.Expression, info *privateIdentifierInfo) *ast.Expression {
	if info != nil {
		return oc.privateNames.createPrivateIdentifierAccessHelper(info, receiver)
	}
	if ast.IsElementAccessExpression(node) {
		return oc.tx.Factory().NewElementAccessExpression(receiver, nil /*questionDotToken*/, oc.tx.Visitor().VisitNode(node.AsElementAccessExpression().ArgumentExpression), ast.NodeFlagsNone)
	}
	return oc.tx.Factory().NewPropertyAccessExpression(receiver, nil /*questionDotToken*/, oc.visitPropertyName(node.Name()), ast.NodeFlagsNone)
}

// visitCallOfOptionalChain visits a call of an optional chain that is not a part of that chain, e.g. `(a?.b)()`,
// preserving the `this` argument of the call.
func (oc *optionalChainLowering) visitCallOfOptionalChain(node *ast.CallExpression) *ast.Node {
	expression := oc.visitNonOptionalExpression(node.Expression, true /*captureThisArg*/, false /*isDelete*/)
	args := oc.tx.Visitor().VisitNodes(node.Arguments)
	if !ast.IsSyntheticReferenceExpression(expression) {
		return oc.tx.Factory().UpdateCallExpression(node, expression, node.QuestionDotToken, nil /*typeArguments*/, args, node.Flags)
	}
	synth := expression.AsSyntheticReferenceExpression()
	var res *ast.Node
	if node.QuestionDotToken != nil {
		// Keep the optional call so any following links still short-circuit with it.
		factory := oc.tx.Factory()
		target := factory.NewTempVariable()
		oc.tx.EmitContext().AddVariableDeclaration(target)
		callee := oc.createNullishConditional(
			factory.NewAssignmentExpression(target, synth.Expression),
			target,
			factory.NewVoidZeroExpression(),
			oc.bindCallTarget(target, synth.ThisArg),
		)
		res = factory.UpdateCallExpression(node, callee, node.QuestionDotToken, nil /*typeArguments*/, args, node.Flags)
	} else {
		res = oc.callWithReceiver(synth.Expression, synth.ThisArg, args.Nodes)
	}
	res.Loc = node.Loc
	oc.tx.EmitContext().SetOriginal(res, node.AsNode())
	return res
}

// visitOuterExpression visits a wrapper that preserves the reference of its inner expression.
func (oc *optionalChainLowering) visitOuterExpression(node *ast.Expression, captureThisArg bool, isDelete bool) *ast.Expression {
	expression := oc.visitNonOptionalExpression(node.Expression(), captureThisArg, isDelete)
	var thisArg *ast.Expression
	if ast.IsSyntheticReferenceExpression(expression) {
		// `(a.b)` -> { expression `((_a = a).b)`, thisArg: `_a` }
		// `(a[b])` -> { expression `((_a = a)[b])`, thisArg: `_a` }
		thisArg = expression.AsSyntheticReferenceExpression().ThisArg
		expression = expression.AsSyntheticReferenceExpression().Expression
	}
	switch node.Kind {
	case ast.KindParenthesizedExpression:
		expression = oc.tx.Factory().UpdateParenthesizedExpression(node.AsParenthesizedExpression(), expression)
	case ast.KindExpressionWithTypeArguments:
		expression = oc.tx.Factory().UpdateExpressionWithTypeArguments(node.AsExpressionWithTypeArguments(), expression, node.TypeArgumentList())
	default:
		expression = oc.tx.Factory().UpdatePartiallyEmittedExpression(node.AsPartiallyEmittedExpression(), expression)
	}
	if thisArg != nil {
		res := oc.tx.Factory().NewSyntheticReferenceExpression(expression, thisArg)
		oc.tx.EmitContext().SetOriginal(res, node)
		return res
	}
	return expression
}

func (oc *optionalChainLowering) visitPropertyOrElementAccessExpression(node *ast.Expression, captureThisArg bool, isDelete bool) *ast.Expression {
	if node.Flags&ast.NodeFlagsOptionalChain != 0 {
		if isFlattenableOptionalChain(node) {
			// If `node` is an optional chain, then it is the outermost chain of an optional expression.
			return oc.visitOptionalExpression(node, captureThisArg, isDelete)
		}
		return oc.tx.Visitor().VisitNode(node)
	}
	if captureThisArg && ast.IsSuperProperty(node) {
		// `super.m` -> { expression: `super.m`, thisArg: `this` }
		res := oc.tx.Factory().NewSyntheticReferenceExpression(oc.tx.Visitor().VisitNode(node), oc.tx.Visitor().VisitNode(oc.tx.Factory().NewThisExpression()))
		oc.tx.EmitContext().SetOriginal(res, node)
		return res
	}
	expression := oc.tx.Visitor().VisitNode(node.Expression())
	debug.Assert(expression == nil || !ast.IsSyntheticReferenceExpression(expression))

	var thisArg *ast.Expression
	if captureThisArg {
		expression, thisArg = oc.captureThisArg(expression)
	}

	if info := oc.getTransformedPrivateName(node); info != nil {
		expression = oc.createMemberAccess(node, expression, info)
		oc.tx.EmitContext().SetOriginal(expression, node)
		expression.Loc = node.Loc
	} else if node.Kind == ast.KindPropertyAccessExpression {
		p := node.AsPropertyAccessExpression()
		expression = oc.tx.Factory().UpdatePropertyAccessExpression(p, expression, nil /*questionDotToken*/, oc.visitPropertyName(p.Name()), p.Flags)
	} else {
		p := node.AsElementAccessExpression()
		expression = oc.tx.Factory().UpdateElementAccessExpression(p, expression, nil /*questionDotToken*/, oc.tx.Visitor().VisitNode(p.ArgumentExpression), p.Flags)
	}

	if thisArg != nil {
		res := oc.tx.Factory().NewSyntheticReferenceExpression(expression, thisArg)
		oc.tx.EmitContext().SetOriginal(res, node)
		return res
	}
	return expression
}

// visitNonOptionalExpression visits an expression that is not a link of an optional chain being lowered. When
// `captureThisArg` is true and the expression is a property or element access, the result is a synthetic
// reference containing the `this` argument to use when calling it. When `isDelete` is true, the expression is
// the operand of a `delete` expression.
func (oc *optionalChainLowering) visitNonOptionalExpression(node *ast.Expression, captureThisArg bool, isDelete bool) *ast.Expression {
	if captureThisArg || isDelete {
		switch node.Kind {
		case ast.KindParenthesizedExpression, ast.KindPartiallyEmittedExpression, ast.KindExpressionWithTypeArguments:
			return oc.visitOuterExpression(node, captureThisArg, isDelete)
		case ast.KindElementAccessExpression, ast.KindPropertyAccessExpression:
			return oc.visitPropertyOrElementAccessExpression(node, captureThisArg, isDelete)
		}
	}
	return oc.tx.Visitor().VisitNode(node)
}

type flattenResult struct {
	expression *ast.Expression
	chain      []*ast.Node
}

func isNonNullChain(node *ast.Node) bool {
	return ast.IsNonNullExpression(node) && node.Flags&ast.NodeFlagsOptionalChain != 0
}

func flattenChain(chain *ast.Node) flattenResult {
	debug.Assert(!isNonNullChain(chain))
	links := []*ast.Node{chain}
	for !ast.IsTaggedTemplateExpression(chain) && chain.QuestionDotToken() == nil {
		chain = ast.SkipPartiallyEmittedExpressions(chain.Expression())
		debug.Assert(!isNonNullChain(chain))
		links = append(links, chain)
	}
	slices.Reverse(links)
	return flattenResult{chain.Expression(), links}
}

func isCallChain(node *ast.Node) bool {
	return ast.IsCallExpression(node) && node.Flags&ast.NodeFlagsOptionalChain != 0
}

// isFlattenableOptionalChain reports whether `node` is the end of an optional chain that only
// consists of property accesses, element accesses, and calls.
func isFlattenableOptionalChain(node *ast.Node) bool {
	for {
		if !isFlattenableOptionalChainLink(node) {
			return false
		}
		if node.QuestionDotToken() != nil {
			return true
		}
		node = ast.SkipPartiallyEmittedExpressions(node.Expression())
	}
}

// isFlattenableOptionalChainLink reports whether `node` is a property access, element access, or call
// in an optional chain. Other links, e.g. a tagged template, are not permitted in an optional chain.
func isFlattenableOptionalChainLink(node *ast.Node) bool {
	return node.Flags&ast.NodeFlagsOptionalChain != 0 &&
		(ast.IsPropertyAccessExpression(node) || ast.IsElementAccessExpression(node) || ast.IsCallExpression(node))
}

// visitOptionalExpression lowers the optional chain ending at `node`, up to and including its link with the
// `?.` token. For example:
//
//	a?.b.c          ->  a === null || a === void 0 ? void 0 : a.b.c
//	delete a?.#p.x  ->  a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _C_p, "f").x
//
// When `captureThisArg` is true, the result is a synthetic reference containing the `this` argument to use
// when calling it.
func (oc *optionalChainLowering) visitOptionalExpression(node *ast.Node, captureThisArg bool, isDelete bool) *ast.Node {
	r := flattenChain(node)
	expression := r.expression
	chain := r.chain
	left := oc.visitNonOptionalExpression(ast.SkipPartiallyEmittedExpressions(expression), isCallChain(chain[0]), false)
	var leftThisArg *ast.Expression
	capturedLeft := left
	if ast.IsSyntheticReferenceExpression(left) {
		leftThisArg = left.AsSyntheticReferenceExpression().ThisArg
		capturedLeft = left.AsSyntheticReferenceExpression().Expression
	}
	leftExpression := oc.tx.Factory().RestoreOuterExpressions(expression, capturedLeft, ast.OEKPartiallyEmittedExpressions)
	if !transformers.IsSimpleCopiableExpression(capturedLeft) {
		capturedLeft = oc.tx.Factory().NewTempVariable()
		oc.tx.EmitContext().AddVariableDeclaration(capturedLeft)
		leftExpression = oc.tx.Factory().NewAssignmentExpression(capturedLeft, leftExpression)
	}
	rightExpression := capturedLeft
	var thisArg *ast.Expression
	// The `this` argument for the next link of the chain, if it is a call.
	callThisArg := leftThisArg

	for i, segment := range chain {
		var nextCallThisArg *ast.Expression
		indirectEval := false
		switch segment.Kind {
		case ast.KindElementAccessExpression, ast.KindPropertyAccessExpression:
			isLast := i == len(chain)-1
			info := oc.getTransformedPrivateName(segment)
			if isLast && captureThisArg {
				rightExpression, thisArg = oc.captureThisArg(rightExpression)
			} else if info != nil && !isLast && ast.IsCallExpression(chain[i+1]) {
				// A transformed private name access is a helper call, which does not pass its receiver as
				// the `this` argument of a subsequent call, so the receiver must be captured for that call.
				rightExpression, nextCallThisArg = oc.captureThisArg(rightExpression)
			}
			rightExpression = oc.createMemberAccess(segment, rightExpression, info)
		case ast.KindCallExpression:
			args := oc.tx.Visitor().VisitNodes(segment.ArgumentList())
			if callThisArg != nil {
				rightExpression = oc.callWithReceiver(rightExpression, oc.cloneThisArg(callThisArg), args.Nodes)
			} else {
				indirectEval = i == 0 && ast.IsIdentifier(rightExpression) && rightExpression.Text() == "eval"
				rightExpression = oc.tx.Factory().NewCallExpression(rightExpression, nil /*questionDotToken*/, nil /*typeArguments*/, args, ast.NodeFlagsNone)
			}
		}
		callThisArg = nextCallThisArg
		oc.tx.EmitContext().SetOriginal(rightExpression, segment)
		if indirectEval {
			oc.tx.EmitContext().AddEmitFlags(rightExpression, printer.EFIndirectCall)
		}
	}

	whenNull := oc.tx.Factory().NewVoidZeroExpression()
	if isDelete {
		whenNull = oc.tx.Factory().NewTrueExpression()
		rightExpression = oc.tx.Factory().NewDeleteExpression(rightExpression)
	}
	target := oc.createNullishConditional(leftExpression, capturedLeft, whenNull, rightExpression)
	target.Loc = node.Loc
	if thisArg != nil {
		target = oc.tx.Factory().NewSyntheticReferenceExpression(target, thisArg)
	}
	oc.tx.EmitContext().SetOriginal(target, node)
	return target
}
