package checker

import (
	"cmp"
	"iter"
	"slices"
	"strings"
	"sync"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/binder"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/debug"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/jsnum"
	"github.com/microsoft/TypeScript/tsc/internal/module"
	"github.com/microsoft/TypeScript/tsc/internal/printer"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
)

func NewDiagnosticForNode(node *ast.Node, message *diagnostics.Message, args ...any) *ast.Diagnostic {
	var file *ast.SourceFile
	var loc core.TextRange
	if node != nil {
		file = ast.GetSourceFileOfNode(node)
		loc = scanner.GetErrorRangeForNode(file, node)
	}
	return ast.NewDiagnostic(file, loc, message, args...)
}

func NewDiagnosticChainForNode(chain *ast.Diagnostic, node *ast.Node, message *diagnostics.Message, args ...any) *ast.Diagnostic {
	if chain != nil {
		return ast.NewDiagnosticChain(chain, message, args...)
	}
	return NewDiagnosticForNode(node, message, args...)
}

func findInMap[K comparable, V any](m map[K]V, predicate func(V) bool) V {
	for _, value := range m {
		if predicate(value) {
			return value
		}
	}
	return *new(V)
}

func tokenIsIdentifierOrKeyword(token ast.Kind) bool {
	return token >= ast.KindIdentifier
}

func tokenIsIdentifierOrKeywordOrGreaterThan(token ast.Kind) bool {
	return token == ast.KindGreaterThanToken || tokenIsIdentifierOrKeyword(token)
}

func hasOverrideModifier(node *ast.Node) bool {
	return ast.HasSyntacticModifier(node, ast.ModifierFlagsOverride)
}

func hasAsyncModifier(node *ast.Node) bool {
	return ast.HasSyntacticModifier(node, ast.ModifierFlagsAsync)
}

func getSelectedModifierFlags(node *ast.Node, flags ast.ModifierFlags) ast.ModifierFlags {
	return node.ModifierFlags() & flags
}

func hasReadonlyModifier(node *ast.Node) bool {
	return ast.HasModifier(node, ast.ModifierFlagsReadonly)
}

func isStaticPrivateIdentifierProperty(s *ast.Symbol) bool {
	return s.ValueDeclaration() != nil && ast.IsPrivateIdentifierClassElementDeclaration(s.ValueDeclaration()) && ast.IsStatic(s.ValueDeclaration())
}

func isEmptyObjectLiteral(expression *ast.Node) bool {
	return ast.IsObjectLiteralExpression(expression) && len(expression.Properties()) == 0
}

type AssignmentKind int32

const (
	AssignmentKindNone AssignmentKind = iota
	AssignmentKindDefinite
	AssignmentKindCompound
)

type AssignmentTarget = ast.Node // BinaryExpression | PrefixUnaryExpression | PostfixUnaryExpression | ForInOrOfStatement

func getAssignmentTargetKind(node *ast.Node) AssignmentKind {
	target := ast.GetAssignmentTarget(node)
	if target == nil {
		return AssignmentKindNone
	}
	switch target.Kind {
	case ast.KindBinaryExpression:
		binaryOperator := target.AsBinaryExpression().OperatorToken.Kind
		if binaryOperator == ast.KindEqualsToken || ast.IsLogicalOrCoalescingAssignmentOperator(binaryOperator) {
			return AssignmentKindDefinite
		}
		return AssignmentKindCompound
	case ast.KindPrefixUnaryExpression, ast.KindPostfixUnaryExpression:
		return AssignmentKindCompound
	case ast.KindForInStatement, ast.KindForOfStatement:
		return AssignmentKindDefinite
	}
	panic("Unhandled case in getAssignmentTargetKind")
}

func isDeleteTarget(node *ast.Node) bool {
	if !ast.IsAccessExpression(node) {
		return false
	}
	node = ast.WalkUpParenthesizedExpressions(node.Parent)
	return node != nil && node.Kind == ast.KindDeleteExpression
}

func isInCompoundLikeAssignment(node *ast.Node) bool {
	target := ast.GetAssignmentTarget(node)
	return target != nil && ast.IsAssignmentExpression(target /*excludeCompoundAssignment*/, true) && isCompoundLikeAssignment(target)
}

func isCompoundLikeAssignment(assignment *ast.Node) bool {
	right := ast.SkipParentheses(assignment.AsBinaryExpression().Right)
	return right.Kind == ast.KindBinaryExpression && isShiftOperatorOrHigher(right.AsBinaryExpression().OperatorToken.Kind)
}

func isConstTypeReference(node *ast.Node) bool {
	return ast.IsTypeReferenceNode(node) && len(node.TypeArguments()) == 0 && ast.IsIdentifier(node.AsTypeReferenceNode().TypeName) && node.AsTypeReferenceNode().TypeName.Text() == "const"
}

// isConstTypeReferenceName reports whether node is the `const` type name of a `const`
// assertion (`x as const` / `<const>x`), which must not be resolved as a real name.
func isConstTypeReferenceName(node *ast.Node) bool {
	return node != nil && ast.IsIdentifier(node) &&
		node.Parent != nil && isConstTypeReference(node.Parent) &&
		node.Parent.Parent != nil && ast.IsAssertionExpression(node.Parent.Parent)
}

// isExportAssignmentExpressionName reports whether node is (the root entity name of) the
// expression of an `export =` / `export default` assignment. Referencing a namespace or
// type-only name there is legal, and checkExportAssignment decides whether it is an error,
// so checkIdentifier must not report a value-usage error for it.
func isExportAssignmentExpressionName(node *ast.Node) bool {
	if node == nil {
		return false
	}
	current := node
	for current.Parent != nil && ast.IsPropertyAccessOrQualifiedName(current.Parent) {
		current = current.Parent
	}
	return current.Parent != nil && ast.IsExportAssignment(current.Parent) && current.Parent.Expression() == current
}

func GetSingleVariableOfVariableStatement(node *ast.Node) *ast.Node {
	if !ast.IsVariableStatement(node) {
		return nil
	}
	return core.FirstOrNil(node.AsVariableStatement().DeclarationList.AsVariableDeclarationList().Declarations.Nodes)
}

func isTypeReferenceIdentifier(node *ast.Node) bool {
	for node.Parent.Kind == ast.KindQualifiedName {
		node = node.Parent
	}
	return ast.IsTypeReferenceNode(node.Parent)
}

func IsInTypeQuery(node *ast.Node) bool {
	// TypeScript 1.0 spec (April 2014): 3.6.3
	// A type query consists of the keyword typeof followed by an expression.
	// The expression is restricted to a single identifier or a sequence of identifiers separated by periods
	return ast.FindAncestorOrQuit(node, func(n *ast.Node) ast.FindAncestorResult {
		switch n.Kind {
		case ast.KindTypeQuery:
			return ast.FindAncestorTrue
		case ast.KindIdentifier, ast.KindQualifiedName:
			return ast.FindAncestorFalse
		}
		return ast.FindAncestorQuit
	}) != nil
}

func canHaveLocals(node *ast.Node) bool {
	switch node.Kind {
	case ast.KindArrowFunction, ast.KindBlock, ast.KindCallSignature, ast.KindCaseBlock, ast.KindCatchClause,
		ast.KindClassStaticBlockDeclaration, ast.KindConditionalType, ast.KindConstructor, ast.KindConstructorType,
		ast.KindConstructSignature, ast.KindForStatement, ast.KindForInStatement, ast.KindForOfStatement, ast.KindFunctionDeclaration,
		ast.KindFunctionExpression, ast.KindFunctionType, ast.KindGetAccessor, ast.KindIndexSignature,
		ast.KindJSDocSignature, ast.KindMappedType,
		ast.KindMethodDeclaration, ast.KindMethodSignature, ast.KindModuleDeclaration, ast.KindSetAccessor, ast.KindSourceFile,
		ast.KindTypeAliasDeclaration, ast.KindJSTypeAliasDeclaration:
		return true
	}
	return false
}

func isShorthandAmbientModuleSymbol(moduleSymbol *ast.Symbol) bool {
	return isShorthandAmbientModule(moduleSymbol.ValueDeclaration())
}

func isShorthandAmbientModule(node *ast.Node) bool {
	// The only kind of module that can be missing a body is a shorthand ambient module.
	return node != nil && node.Kind == ast.KindModuleDeclaration && node.Body() == nil
}

func getAliasDeclarationFromName(node *ast.Node) *ast.Node {
	switch node.Parent.Kind {
	case ast.KindImportClause, ast.KindImportSpecifier, ast.KindNamespaceImport, ast.KindExportSpecifier, ast.KindExportAssignment,
		ast.KindImportEqualsDeclaration, ast.KindNamespaceExport:
		return node.Parent
	case ast.KindQualifiedName:
		return getAliasDeclarationFromName(node.Parent)
	}
	return nil
}

func entityNameToString(name *ast.Node) string {
	return ast.EntityNameToString(name, scanner.GetTextOfNode)
}

func getContainingQualifiedNameNode(node *ast.Node) *ast.Node {
	for ast.IsQualifiedName(node.Parent) {
		node = node.Parent
	}
	return node
}

func isSideEffectImport(node *ast.Node) bool {
	ancestor := ast.FindAncestor(node, ast.IsImportDeclaration)
	return ancestor != nil && ancestor.ImportClause() == nil
}

func getExternalModuleRequireArgument(node *ast.Node) *ast.Node {
	if ast.IsVariableDeclarationInitializedToRequire(node) {
		return node.Initializer().Arguments()[0]
	}
	return nil
}

func isRightSideOfAccessExpression(node *ast.Node) bool {
	return node.Parent != nil && (ast.IsPropertyAccessExpression(node.Parent) && node.Parent.Name() == node ||
		ast.IsElementAccessExpression(node.Parent) && node.Parent.AsElementAccessExpression().ArgumentExpression == node)
}

func isTopLevelInExternalModuleAugmentation(node *ast.Node) bool {
	return node != nil && node.Parent != nil && ast.IsModuleBlock(node.Parent) && ast.IsExternalModuleAugmentation(node.Parent.Parent)
}

func isSyntacticDefault(node *ast.Node) bool {
	return (ast.IsExportAssignment(node) && !node.AsExportAssignment().IsExportEquals) ||
		ast.HasSyntacticModifier(node, ast.ModifierFlagsDefault) ||
		ast.IsExportSpecifier(node) ||
		ast.IsNamespaceExport(node)
}

func hasExportAssignmentSymbol(moduleSymbol *ast.Symbol) bool {
	return moduleSymbol.Exports().Get(ast.InternalSymbolNameExportEquals) != nil
}

func isTypeAlias(node *ast.Node) bool {
	return ast.IsTypeOrJSTypeAliasDeclaration(node)
}

func hasOnlyExpressionInitializer(node *ast.Node) bool {
	switch node.Kind {
	case ast.KindVariableDeclaration, ast.KindParameter, ast.KindBindingElement, ast.KindPropertyDeclaration, ast.KindPropertyAssignment, ast.KindEnumMember:
		return true
	}
	return false
}

func hasDotDotDotToken(node *ast.Node) bool {
	switch node.Kind {
	case ast.KindParameter:
		return node.AsParameterDeclaration().DotDotDotToken != nil
	case ast.KindBindingElement:
		return node.AsBindingElement().DotDotDotToken != nil
	case ast.KindNamedTupleMember:
		return node.AsNamedTupleMember().DotDotDotToken != nil
	case ast.KindJsxExpression:
		return node.AsJsxExpression().DotDotDotToken != nil
	}
	return false
}

func IsTypeAny(t *Type) bool {
	return t != nil && t.flags&TypeFlagsAny != 0
}

func isJSDocOptionalParameter(node *ast.ParameterDeclaration) bool {
	return false // !!!
}

func isExclamationToken(node *ast.Node) bool {
	return node != nil && node.Kind == ast.KindExclamationToken
}

func isOptionalDeclaration(declaration *ast.Node) bool {
	return ast.HasQuestionToken(declaration)
}

func (c *Checker) isOptionalParameter(node *ast.Node) bool {
	// !!! TODO: JSDoc support
	if ast.IsParameterDeclaration(node) && node.QuestionToken() != nil {
		return true
	}
	if !ast.IsParameterDeclaration(node) {
		return false
	}
	if node.Initializer() != nil {
		signature := c.getSignatureFromDeclaration(node.Parent)
		parameterIndex := core.FindIndex(node.Parent.Parameters(), func(p *ast.ParameterDeclarationNode) bool { return p == node })
		debug.Assert(parameterIndex >= 0)
		// Only consider syntactic or instantiated parameters as optional, not `void` parameters as this function is used
		// in grammar checks and checking for `void` too early results in parameter types widening too early
		// and causes some noImplicitAny errors to be lost.
		return parameterIndex >= c.getMinArgumentCountEx(signature, MinArgumentCountFlagsStrongArityForUntypedJS|MinArgumentCountFlagsVoidIsNonOptional)
	}
	iife := ast.GetImmediatelyInvokedFunctionExpression(node.Parent)
	if iife != nil {
		parameterIndex := core.FindIndex(node.Parent.Parameters(), func(p *ast.ParameterDeclarationNode) bool { return p == node })
		return node.Type() == nil &&
			node.AsParameterDeclaration().DotDotDotToken == nil &&
			parameterIndex >= len(c.getEffectiveCallArguments(iife))
	}
	return false
}

func isEmptyArrayLiteral(expression *ast.Node) bool {
	return ast.IsArrayLiteralExpression(expression) && len(expression.Elements()) == 0
}

func declarationBelongsToPrivateAmbientMember(declaration *ast.Node) bool {
	root := ast.GetRootDeclaration(declaration)
	memberDeclaration := root
	if root.Kind == ast.KindParameter {
		memberDeclaration = root.Parent
	}
	return isPrivateWithinAmbient(memberDeclaration)
}

func isPrivateWithinAmbient(node *ast.Node) bool {
	return (ast.HasModifier(node, ast.ModifierFlagsPrivate) || ast.IsPrivateIdentifierClassElementDeclaration(node)) && node.Flags&ast.NodeFlagsAmbient != 0
}

func isTypeAssertion(node *ast.Node) bool {
	return ast.IsAssertionExpression(ast.SkipParentheses(node))
}

func createSymbolTable(symbols []*ast.Symbol) ast.SymbolTable {
	if len(symbols) == 0 {
		return nil
	}
	result := ast.NewSymbolTable()
	for _, symbol := range symbols {
		result.Set(symbol.Name(), symbol)
	}
	return result
}

func (c *Checker) sortSymbols(symbols []*ast.Symbol) {
	slices.SortFunc(symbols, c.compareSymbols)
}

// symbolOrderCheckFlags returns the check flags of s that can order it. Whether
// a property is a discriminant is computed lazily, after it may have been
// ordered.
func symbolOrderCheckFlags(s *ast.Symbol) ast.CheckFlags {
	return s.CheckFlags() &^ (ast.CheckFlagsIsDiscriminantComputed | ast.CheckFlagsIsDiscriminant)
}

func (c *Checker) compareSymbolsWorker(s1, s2 *ast.Symbol) int {
	if s1 == s2 {
		return 0
	}
	if s1 == nil {
		return 1
	}
	if s2 == nil {
		return -1
	}
	if r := c.compareSymbolDeclarationsAndNames(s1, s2); r != 0 {
		return r
	}
	// Symbols the checker derives from a declared one, such as the members of
	// mapped types, share its declaration and name, and are ordered by how they
	// were made.
	if r := cmp.Compare(s1.Flags()&ast.SymbolFlagsTransient, s2.Flags()&ast.SymbolFlagsTransient); r != 0 {
		return r
	}
	if r := cmp.Compare(s1.Flags()&ast.SymbolFlagsOptional, s2.Flags()&ast.SymbolFlagsOptional); r != 0 {
		return r
	}
	if r := cmp.Compare(symbolOrderCheckFlags(s1), symbolOrderCheckFlags(s2)); r != 0 {
		return r
	}
	if r := c.compareSymbolOrigins(s1, s2); r != 0 {
		return r
	}
	// Symbol IDs are assigned in the order symbols are first used, so they cannot order symbols.
	debug.Fail("Cannot order distinct symbols that compare as equal")
	return 0
}

// compareSymbolOrigins orders transient symbols by the symbols, types, and
// nodes they are made from, which are recorded when they are created: the
// names qualifying an unresolved name, the binding element declaring a member
// of a type implied by a binding pattern, the properties a spread merges or
// copies, the mapped, union, or intersection type containing a synthesized
// property and its key type, the tuple target a tuple's element or length
// property was made for, the symbol an instantiated or copied symbol is made
// from along with its mapper, the type a padded property or a copy of a symbol
// with a type was made with, the instantiated anonymous type a member was made
// for, and the module and import a module symbol is copied for.
func (c *Checker) compareSymbolOrigins(s1, s2 *ast.Symbol) int {
	// Class prototype symbols have no declarations and share their name, so
	// they are ordered by their classes.
	if r := cmp.Compare(s1.Flags()&ast.SymbolFlagsPrototype, s2.Flags()&ast.SymbolFlagsPrototype); r != 0 {
		return r
	}
	if s1.Flags()&ast.SymbolFlagsPrototype != 0 {
		return c.compareSymbols(s1.Parent(), s2.Parent())
	}
	if s1.Flags()&s2.Flags()&ast.SymbolFlagsTransient == 0 {
		return 0
	}
	// Unresolved names are interned by their qualified path, so those sharing a
	// name differ in the unresolved names that qualify them.
	if s1.CheckFlags()&s2.CheckFlags()&ast.CheckFlagsUnresolved != 0 {
		return c.compareSymbols(s1.Parent(), s2.Parent())
	}
	if r := c.compareNodes(c.bindingElementOfMember[s1], c.bindingElementOfMember[s2]); r != 0 {
		return r
	}
	spread1 := c.spreadLinks.TryGet(s1)
	spread2 := c.spreadLinks.TryGet(s2)
	if (spread1 != nil) != (spread2 != nil) {
		return core.IfElse(spread1 != nil, 1, -1)
	}
	if spread1 != nil {
		if r := c.compareSymbols(spread1.leftSpread, spread2.leftSpread); r != 0 {
			return r
		}
		if r := c.compareSymbols(spread1.rightSpread, spread2.rightSpread); r != 0 {
			return r
		}
	}
	var origin1, origin2 *ast.Symbol
	var key1, key2 *Type
	if links := c.mappedSymbolLinks.TryGet(s1); links != nil {
		origin1, key1 = links.syntheticOrigin, links.keyType
	}
	if links := c.mappedSymbolLinks.TryGet(s2); links != nil {
		origin2, key2 = links.syntheticOrigin, links.keyType
	}
	if r := c.compareSymbols(origin1, origin2); r != 0 {
		return r
	}
	var target1, target2 *ast.Symbol
	var mapper1, mapper2 *TypeMapper
	var containing1, containing2 *Type
	if links := c.valueSymbolLinks.TryGet(s1); links != nil {
		target1, mapper1, containing1 = links.target, links.mapper, links.getContainingType()
	}
	if links := c.valueSymbolLinks.TryGet(s2); links != nil {
		target2, mapper2, containing2 = links.target, links.mapper, links.getContainingType()
	}
	if r := CompareTypes(containing1, containing2); r != 0 {
		return r
	}
	// Synthetic properties of tuple targets (elements and length) are ordered
	// by their tuple targets, comparing tuple shape and label declarations.
	if t1, t2 := c.tupleOfElementProperty[s1], c.tupleOfElementProperty[s2]; t1 != t2 {
		if t1 == nil || t2 == nil {
			return core.IfElse(t1 != nil, 1, -1)
		}
		if r := compareTupleTypes(t1.AsTupleType(), t2.AsTupleType()); r != 0 {
			return r
		}
		if r := c.compareTupleLabelDeclarations(t1.AsTupleType(), t2.AsTupleType()); r != 0 {
			return r
		}
	}
	if r := CompareTypes(key1, key2); r != 0 {
		return r
	}
	if r := c.compareSymbols(target1, target2); r != 0 {
		return r
	}
	if r := compareTypeMappers(mapper1, mapper2); r != 0 {
		return r
	}
	if r := CompareTypes(c.typeOfSyntheticSymbol[s1], c.typeOfSyntheticSymbol[s2]); r != 0 {
		return r
	}
	if r := CompareTypes(c.typeOfInstantiatedMember[s1], c.typeOfInstantiatedMember[s2]); r != 0 {
		return r
	}
	// A module symbol cloned to give an import its type is made per import.
	var module1, module2 *ast.Symbol
	var import1, import2 *ast.Node
	if links := c.exportTypeLinks.TryGet(s1); links != nil {
		module1, import1 = links.target, links.originatingImport
	}
	if links := c.exportTypeLinks.TryGet(s2); links != nil {
		module2, import2 = links.target, links.originatingImport
	}
	if r := c.compareSymbols(module1, module2); r != 0 {
		return r
	}
	return c.compareNodes(import1, import2)
}

func (c *Checker) compareSymbolDeclarationsAndNames(s1, s2 *ast.Symbol) int {
	if len(s1.Declarations()) != 0 && len(s2.Declarations()) != 0 {
		if r := c.compareNodes(s1.Declarations()[0], s2.Declarations()[0]); r != 0 {
			return r
		}
	} else if len(s1.Declarations()) != 0 {
		return -1
	} else if len(s2.Declarations()) != 0 {
		return 1
	}
	return strings.Compare(s1.Name(), s2.Name())
}

func (c *Checker) compareNodes(n1, n2 *ast.Node) int {
	if n1 == n2 {
		return 0
	}
	if n1 == nil {
		return 1
	}
	if n2 == nil {
		return -1
	}
	if n1.Parent != nil && n1.Parent == n2.Parent {
		if r := n1.Pos() - n2.Pos(); r != 0 {
			return r
		}
		return compareSiblings(n1.Parent, n1, n2)
	}
	s1 := ast.GetSourceFileOfNode(n1)
	s2 := ast.GetSourceFileOfNode(n2)
	if s1 != s2 {
		f1 := c.fileIndexMap[s1]
		f2 := c.fileIndexMap[s2]
		// Order by index of file in the containing program
		return f1 - f2
	}
	// In the same file, order by source position
	if r := n1.Pos() - n2.Pos(); r != 0 {
		return r
	}
	return compareTreePositions(s1, n1, n2)
}

// compareTreePositions orders distinct nodes of a file that start at the same
// position, such as a node and its first child or adjacent missing nodes, by
// their positions in the tree: an ancestor before its descendants, and other
// nodes by the children of their nearest common ancestor that contain them.
func compareTreePositions(file *ast.SourceFile, n1, n2 *ast.Node) int {
	d1 := nodeDepth(n1)
	d2 := nodeDepth(n2)
	a1, a2 := n1, n2
	for ; d1 > d2; d1-- {
		a1 = a1.Parent
	}
	for ; d2 > d1; d2-- {
		a2 = a2.Parent
	}
	if a1 == a2 {
		// One node contains the other.
		return core.IfElse(n1 == a1, -1, 1)
	}
	for a1.Parent != a2.Parent {
		a1 = a1.Parent
		a2 = a2.Parent
	}
	debug.Assert(a1.Parent != nil, "Cannot order nodes of different trees")
	if r := a1.Pos() - a2.Pos(); r != 0 {
		return r
	}
	return compareSiblings(a1.Parent, a1, a2)
}

func nodeDepth(node *ast.Node) int {
	depth := 0
	for n := node.Parent; n != nil; n = n.Parent {
		depth++
	}
	return depth
}

// compareSiblings orders distinct children of parent that start at the same
// position by the order in which they are visited, JSDoc first.
func compareSiblings(parent *ast.Node, n1, n2 *ast.Node) int {
	for _, child := range parent.EagerJSDoc(nil) {
		if child == n1 {
			return -1
		}
		if child == n2 {
			return 1
		}
	}
	for child := range parent.IterChildren() {
		if child == n1 {
			return -1
		}
		if child == n2 {
			return 1
		}
	}
	debug.Fail("Cannot order nodes that are not children of their parent")
	return 0
}

func CompareTypes(t1, t2 *Type) int {
	if t1 == t2 {
		return 0
	}
	if t1 == nil {
		return -1
	}
	if t2 == nil {
		return 1
	}
	if t1.checker != t2.checker {
		panic("Cannot compare types from different checkers")
	}
	// First sort in order of increasing type flags values.
	if c := getSortOrderFlags(t1) - getSortOrderFlags(t2); c != 0 {
		return c
	}
	// Order named types by name and, in the case of aliased types, by alias type arguments.
	if c := compareTypeNames(t1, t2); c != 0 {
		return c
	}
	// We have unnamed types or types with identical names. Now sort by data specific to the type.
	switch {
	case t1.flags&(TypeFlagsAny|TypeFlagsUnknown|TypeFlagsString|TypeFlagsNumber|TypeFlagsBoolean|TypeFlagsBigInt|TypeFlagsESSymbol|TypeFlagsVoid|TypeFlagsUndefined|TypeFlagsNull|TypeFlagsNever|TypeFlagsNonPrimitive) != 0:
		// Only distinguished by type IDs, handled below.
	case t1.flags&TypeFlagsObject != 0:
		// Order instantiation expression types without relying on lazy symbol IDs.
		// Order other unnamed or identically named object types by symbol.
		if t1.objectFlags&ObjectFlagsInstantiationExpressionType != 0 && t2.objectFlags&ObjectFlagsInstantiationExpressionType != 0 {
			var declaration1, declaration2 *ast.Node
			if t1.symbol != nil && len(t1.symbol.Declarations()) != 0 {
				declaration1 = t1.symbol.Declarations()[0]
			}
			if t2.symbol != nil && len(t2.symbol.Declarations()) != 0 {
				declaration2 = t2.symbol.Declarations()[0]
			}
			// A single instantiation expression can produce multiple types for union constituents,
			// so compare their source declarations before comparing the shared expression node.
			if c := t1.checker.compareNodes(declaration1, declaration2); c != 0 {
				return c
			}
			if c := t1.checker.compareNodes(t1.AsInstantiationExpressionType().node, t2.AsInstantiationExpressionType().node); c != 0 {
				return c
			}
			if c := CompareTypes(t1.AsInstantiationExpressionType().source, t2.AsInstantiationExpressionType().source); c != 0 {
				return c
			}
		} else if c := t1.checker.compareSymbols(t1.symbol, t2.symbol); c != 0 {
			return c
		}
		// When object types have the same or no symbol, order by kind. We order type references before other kinds.
		if t1.objectFlags&ObjectFlagsReference != 0 && t2.objectFlags&ObjectFlagsReference != 0 {
			r1 := t1.AsTypeReference()
			r2 := t2.AsTypeReference()
			if r1.target.objectFlags&ObjectFlagsTuple != 0 && r2.target.objectFlags&ObjectFlagsTuple != 0 {
				// Tuple types have no associated symbol, instead we order by tuple element information.
				if c := compareTupleTypes(r1.target.AsTupleType(), r2.target.AsTupleType()); c != 0 {
					return c
				}
			}
			// Here we know we have references to instantiations of the same type because we have matching targets.
			if r1.node == nil && r2.node == nil {
				// Non-deferred type references with the same target are sorted by their type argument lists.
				if c := compareTypeLists(t1.AsTypeReference().resolvedTypeArguments, t2.AsTypeReference().resolvedTypeArguments); c != 0 {
					return c
				}
			} else {
				// Deferred type references with the same target are ordered by the source location of the reference.
				if c := t1.checker.compareNodes(r1.node, r2.node); c != 0 {
					return c
				}
				// Instantiations of the same deferred type reference are ordered by their associated type mappers
				// (which reflect the mapping of in-scope type parameters to type arguments).
				if c := compareTypeMappers(t1.AsObjectType().mapper, t2.AsObjectType().mapper); c != 0 {
					return c
				}
			}
			if r1.target != r2.target && r1.target.objectFlags&r2.target.objectFlags&ObjectFlagsTuple != 0 {
				if c := t1.checker.compareTupleLabelDeclarations(r1.target.AsTupleType(), r2.target.AsTupleType()); c != 0 {
					return c
				}
			}
			// Array literal types follow the references they were cloned from.
			if l1, l2 := t1.objectFlags&ObjectFlagsArrayLiteral != 0, t2.objectFlags&ObjectFlagsArrayLiteral != 0; l1 != l2 {
				return core.IfElse(l1, 1, -1)
			}
		} else if t1.objectFlags&ObjectFlagsReference != 0 {
			return -1
		} else if t2.objectFlags&ObjectFlagsReference != 0 {
			return 1
		} else {
			// Order unnamed non-reference object types by kind and instantiation data.
			if c := int(t1.objectFlags&ObjectFlagsObjectTypeKindMask) - int(t2.objectFlags&ObjectFlagsObjectTypeKindMask); c != 0 {
				return c
			}
			if t1.objectFlags&ObjectFlagsReverseMapped != 0 {
				r1 := t1.AsReverseMappedType()
				r2 := t2.AsReverseMappedType()
				if c := CompareTypes(r1.source, r2.source); c != 0 {
					return c
				}
				if c := CompareTypes(r1.mappedType, r2.mappedType); c != 0 {
					return c
				}
				if c := CompareTypes(r1.constraintType, r2.constraintType); c != 0 {
					return c
				}
			}
			// Distinct anonymous types can share a symbol, such as the object
			// literal types a spread of a union makes, and be instantiated with
			// mappers of the same content, so instantiations are ordered by the
			// types they instantiate first.
			if c := CompareTypes(t1.AsObjectType().target, t2.AsObjectType().target); c != 0 {
				return c
			}
			m1 := t1.AsObjectType().mapper
			m2 := t2.AsObjectType().mapper
			if t1.objectFlags&ObjectFlagsMapped != 0 {
				// instantiateAnonymousType prepends a fresh type parameter mapping.
				// Compare the effective instantiation, not the identity of that fresh parameter.
				if m1 != nil {
					m1 = castTypeMapper[CompositeTypeMapper](m1, TypeMapperKindComposite).m2
				}
				if m2 != nil {
					m2 = castTypeMapper[CompositeTypeMapper](m2, TypeMapperKindComposite).m2
				}
			}
			if c := compareTypeMappers(m1, m2); c != 0 {
				return c
			}
			if hasObjectLiteralMembers(t1) && hasObjectLiteralMembers(t2) {
				if c := compareObjectMembers(t1, t2, true /*withTypes*/); c != 0 {
					return c
				}
				// Fresh, regular, and widened copies of the same literal differ only in
				// the flags set when they were created.
				if c := int(t1.objectFlags&objectCreationFlags) - int(t2.objectFlags&objectCreationFlags); c != 0 {
					return c
				}
				// Types that record the binding pattern implying them are ordered by
				// their patterns before their member symbols.
				if c := t1.checker.compareNodes(t1.checker.patternForType[t1], t2.checker.patternForType[t2]); c != 0 {
					return c
				}
				if c := compareObjectMemberSymbols(t1, t2); c != 0 {
					return c
				}
			} else if t1.objectFlags&t2.objectFlags&ObjectFlagsObjectRestType != 0 {
				// Rest types share the symbol of their declaration, so a rest from a union
				// yields one type per constituent, distinguished by the members they keep.
				// Instantiations of rest types, whose members may not be resolved yet, are
				// ordered by the rest types they instantiate, which are created resolved.
				if d1, d2 := t1.AsObjectType().target, t2.AsObjectType().target; d1 != nil && d2 != nil {
					if c := CompareTypes(d1, d2); c != 0 {
						return c
					}
				} else {
					if c := compareObjectMembers(t1, t2, false /*withTypes*/); c != 0 {
						return c
					}
					if c := compareObjectMemberSymbols(t1, t2); c != 0 {
						return c
					}
				}
			}
			// Other types sharing a symbol, such as the type of a module with a
			// synthetic default import and its widened copy, or an object rest type
			// and its source, differ in how they were created.
			if c := int(t1.objectFlags&objectCreationFlags) - int(t2.objectFlags&objectCreationFlags); c != 0 {
				return c
			}
		}
	case t1.flags&TypeFlagsUnion != 0:
		// Unions are ordered by origin and then constituent type lists.
		o1 := t1.AsUnionType().origin
		o2 := t2.AsUnionType().origin
		if o1 == nil && o2 == nil {
			if c := compareTypeLists(t1.Types(), t2.Types()); c != 0 {
				return c
			}
		} else if o1 == nil {
			return 1
		} else if o2 == nil {
			return -1
		} else {
			if c := CompareTypes(o1, o2); c != 0 {
				return c
			}
		}
	case t1.flags&TypeFlagsIntersection != 0:
		// Intersections are ordered by their constituent type lists.
		if c := compareTypeLists(t1.Types(), t2.Types()); c != 0 {
			return c
		}
	case t1.flags&(TypeFlagsEnum|TypeFlagsEnumLiteral|TypeFlagsUniqueESSymbol) != 0:
		// Enum members are ordered by their symbol (and thus their declaration order).
		if c := t1.checker.compareSymbols(t1.symbol, t2.symbol); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsStringLiteral != 0:
		// String literal types are ordered by their values.
		if c := strings.Compare(t1.AsLiteralType().value.(string), t2.AsLiteralType().value.(string)); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsNumberLiteral != 0:
		// Numeric literal types are ordered by their values.
		if c := cmp.Compare(t1.AsLiteralType().value.(jsnum.Number), t2.AsLiteralType().value.(jsnum.Number)); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsBigIntLiteral != 0:
		if c := getBigIntLiteralValue(t1).Compare(getBigIntLiteralValue(t2)); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsBooleanLiteral != 0:
		b1 := t1.AsLiteralType().value.(bool)
		b2 := t2.AsLiteralType().value.(bool)
		if b1 != b2 {
			if b1 {
				return 1
			}
			return -1
		}
	case t1.flags&TypeFlagsTypeParameter != 0:
		if c := t1.checker.compareSymbols(t1.symbol, t2.symbol); c != 0 {
			return c
		}
		if t1.objectFlags&ObjectFlagsMarkerType != 0 && t2.objectFlags&ObjectFlagsMarkerType != 0 {
			x1 := int(t1.AsTypeParameter().markerTypeIndex)
			x2 := int(t2.AsTypeParameter().markerTypeIndex)
			if c := t1.checker.compareSymbols(t1.checker.markerTypeSymbols[x1], t2.checker.markerTypeSymbols[x2]); c != 0 {
				return c
			}
			// Each measurement makes its own markers, and markers of separate
			// measurements of one type are never compared, so markers measuring
			// the same type differ in their kind.
			if c := int(t1.AsTypeParameter().markerKind) - int(t2.AsTypeParameter().markerKind); c != 0 {
				return c
			}
		}
		if t1.objectFlags&ObjectFlagsMarkerType != 0 && t2.objectFlags&ObjectFlagsMarkerType == 0 {
			return 1
		}
		if t1.objectFlags&ObjectFlagsMarkerType == 0 && t2.objectFlags&ObjectFlagsMarkerType != 0 {
			return -1
		}
		if c := compareTypeParameterOrigins(t1, t2); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsIndex != 0:
		if c := CompareTypes(t1.AsIndexType().target, t2.AsIndexType().target); c != 0 {
			return c
		}
		if c := int(t1.AsIndexType().indexFlags) - int(t2.AsIndexType().indexFlags); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsIndexedAccess != 0:
		if c := CompareTypes(t1.AsIndexedAccessType().objectType, t2.AsIndexedAccessType().objectType); c != 0 {
			return c
		}
		if c := CompareTypes(t1.AsIndexedAccessType().indexType, t2.AsIndexedAccessType().indexType); c != 0 {
			return c
		}
		if c := int(t1.AsIndexedAccessType().accessFlags) - int(t2.AsIndexedAccessType().accessFlags); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsConditional != 0:
		if c := t1.checker.compareNodes(t1.AsConditionalType().root.node.AsNode(), t2.AsConditionalType().root.node.AsNode()); c != 0 {
			return c
		}
		if c := compareTypeMappers(t1.AsConditionalType().mapper, t2.AsConditionalType().mapper); c != 0 {
			return c
		}
		if a, b := t1.objectFlags&ObjectFlagsConditionalForConstraint, t2.objectFlags&ObjectFlagsConditionalForConstraint; a != b {
			return cmp.Compare(a, b)
		}
	case t1.flags&TypeFlagsSubstitution != 0:
		if c := CompareTypes(t1.AsSubstitutionType().baseType, t2.AsSubstitutionType().baseType); c != 0 {
			return c
		}
		if c := CompareTypes(t1.AsSubstitutionType().constraint, t2.AsSubstitutionType().constraint); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsTemplateLiteral != 0:
		if c := slices.Compare(t1.AsTemplateLiteralType().texts, t2.AsTemplateLiteralType().texts); c != 0 {
			return c
		}
		if c := compareTypeLists(t1.AsTemplateLiteralType().types, t2.AsTemplateLiteralType().types); c != 0 {
			return c
		}
	case t1.flags&TypeFlagsStringMapping != 0:
		if c := CompareTypes(t1.AsStringMappingType().target, t2.AsStringMappingType().target); c != 0 {
			return c
		}
	}
	// Types implied by binding patterns are ordered by their patterns.
	if t1.flags&TypeFlagsObject != 0 {
		p1 := t1.checker.patternForType[t1]
		p2 := t2.checker.patternForType[t2]
		if c := t1.checker.compareNodes(p1, p2); c != 0 {
			return c
		}
	}
	// Fresh literal types follow their regular counterparts.
	if t1.flags&TypeFlagsFreshable != 0 {
		if f1, f2 := isFreshLiteralType(t1), isFreshLiteralType(t2); f1 != f2 {
			return core.IfElse(f1, 1, -1)
		}
	}
	// Types created with the checker, such as the intrinsic types, have IDs up
	// to builtinTypeCount and a fixed creation order, so a comparison involving
	// one of them can fall back to IDs. Other types are created in the order
	// code is checked, so their IDs cannot order them.
	debug.Assert(min(t1.id, t2.id) <= t1.checker.builtinTypeCount, "Cannot order distinct types that compare as equal")
	return int(t1.id) - int(t2.id)
}

func getSortOrderFlags(t *Type) int {
	// Return TypeFlagsEnum for all enum-like unit types (they'll be sorted by their symbols)
	if t.flags&(TypeFlagsEnumLiteral|TypeFlagsEnum) != 0 && t.flags&TypeFlagsUnion == 0 {
		return int(TypeFlagsEnum)
	}
	return int(t.flags)
}

func compareTypeNames(t1, t2 *Type) int {
	s1 := getTypeNameSymbol(t1)
	s2 := getTypeNameSymbol(t2)
	if s1 == s2 {
		return compareTypeLists(t1.alias.TypeArguments(), t2.alias.TypeArguments())
	}
	if s1 == nil {
		return 1
	}
	if s2 == nil {
		return -1
	}
	if c := strings.Compare(s1.Name(), s2.Name()); c != 0 {
		return c
	}
	// Keep distinct same-named declarations together before comparing alias arguments or structure.
	return t1.checker.compareSymbols(s1, s2)
}

func getTypeNameSymbol(t *Type) *ast.Symbol {
	if t.alias != nil {
		return t.alias.symbol
	}
	if t.flags&(TypeFlagsTypeParameter|TypeFlagsStringMapping) != 0 || t.objectFlags&(ObjectFlagsClassOrInterface|ObjectFlagsReference) != 0 {
		return t.symbol
	}
	return nil
}

func getObjectTypeName(t *Type) *ast.Symbol {
	if t.objectFlags&(ObjectFlagsClassOrInterface|ObjectFlagsReference) != 0 {
		return t.symbol
	}
	return nil
}

func compareTupleTypes(t1, t2 *TupleType) int {
	if t1 == t2 {
		return 0
	}
	if t1.readonly != t2.readonly {
		return core.IfElse(t1.readonly, 1, -1)
	}
	if len(t1.elementInfos) != len(t2.elementInfos) {
		return len(t1.elementInfos) - len(t2.elementInfos)
	}
	for i := range t1.elementInfos {
		if c := int(t1.elementInfos[i].flags) - int(t2.elementInfos[i].flags); c != 0 {
			return c
		}
	}
	for i := range t1.elementInfos {
		if c := compareElementLabels(t1.elementInfos[i].labeledDeclaration, t2.elementInfos[i].labeledDeclaration); c != 0 {
			return c
		}
	}
	return 0
}

// compareTupleLabelDeclarations orders tuple targets that differ only in where
// their identically named labels are declared. The tuples must have the same
// arity, which callers establish by comparing with compareTupleTypes first.
func (c *Checker) compareTupleLabelDeclarations(t1, t2 *TupleType) int {
	for i := range t1.elementInfos {
		if r := c.compareNodes(t1.elementInfos[i].labeledDeclaration, t2.elementInfos[i].labeledDeclaration); r != 0 {
			return r
		}
	}
	return 0
}

func compareElementLabels(n1, n2 *ast.Node) int {
	if n1 == n2 {
		return 0
	}
	if n1 == nil {
		return -1
	}
	if n2 == nil {
		return 1
	}
	return strings.Compare(n1.Name().Text(), n2.Name().Text())
}

// The flags set when anonymous object types, such as object literal types,
// object rest types, and types derived from them, are created.
const objectCreationFlags = ObjectFlagsObjectLiteral | ObjectFlagsFreshLiteral | ObjectFlagsJSLiteral | ObjectFlagsArrayLiteral |
	ObjectFlagsContainsSpread | ObjectFlagsObjectLiteralPatternWithComputedProperties | ObjectFlagsNonInferrableType |
	ObjectFlagsContainsWideningType | ObjectFlagsContainsObjectOrArrayLiteral | ObjectFlagsObjectRestType

func hasObjectLiteralMembers(t *Type) bool {
	d := t.AsObjectType()
	if d.target != nil || d.mapper != nil {
		return false
	}
	if t.symbol == nil {
		// Types implied by binding patterns and their widened copies have no symbol.
		return t.objectFlags&ObjectFlagsAnonymous != 0
	}
	return t.symbol.Flags()&ast.SymbolFlagsObjectLiteral != 0
}

// compareObjectMembers orders resolved object types by the declarations,
// names, flags, and check flags of their members, with withTypes by the types
// and name types of the members of object literal types, which are set when
// the members are created, and then by their index signatures. Each type has
// its own member symbols, so members are compared by these, pairwise, as
// getNamedMembers sorts the properties.
func compareObjectMembers(t1, t2 *Type, withTypes bool) int {
	debug.Assert(t1.objectFlags&t2.objectFlags&ObjectFlagsMembersResolved != 0, "Members compared for order must be set when the type is created")
	c := t1.checker
	p1 := t1.AsStructuredType().properties
	p2 := t2.AsStructuredType().properties
	if n := len(p1) - len(p2); n != 0 {
		return n
	}
	for i, s1 := range p1 {
		s2 := p2[i]
		if r := c.compareSymbolDeclarationsAndNames(s1, s2); r != 0 {
			return r
		}
		if r := cmp.Compare(s1.Flags(), s2.Flags()); r != 0 {
			return r
		}
		if r := cmp.Compare(symbolOrderCheckFlags(s1), symbolOrderCheckFlags(s2)); r != 0 {
			return r
		}
		if withTypes {
			if r := CompareTypes(c.peekTypeOfObjectLiteralMember(s1), c.peekTypeOfObjectLiteralMember(s2)); r != 0 {
				return r
			}
			if r := CompareTypes(c.nameTypeOfObjectLiteralMember(s1), c.nameTypeOfObjectLiteralMember(s2)); r != 0 {
				return r
			}
		}
	}
	return c.compareIndexInfos(t1.AsStructuredType().getIndexInfos(), t2.AsStructuredType().getIndexInfos())
}

// compareObjectMemberSymbols orders object types by their member symbols, in
// member table order. Types derived from others, such as spreads, are interned
// by their member symbols and the order of their member tables, so two of
// them can differ only there.
func compareObjectMemberSymbols(t1, t2 *Type) int {
	c := t1.checker
	n1, members1 := membersInTableOrder(t1)
	n2, members2 := membersInTableOrder(t2)
	if n := n1 - n2; n != 0 {
		return n
	}
	next2, stop := iter.Pull(members2)
	defer stop()
	for s1 := range members1 {
		s2, _ := next2()
		if r := c.compareSymbols(s1, s2); r != 0 {
			return r
		}
	}
	return 0
}

func membersInTableOrder(t *Type) (int, iter.Seq[*ast.Symbol]) {
	d := t.AsStructuredType()
	if d.members != nil {
		return d.members.Len(), d.members.Values()
	}
	properties := d.getProperties()
	return len(properties), slices.Values(properties)
}

func (c *Checker) compareIndexInfos(infos1, infos2 []*IndexInfo) int {
	if n := len(infos1) - len(infos2); n != 0 {
		return n
	}
	for i, info1 := range infos1 {
		info2 := infos2[i]
		if r := CompareTypes(info1.keyType, info2.keyType); r != 0 {
			return r
		}
		if r := CompareTypes(info1.valueType, info2.valueType); r != 0 {
			return r
		}
		if info1.isReadonly != info2.isReadonly {
			return core.IfElse(info1.isReadonly, 1, -1)
		}
		if r := c.compareNodes(info1.declaration, info2.declaration); r != 0 {
			return r
		}
		if n := len(info1.components) - len(info2.components); n != 0 {
			return n
		}
		for j, n1 := range info1.components {
			if r := c.compareNodes(n1, info2.components[j]); r != 0 {
				return r
			}
		}
	}
	return 0
}

type typeParameterOrigin int

const (
	typeParameterOriginDeclared typeParameterOrigin = iota
	typeParameterOriginThis
	typeParameterOriginDistributed
	typeParameterOriginRestrictive
	typeParameterOriginTupleElement
	typeParameterOriginClone
)

func getTypeParameterOrigin(tp *TypeParameter) typeParameterOrigin {
	switch {
	case tp.isThisType:
		return typeParameterOriginThis
	case tp.isDistributed:
		return typeParameterOriginDistributed
	case tp.origin != nil && tp.origin.flags&TypeFlagsTypeParameter != 0:
		return typeParameterOriginRestrictive
	case tp.origin != nil:
		return typeParameterOriginTupleElement
	case tp.target != nil:
		return typeParameterOriginClone
	}
	return typeParameterOriginDeclared
}

// Type parameters that share a symbol are copies derived from a common original,
// and are ordered by how they were derived.
func compareTypeParameterOrigins(t1, t2 *Type) int {
	p1 := t1.AsTypeParameter()
	p2 := t2.AsTypeParameter()
	o1 := getTypeParameterOrigin(p1)
	o2 := getTypeParameterOrigin(p2)
	if o1 != o2 {
		return int(o1) - int(o2)
	}
	switch o1 {
	case typeParameterOriginThis:
		// Tuple this types have no symbol; their constraint is the tuple target,
		// initialized at creation.
		if t1.symbol == nil {
			return CompareTypes(p1.constraint, p2.constraint)
		}
	case typeParameterOriginDistributed:
		return CompareTypes(p1.distributedType, p2.distributedType)
	case typeParameterOriginRestrictive:
		return CompareTypes(p1.origin, p2.origin)
	case typeParameterOriginTupleElement:
		// The type arguments of a tuple target are its element type
		// parameters, so the targets are compared by their elements and
		// labels without comparing them as types.
		o1, o2 := p1.origin.AsTupleType(), p2.origin.AsTupleType()
		if c := compareTupleTypes(o1, o2); c != 0 {
			return c
		}
		if c := t1.checker.compareTupleLabelDeclarations(o1, o2); c != 0 {
			return c
		}
		return slices.Index(o1.allTypeParameters, t1) - slices.Index(o2.allTypeParameters, t2)
	case typeParameterOriginClone:
		if c := CompareTypes(p1.target, p2.target); c != 0 {
			return c
		}
		return compareTypeMappers(getCloneOuterMapper(t1), getCloneOuterMapper(t2))
	}
	return 0
}

// A cloned type parameter's mapper maps its target to the clone itself,
// optionally followed by the instantiation the clone was made for. Return only
// the latter so comparisons don't recurse into the clone.
func getCloneOuterMapper(t *Type) *TypeMapper {
	m := t.AsTypeParameter().mapper
	if m == nil {
		return nil
	}
	if m.Kind() == TypeMapperKindComposite {
		cm := castTypeMapper[CompositeTypeMapper](m, TypeMapperKindComposite)
		if mapperTargetsType(cm.m1, t) {
			return cm.m2
		}
	}
	if mapperTargetsType(m, t) {
		return nil
	}
	return m
}

func mapperTargetsType(m *TypeMapper, t *Type) bool {
	switch m.Kind() {
	case TypeMapperKindSimple:
		return castTypeMapper[SimpleTypeMapper](m, TypeMapperKindSimple).target == t
	case TypeMapperKindArray:
		return slices.Contains(castTypeMapper[ArrayTypeMapper](m, TypeMapperKindArray).targets, t)
	}
	return false
}

func compareTypeLists(s1, s2 []*Type) int {
	if len(s1) != len(s2) {
		return len(s1) - len(s2)
	}
	for i, t1 := range s1 {
		if c := CompareTypes(t1, s2[i]); c != 0 {
			return c
		}
	}
	return 0
}

func compareTypeMappers(m1, m2 *TypeMapper) int {
	if m1 == m2 {
		return 0
	}
	if m1 == nil {
		return 1
	}
	if m2 == nil {
		return -1
	}
	kind1 := comparableMapperKind(m1.Kind())
	kind2 := comparableMapperKind(m2.Kind())
	if kind1 != kind2 {
		return int(kind1) - int(kind2)
	}
	switch kind1 {
	case TypeMapperKindSimple:
		m1 := castTypeMapper[SimpleTypeMapper](m1, TypeMapperKindSimple)
		m2 := castTypeMapper[SimpleTypeMapper](m2, TypeMapperKindSimple)
		if c := CompareTypes(m1.source, m2.source); c != 0 {
			return c
		}
		return CompareTypes(m1.target, m2.target)
	case TypeMapperKindArray:
		m1 := castTypeMapper[ArrayTypeMapper](m1, TypeMapperKindArray)
		m2 := castTypeMapper[ArrayTypeMapper](m2, TypeMapperKindArray)
		if c := compareTypeLists(m1.sources, m2.sources); c != 0 {
			return c
		}
		return compareTypeLists(m1.targets, m2.targets)
	case TypeMapperKindMerged:
		m1 := castTypeMapper[MergedTypeMapper](m1, TypeMapperKindMerged)
		m2 := castTypeMapper[MergedTypeMapper](m2, TypeMapperKindMerged)
		if c := compareTypeMappers(m1.m1, m2.m1); c != 0 {
			return c
		}
		return compareTypeMappers(m1.m2, m2.m2)
	case TypeMapperKindComposite:
		m1 := castTypeMapper[CompositeTypeMapper](m1, TypeMapperKindComposite)
		m2 := castTypeMapper[CompositeTypeMapper](m2, TypeMapperKindComposite)
		if c := compareTypeMappers(m1.m1, m2.m1); c != 0 {
			return c
		}
		return compareTypeMappers(m1.m2, m2.m2)
	}
	return 0
}

// Only simple, array, merged, and composite mappers have a structural
// ordering; all other kinds compare as equal.
func comparableMapperKind(kind TypeMapperKind) TypeMapperKind {
	switch kind {
	case TypeMapperKindSimple, TypeMapperKindArray, TypeMapperKindMerged, TypeMapperKindComposite:
		return kind
	}
	return TypeMapperKindUnknown
}

func getDeclarationModifierFlagsFromSymbol(s *ast.Symbol) ast.ModifierFlags {
	return getDeclarationModifierFlagsFromSymbolEx(s, false /*isWrite*/)
}

func getDeclarationModifierFlagsFromSymbolEx(s *ast.Symbol, isWrite bool) ast.ModifierFlags {
	if s.CheckFlags()&ast.CheckFlagsSynthetic != 0 {
		var accessModifier ast.ModifierFlags
		switch {
		case !isWrite && s.CheckFlags()&ast.CheckFlagsContainsPublic != 0 || isWrite && s.CheckFlags()&ast.CheckFlagsContainsWritePublic != 0:
			accessModifier = ast.ModifierFlagsPublic
		case !isWrite && s.CheckFlags()&ast.CheckFlagsContainsProtected != 0 || isWrite && s.CheckFlags()&ast.CheckFlagsContainsWriteProtected != 0:
			accessModifier = ast.ModifierFlagsProtected
		case !isWrite && s.CheckFlags()&ast.CheckFlagsContainsPrivate != 0 || isWrite && s.CheckFlags()&ast.CheckFlagsContainsWritePrivate != 0:
			accessModifier = ast.ModifierFlagsPrivate
		}
		if s.CheckFlags()&ast.CheckFlagsContainsStatic != 0 {
			return accessModifier | ast.ModifierFlagsStatic
		}
		return accessModifier
	}
	if s.ValueDeclaration() != nil {
		var declaration *ast.Node
		if isWrite {
			declaration = core.Find(s.Declarations(), ast.IsSetAccessorDeclaration)
		}
		if declaration == nil && s.Flags()&ast.SymbolFlagsGetAccessor != 0 {
			declaration = core.Find(s.Declarations(), ast.IsGetAccessorDeclaration)
		}
		if declaration == nil {
			declaration = s.ValueDeclaration()
		}
		flags := ast.GetCombinedModifierFlags(declaration)
		if s.Parent() != nil && s.Parent().Flags()&ast.SymbolFlagsClass != 0 {
			return flags
		}
		return flags & ^ast.ModifierFlagsAccessibilityModifier
	}
	if s.Flags()&ast.SymbolFlagsPrototype != 0 {
		return ast.ModifierFlagsPublic | ast.ModifierFlagsStatic
	}
	return ast.ModifierFlagsNone
}

func isExponentiationOperator(kind ast.Kind) bool {
	return kind == ast.KindAsteriskAsteriskToken
}

func isMultiplicativeOperator(kind ast.Kind) bool {
	return kind == ast.KindAsteriskToken || kind == ast.KindSlashToken || kind == ast.KindPercentToken
}

func isMultiplicativeOperatorOrHigher(kind ast.Kind) bool {
	return isExponentiationOperator(kind) || isMultiplicativeOperator(kind)
}

func isAdditiveOperator(kind ast.Kind) bool {
	return kind == ast.KindPlusToken || kind == ast.KindMinusToken
}

func isAdditiveOperatorOrHigher(kind ast.Kind) bool {
	return isAdditiveOperator(kind) || isMultiplicativeOperatorOrHigher(kind)
}

func isShiftOperator(kind ast.Kind) bool {
	return kind == ast.KindLessThanLessThanToken || kind == ast.KindGreaterThanGreaterThanToken ||
		kind == ast.KindGreaterThanGreaterThanGreaterThanToken
}

func isShiftOperatorOrHigher(kind ast.Kind) bool {
	return isShiftOperator(kind) || isAdditiveOperatorOrHigher(kind)
}

func isRelationalOperator(kind ast.Kind) bool {
	return kind == ast.KindLessThanToken || kind == ast.KindLessThanEqualsToken || kind == ast.KindGreaterThanToken ||
		kind == ast.KindGreaterThanEqualsToken || kind == ast.KindInstanceOfKeyword || kind == ast.KindInKeyword
}

func isRelationalOperatorOrHigher(kind ast.Kind) bool {
	return isRelationalOperator(kind) || isShiftOperatorOrHigher(kind)
}

func isEqualityOperator(kind ast.Kind) bool {
	return kind == ast.KindEqualsEqualsToken || kind == ast.KindEqualsEqualsEqualsToken ||
		kind == ast.KindExclamationEqualsToken || kind == ast.KindExclamationEqualsEqualsToken
}

func isEqualityOperatorOrHigher(kind ast.Kind) bool {
	return isEqualityOperator(kind) || isRelationalOperatorOrHigher(kind)
}

func isBitwiseOperator(kind ast.Kind) bool {
	return kind == ast.KindAmpersandToken || kind == ast.KindBarToken || kind == ast.KindCaretToken
}

func isBitwiseOperatorOrHigher(kind ast.Kind) bool {
	return isBitwiseOperator(kind) || isEqualityOperatorOrHigher(kind)
}

func isLogicalOperatorOrHigher(kind ast.Kind) bool {
	return ast.IsLogicalBinaryOperator(kind) || isBitwiseOperatorOrHigher(kind)
}

func isAssignmentOperatorOrHigher(kind ast.Kind) bool {
	return kind == ast.KindQuestionQuestionToken || isLogicalOperatorOrHigher(kind) || ast.IsAssignmentOperator(kind)
}

func isBinaryOperator(kind ast.Kind) bool {
	return isAssignmentOperatorOrHigher(kind) || kind == ast.KindCommaToken
}

func isObjectLiteralType(t *Type) bool {
	return t.objectFlags&ObjectFlagsObjectLiteral != 0
}

func isDeclarationReadonly(declaration *ast.Node) bool {
	return ast.GetCombinedModifierFlags(declaration)&ast.ModifierFlagsReadonly != 0 && !ast.IsParameterPropertyDeclaration(declaration, declaration.Parent)
}

// orderedSetMapThreshold is the size at which an orderedSet materializes its dedup map.
// Below this, contains() scans the values slice.
const orderedSetMapThreshold = 16

type orderedSet[T comparable] struct {
	valuesByKey map[T]struct{}
	values      []T
}

// Composite type construction often finds an existing interned type. Borrow
// workspace for normalization, and copy constituents only when publishing a
// new type. Each recursive construction borrows a separate set.
type temporaryTypeSet struct {
	orderedSet[*Type]
	inline [16]*Type
	next   *temporaryTypeSet
}

func (c *Checker) getTemporaryTypeSet() *temporaryTypeSet {
	set := c.freeTypeSets
	if set == nil {
		set = &temporaryTypeSet{}
		set.values = set.inline[:0]
	} else {
		c.freeTypeSets = set.next
		set.next = nil
	}
	return set
}

func (c *Checker) releaseTemporaryTypeSet(set *temporaryTypeSet) {
	clear(set.values)
	if cap(set.values) > len(set.inline) {
		clear(set.inline[:])
	}
	clear(set.valuesByKey)
	// Do not retain arbitrarily large temporary unions and their dedup maps.
	if cap(set.values) > 4096 {
		set.values = set.inline[:0]
		set.valuesByKey = nil
	} else {
		set.values = set.values[:0]
	}
	set.next = c.freeTypeSets
	c.freeTypeSets = set
}

// temporaryPropertyCounts counts property names in first-occurrence order.
type temporaryPropertyCounts struct {
	entries []propertyCount
	indices map[string]int32
	next    *temporaryPropertyCounts
}

type propertyCount struct {
	name  string
	count int32
}

func (p *temporaryPropertyCounts) Add(name string) {
	if i, ok := p.indices[name]; ok {
		p.entries[i].count++
		return
	}
	p.AddNew(name)
}

// AddNew adds a name known not to have been added yet, skipping the lookup.
func (p *temporaryPropertyCounts) AddNew(name string) {
	if p.indices == nil {
		p.indices = make(map[string]int32)
	}
	p.indices[name] = int32(len(p.entries))
	p.entries = append(p.entries, propertyCount{name: name, count: 1})
}

func (p *temporaryPropertyCounts) Count(name string) int {
	if i, ok := p.indices[name]; ok {
		return int(p.entries[i].count)
	}
	return 0
}

func (p *temporaryPropertyCounts) Size() int {
	return len(p.entries)
}

func (p *temporaryPropertyCounts) Clear() {
	clear(p.entries)
	p.entries = p.entries[:0]
	clear(p.indices)
}

func (c *Checker) getTemporaryPropertyCounts() *temporaryPropertyCounts {
	counts := c.freePropertyCounts
	if counts == nil {
		return &temporaryPropertyCounts{}
	}
	c.freePropertyCounts = counts.next
	counts.next = nil
	return counts
}

func (c *Checker) releaseTemporaryPropertyCounts(counts *temporaryPropertyCounts) {
	size := counts.Size()
	counts.Clear()
	// Recursive reductions borrow separate maps. Do not retain unusually
	// large property tables or references to their names in the free list.
	if size > 4096 {
		return
	}
	counts.next = c.freePropertyCounts
	c.freePropertyCounts = counts
}

func (s *orderedSet[T]) contains(value T) bool {
	if s.valuesByKey == nil {
		return slices.Contains(s.values, value)
	}
	_, ok := s.valuesByKey[value]
	return ok
}

func (s *orderedSet[T]) add(value T) {
	s.values = append(s.values, value)
	// Small sets are served by a linear scan over values; only materialize the map once the set
	// grows large enough for hashing to win.
	if s.valuesByKey == nil {
		if len(s.values) <= orderedSetMapThreshold {
			return
		}
		s.valuesByKey = make(map[T]struct{}, len(s.values))
		for _, v := range s.values[:len(s.values)-1] {
			s.valuesByKey[v] = struct{}{}
		}
	}
	s.valuesByKey[value] = struct{}{}
}

// replace preserves order. The caller must ensure newValue is not already in the set.
func (s *orderedSet[T]) replace(oldValue T, newValue T) bool {
	if !s.contains(oldValue) {
		return false
	}
	s.values[slices.Index(s.values, oldValue)] = newValue
	if s.valuesByKey != nil {
		delete(s.valuesByKey, oldValue)
		s.valuesByKey[newValue] = struct{}{}
	}
	return true
}

func getContainingFunctionOrClassStaticBlock(node *ast.Node) *ast.Node {
	return ast.FindAncestor(node.Parent, ast.IsFunctionLikeOrClassStaticBlockDeclaration)
}

func isNodeDescendantOf(node *ast.Node, ancestor *ast.Node) bool {
	for node != nil {
		if node == ancestor {
			return true
		}
		node = node.Parent
	}
	return false
}

func isTypeUsableAsPropertyName(t *Type) bool {
	return t.flags&TypeFlagsStringOrNumberLiteralOrUnique != 0
}

/**
 * Gets the symbolic name for a member from its type.
 */
func getPropertyNameFromType(t *Type) string {
	switch {
	case t.flags&TypeFlagsStringLiteral != 0:
		return t.AsLiteralType().value.(string)
	case t.flags&TypeFlagsNumberLiteral != 0:
		return t.AsLiteralType().value.(jsnum.Number).String()
	case t.flags&TypeFlagsUniqueESSymbol != 0:
		return t.AsUniqueESSymbolType().name
	}
	panic("Unhandled case in getPropertyNameFromType")
}

func isThisProperty(node *ast.Node) bool {
	return (ast.IsPropertyAccessExpression(node) || ast.IsElementAccessExpression(node)) && node.Expression().Kind == ast.KindThisKeyword
}

func isValidNumberString(s string, roundTripOnly bool) bool {
	if s == "" {
		return false
	}
	n := jsnum.FromString(s)
	return !n.IsNaN() && !n.IsInf() && (!roundTripOnly || n.String() == s)
}

func isValidBigIntString(s string, roundTripOnly bool) bool {
	if s == "" {
		return false
	}
	scanner := scanner.NewScanner()
	scanner.SetSkipTrivia(false)
	success := true
	scanner.SetOnError(func(diagnostic *diagnostics.Message, start, length int, args ...any) {
		success = false
	})
	scanner.SetText(s + "n")
	result := scanner.Scan()
	negative := result == ast.KindMinusToken
	if negative {
		result = scanner.Scan()
	}
	flags := scanner.TokenFlags()
	// validate that
	// * scanning proceeded without error
	// * a bigint can be scanned, and that when it is scanned, it is
	// * the full length of the input string (so the scanner is one character beyond the augmented input length)
	// * it does not contain a numeric separator (the `BigInt` constructor does not accept a numeric separator in its input)
	return success && result == ast.KindBigIntLiteral && scanner.TokenEnd() == len(s)+1 && flags&ast.TokenFlagsContainsSeparator == 0 &&
		(!roundTripOnly || s == pseudoBigIntToString(jsnum.NewPseudoBigInt(jsnum.ParsePseudoBigInt(scanner.TokenValue()), negative)))
}

func isValidESSymbolDeclaration(node *ast.Node) bool {
	if ast.IsVariableDeclaration(node) {
		return ast.IsVarConst(node) && ast.IsIdentifier(node.AsVariableDeclaration().Name()) && isVariableDeclarationInVariableStatement(node)
	}
	if ast.IsPropertyDeclaration(node) {
		return hasReadonlyModifier(node) && ast.HasStaticModifier(node)
	}
	return ast.IsPropertySignatureDeclaration(node) && hasReadonlyModifier(node)
}

func isVariableDeclarationInVariableStatement(node *ast.Node) bool {
	return ast.IsVariableDeclarationList(node.Parent) && ast.IsVariableStatement(node.Parent.Parent)
}

func IsKnownSymbol(symbol *ast.Symbol) bool {
	return isLateBoundName(symbol.Name())
}

func IsPrivateIdentifierSymbol(symbol *ast.Symbol) bool {
	if symbol == nil {
		return false
	}
	return strings.HasPrefix(symbol.Name(), ast.InternalSymbolNamePrefix+"#")
}

func isLateBoundName(name string) bool {
	return len(name) >= 2 && name[0] == '\xfe' && name[1] == '@'
}

func isObjectOrArrayLiteralType(t *Type) bool {
	return t.objectFlags&(ObjectFlagsObjectLiteral|ObjectFlagsArrayLiteral) != 0
}

func getContainingClassExcludingClassDecorators(node *ast.Node) *ast.ClassLikeDeclaration {
	decorator := ast.FindAncestorOrQuit(node.Parent, func(n *ast.Node) ast.FindAncestorResult {
		if ast.IsClassLike(n) {
			return ast.FindAncestorQuit
		}
		if ast.IsDecorator(n) {
			return ast.FindAncestorTrue
		}
		return ast.FindAncestorFalse
	})
	if decorator != nil && ast.IsClassLike(decorator.Parent) {
		return ast.GetContainingClass(decorator.Parent)
	}
	if decorator != nil {
		return ast.GetContainingClass(decorator)
	}
	return ast.GetContainingClass(node)
}

func isThisTypeParameter(t *Type) bool {
	return t.flags&TypeFlagsTypeParameter != 0 && t.AsTypeParameter().isThisType
}

func isClassInstanceProperty(node *ast.Node) bool {
	if ast.IsInJSFile(node) && ast.IsExpandoPropertyDeclaration(node) {
		left := node.AsBinaryExpression().Left
		return (!ast.IsBindableStaticAccessExpression(left, false /*excludeThisKeyword*/) || !ast.IsPrototypeAccess(left.Expression())) &&
			!ast.IsBindableStaticNameExpression(left, true /*excludeThisKeyword*/)
	}
	return node.Parent != nil && ast.IsClassLike(node.Parent) && ast.IsPropertyDeclaration(node) && !ast.HasAccessorModifier(node)
}

func isThisInitializedObjectBindingExpression(node *ast.Node) bool {
	return node != nil && (ast.IsShorthandPropertyAssignment(node) || ast.IsPropertyAssignment(node)) && ast.IsBinaryExpression(node.Parent.Parent) &&
		node.Parent.Parent.AsBinaryExpression().OperatorToken.Kind == ast.KindEqualsToken &&
		node.Parent.Parent.AsBinaryExpression().Right.Kind == ast.KindThisKeyword
}

func isThisInitializedDeclaration(node *ast.Node) bool {
	return node != nil && ast.IsVariableDeclaration(node) && node.Initializer() != nil && node.Initializer().Kind == ast.KindThisKeyword
}

func isInfinityOrNaNString(name string) bool {
	return name == "Infinity" || name == "-Infinity" || name == "NaN"
}

func (c *Checker) isConstantVariable(symbol *ast.Symbol) bool {
	return symbol.Flags()&ast.SymbolFlagsVariable != 0 && (c.getDeclarationNodeFlagsFromSymbol(symbol)&ast.NodeFlagsConstant) != 0
}

func (c *Checker) isParameterOrMutableLocalVariable(symbol *ast.Symbol) bool {
	// Return true if symbol is a parameter, a catch clause variable, or a mutable local variable
	if symbol.ValueDeclaration() != nil {
		declaration := ast.GetRootDeclaration(symbol.ValueDeclaration())
		return declaration != nil && (ast.IsParameterDeclaration(declaration) || ast.IsVariableDeclaration(declaration) && (ast.IsCatchClause(declaration.Parent) || c.isMutableLocalVariableDeclaration(declaration)))
	}
	return false
}

func (c *Checker) isMutableLocalVariableDeclaration(declaration *ast.Node) bool {
	// Return true if symbol is a non-exported and non-global `let` variable
	return declaration.Parent.Flags&ast.NodeFlagsLet != 0 && !(ast.GetCombinedModifierFlags(declaration)&ast.ModifierFlagsExport != 0 || declaration.Parent.Parent.Kind == ast.KindVariableStatement && ast.IsGlobalSourceFile(declaration.Parent.Parent.Parent))
}

func isInAmbientOrTypeNode(node *ast.Node) bool {
	return node.Flags&ast.NodeFlagsAmbient != 0 || ast.FindAncestor(node, func(n *ast.Node) bool {
		return ast.IsInterfaceDeclaration(n) || ast.IsTypeOrJSTypeAliasDeclaration(n) || ast.IsTypeLiteralNode(n)
	}) != nil
}

func isLiteralExpressionOfObject(node *ast.Node) bool {
	switch node.Kind {
	case ast.KindObjectLiteralExpression, ast.KindArrayLiteralExpression, ast.KindRegularExpressionLiteral,
		ast.KindFunctionExpression, ast.KindClassExpression:
		return true
	}
	return false
}

func canHaveFlowNode(node *ast.Node) bool {
	return node.FlowNodeData() != nil
}

func isNonNullAccess(node *ast.Node) bool {
	return ast.IsAccessExpression(node) && ast.IsNonNullExpression(node.Expression())
}

func getBindingElementPropertyName(node *ast.Node) *ast.Node {
	return node.PropertyNameOrName()
}

func isCallChain(node *ast.Node) bool {
	return ast.IsCallExpression(node) && node.Flags&ast.NodeFlagsOptionalChain != 0
}

func (c *Checker) callLikeExpressionMayHaveTypeArguments(node *ast.Node) bool {
	return ast.IsCallOrNewExpression(node) || ast.IsTaggedTemplateExpression(node) || ast.IsJsxOpeningLikeElement(node)
}

func isSuperCall(n *ast.Node) bool {
	return ast.IsCallExpression(n) && n.Expression().Kind == ast.KindSuperKeyword
}

func getMembersOfDeclaration(node *ast.Node) []*ast.Node {
	switch node.Kind {
	case ast.KindInterfaceDeclaration, ast.KindClassDeclaration, ast.KindClassExpression, ast.KindTypeLiteral:
		return node.Members()
	case ast.KindObjectLiteralExpression:
		return node.Properties()
	}
	return nil
}

func isInRightSideOfImportOrExportAssignment(node *ast.EntityName) bool {
	for node.Parent.Kind == ast.KindQualifiedName {
		node = node.Parent
	}

	return node.Parent.Kind == ast.KindImportEqualsDeclaration && node.Parent.AsImportEqualsDeclaration().ModuleReference == node ||
		node.Parent.Kind == ast.KindExportAssignment && node.Parent.Expression() == node
}

func isJsxIntrinsicTagName(tagName *ast.Node) bool {
	return ast.IsIdentifier(tagName) && scanner.IsIntrinsicJsxName(tagName.Text()) || ast.IsJsxNamespacedName(tagName)
}

func getContainingObjectLiteral(f *ast.SignatureDeclaration) *ast.Node {
	if (f.Kind == ast.KindMethodDeclaration ||
		f.Kind == ast.KindGetAccessor ||
		f.Kind == ast.KindSetAccessor) && f.Parent.Kind == ast.KindObjectLiteralExpression {
		return f.Parent
	} else if f.Kind == ast.KindFunctionExpression && f.Parent.Kind == ast.KindPropertyAssignment {
		return f.Parent.Parent
	}
	return nil
}

func isImportTypeQualifierPart(node *ast.Node) *ast.Node {
	parent := node.Parent
	for ast.IsQualifiedName(parent) {
		node = parent
		parent = parent.Parent
	}

	if parent != nil && parent.Kind == ast.KindImportType && parent.AsImportTypeNode().Qualifier == node {
		return parent
	}

	return nil
}

func isInNameOfExpressionWithTypeArgumentsOrHeritageTypeReference(node *ast.Node) bool {
	for node.Parent.Kind == ast.KindPropertyAccessExpression || node.Parent.Kind == ast.KindQualifiedName {
		node = node.Parent
	}

	return node.Parent.Kind == ast.KindExpressionWithTypeArguments ||
		ast.IsNameOfHeritageClauseTypeReference(node)
}

func getIndexSymbolFromSymbolTable(symbolTable ast.SymbolTable) *ast.Symbol {
	return symbolTable.Get(ast.InternalSymbolNameIndex)
}

// Indicates whether the result of an `Expression` will be unused.
// NOTE: This requires a node with a valid `parent` pointer.
func expressionResultIsUnused(node *ast.Node) bool {
	for {
		parent := node.Parent
		// walk up parenthesized expressions, but keep a pointer to the top-most parenthesized expression
		if ast.IsParenthesizedExpression(parent) {
			node = parent
			continue
		}
		// result is unused in an expression statement, `void` expression, or the initializer or incrementer of a `for` loop
		if ast.IsExpressionStatement(parent) || ast.IsVoidExpression(parent) || ast.IsForStatement(parent) && (parent.Initializer() == node || parent.AsForStatement().Incrementor == node) {
			return true
		}
		if ast.IsBinaryExpression(parent) && parent.AsBinaryExpression().OperatorToken.Kind == ast.KindCommaToken {
			// left side of comma is always unused
			if node == parent.AsBinaryExpression().Left {
				return true
			}
			// right side of comma is unused if parent is unused
			node = parent
			continue
		}
		return false
	}
}

func pseudoBigIntToString(value jsnum.PseudoBigInt) string {
	return value.String()
}

func getSuperContainer(node *ast.Node, stopOnFunctions bool) *ast.Node {
	for {
		node = node.Parent
		if node == nil {
			return nil
		}
		switch node.Kind {
		case ast.KindComputedPropertyName:
			node = node.Parent
		case ast.KindFunctionDeclaration, ast.KindFunctionExpression, ast.KindArrowFunction:
			if !stopOnFunctions {
				continue
			}
			fallthrough
		case ast.KindPropertyDeclaration, ast.KindPropertySignature, ast.KindMethodDeclaration, ast.KindMethodSignature, ast.KindConstructor,
			ast.KindGetAccessor, ast.KindSetAccessor, ast.KindClassStaticBlockDeclaration:
			return node
		case ast.KindDecorator:
			// Decorators are always applied outside of the body of a class or method.
			if ast.IsParameterDeclaration(node.Parent) && ast.IsClassElement(node.Parent.Parent) {
				// If the decorator's parent is a Parameter, we resolve the this container from
				// the grandparent class declaration.
				node = node.Parent.Parent
			} else if ast.IsClassElement(node.Parent) {
				// If the decorator's parent is a class element, we resolve the 'this' container
				// from the parent class declaration.
				node = node.Parent
			}
		}
	}
}

func forEachYieldExpression(body *ast.Node, visitor func(expr *ast.Node) bool) bool {
	var traverse func(*ast.Node) bool
	traverse = func(node *ast.Node) bool {
		switch node.Kind {
		case ast.KindYieldExpression:
			if visitor(node) {
				return true
			}
			operand := node.Expression()
			if operand == nil {
				return false
			}
			return traverse(operand)
		case ast.KindEnumDeclaration, ast.KindInterfaceDeclaration, ast.KindModuleDeclaration, ast.KindTypeAliasDeclaration:
			// These are not allowed inside a generator now, but eventually they may be allowed
			// as local types. Regardless, skip them to avoid the work.
		default:
			if ast.IsFunctionLike(node) {
				if node.Name() != nil && ast.IsComputedPropertyName(node.Name()) {
					// Note that we will not include methods/accessors of a class because they would require
					// first descending into the class. This is by design.
					return traverse(node.Name().Expression())
				}
			} else if !ast.IsPartOfTypeNode(node) {
				// This is the general case, which should include mostly expressions and statements.
				// Also includes NodeArrays.
				return node.ForEachChild(traverse)
			}
		}
		return false
	}
	return traverse(body)
}

func getEnclosingContainer(node *ast.Node) *ast.Node {
	return ast.FindAncestor(node.Parent, func(n *ast.Node) bool {
		return binder.GetContainerFlags(n)&binder.ContainerFlagsIsContainer != 0
	})
}

func getDeclarationsOfKind(symbol *ast.Symbol, kind ast.Kind) []*ast.Node {
	return core.Filter(symbol.Declarations(), func(d *ast.Node) bool { return d.Kind == kind })
}

func hasType(node *ast.Node) bool {
	return node.Type() != nil
}

func getNonRestParameterCount(sig *Signature) int {
	return len(sig.parameters) - core.IfElse(signatureHasRestParameter(sig), 1, 0)
}

func minAndMax[T any](slice []T, getValue func(value T) int) (int, int) {
	var minValue, maxValue int
	for i, element := range slice {
		value := getValue(element)
		if i == 0 {
			minValue = value
			maxValue = value
		} else {
			minValue = min(minValue, value)
			maxValue = max(maxValue, value)
		}
	}
	return minValue, maxValue
}

type FeatureMapEntry struct {
	lib   string
	props []string
}

var getFeatureMap = sync.OnceValue(func() map[string][]FeatureMapEntry {
	return map[string][]FeatureMapEntry{
		"Array": {
			{lib: "es2015", props: []string{"find", "findIndex", "fill", "copyWithin", "entries", "keys", "values"}},
			{lib: "es2016", props: []string{"includes"}},
			{lib: "es2019", props: []string{"flat", "flatMap"}},
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Iterator": {
			{lib: "es2015", props: []string{}},
		},
		"IteratorConstructor": {
			{lib: "es2026", props: []string{"concat"}},
		},
		"RawJSON": {
			{lib: "es2026", props: []string{}},
		},
		"JSON": {
			{lib: "es2026", props: []string{"isRawJSON", "rawJSON"}},
		},
		"AsyncIterator": {
			{lib: "es2015", props: []string{}},
		},
		"ArrayBuffer": {
			{lib: "es2024", props: []string{
				"maxByteLength",
				"resizable",
				"resize",
				"detached",
				"transfer",
				"transferToFixedLength",
			}},
		},
		"Atomics": {
			{lib: "es2017", props: []string{
				"add",
				"and",
				"compareExchange",
				"exchange",
				"isLockFree",
				"load",
				"or",
				"store",
				"sub",
				"wait",
				"notify",
				"xor",
			}},
			{lib: "es2024", props: []string{
				"waitAsync",
			}},
		},
		"SharedArrayBuffer": {
			{lib: "es2017", props: []string{
				"byteLength",
				"slice",
			}},
			{lib: "es2024", props: []string{
				"growable",
				"maxByteLength",
				"grow",
			}},
		},
		"AsyncIterable": {
			{lib: "es2018", props: []string{}},
		},
		"AsyncIterableIterator": {
			{lib: "es2018", props: []string{}},
		},
		"AsyncGenerator": {
			{lib: "es2018", props: []string{}},
		},
		"AsyncGeneratorFunction": {
			{lib: "es2018", props: []string{}},
		},
		"RegExp": {
			{lib: "es2015", props: []string{"flags", "sticky", "unicode"}},
			{lib: "es2018", props: []string{"dotAll"}},
			{lib: "es2024", props: []string{"unicodeSets"}},
		},
		"RegExpConstructor": {
			{lib: "es2025", props: []string{"escape"}},
		},
		"Reflect": {
			{lib: "es2015", props: []string{"apply", "construct", "defineProperty", "deleteProperty", "get", "getOwnPropertyDescriptor", "getPrototypeOf", "has", "isExtensible", "ownKeys", "preventExtensions", "set", "setPrototypeOf"}},
		},
		"ArrayConstructor": {
			{lib: "es2015", props: []string{"from", "of"}},
			{lib: "es2026", props: []string{"fromAsync"}},
		},
		"ObjectConstructor": {
			{lib: "es2015", props: []string{"assign", "getOwnPropertySymbols", "keys", "is", "setPrototypeOf"}},
			{lib: "es2017", props: []string{"values", "entries", "getOwnPropertyDescriptors"}},
			{lib: "es2019", props: []string{"fromEntries"}},
			{lib: "es2022", props: []string{"hasOwn"}},
			{lib: "es2024", props: []string{"groupBy"}},
		},
		"NumberConstructor": {
			{lib: "es2015", props: []string{"isFinite", "isInteger", "isNaN", "isSafeInteger", "parseFloat", "parseInt"}},
		},
		"Math": {
			{lib: "es2015", props: []string{"clz32", "imul", "sign", "log10", "log2", "log1p", "expm1", "cosh", "sinh", "tanh", "acosh", "asinh", "atanh", "hypot", "trunc", "fround", "cbrt"}},
			{lib: "es2025", props: []string{"f16round"}},
			{lib: "es2026", props: []string{"sumPrecise"}},
		},
		"Map": {
			{lib: "es2015", props: []string{"entries", "keys", "values"}},
			{lib: "es2026", props: []string{
				"getOrInsert",
				"getOrInsertComputed",
			}},
		},
		"MapConstructor": {
			{lib: "es2024", props: []string{"groupBy"}},
		},
		"Set": {
			{lib: "es2015", props: []string{"entries", "keys", "values"}},
			{lib: "es2025", props: []string{
				"union",
				"intersection",
				"difference",
				"symmetricDifference",
				"isSubsetOf",
				"isSupersetOf",
				"isDisjointFrom",
			}},
		},
		"PromiseConstructor": {
			{lib: "es2015", props: []string{"all", "race", "reject", "resolve"}},
			{lib: "es2020", props: []string{"allSettled"}},
			{lib: "es2021", props: []string{"any"}},
			{lib: "es2024", props: []string{"withResolvers"}},
			{lib: "es2025", props: []string{"try"}},
		},
		"Symbol": {
			{lib: "es2015", props: []string{"for", "keyFor"}},
			{lib: "es2019", props: []string{"description"}},
		},
		"WeakMap": {
			{lib: "es2015", props: []string{}},
			{lib: "es2026", props: []string{
				"getOrInsert",
				"getOrInsertComputed",
			}},
		},
		"WeakSet": {
			{lib: "es2015", props: []string{}},
		},
		"String": {
			{lib: "es2015", props: []string{"codePointAt", "includes", "endsWith", "normalize", "repeat", "startsWith", "anchor", "big", "blink", "bold", "fixed", "fontcolor", "fontsize", "italics", "link", "small", "strike", "sub", "sup"}},
			{lib: "es2017", props: []string{"padStart", "padEnd"}},
			{lib: "es2019", props: []string{"trimStart", "trimEnd", "trimLeft", "trimRight"}},
			{lib: "es2020", props: []string{"matchAll"}},
			{lib: "es2021", props: []string{"replaceAll"}},
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2024", props: []string{"isWellFormed", "toWellFormed"}},
		},
		"StringConstructor": {
			{lib: "es2015", props: []string{"fromCodePoint", "raw"}},
		},
		"DateTimeFormat": {
			{lib: "es2017", props: []string{"formatToParts"}},
		},
		"Promise": {
			{lib: "es2015", props: []string{}},
			{lib: "es2018", props: []string{"finally"}},
		},
		"RegExpMatchArray": {
			{lib: "es2018", props: []string{"groups"}},
		},
		"RegExpExecArray": {
			{lib: "es2018", props: []string{"groups"}},
		},
		"Intl": {
			{lib: "es2018", props: []string{"PluralRules"}},
			{lib: "es2020", props: []string{"RelativeTimeFormat", "Locale", "DisplayNames"}},
			{lib: "es2021", props: []string{"ListFormat", "DateTimeFormat"}},
			{lib: "es2022", props: []string{"Segmenter"}},
			{lib: "es2025", props: []string{"DurationFormat"}},
		},
		"NumberFormat": {
			{lib: "es2018", props: []string{"formatToParts"}},
		},
		"SymbolConstructor": {
			{lib: "es2020", props: []string{"matchAll"}},
			{lib: "esnext", props: []string{
				"metadata",
				"dispose",
				"asyncDispose",
			}},
		},
		"DataView": {
			{lib: "es2020", props: []string{"setBigInt64", "setBigUint64", "getBigInt64", "getBigUint64"}},
			{lib: "es2025", props: []string{"setFloat16", "getFloat16"}},
		},
		"BigInt": {
			{lib: "es2020", props: []string{}},
		},
		"RelativeTimeFormat": {
			{lib: "es2020", props: []string{"format", "formatToParts", "resolvedOptions"}},
		},
		"Int8Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Uint8Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
			{lib: "es2026", props: []string{"toBase64", "setFromBase64", "toHex", "setFromHex"}},
		},
		"Uint8ClampedArray": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Int16Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Uint16Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Int32Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Uint32Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Float16Array": {
			{lib: "es2025", props: []string{}},
		},
		"Float32Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Float64Array": {
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"BigInt64Array": {
			{lib: "es2020", props: []string{}},
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"BigUint64Array": {
			{lib: "es2020", props: []string{}},
			{lib: "es2022", props: []string{"at"}},
			{lib: "es2023", props: []string{"findLastIndex", "findLast", "toReversed", "toSorted", "toSpliced", "with"}},
		},
		"Error": {
			{lib: "es2022", props: []string{"cause"}},
		},
		"ErrorConstructor": {
			{lib: "es2026", props: []string{"isError"}},
		},
		"Uint8ArrayConstructor": {
			{lib: "es2026", props: []string{"fromBase64", "fromHex"}},
		},
		"DisposableStack": {
			{lib: "esnext", props: []string{}},
		},
		"AsyncDisposableStack": {
			{lib: "esnext", props: []string{}},
		},
		"Date": {
			{lib: "esnext", props: []string{"toTemporalInstant"}},
		},
	}
})

func rangeOfTypeParameters(sourceFile *ast.SourceFile, typeParameters *ast.NodeList) core.TextRange {
	return core.NewTextRange(typeParameters.Pos()-1, min(len(sourceFile.Text()), scanner.SkipTrivia(sourceFile.Text(), typeParameters.End())+1))
}

func tryGetPropertyAccessOrIdentifierToString(expr *ast.Node) string {
	switch {
	case ast.IsPropertyAccessExpression(expr):
		baseStr := tryGetPropertyAccessOrIdentifierToString(expr.Expression())
		if baseStr != "" {
			return baseStr + "." + entityNameToString(expr.Name())
		}
	case ast.IsElementAccessExpression(expr):
		baseStr := tryGetPropertyAccessOrIdentifierToString(expr.Expression())
		if baseStr != "" && ast.IsPropertyName(expr.AsElementAccessExpression().ArgumentExpression) {
			return baseStr + "." + ast.GetPropertyNameForPropertyNameNode(expr.AsElementAccessExpression().ArgumentExpression)
		}
	case ast.IsIdentifier(expr):
		return expr.Text()
	case ast.IsJsxNamespacedName(expr):
		return entityNameToString(expr)
	}
	return ""
}

func allDeclarationsInSameSourceFile(symbol *ast.Symbol) bool {
	if len(symbol.Declarations()) > 1 {
		var sourceFile *ast.SourceFile
		for i, d := range symbol.Declarations() {
			if i == 0 {
				sourceFile = ast.GetSourceFileOfNode(d)
			} else if ast.GetSourceFileOfNode(d) != sourceFile {
				return false
			}
		}
	}
	return true
}

func containsNonMissingUndefinedType(c *Checker, t *Type) bool {
	var candidate *Type
	if t.flags&TypeFlagsUnion != 0 {
		candidate = t.AsUnionType().types[0]
	} else {
		candidate = t
	}
	return candidate.flags&TypeFlagsUndefined != 0 && candidate != c.missingType
}

func getAnyImportSyntax(node *ast.Node) *ast.Node {
	var importNode *ast.Node
	switch node.Kind {
	case ast.KindImportEqualsDeclaration:
		importNode = node
	case ast.KindImportClause:
		importNode = node.Parent
	case ast.KindNamespaceImport:
		importNode = node.Parent.Parent
	case ast.KindImportSpecifier:
		importNode = node.Parent.Parent.Parent
	default:
		return nil
	}
	return importNode
}

// A reserved member name consists of the byte 0xFE (which is an invalid UTF-8 encoding) followed by one or more
// characters where the first character is not '@' or '#'. The '@' character indicates that the name is denoted by
// a well known ES Symbol instance and the '#' character indicates that the name is a PrivateIdentifier.
func isReservedMemberName(name string) bool {
	return len(name) >= 2 && name[0] == '\xFE' && name[1] != '@' && name[1] != '#'
}

func introducesArgumentsExoticObject(node *ast.Node) bool {
	switch node.Kind {
	case ast.KindMethodDeclaration, ast.KindMethodSignature, ast.KindConstructor, ast.KindGetAccessor,
		ast.KindSetAccessor, ast.KindFunctionDeclaration, ast.KindFunctionExpression:
		return true
	}
	return false
}

func symbolsToArray(symbols ast.SymbolTable) []*ast.Symbol {
	var result []*ast.Symbol
	for id, symbol := range symbols.All() {
		if !isReservedMemberName(id) {
			result = append(result, symbol)
		}
	}
	return result
}

func SkipAlias(symbol *ast.Symbol, checker *Checker) *ast.Symbol {
	if symbol.Flags()&ast.SymbolFlagsAlias != 0 {
		return checker.GetAliasedSymbol(symbol)
	}
	return symbol
}

// True if the symbol is for an external module, as opposed to a namespace.
func IsExternalModuleSymbol(moduleSymbol *ast.Symbol) bool {
	return moduleSymbol.IsExternalModule()
}

func (c *Checker) isCanceled() bool {
	return c.ctx != nil && c.ctx.Err() != nil
}

func (c *Checker) checkNotCanceled() {
	if c.wasCanceled {
		panic("Checker was previously cancelled")
	}
}

func (c *Checker) getPackagesMap() map[string]bool {
	if c.packagesMap == nil {
		c.packagesMap = make(map[string]bool)
		resolvedModules := c.program.GetResolvedModules()
		for _, resolvedModulesInFile := range resolvedModules {
			for _, module := range resolvedModulesInFile {
				if module.PackageId.Name != "" {
					c.packagesMap[module.PackageId.Name] = c.packagesMap[module.PackageId.Name] || module.Extension == tspath.ExtensionDts
				}
			}
		}
	}
	return c.packagesMap
}

func (c *Checker) typesPackageExists(packageName string) bool {
	packagesMap := c.getPackagesMap()
	_, ok := packagesMap[module.GetTypesPackageName(packageName)]
	return ok
}

func (c *Checker) packageBundlesTypes(packageName string) bool {
	packagesMap := c.getPackagesMap()
	hasTypes, _ := packagesMap[packageName]
	return hasTypes
}

func ValueToString(value any) string {
	switch value := value.(type) {
	case string:
		return "\"" + printer.EscapeString(value, '"') + "\""
	case jsnum.Number:
		return value.String()
	case bool:
		return core.IfElse(value, "true", "false")
	case jsnum.PseudoBigInt:
		return value.String() + "n"
	}
	panic("unhandled value type in valueToString")
}

func nodeStartsNewLexicalEnvironment(node *ast.Node) bool {
	switch node.Kind {
	case ast.KindConstructor, ast.KindFunctionExpression, ast.KindFunctionDeclaration, ast.KindArrowFunction,
		ast.KindMethodDeclaration, ast.KindGetAccessor, ast.KindSetAccessor, ast.KindModuleDeclaration, ast.KindSourceFile:
		return true
	}
	return false
}

// Determines whether a did-you-mean error should be a suggestion in an unchecked JS file.
// Only applies to unchecked JS files without checkJS, // @ts-check or // @ts-nocheck
// It does not suggest when the suggestion:
// - Is from a global file that is different from the reference file, or
// - (optionally) Is a class, or is a this.x property access expression
func (c *Checker) isUncheckedJSSuggestion(node *ast.Node, suggestion *ast.Symbol, excludeClasses bool) bool {
	file := ast.GetSourceFileOfNode(node)
	if file != nil {
		if c.compilerOptions.CheckJs.IsUnknown() && file.CheckJsDirective == nil && (file.ScriptKind == core.ScriptKindJS || file.ScriptKind == core.ScriptKindJSX) {
			var declarationFile *ast.SourceFile
			if suggestion != nil {
				if firstDeclaration := core.FirstOrNil(suggestion.Declarations()); firstDeclaration != nil {
					declarationFile = ast.GetSourceFileOfNode(firstDeclaration)
				}
			}
			suggestionHasNoExtendsOrDecorators := suggestion == nil ||
				suggestion.ValueDeclaration() == nil ||
				!ast.IsClassLike(suggestion.ValueDeclaration()) ||
				len(ast.GetExtendsHeritageClauseElements(suggestion.ValueDeclaration())) != 0 ||
				ast.ClassOrConstructorParameterIsDecorated(false, suggestion.ValueDeclaration())
			return !(file != declarationFile && declarationFile != nil && ast.IsGlobalSourceFile(declarationFile.AsNode())) &&
				!(excludeClasses && suggestion != nil && suggestion.Flags()&ast.SymbolFlagsClass != 0 && suggestionHasNoExtendsOrDecorators) &&
				!(node != nil && excludeClasses && ast.IsPropertyAccessExpression(node) && node.Expression().Kind == ast.KindThisKeyword && suggestionHasNoExtendsOrDecorators)
		}
	}
	return false
}

// Returns if a type is or consists of a JSLiteral object type
// In addition to objects which are directly literals,
// * unions where every element is a jsliteral
// * intersections where at least one element is a jsliteral
// * and instantiable types constrained to a jsliteral
// Should all count as literals and not print errors on access or assignment of possibly existing properties.
// This mirrors the behavior of the index signature propagation, to which this behaves similarly (but doesn't affect assignability or inference).
func (c *Checker) isJSLiteralType(t *Type) bool {
	if c.noImplicitAny {
		return false
		// Flag is meaningless under `noImplicitAny` mode
	}
	if t.objectFlags&ObjectFlagsJSLiteral != 0 {
		return true
	}
	if t.flags&TypeFlagsUnion != 0 {
		return core.Every(t.AsUnionType().types, c.isJSLiteralType)
	}
	if t.flags&TypeFlagsIntersection != 0 {
		return core.Some(t.AsIntersectionType().types, c.isJSLiteralType)
	}
	if t.flags&TypeFlagsInstantiable != 0 {
		constraint := c.getResolvedBaseConstraint(t, nil)
		return constraint != t && c.isJSLiteralType(constraint)
	}
	return false
}

// DiagnosticDetails holds a resolved diagnostic message and its arguments,
// used for sharing diagnostic chain computation between the checker and incremental builder.
type DiagnosticDetails struct {
	Message *diagnostics.Message
	Args    []any
}

// CreateModuleNotFoundChain computes the diagnostic message and arguments for a module-not-found
// error chain entry. This is shared between the checker (initial diagnostic creation) and the
// incremental builder (repopulation of cached diagnostics).
// Mirrors createModuleNotFoundChain in the TypeScript compiler's utilities.ts.
func CreateModuleNotFoundChain(program Program, file *ast.SourceFile, moduleReference string, mode core.ResolutionMode, packageName string) DiagnosticDetails {
	resolvedModule := program.GetResolvedModule(file, moduleReference, mode)

	if resolvedModule != nil && resolvedModule.AlternateResult != "" {
		if resolvedModule.AlternateResult.ContainsLowercaseDirectorySequence("/node_modules/@types/") {
			packageName = "@types/" + module.MangleScopedPackageName(packageName)
		}
		return DiagnosticDetails{
			Message: diagnostics.There_are_types_at_0_but_this_result_could_not_be_resolved_when_respecting_package_json_exports_The_1_library_may_need_to_update_its_package_json_or_typings,
			Args:    []any{resolvedModule.AlternateResult, packageName},
		}
	}

	packagesMap := program.GetPackagesMap()
	if _, ok := packagesMap[module.GetTypesPackageName(packageName)]; ok {
		return DiagnosticDetails{
			Message: diagnostics.If_the_0_package_actually_exposes_this_module_consider_sending_a_pull_request_to_amend_https_Colon_Slash_Slashgithub_com_SlashDefinitelyTyped_SlashDefinitelyTyped_Slashtree_Slashmaster_Slashtypes_Slash_1,
			Args:    []any{packageName, module.MangleScopedPackageName(packageName)},
		}
	}
	if packagesMap[packageName] {
		return DiagnosticDetails{
			Message: diagnostics.If_the_0_package_actually_exposes_this_module_try_adding_a_new_declaration_d_ts_file_containing_declare_module_1,
			Args:    []any{packageName, moduleReference},
		}
	}
	return DiagnosticDetails{
		Message: diagnostics.Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare_module_0,
		Args:    []any{moduleReference, module.MangleScopedPackageName(packageName)},
	}
}

// CreateModeMismatchDetails computes the diagnostic message and arguments for a mode-mismatch
// error chain entry. This is shared between the checker (initial diagnostic creation) and the
// incremental builder (repopulation of cached diagnostics).
// Mirrors createModeMismatchDetails in the TypeScript compiler's utilities.ts.
func CreateModeMismatchDetails(program Program, file *ast.SourceFile) DiagnosticDetails {
	ext := file.FileName().Extension()
	targetExt := core.IfElse(ext == tspath.ExtensionTs, tspath.ExtensionMts, core.IfElse(ext == tspath.ExtensionJs, tspath.ExtensionMjs, ""))
	meta := program.GetSourceFileMetaData(file.PathKey())
	packageJsonType := meta.PackageJsonType
	packageJsonDirectory := meta.PackageJsonDirectory

	if packageJsonDirectory != "" && packageJsonType == "" {
		if targetExt != "" {
			return DiagnosticDetails{
				Message: diagnostics.To_convert_this_file_to_an_ECMAScript_module_change_its_file_extension_to_0_or_add_the_field_type_Colon_module_to_1,
				Args:    []any{targetExt, packageJsonDirectory.ResolveFile("package.json").AsString()},
			}
		}
		return DiagnosticDetails{
			Message: diagnostics.To_convert_this_file_to_an_ECMAScript_module_add_the_field_type_Colon_module_to_0,
			Args:    []any{packageJsonDirectory.ResolveFile("package.json").AsString()},
		}
	}
	if targetExt != "" {
		return DiagnosticDetails{
			Message: diagnostics.To_convert_this_file_to_an_ECMAScript_module_change_its_file_extension_to_0_or_create_a_local_package_json_file_with_type_Colon_module,
			Args:    []any{targetExt},
		}
	}
	return DiagnosticDetails{
		Message: diagnostics.To_convert_this_file_to_an_ECMAScript_module_create_a_local_package_json_file_with_type_Colon_module,
		Args:    nil,
	}
}

func walkUpOuterExpressions(node *ast.Node) *ast.Node {
	parent := node.Parent
	for parent != nil && ast.IsOuterExpression(parent, ast.OEKAll) {
		parent = parent.Parent
	}
	return parent
}

func GetSetAccessorValueParameter(accessor *ast.Node) *ast.Node {
	parameters := accessor.Parameters()
	if len(parameters) > 0 {
		hasThis := len(parameters) == 2 && ast.IsThisParameter(parameters[0])
		return parameters[core.IfElse(hasThis, 1, 0)]
	}
	return nil
}

func quotedAndCommaSeparated(items []string) string {
	return strings.Join(core.Map(items, func(item string) string { return "'" + item + "'" }), ", ")
}

// The type of a member of an object literal type is set when the member is
// created.
func (c *Checker) peekTypeOfObjectLiteralMember(s *ast.Symbol) *Type {
	if links := c.valueSymbolLinks.TryGet(s); links != nil {
		return links.resolvedType
	}
	return nil
}

// The name type of a member of an object literal type is set when the member
// is created.
func (c *Checker) nameTypeOfObjectLiteralMember(s *ast.Symbol) *Type {
	if links := c.valueSymbolLinks.TryGet(s); links != nil {
		return links.getNameType()
	}
	return nil
}
