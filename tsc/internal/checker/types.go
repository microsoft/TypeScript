package checker

import (
	"math/bits"
	"slices"
	"strings"
	"unsafe"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/debug"
	"github.com/microsoft/TypeScript/tsc/internal/evaluator"
)

//go:generate npx hereby generate:checker

type RelationCacheSizes struct {
	Assignable    int `json:"assignable"`
	Identity      int `json:"identity"`
	Subtype       int `json:"subtype"`
	StrictSubtype int `json:"strictSubtype"`
}

// ParseFlags

type ParseFlags uint32

const (
	ParseFlagsNone                   ParseFlags = 0
	ParseFlagsYield                  ParseFlags = 1 << 0
	ParseFlagsAwait                  ParseFlags = 1 << 1
	ParseFlagsType                   ParseFlags = 1 << 2
	ParseFlagsIgnoreMissingOpenBrace ParseFlags = 1 << 4
	ParseFlagsJSDoc                  ParseFlags = 1 << 5
)

type SignatureKind int32

const (
	SignatureKindCall SignatureKind = iota
	SignatureKindConstruct
)

type IndexKind int32

const (
	IndexKindString IndexKind = iota
	IndexKindNumber
)

type MemberOverrideStatus int32

const (
	MemberOverrideStatusNone MemberOverrideStatus = iota
	MemberOverrideStatusNeedsOverride
	MemberOverrideStatusHasInvalidOverride
)

type ContextFlags uint32

const (
	ContextFlagsNone                 ContextFlags = 0
	ContextFlagsSignature            ContextFlags = 1 << 0 // Obtaining contextual signature
	ContextFlagsNoConstraints        ContextFlags = 1 << 1 // Don't obtain type variable constraints
	ContextFlagsIgnoreNodeInferences ContextFlags = 1 << 2 // Ignore inference to current node and parent nodes out to the containing call for, for example, completions
	ContextFlagsSkipBindingPatterns  ContextFlags = 1 << 3 // Ignore contextual types applied by binding patterns
)

type TypeFormatFlags uint32

const (
	TypeFormatFlagsNone                               TypeFormatFlags = 0
	TypeFormatFlagsNoTruncation                       TypeFormatFlags = 1 << 0 // Don't truncate typeToString result
	TypeFormatFlagsWriteArrayAsGenericType            TypeFormatFlags = 1 << 1 // Write Array<T> instead T[]
	TypeFormatFlagsGenerateNamesForShadowedTypeParams TypeFormatFlags = 1 << 2 // When a type parameter T is shadowing another T, generate a name for it so it can still be referenced
	TypeFormatFlagsUseStructuralFallback              TypeFormatFlags = 1 << 3 // When an alias cannot be named by its symbol, rather than report an error, fallback to a structural printout if possible
	// hole because there's a hole in node builder flags
	TypeFormatFlagsWriteTypeArgumentsOfSignature TypeFormatFlags = 1 << 5 // Write the type arguments instead of type parameters of the signature
	TypeFormatFlagsUseFullyQualifiedType         TypeFormatFlags = 1 << 6 // Write out the fully qualified type name (eg. Module.Type, instead of Type)
	// hole because `UseOnlyExternalAliasing` is here in node builder flags, but functions which take old flags use `SymbolFormatFlags` instead
	TypeFormatFlagsSuppressAnyReturnType TypeFormatFlags = 1 << 8 // If the return type is any-like, don't offer a return type.
	// hole because `WriteTypeParametersInQualifiedName` is here in node builder flags, but functions which take old flags use `SymbolFormatFlags` for this instead
	TypeFormatFlagsMultilineObjectLiterals             TypeFormatFlags = 1 << 10 // Always print object literals across multiple lines (only used to map into node builder flags)
	TypeFormatFlagsWriteClassExpressionAsTypeLiteral   TypeFormatFlags = 1 << 11 // Write a type literal instead of (Anonymous class)
	TypeFormatFlagsUseTypeOfFunction                   TypeFormatFlags = 1 << 12 // Write typeof instead of function type literal
	TypeFormatFlagsOmitParameterModifiers              TypeFormatFlags = 1 << 13 // Omit modifiers on parameters
	TypeFormatFlagsUseAliasDefinedOutsideCurrentScope  TypeFormatFlags = 1 << 14 // For a `type T = ... ` defined in a different file, write `T` instead of its value, even though `T` can't be accessed in the current scope.
	TypeFormatFlagsUseSingleQuotesForStringLiteralType TypeFormatFlags = 1 << 28 // Use single quotes for string literal type
	TypeFormatFlagsNoTypeReduction                     TypeFormatFlags = 1 << 29 // Don't call getReducedType
	TypeFormatFlagsUseInstantiationExpressions         TypeFormatFlags = 1 << 30 // Use instantiation expressions for qualified instantiated names like Foo<string>.Bar
	TypeFormatFlagsOmitThisParameter                   TypeFormatFlags = 1 << 25
	TypeFormatFlagsWriteCallStyleSignature             TypeFormatFlags = 1 << 27 // Write construct signatures as call style signatures
	// Error Handling
	TypeFormatFlagsAllowUniqueESSymbolType TypeFormatFlags = 1 << 20 // This is bit 20 to align with the same bit in `NodeBuilderFlags`
	// TypeFormatFlags exclusive
	TypeFormatFlagsAddUndefined             TypeFormatFlags = 1 << 17 // Add undefined to types of initialized, non-optional parameters
	TypeFormatFlagsWriteArrowStyleSignature TypeFormatFlags = 1 << 18 // Write arrow style signature
	// State
	TypeFormatFlagsInArrayType         TypeFormatFlags = 1 << 19 // Writing an array element type
	TypeFormatFlagsInElementType       TypeFormatFlags = 1 << 21 // Writing an array or union element type
	TypeFormatFlagsInFirstTypeArgument TypeFormatFlags = 1 << 22 // Writing first type argument of the instantiated type
	TypeFormatFlagsInTypeAlias         TypeFormatFlags = 1 << 23 // Writing type in type alias declaration

	TypeFormatFlagsNodeBuilderFlagsMask = TypeFormatFlagsNoTruncation | TypeFormatFlagsWriteArrayAsGenericType | TypeFormatFlagsGenerateNamesForShadowedTypeParams | TypeFormatFlagsUseStructuralFallback | TypeFormatFlagsWriteTypeArgumentsOfSignature |
		TypeFormatFlagsUseFullyQualifiedType | TypeFormatFlagsSuppressAnyReturnType | TypeFormatFlagsMultilineObjectLiterals | TypeFormatFlagsWriteClassExpressionAsTypeLiteral |
		TypeFormatFlagsUseTypeOfFunction | TypeFormatFlagsOmitParameterModifiers | TypeFormatFlagsUseAliasDefinedOutsideCurrentScope | TypeFormatFlagsAllowUniqueESSymbolType | TypeFormatFlagsInTypeAlias |
		TypeFormatFlagsUseInstantiationExpressions | TypeFormatFlagsUseSingleQuotesForStringLiteralType | TypeFormatFlagsNoTypeReduction | TypeFormatFlagsOmitThisParameter
)

type SymbolFormatFlags uint32

const (
	SymbolFormatFlagsNone SymbolFormatFlags = 0
	// Write symbols's type argument if it is instantiated symbol
	// eg. class C<T> { p: T }   <-- Show p as C<T>.p here
	//     var a: C<number>;
	//     var p = a.p; <--- Here p is property of C<number> so show it as C<number>.p instead of just C.p
	SymbolFormatFlagsWriteTypeParametersOrArguments SymbolFormatFlags = 1 << 0
	// Use only external alias information to get the symbol name in the given context
	// eg.  module m { export class c { } } import x = m.c;
	// When this flag is specified m.c will be used to refer to the class instead of alias symbol x
	SymbolFormatFlagsUseOnlyExternalAliasing SymbolFormatFlags = 1 << 1
	// Build symbol name using any nodes needed, instead of just components of an entity name
	SymbolFormatFlagsAllowAnyNodeKind SymbolFormatFlags = 1 << 2
	// Prefer aliases which are not directly visible
	SymbolFormatFlagsUseAliasDefinedOutsideCurrentScope SymbolFormatFlags = 1 << 3
	// { [E.A]: 1 }
	/** @internal */
	SymbolFormatFlagsWriteComputedProps SymbolFormatFlags = 1 << 4
	// Skip building an accessible symbol chain
	/** @internal */
	SymbolFormatFlagsDoNotIncludeSymbolChain SymbolFormatFlags = 1 << 5
)

type ExternalEmitHelpers uint32

const (
	ExternalEmitHelpersRest                                     ExternalEmitHelpers           = 1 << iota // __rest (used by ESNext object rest transformation)
	ExternalEmitHelpersDecorate                                                                           // __decorate (used by TypeScript decorators transformation)
	ExternalEmitHelpersMetadata                                                                           // __metadata (used by TypeScript decorators transformation)
	ExternalEmitHelpersParam                                                                              // __param (used by TypeScript decorators transformation)
	ExternalEmitHelpersAwaiter                                                                            // __awaiter (used by ES2017 async functions transformation)
	ExternalEmitHelpersAwait                                                                              // __await (used by ES2017 async generator transformation)
	ExternalEmitHelpersAsyncGenerator                                                                     // __asyncGenerator (used by ES2017 async generator transformation)
	ExternalEmitHelpersAsyncDelegator                                                                     // __asyncDelegator (used by ES2017 async generator yield* transformation)
	ExternalEmitHelpersAsyncValues                                                                        // __asyncValues (used by ES2017 for..await..of transformation)
	ExternalEmitHelpersExportStar                                                                         // __exportStar (used by CommonJS/AMD/UMD module transformation)
	ExternalEmitHelpersImportStar                                                                         // __importStar (used by CommonJS/AMD/UMD module transformation)
	ExternalEmitHelpersImportDefault                                                                      // __importDefault (used by CommonJS/AMD/UMD module transformation)
	ExternalEmitHelpersMakeTemplateObject                                                                 // __makeTemplateObject (used for constructing template string array objects)
	ExternalEmitHelpersClassPrivateFieldGet                                                               // __classPrivateFieldGet (used by the class private field transformation)
	ExternalEmitHelpersClassPrivateFieldSet                                                               // __classPrivateFieldSet (used by the class private field transformation)
	ExternalEmitHelpersClassPrivateFieldIn                                                                // __classPrivateFieldIn (used by the class private field transformation)
	ExternalEmitHelpersSetFunctionName                                                                    // __setFunctionName (used by class fields and ECMAScript decorators)
	ExternalEmitHelpersPropKey                                                                            // __propKey (used by class fields and ECMAScript decorators)
	ExternalEmitHelpersAddDisposableResourceAndDisposeResources                                           // __addDisposableResource and __disposeResources (used by ESNext transformations)
	ExternalEmitHelpersRewriteRelativeImportExtension                                                     // __rewriteRelativeImportExtension (used by --rewriteRelativeImportExtensions)
	ExternalEmitHelpersESDecorateAndRunInitializers             = ExternalEmitHelpersDecorate             // __esDecorate and __runInitializers (used by ECMAScript decorators transformation)

	ExternalEmitHelpersFirstEmitHelper = ExternalEmitHelpersRest
	ExternalEmitHelpersLastEmitHelper  = ExternalEmitHelpersRewriteRelativeImportExtension

	// Helpers included by ES2017 for..await..of
	ExternalEmitHelpersForAwaitOfIncludes = ExternalEmitHelpersAsyncValues

	// Helpers included by ES2017 async generators
	ExternalEmitHelpersAsyncGeneratorIncludes = ExternalEmitHelpersAwait | ExternalEmitHelpersAsyncGenerator

	// Helpers included by yield* in ES2017 async generators
	ExternalEmitHelpersAsyncDelegatorIncludes = ExternalEmitHelpersAwait | ExternalEmitHelpersAsyncDelegator | ExternalEmitHelpersAsyncValues
)

const externalHelpersModuleNameText = "tslib"

// Ids

type (
	TypeId      uint32
	SignatureId uint32
)

// Links for referenced symbols

type SymbolReferenceLinks struct {
	referenceKinds ast.SymbolFlags // Flags for the meanings of the symbol that were referenced
}

// Links for value symbols

type ValueSymbolLinks struct {
	resolvedType memo[*Type] // Type of value symbol
	target       *ast.Symbol
	mapper       *TypeMapper
	extra        *valueSymbolExtra
}

type valueSymbolExtra struct {
	writeType        memo[*Type]
	nameType         *Type
	containingType   *Type       // Mapped type for mapped type property, containing union or intersection type for synthetic property
	instantiatedFrom *ast.Symbol // For an instantiation of an instantiated symbol, the symbol instantiated
}

func (links *ValueSymbolLinks) cachedWriteType(c *Checker) *Type {
	if links.extra == nil {
		return nil
	}
	return links.extra.writeType.cached(c)
}

// typeOfCreation returns the type of a member its creator supplies, such as
// a member of an object literal or of the type implied by a binding pattern.
func (links *ValueSymbolLinks) typeOfCreation() *Type {
	return links.resolvedType.peek()
}

// writeTypeOfCreation returns the write type of a synthetic property, which
// its creator supplies.
func (links *ValueSymbolLinks) writeTypeOfCreation() *Type {
	if links.extra == nil {
		return nil
	}
	return links.extra.writeType.peek()
}

func (links *ValueSymbolLinks) getNameType() *Type {
	if links.extra == nil {
		return nil
	}
	return links.extra.nameType
}

func (links *ValueSymbolLinks) getContainingType() *Type {
	if links.extra == nil {
		return nil
	}
	return links.extra.containingType
}

func (links *ValueSymbolLinks) setWriteType(c *Checker, typ *Type) {
	if links.extra == nil {
		if typ == nil {
			return
		}
		links.extra = c.valueSymbolExtraArena.New()
	}
	links.extra.writeType.set(c, typ)
}

// setNewWriteType sets the write type of a symbol being created; see
// memo.setIdentity.
func (links *ValueSymbolLinks) setNewWriteType(c *Checker, typ *Type) {
	if links.extra == nil {
		if typ == nil {
			return
		}
		links.extra = c.valueSymbolExtraArena.New()
	}
	links.extra.writeType.setIdentity(c, typ)
}

func (links *ValueSymbolLinks) setNameType(c *Checker, typ *Type) {
	if links.extra == nil {
		if typ == nil {
			return
		}
		links.extra = c.valueSymbolExtraArena.New()
	}
	links.extra.nameType = typ
}

func (links *ValueSymbolLinks) getInstantiatedFrom() *ast.Symbol {
	if links.extra == nil {
		return nil
	}
	return links.extra.instantiatedFrom
}

func (links *ValueSymbolLinks) setInstantiatedFrom(c *Checker, symbol *ast.Symbol) {
	if links.extra == nil {
		if symbol == nil {
			return
		}
		links.extra = c.valueSymbolExtraArena.New()
	}
	links.extra.instantiatedFrom = symbol
}

func (links *ValueSymbolLinks) setContainingType(c *Checker, typ *Type) {
	if links.extra == nil {
		if typ == nil {
			return
		}
		links.extra = c.valueSymbolExtraArena.New()
	}
	links.extra.containingType = typ
}

// Additional links for mapped symbols

type MappedSymbolLinks struct {
	keyType         *Type       // Key type for mapped type member
	syntheticOrigin *ast.Symbol // For a property on a mapped or spread type, points back to the original property
}

// Additional links for deferred type symbols

type DeferredSymbolLinks struct {
	parent            *Type   // Source union/intersection of a deferred type
	constituents      []*Type // Calculated list of constituents for a deferred type
	writeConstituents []*Type // Constituents of a deferred `writeType`
}

// Links for alias symbols

type AliasSymbolLinks struct {
	immediateTarget     memo[*ast.Symbol] // Immediate target of an alias. May be another alias. Do not access directly, use `checker.getImmediateAliasedSymbol` instead.
	aliasTarget         memo[*ast.Symbol] // Resolved (non-alias) target of an alias
	referenced          bool              // True if alias symbol has been referenced as a value that can be emitted
	referenceChecked    bool              // True if checking has followed the reference; see referenceAliasSymbol
	typeOnlyDeclaration *ast.Node         // First resolved alias declaration that makes the symbol only usable in type constructs
}

// Links for module symbols

type ModuleSymbolLinks struct {
	resolvedExports       ast.SymbolTable      // Resolved exports of module or combined early- and late-bound static members of a class.
	typeOnlyExportStarMap map[string]*ast.Node // Set on a module symbol when some of its exports were resolved through a 'export type * from "mod"' declaration
}

type ReverseMappedSymbolLinks struct {
	propertyType   *Type
	mappedType     *Type // References a mapped type
	constraintType *Type // References an index type
}

// Links for late-bound symbols

type LateBoundLinks struct {
	lateSymbol *ast.Symbol
}

// Links for export type symbols

type ExportTypeLinks struct {
	target            *ast.Symbol // Target symbol
	originatingImport *ast.Node   // Import declaration which produced the symbol, present if the symbol is marked as uncallable but had call signatures in `resolveESModuleSymbol`
}

// Links for type aliases

type TypeAliasLinks struct {
	declaredType   memoReported[*Type]
	typeParameters []*Type                      // Type parameters of type alias (undefined if non-generic)
	instantiations memoMap[CacheHashKey, *Type] // Instantiations of generic type alias (undefined if non-generic)
}

// Links for declared types (type parameters, class types, interface types, enums)

type DeclaredTypeLinks struct {
	declaredType memo[*Type]
}

// Links for switch clauses

type ExhaustiveState byte

const (
	ExhaustiveStateUnknown   ExhaustiveState = iota // Exhaustive state not computed
	ExhaustiveStateComputing                        // Exhaustive state computation in progress
	ExhaustiveStateFalse                            // Switch statement is not exhaustive
	ExhaustiveStateTrue                             // Switch statement is exhaustive
)

type SwitchStatementLinks struct {
	exhaustiveState   memo[ExhaustiveState] // Switch statement exhaustiveness
	witnessesComputed bool
	switchTypes       memo[[]*Type]
	witnesses         []string // Syntactic, so needs no memo
}

type ArrayLiteralLinks struct {
	indicesComputed  bool
	firstSpreadIndex int // Index of first spread expression (or -1 if none)
	lastSpreadIndex  int // Index of last spread expression (or -1 if none)
}

// Links for late-binding containers

type MembersOrExportsResolutionKind int

const (
	MembersOrExportsResolutionKindResolvedExports MembersOrExportsResolutionKind = 0
	MembersOrExportsResolutionKindResolvedMembers MembersOrExportsResolutionKind = 1
)

type MembersAndExportsLinks [2]ast.SymbolTable // Indexed by MembersOrExportsResolutionKind

// Links for synthetic spread properties

type SpreadLinks struct {
	leftSpread  *ast.Symbol // Left source for synthetic spread property
	rightSpread *ast.Symbol // Right source for synthetic spread property
}

// Links for variances of type aliases and interface types

type VarianceLinks struct {
	variances memo[[]VarianceFlags]
}

type VarianceFlags uint32

const (
	VarianceFlagsInvariant                VarianceFlags = 0                                                                                                       // Neither covariant nor contravariant
	VarianceFlagsCovariant                VarianceFlags = 1 << 0                                                                                                  // Covariant
	VarianceFlagsContravariant            VarianceFlags = 1 << 1                                                                                                  // Contravariant
	VarianceFlagsBivariant                VarianceFlags = VarianceFlagsCovariant | VarianceFlagsContravariant                                                     // Both covariant and contravariant
	VarianceFlagsIndependent              VarianceFlags = 1 << 2                                                                                                  // Unwitnessed type parameter
	VarianceFlagsVarianceMask             VarianceFlags = VarianceFlagsInvariant | VarianceFlagsCovariant | VarianceFlagsContravariant | VarianceFlagsIndependent // Mask containing all measured variances without the unmeasurable flag
	VarianceFlagsUnmeasurable             VarianceFlags = 1 << 3                                                                                                  // Variance result is unusable - relationship relies on structural comparisons which are not reflected in generic relationships
	VarianceFlagsUnreliable               VarianceFlags = 1 << 4                                                                                                  // Variance result is unreliable - checking may produce false negatives, but not false positives
	VarianceFlagsAllowsStructuralFallback               = VarianceFlagsUnmeasurable | VarianceFlagsUnreliable
)

type MarkedAssignmentSymbolLinks struct {
	lastAssignmentPos     int32
	hasDefiniteAssignment bool // Symbol is definitely assigned somewhere
}

type accessibleChainCacheKey struct {
	symbol                  *ast.Symbol
	useOnlyExternalAliasing bool
	location                *ast.Node
	meaning                 ast.SymbolFlags
}

type AccessFlags uint32

const (
	AccessFlagsNone                       AccessFlags = 0
	AccessFlagsIncludeUndefined           AccessFlags = 1 << 0
	AccessFlagsNoIndexSignatures          AccessFlags = 1 << 1
	AccessFlagsWriting                    AccessFlags = 1 << 2
	AccessFlagsCacheSymbol                AccessFlags = 1 << 3
	AccessFlagsAllowMissing               AccessFlags = 1 << 4
	AccessFlagsExpressionPosition         AccessFlags = 1 << 5
	AccessFlagsReportDeprecated           AccessFlags = 1 << 6
	AccessFlagsSuppressNoImplicitAnyError AccessFlags = 1 << 7
	AccessFlagsContextual                 AccessFlags = 1 << 8
	AccessFlagsPersistent                             = AccessFlagsIncludeUndefined
)

type NodeCheckFlags uint32

const (
	NodeCheckFlagsNone                                     NodeCheckFlags = 0
	NodeCheckFlagsContextChecked                           NodeCheckFlags = 1 << 6  // Contextual types have been assigned
	NodeCheckFlagsSignatureContextChecked                  NodeCheckFlags = 1 << 7  // Signature of a contextually typed function has been checked
	NodeCheckFlagsEnumValuesComputed                       NodeCheckFlags = 1 << 10 // Values for enum members have been computed, and any errors have been reported for them.
	NodeCheckFlagsContainsClassWithPrivateIdentifiers      NodeCheckFlags = 1 << 20 // Marked on all block-scoped containers containing a class with private identifiers.
	NodeCheckFlagsContainsSuperPropertyInStaticInitializer NodeCheckFlags = 1 << 21 // Marked on all block-scoped containers containing a static initializer with 'super.x' or 'super[x]'.
	NodeCheckFlagsInitializerIsUndefined                   NodeCheckFlags = 1 << 24
	NodeCheckFlagsInitializerIsUndefinedComputed           NodeCheckFlags = 1 << 25
)

// Common links

type NodeLinks struct {
	flags                          NodeCheckFlags // Set of flags specific to Node
	declarationRequiresScopeChange core.Tristate  // Set by `useOuterVariableScopeInParameter` in checker when downlevel emit would change the name resolution scope inside of a parameter.
}

type SymbolNodeLinks struct {
	resolvedSymbol memo[*ast.Symbol] // Resolved symbol associated with node
}

type TypeNodeLinks struct {
	resolvedType        memo[*Type]    // Resolved type associated with node
	outerTypeParameters memo[*[]*Type] // Outer type parameters of anonymous object type
}

func (links *TypeNodeLinks) cachedOuterTypeParameters(c *Checker) []*Type {
	if p := links.outerTypeParameters.cached(c); p != nil {
		return *p
	}
	return nil
}

func (links *TypeNodeLinks) setOuterTypeParameters(c *Checker, types []*Type) {
	if types == nil {
		links.outerTypeParameters.set(c, nil)
		return
	}
	p := c.outerTypeParameterListArena.New()
	*p = types
	links.outerTypeParameters.set(c, p)
}

type ComputedNameNodeLinks struct {
	name memo[computedName] // Resolved name associated with the type of the node
}

type computedName struct {
	name   string
	exists core.Tristate // If the node has a computable name; unknown until computed
}

// Links for enum members

type EnumMemberLinks struct {
	value evaluator.Result // Constant value of enum member
}

// SourceFile links

type SourceFileLinks struct {
	typeChecked                  bool
	unusedChecked                bool
	externalHelpersModule        *ast.Symbol
	externalHelperRequests       []externalHelperRequest
	requestedExternalEmitHelpers ExternalEmitHelpers
	deferredNodes                collections.OrderedSet[*ast.Node]
	renamedBindingElements       collections.OrderedSet[*ast.Node] // Binding elements renamed in function types, which are errors unless used
	identifierCheckNodes         []*ast.Node
	localJsxNamespace            string
	localJsxFragmentNamespace    string
	localJsxFactory              *ast.EntityName
	localJsxFragmentFactory      *ast.EntityName
	jsxFragmentType              memo[*Type]
}

// Signature specific links

type SignatureLinks struct {
	resolvedSignature  memo[*Signature] // Cached signature of signature node or call expression
	effectsSignature   memo[*Signature] // Signature with possible control flow effects
	decoratorSignature memo[*Signature] // Signature for decorator as if invoked by the runtime
	// hiddenReentry records, while a resolution of this call is in progress,
	// that it re-entered a hidden resolution of itself. Its failure falls back
	// to the candidate the error is reported against. The longest earlier
	// candidate's return type can be assignable where the failing one is not,
	// so elaborating the error after caching it would report nothing, and the
	// enclosing resolution would keep a recovery type the call did not fail as.
	hiddenReentry bool
}

type TypeFlags uint32

// Note that for types of different kinds, the numeric values of TypeFlags determine the order
// computed by the CompareTypes function and therefore the order of constituent types in union types.
// Since union type processing often bails out early when a result is known, it is important to order
// TypeFlags in increasing order of potential type complexity. In particular, indexed access and
// conditional types should sort last as those types are potentially recursive and possibly infinite.

const (
	TypeFlagsNone            TypeFlags = 0
	TypeFlagsAny             TypeFlags = 1 << 0
	TypeFlagsUnknown         TypeFlags = 1 << 1
	TypeFlagsUndefined       TypeFlags = 1 << 2
	TypeFlagsNull            TypeFlags = 1 << 3
	TypeFlagsVoid            TypeFlags = 1 << 4
	TypeFlagsString          TypeFlags = 1 << 5
	TypeFlagsNumber          TypeFlags = 1 << 6
	TypeFlagsBigInt          TypeFlags = 1 << 7
	TypeFlagsBoolean         TypeFlags = 1 << 8
	TypeFlagsESSymbol        TypeFlags = 1 << 9 // Type of symbol primitive introduced in ES6
	TypeFlagsStringLiteral   TypeFlags = 1 << 10
	TypeFlagsNumberLiteral   TypeFlags = 1 << 11
	TypeFlagsBigIntLiteral   TypeFlags = 1 << 12
	TypeFlagsBooleanLiteral  TypeFlags = 1 << 13
	TypeFlagsUniqueESSymbol  TypeFlags = 1 << 14 // unique symbol
	TypeFlagsEnumLiteral     TypeFlags = 1 << 15 // Always combined with StringLiteral, NumberLiteral, or Union
	TypeFlagsEnum            TypeFlags = 1 << 16 // Numeric computed enum member value (must be right after EnumLiteral, see getSortOrderFlags)
	TypeFlagsNonPrimitive    TypeFlags = 1 << 17 // intrinsic object type
	TypeFlagsNever           TypeFlags = 1 << 18 // Never type
	TypeFlagsTypeParameter   TypeFlags = 1 << 19 // Type parameter
	TypeFlagsObject          TypeFlags = 1 << 20 // Object type
	TypeFlagsIndex           TypeFlags = 1 << 21 // keyof T
	TypeFlagsTemplateLiteral TypeFlags = 1 << 22 // Template literal type
	TypeFlagsStringMapping   TypeFlags = 1 << 23 // Uppercase/Lowercase type
	TypeFlagsSubstitution    TypeFlags = 1 << 24 // Type parameter substitution
	TypeFlagsIndexedAccess   TypeFlags = 1 << 25 // T[K]
	TypeFlagsConditional     TypeFlags = 1 << 26 // T extends U ? X : Y
	TypeFlagsUnion           TypeFlags = 1 << 27 // Union (T | U)
	TypeFlagsIntersection    TypeFlags = 1 << 28 // Intersection (T & U)
	TypeFlagsReserved1       TypeFlags = 1 << 29 // Used by union/intersection type construction
	TypeFlagsReserved2       TypeFlags = 1 << 30 // Used by union/intersection type construction
	TypeFlagsReserved3       TypeFlags = 1 << 31

	TypeFlagsAnyOrUnknown                  = TypeFlagsAny | TypeFlagsUnknown
	TypeFlagsNullable                      = TypeFlagsUndefined | TypeFlagsNull
	TypeFlagsLiteral                       = TypeFlagsStringLiteral | TypeFlagsNumberLiteral | TypeFlagsBigIntLiteral | TypeFlagsBooleanLiteral
	TypeFlagsUnit                          = TypeFlagsEnum | TypeFlagsLiteral | TypeFlagsUniqueESSymbol | TypeFlagsNullable
	TypeFlagsFreshable                     = TypeFlagsEnum | TypeFlagsLiteral
	TypeFlagsStringOrNumberLiteral         = TypeFlagsStringLiteral | TypeFlagsNumberLiteral
	TypeFlagsStringOrNumberLiteralOrUnique = TypeFlagsStringLiteral | TypeFlagsNumberLiteral | TypeFlagsUniqueESSymbol
	TypeFlagsDefinitelyFalsy               = TypeFlagsStringLiteral | TypeFlagsNumberLiteral | TypeFlagsBigIntLiteral | TypeFlagsBooleanLiteral | TypeFlagsVoid | TypeFlagsUndefined | TypeFlagsNull
	TypeFlagsPossiblyFalsy                 = TypeFlagsDefinitelyFalsy | TypeFlagsString | TypeFlagsNumber | TypeFlagsBigInt | TypeFlagsBoolean
	TypeFlagsIntrinsic                     = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsString | TypeFlagsNumber | TypeFlagsBigInt | TypeFlagsESSymbol | TypeFlagsVoid | TypeFlagsUndefined | TypeFlagsNull | TypeFlagsNever | TypeFlagsNonPrimitive
	TypeFlagsStringLike                    = TypeFlagsString | TypeFlagsStringLiteral | TypeFlagsTemplateLiteral | TypeFlagsStringMapping
	TypeFlagsNumberLike                    = TypeFlagsNumber | TypeFlagsNumberLiteral | TypeFlagsEnum
	TypeFlagsBigIntLike                    = TypeFlagsBigInt | TypeFlagsBigIntLiteral
	TypeFlagsBooleanLike                   = TypeFlagsBoolean | TypeFlagsBooleanLiteral
	TypeFlagsEnumLike                      = TypeFlagsEnum | TypeFlagsEnumLiteral
	TypeFlagsESSymbolLike                  = TypeFlagsESSymbol | TypeFlagsUniqueESSymbol
	TypeFlagsVoidLike                      = TypeFlagsVoid | TypeFlagsUndefined
	TypeFlagsPrimitive                     = TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsEnumLike | TypeFlagsESSymbolLike | TypeFlagsVoidLike | TypeFlagsNull
	TypeFlagsDefinitelyNonNullable         = TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsEnumLike | TypeFlagsESSymbolLike | TypeFlagsObject | TypeFlagsNonPrimitive
	TypeFlagsDisjointDomains               = TypeFlagsNonPrimitive | TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsESSymbolLike | TypeFlagsVoidLike | TypeFlagsNull
	TypeFlagsUnionOrIntersection           = TypeFlagsUnion | TypeFlagsIntersection
	TypeFlagsStructuredType                = TypeFlagsObject | TypeFlagsUnion | TypeFlagsIntersection
	TypeFlagsTypeVariable                  = TypeFlagsTypeParameter | TypeFlagsIndexedAccess
	TypeFlagsInstantiableNonPrimitive      = TypeFlagsTypeVariable | TypeFlagsConditional | TypeFlagsSubstitution
	TypeFlagsInstantiablePrimitive         = TypeFlagsIndex | TypeFlagsTemplateLiteral | TypeFlagsStringMapping
	TypeFlagsInstantiable                  = TypeFlagsInstantiableNonPrimitive | TypeFlagsInstantiablePrimitive
	TypeFlagsStructuredOrInstantiable      = TypeFlagsStructuredType | TypeFlagsInstantiable
	TypeFlagsObjectFlagsType               = TypeFlagsAny | TypeFlagsNullable | TypeFlagsNever | TypeFlagsObject | TypeFlagsUnion | TypeFlagsIntersection
	TypeFlagsSimplifiable                  = TypeFlagsIndexedAccess | TypeFlagsConditional | TypeFlagsIndex
	TypeFlagsSingleton                     = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsString | TypeFlagsNumber | TypeFlagsBoolean | TypeFlagsBigInt | TypeFlagsESSymbol | TypeFlagsVoid | TypeFlagsUndefined | TypeFlagsNull | TypeFlagsNever | TypeFlagsNonPrimitive
	// 'TypeFlagsNarrowable' types are types where narrowing actually narrows.
	// This *should* be every type other than null, undefined, void, and never
	TypeFlagsNarrowable = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsStructuredOrInstantiable | TypeFlagsStringLike | TypeFlagsNumberLike | TypeFlagsBigIntLike | TypeFlagsBooleanLike | TypeFlagsESSymbol | TypeFlagsUniqueESSymbol | TypeFlagsNonPrimitive
	// The following flags are aggregated during union and intersection type construction
	TypeFlagsIncludesMask = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsPrimitive | TypeFlagsNever | TypeFlagsObject | TypeFlagsUnion | TypeFlagsIntersection | TypeFlagsNonPrimitive | TypeFlagsTemplateLiteral | TypeFlagsStringMapping
	// The following flags are used for different purposes during union and intersection type construction
	TypeFlagsIncludesMissingType             = TypeFlagsTypeParameter
	TypeFlagsIncludesNonWideningType         = TypeFlagsIndex
	TypeFlagsIncludesWildcard                = TypeFlagsIndexedAccess
	TypeFlagsIncludesEmptyObject             = TypeFlagsConditional
	TypeFlagsIncludesInstantiable            = TypeFlagsSubstitution
	TypeFlagsIncludesConstrainedTypeVariable = TypeFlagsReserved1
	TypeFlagsIncludesError                   = TypeFlagsReserved2
	TypeFlagsNotPrimitiveUnion               = TypeFlagsAny | TypeFlagsUnknown | TypeFlagsVoid | TypeFlagsNever | TypeFlagsObject | TypeFlagsIntersection | TypeFlagsIncludesInstantiable
)

var typeFlagNames = [...]struct {
	flag TypeFlags
	name string
}{
	{TypeFlagsAny, "Any"},
	{TypeFlagsUnknown, "Unknown"},
	{TypeFlagsUndefined, "Undefined"},
	{TypeFlagsNull, "Null"},
	{TypeFlagsVoid, "Void"},
	{TypeFlagsString, "String"},
	{TypeFlagsNumber, "Number"},
	{TypeFlagsBigInt, "BigInt"},
	{TypeFlagsBoolean, "Boolean"},
	{TypeFlagsESSymbol, "ESSymbol"},
	{TypeFlagsStringLiteral, "StringLiteral"},
	{TypeFlagsNumberLiteral, "NumberLiteral"},
	{TypeFlagsBigIntLiteral, "BigIntLiteral"},
	{TypeFlagsBooleanLiteral, "BooleanLiteral"},
	{TypeFlagsUniqueESSymbol, "UniqueESSymbol"},
	{TypeFlagsEnumLiteral, "EnumLiteral"},
	{TypeFlagsEnum, "Enum"},
	{TypeFlagsNonPrimitive, "NonPrimitive"},
	{TypeFlagsNever, "Never"},
	{TypeFlagsTypeParameter, "TypeParameter"},
	{TypeFlagsObject, "Object"},
	{TypeFlagsIndex, "Index"},
	{TypeFlagsTemplateLiteral, "TemplateLiteral"},
	{TypeFlagsStringMapping, "StringMapping"},
	{TypeFlagsSubstitution, "Substitution"},
	{TypeFlagsIndexedAccess, "IndexedAccess"},
	{TypeFlagsConditional, "Conditional"},
	{TypeFlagsUnion, "Union"},
	{TypeFlagsIntersection, "Intersection"},
}

// FormatTypeFlags returns the individual flag names as a slice of strings.
func FormatTypeFlags(flags TypeFlags) []string {
	result := make([]string, 0, bits.OnesCount32(uint32(flags)))
	for _, fn := range typeFlagNames {
		if flags&fn.flag != 0 {
			result = append(result, fn.name)
		}
	}
	if len(result) == 0 {
		result = append(result, "None")
	}
	return result
}

// String returns a pipe-separated string of flag names.
func (f TypeFlags) String() string {
	return strings.Join(FormatTypeFlags(f), "|")
}

func (v VarianceFlags) String() string {
	variance := v & VarianceFlagsVarianceMask
	var result string
	switch variance {
	case VarianceFlagsInvariant:
		result = "in out"
	case VarianceFlagsBivariant:
		result = "[bivariant]"
	case VarianceFlagsContravariant:
		result = "in"
	case VarianceFlagsCovariant:
		result = "out"
	case VarianceFlagsIndependent:
		result = "[independent]"
	default:
		result = ""
	}
	if v&VarianceFlagsUnmeasurable != 0 {
		result += " (unmeasurable)"
	} else if v&VarianceFlagsUnreliable != 0 {
		result += " (unreliable)"
	}
	return result
}

type ObjectFlags uint32

// Types included in TypeFlags.ObjectFlagsType have an objectFlags property. Some ObjectFlags
// are specific to certain types and reuse the same bit position. Those ObjectFlags require a check
// for a certain TypeFlags value to determine their meaning.
const (
	ObjectFlagsNone                                       ObjectFlags = 0
	ObjectFlagsClass                                      ObjectFlags = 1 << 0  // Class
	ObjectFlagsInterface                                  ObjectFlags = 1 << 1  // Interface
	ObjectFlagsReference                                  ObjectFlags = 1 << 2  // Generic type reference
	ObjectFlagsTuple                                      ObjectFlags = 1 << 3  // Synthesized generic tuple type
	ObjectFlagsAnonymous                                  ObjectFlags = 1 << 4  // Anonymous
	ObjectFlagsMapped                                     ObjectFlags = 1 << 5  // Mapped
	ObjectFlagsInstantiated                               ObjectFlags = 1 << 6  // Instantiated anonymous or mapped type
	ObjectFlagsObjectLiteral                              ObjectFlags = 1 << 7  // Originates in an object literal
	ObjectFlagsEvolvingArray                              ObjectFlags = 1 << 8  // Evolving array type
	ObjectFlagsObjectLiteralPatternWithComputedProperties ObjectFlags = 1 << 9  // Object literal pattern with computed properties
	ObjectFlagsReverseMapped                              ObjectFlags = 1 << 10 // Object contains a property from a reverse-mapped type
	ObjectFlagsJsxAttributes                              ObjectFlags = 1 << 11 // Jsx attributes type
	ObjectFlagsJSLiteral                                  ObjectFlags = 1 << 12 // Object type declared in JS - disables errors on read/write of nonexisting members
	ObjectFlagsFreshLiteral                               ObjectFlags = 1 << 13 // Fresh object literal
	ObjectFlagsArrayLiteral                               ObjectFlags = 1 << 14 // Originates in an array literal
	ObjectFlagsPrimitiveUnion                             ObjectFlags = 1 << 15 // Union of only primitive types
	ObjectFlagsContainsWideningType                       ObjectFlags = 1 << 16 // Type is or contains undefined or null widening type
	ObjectFlagsContainsObjectOrArrayLiteral               ObjectFlags = 1 << 17 // Type is or contains object literal type
	ObjectFlagsNonInferrableType                          ObjectFlags = 1 << 18 // Type is or contains anyFunctionType or silentNeverType
	ObjectFlagsCouldContainTypeVariablesComputed          ObjectFlags = 1 << 19 // CouldContainTypeVariables flag has been computed
	ObjectFlagsCouldContainTypeVariables                  ObjectFlags = 1 << 20 // Type could contain a type variable
	ObjectFlagsMembersResolved                            ObjectFlags = 1 << 21 // Members have been resolved

	ObjectFlagsClassOrInterface   = ObjectFlagsClass | ObjectFlagsInterface
	ObjectFlagsRequiresWidening   = ObjectFlagsContainsWideningType | ObjectFlagsContainsObjectOrArrayLiteral
	ObjectFlagsPropagatingFlags   = ObjectFlagsContainsWideningType | ObjectFlagsContainsObjectOrArrayLiteral | ObjectFlagsNonInferrableType
	ObjectFlagsInstantiatedMapped = ObjectFlagsMapped | ObjectFlagsInstantiated
	// Object flags that uniquely identify the kind of ObjectType
	ObjectFlagsObjectTypeKindMask = ObjectFlagsClassOrInterface | ObjectFlagsReference | ObjectFlagsTuple | ObjectFlagsAnonymous | ObjectFlagsMapped | ObjectFlagsReverseMapped | ObjectFlagsEvolvingArray | ObjectFlagsInstantiationExpressionType | ObjectFlagsSingleSignatureType
	// Flags that require TypeFlags.Object
	ObjectFlagsContainsSpread              = 1 << 22 // Object literal contains spread operation
	ObjectFlagsObjectRestType              = 1 << 23 // Originates in object rest declaration
	ObjectFlagsInstantiationExpressionType = 1 << 24 // Originates in instantiation expression
	ObjectFlagsSingleSignatureType         = 1 << 25 // A single signature type extracted from a potentially broader type
	ObjectFlagsIsClassInstanceClone        = 1 << 26 // Type is a clone of a class instance type
	// Flags that require TypeFlags.Object and ObjectFlags.Reference
	ObjectFlagsIdenticalBaseTypeExists = 1 << 28 // has a defined cachedEquivalentBaseType member
	// Flags that require TypeFlags.UnionOrIntersection or TypeFlags.Substitution
	ObjectFlagsIsGenericTypeComputed = 1 << 22 // IsGenericObjectType flag has been computed
	ObjectFlagsIsGenericObjectType   = 1 << 23 // Union or intersection contains generic object type
	ObjectFlagsIsGenericIndexType    = 1 << 24 // Union or intersection contains generic index type
	ObjectFlagsIsGenericType         = ObjectFlagsIsGenericObjectType | ObjectFlagsIsGenericIndexType
	// Flags that require TypeFlags.Union
	ObjectFlagsContainsIntersections      = 1 << 25 // Union contains intersections
	ObjectFlagsIsUnknownLikeUnionComputed = 1 << 26 // IsUnknownLikeUnion flag has been computed
	ObjectFlagsIsUnknownLikeUnion         = 1 << 27 // Union of null, undefined, and empty object type
	ObjectFlagsIsUniformEnumComputed      = 1 << 28 // IsUniformEnum flag has been computed
	ObjectFlagsIsUniformEnum              = 1 << 29 // Union contains uniform literal types
	// Flags that require TypeFlags.Intersection
	ObjectFlagsIsNeverIntersectionComputed = 1 << 25 // IsNeverLike flag has been computed
	ObjectFlagsIsNeverIntersection         = 1 << 26 // Intersection reduces to never
	ObjectFlagsIsConstrainedTypeVariable   = 1 << 27 // T & C, where T's constraint and C are primitives, object, or {}
	// Flags that require TypeFlags.Conditional
	ObjectFlagsConditionalForConstraint = 1 << 30 // Deferred conditional type made for a constraint
)

// TypeAlias

type TypeAlias struct {
	symbol        *ast.Symbol
	typeArguments []*Type
}

func (a *TypeAlias) Symbol() *ast.Symbol {
	if a == nil {
		return nil
	}
	return a.symbol
}

func (a *TypeAlias) TypeArguments() []*Type {
	if a == nil {
		return nil
	}
	return a.typeArguments
}

// Type

// The concrete kind is separate from mutable semantic flags. All concrete types
// embed Type at offset zero, so a tag replaces the self-referential interface.
// The ordering groups types by their embedded bases for the base casts below.
type typeKind uint8

const (
	typeKindIntrinsic typeKind = iota + 1
	typeKindLiteral
	typeKindUniqueESSymbol
	typeKindTypeParameter
	typeKindIndex
	typeKindIndexedAccess
	typeKindTemplateLiteral
	typeKindStringMapping
	typeKindSubstitution
	typeKindConditional
	typeKindObject
	typeKindTypeReference
	typeKindInterface
	typeKindTuple
	typeKindInstantiationExpression
	typeKindMapped
	typeKindReverseMapped
	typeKindEvolvingArray
	typeKindUnion
	typeKindIntersection
)

type Type struct {
	flags       TypeFlags
	objectFlags ObjectFlags
	id          TypeId
	kind        typeKind `customlint:"protected"`
	// Depth of the walk for the cached base constraint; see "Base constraint walks"
	baseConstraintHeight uint8
	generation           uint16 // see Checker.typeGeneration; zero until computed
	symbol               *ast.Symbol
	alias                *TypeAlias
	checker              *Checker
}

// Enforce the layout required by the pointer conversions, on every architecture.
var (
	_ [0 - unsafe.Offsetof(IntrinsicType{}.Type)]byte
	_ [0 - unsafe.Offsetof(LiteralType{}.Type)]byte
	_ [0 - unsafe.Offsetof(UniqueESSymbolType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TypeParameter{}.Type)]byte
	_ [0 - unsafe.Offsetof(IndexType{}.Type)]byte
	_ [0 - unsafe.Offsetof(IndexedAccessType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TemplateLiteralType{}.Type)]byte
	_ [0 - unsafe.Offsetof(StringMappingType{}.Type)]byte
	_ [0 - unsafe.Offsetof(SubstitutionType{}.Type)]byte
	_ [0 - unsafe.Offsetof(ConditionalType{}.Type)]byte
	_ [0 - unsafe.Offsetof(ObjectType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TypeReference{}.Type)]byte
	_ [0 - unsafe.Offsetof(InterfaceType{}.Type)]byte
	_ [0 - unsafe.Offsetof(TupleType{}.Type)]byte
	_ [0 - unsafe.Offsetof(InstantiationExpressionType{}.Type)]byte
	_ [0 - unsafe.Offsetof(MappedType{}.Type)]byte
	_ [0 - unsafe.Offsetof(ReverseMappedType{}.Type)]byte
	_ [0 - unsafe.Offsetof(EvolvingArrayType{}.Type)]byte
	_ [0 - unsafe.Offsetof(UnionType{}.Type)]byte
	_ [0 - unsafe.Offsetof(IntersectionType{}.Type)]byte
)

func castType[T any](t *Type, kind typeKind) *T {
	if t.kind != kind {
		panic("Invalid type cast")
	}
	// SAFETY: Each kind is only assigned by newType to a Type embedded at offset zero of the
	// struct for that kind, and every caller pairs T with its kind.
	return (*T)(unsafe.Pointer(t))
}

func (t *Type) Id() TypeId {
	return t.id
}

func (t *Type) Flags() TypeFlags {
	return t.flags
}

func (t *Type) ObjectFlags() ObjectFlags {
	return t.objectFlags
}

// Casts for concrete struct types

func (t *Type) AsIntrinsicType() *IntrinsicType { return castType[IntrinsicType](t, typeKindIntrinsic) }
func (t *Type) AsLiteralType() *LiteralType     { return castType[LiteralType](t, typeKindLiteral) }
func (t *Type) AsUniqueESSymbolType() *UniqueESSymbolType {
	return castType[UniqueESSymbolType](t, typeKindUniqueESSymbol)
}
func (t *Type) AsTupleType() *TupleType { return castType[TupleType](t, typeKindTuple) }
func (t *Type) AsInstantiationExpressionType() *InstantiationExpressionType {
	return castType[InstantiationExpressionType](t, typeKindInstantiationExpression)
}
func (t *Type) AsMappedType() *MappedType { return castType[MappedType](t, typeKindMapped) }
func (t *Type) AsReverseMappedType() *ReverseMappedType {
	return castType[ReverseMappedType](t, typeKindReverseMapped)
}

func (t *Type) AsEvolvingArrayType() *EvolvingArrayType {
	return castType[EvolvingArrayType](t, typeKindEvolvingArray)
}

func (t *Type) AsTypeParameter() *TypeParameter {
	return castType[TypeParameter](t, typeKindTypeParameter)
}
func (t *Type) AsUnionType() *UnionType { return castType[UnionType](t, typeKindUnion) }
func (t *Type) AsIntersectionType() *IntersectionType {
	return castType[IntersectionType](t, typeKindIntersection)
}
func (t *Type) AsIndexType() *IndexType { return castType[IndexType](t, typeKindIndex) }
func (t *Type) AsIndexedAccessType() *IndexedAccessType {
	return castType[IndexedAccessType](t, typeKindIndexedAccess)
}

func (t *Type) AsTemplateLiteralType() *TemplateLiteralType {
	return castType[TemplateLiteralType](t, typeKindTemplateLiteral)
}

func (t *Type) AsStringMappingType() *StringMappingType {
	return castType[StringMappingType](t, typeKindStringMapping)
}

func (t *Type) AsSubstitutionType() *SubstitutionType {
	return castType[SubstitutionType](t, typeKindSubstitution)
}

func (t *Type) AsConditionalType() *ConditionalType {
	return castType[ConditionalType](t, typeKindConditional)
}

// Casts for embedded struct types

func (t *Type) AsConstrainedType() *ConstrainedType {
	if t.kind >= typeKindTypeParameter && t.kind <= typeKindIntersection {
		// SAFETY: Types of these kinds are structs that embed ConstrainedType at offset zero.
		return (*ConstrainedType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsStructuredType() *StructuredType {
	if t.kind >= typeKindObject && t.kind <= typeKindIntersection {
		// SAFETY: Types of these kinds are structs that embed StructuredType at offset zero.
		return (*StructuredType)(unsafe.Pointer(t))
	}
	return nil
}

// asResolvedStructuredType is AsStructuredType for a type known to be
// structured, such as one with resolved members, without checking.
func (t *Type) asResolvedStructuredType() *StructuredType {
	// SAFETY: Callers only pass types of the kinds AsStructuredType accepts,
	// which embed StructuredType at offset zero.
	return (*StructuredType)(unsafe.Pointer(t))
}

func (t *Type) AsObjectType() *ObjectType {
	if t.kind >= typeKindObject && t.kind <= typeKindEvolvingArray {
		// SAFETY: Types of these kinds are structs that embed ObjectType at offset zero.
		return (*ObjectType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsTypeReference() *TypeReference {
	if t.kind >= typeKindTypeReference && t.kind <= typeKindTuple {
		// SAFETY: Types of these kinds are structs that embed TypeReference at offset zero.
		return (*TypeReference)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsInterfaceType() *InterfaceType {
	if t.kind >= typeKindInterface && t.kind <= typeKindTuple {
		// SAFETY: Types of these kinds are structs that embed InterfaceType at offset zero.
		return (*InterfaceType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) AsUnionOrIntersectionType() *UnionOrIntersectionType {
	if t.kind >= typeKindUnion && t.kind <= typeKindIntersection {
		// SAFETY: Types of these kinds are structs that embed UnionOrIntersectionType at offset zero.
		return (*UnionOrIntersectionType)(unsafe.Pointer(t))
	}
	return nil
}

func (t *Type) Distributed() []*Type {
	switch {
	case t.flags&TypeFlagsUnion != 0:
		return t.AsUnionType().types
	case t.flags&TypeFlagsNever != 0:
		return nil
	}
	return []*Type{t}
}

// Common accessors

func (t *Type) Target() *Type {
	switch {
	case t.flags&TypeFlagsObject != 0:
		return t.AsObjectType().target
	case t.flags&TypeFlagsTypeParameter != 0:
		return t.AsTypeParameter().target
	case t.flags&TypeFlagsIndex != 0:
		return t.AsIndexType().target
	case t.flags&TypeFlagsStringMapping != 0:
		return t.AsStringMappingType().target
	case t.flags&TypeFlagsObject != 0 && t.objectFlags&ObjectFlagsMapped != 0:
		return t.AsMappedType().target
	}
	panic("Unhandled case in Type.Target")
}

func (t *Type) Mapper() *TypeMapper {
	switch {
	case t.flags&TypeFlagsObject != 0:
		return t.AsObjectType().mapper
	case t.flags&TypeFlagsTypeParameter != 0:
		return t.AsTypeParameter().mapper
	case t.flags&TypeFlagsConditional != 0:
		return t.AsConditionalType().mapper
	}
	panic("Unhandled case in Type.Mapper")
}

func (t *Type) Types() []*Type {
	switch {
	case t.flags&TypeFlagsUnionOrIntersection != 0:
		return t.AsUnionOrIntersectionType().types
	case t.flags&TypeFlagsTemplateLiteral != 0:
		return t.AsTemplateLiteralType().types
	}
	panic("Unhandled case in Type.Types")
}

func (t *Type) TargetInterfaceType() *InterfaceType {
	return t.AsTypeReference().target.AsInterfaceType()
}

func (t *Type) TargetTupleType() *TupleType {
	return t.AsTypeReference().target.AsTupleType()
}

func (t *Type) Symbol() *ast.Symbol {
	return t.symbol
}

func (t *Type) Alias() *TypeAlias {
	return t.alias
}

func (t *Type) IsUnion() bool {
	return t.flags&TypeFlagsUnion != 0
}

func (t *Type) IsString() bool {
	return t.flags&TypeFlagsString != 0
}

func (t *Type) IsIntersection() bool {
	return t.flags&TypeFlagsIntersection != 0
}

func (t *Type) IsStringLiteral() bool {
	return t.flags&TypeFlagsStringLiteral != 0
}

func (t *Type) IsNumberLiteral() bool {
	return t.flags&TypeFlagsNumberLiteral != 0
}

func (t *Type) IsBigIntLiteral() bool {
	return t.flags&TypeFlagsBigIntLiteral != 0
}

func (t *Type) IsEnumLiteral() bool {
	return t.flags&TypeFlagsEnumLiteral != 0
}

func (t *Type) IsBooleanLike() bool {
	return t.flags&TypeFlagsBooleanLike != 0
}

func (t *Type) IsStringLike() bool {
	return t.flags&TypeFlagsStringLike != 0
}

func (t *Type) IsClass() bool {
	return t.objectFlags&ObjectFlagsClass != 0
}

func (t *Type) IsTypeParameter() bool {
	return t.flags&TypeFlagsTypeParameter != 0
}

func (t *Type) IsIndex() bool {
	return t.flags&TypeFlagsIndex != 0
}

func (t *Type) IsTupleType() bool {
	return isTupleType(t)
}

// TypeBase

type TypeBase struct {
	Type
}

func (t *TypeBase) AsType() *Type                                       { return &t.Type }
func (t *TypeBase) AsConstrainedType() *ConstrainedType                 { return nil }
func (t *TypeBase) AsStructuredType() *StructuredType                   { return nil }
func (t *TypeBase) AsObjectType() *ObjectType                           { return nil }
func (t *TypeBase) AsTypeReference() *TypeReference                     { return nil }
func (t *TypeBase) AsInterfaceType() *InterfaceType                     { return nil }
func (t *TypeBase) AsUnionOrIntersectionType() *UnionOrIntersectionType { return nil }

// IntrinsicTypeData

type IntrinsicType struct {
	TypeBase
	intrinsicName string
}

func (t *IntrinsicType) IntrinsicName() string { return t.intrinsicName }

// LiteralTypeData

type LiteralType struct {
	TypeBase
	value       any   // string | jsnum.Number | bool | PseudoBigInt | nil (computed enum)
	freshType   *Type // Fresh version of type
	regularType *Type // Regular version of type
}

func (t *LiteralType) Value() any {
	return t.value
}

func (t *LiteralType) FreshType() *Type {
	return t.freshType
}

func (t *LiteralType) RegularType() *Type {
	return t.regularType
}

func (t *LiteralType) String() string {
	return ValueToString(t.value)
}

// UniqueESSymbolTypeData

type UniqueESSymbolType struct {
	TypeBase
	name string
}

func (t *UniqueESSymbolType) Name() string { return t.name }

// ConstrainedType (type with computed base constraint)

// A typeNesting caches the nesting of a type's recursion identity in its
// instantiation, and the most for any recursion identity; see getTypeNesting.
type typeNesting struct {
	own  uint8
	most uint8
}

type ConstrainedType struct {
	TypeBase
	resolvedBaseConstraint memo[*Type]
}

func (t *ConstrainedType) AsConstrainedType() *ConstrainedType { return t }

// StructuredType (base of all types with members)

type StructuredType struct {
	ConstrainedType
	members    ast.SymbolTable
	properties []*ast.Symbol
	extra      *structuredTypeExtra
}

type structuredTypeExtra struct {
	signatures         []*Signature // Signatures (call + construct)
	callSignatureCount int          // Count of call signatures
	indexInfos         []*IndexInfo

	objectTypeWithoutAbstractConstructSignatures *Type
}

func (t *StructuredType) AsStructuredType() *StructuredType { return t }

func (t *StructuredType) CallSignatures() []*Signature {
	if t.extra == nil {
		return nil
	}
	return slices.Clip(t.extra.signatures[:t.extra.callSignatureCount])
}

func (t *StructuredType) ConstructSignatures() []*Signature {
	if t.extra == nil {
		return nil
	}
	return slices.Clip(t.extra.signatures[t.extra.callSignatureCount:])
}

func (t *StructuredType) getMember(c *Checker, name string) *ast.Symbol {
	if t.members != nil {
		return t.members.Get(name)
	}
	lazy := t.getLazyState()
	if lazy == nil {
		return nil
	}
	index := lazy.layout.members.Find(name)
	if index < 0 {
		return nil
	}
	return t.getPropertyAt(c, index)
}

func (t *StructuredType) getMembers(c *Checker) ast.SymbolTable {
	if t.members == nil {
		if properties := t.getProperties(c); len(properties) != 0 {
			t.members = ast.NewSymbolTableWithCapacity(len(properties))
			for _, member := range properties {
				t.members.Set(member.Name(), member)
			}
		}
	}
	return t.members
}

func (t *StructuredType) getPropertyAt(c *Checker, index int) *ast.Symbol {
	lazy := t.getLazyState()
	if lazy == nil {
		return t.properties[index]
	}
	if t.properties == nil {
		t.properties = make([]*ast.Symbol, lazy.layout.members.Len())
	}
	member := t.properties[index]
	if member == nil {
		symbol := lazy.layout.members.SymbolAt(index)
		baseIndex := lazy.layout.baseIndices[index]
		if baseIndex < 0 {
			member = c.instantiateSymbol(symbol, lazy.mapper)
		} else {
			member = c.getPropertyOfType(lazy.baseTypes[baseIndex], symbol.Name())
		}
		t.properties[index] = member
		if c.logResults() {
			c.logPropertySlotDiscard(t, lazy, index)
		}
	}
	return member
}

func (t *StructuredType) getProperties(c *Checker) []*ast.Symbol {
	if lazy := t.getLazyState(); lazy != nil && !lazy.propertiesResolved {
		for i := range lazy.layout.members.Len() {
			t.getPropertyAt(c, i)
		}
		lazy.propertiesResolved = true
	}
	return t.AsStructuredType().properties
}

func (t *StructuredType) hasProperties() bool {
	if len(t.properties) != 0 {
		return true
	}
	lazy := t.getLazyState()
	if lazy == nil {
		return false
	}
	return lazy.layout.members.Len() != 0
}

func (t *StructuredType) getLazyState() *LazyState {
	if t.objectFlags&(ObjectFlagsClassOrInterface|ObjectFlagsReference) != 0 {
		return t.AsType().AsTypeReference().lazy
	}
	return nil
}

func (t *StructuredType) getSignatures() []*Signature {
	if t.extra == nil {
		return nil
	}
	return t.extra.signatures
}

func (t *StructuredType) getIndexInfos() []*IndexInfo {
	if t.extra == nil {
		return nil
	}
	return t.extra.indexInfos
}

func (t *StructuredType) ensureExtra() *structuredTypeExtra {
	if t.extra == nil {
		t.extra = t.checker.structuredTypeExtraArena.New()
	}
	return t.extra
}

func (t *StructuredType) Properties() []*ast.Symbol {
	return t.getProperties(t.checker)
}

// Except for tuple type references and reverse mapped types, all object types have an associated symbol.
// Possible object type instances are listed in the following.

// InterfaceType:
// ObjectFlagsClass: Originating non-generic class type
// ObjectFlagsClass|ObjectFlagsReference: Originating generic class type
// ObjectFlagsInterface: Originating non-generic interface type
// ObjectFlagsInterface|ObjectFlagsReference: Originating generic interface type

// TupleType:
// ObjectFlagsReference|ObjectFlagsTuple: Originating generic tuple type (synthesized)

// TypeReference
// ObjectFlagsReference: Instantiated generic class, interface, or tuple type

// ObjectType:
// ObjectFlagsAnonymous: Originating anonymous object type
// ObjectFlagsAnonymous|ObjectFlagsInstantiated: Instantiated anonymous object type

// MappedType:
// ObjectFlagsMapped: Originating mapped type
// ObjectFlagsMapped|ObjectFlagsInstantiated: Instantiated mapped type

// InstantiationExpressionType:
// ObjectFlagsAnonymous|ObjectFlagsInstantiationExpression: Originating instantiation expression type
// ObjectFlagsAnonymous|ObjectFlagsInstantiated|ObjectFlagsInstantiationExpression: Instantiated instantiation expression type

// ReverseMappedType:
// ObjectFlagsAnonymous|ObjectFlagsReverseMapped: Reverse mapped type

// EvolvingArrayType:
// ObjectFlagsEvolvingArray: Evolving array type

type ObjectType struct {
	StructuredType
	target         *Type                        // Target of instantiated type
	mapper         *TypeMapper                  // Type mapper for instantiated type
	instantiations memoMap[CacheHashKey, *Type] // Map of type instantiations
}

func (t *ObjectType) AsObjectType() *ObjectType { return t }

// TypeReference (instantiation of an InterfaceType)

type TypeReference struct {
	ObjectType
	node                  *ast.Node // TypeReferenceNode | ArrayTypeNode | TupleTypeNode when deferred, else nil
	resolvedTypeArguments memo[[]*Type]
	lazy                  *LazyState // Resolved member layout and instantiation state
}

type LazyState struct {
	layout             *MemberLayout
	mapper             *TypeMapper
	baseTypes          []*Type
	propertiesResolved bool
}

type MemberLayout struct {
	id               uint32          // Unique identifier for the member layout
	members          ast.SymbolTable // MemberInfos keyed by property name
	baseIndices      []int32         // Indices of base types for each member (-1 if locally declared)
	layoutProperties []*ast.Symbol   // Lazily created list of layout properties (the symbols in members)
}

func (t *TypeReference) AsTypeReference() *TypeReference { return t }

// typeArgumentsOfCreation returns the type arguments of a reference that is
// not deferred, which its creator supplies.
func (t *TypeReference) typeArgumentsOfCreation() []*Type {
	debug.Assert(t.node == nil, "deferred type references compute their type arguments")
	return t.resolvedTypeArguments.peek()
}

// InterfaceType (when generic, serves as reference to instantiation of itself)

type InterfaceType struct {
	TypeReference
	allTypeParameters           []*Type // Type parameters (outer + local + thisType)
	outerTypeParameterCount     int     // Count of outer type parameters
	thisType                    *Type   // The "this" type (nil if none)
	baseTypesResolved           bool
	declaredMembersResolved     bool
	resolvedBaseConstructorType memo[*Type]
	resolvedBaseTypes           memo[[]*Type]
	declaredMembers             ast.SymbolTable // Declared members
	declaredCallSignatures      []*Signature    // Declared call signatures
	declaredConstructSignatures []*Signature    // Declared construct signatures
	declaredIndexInfos          []*IndexInfo    // Declared index signatures
}

func (t *InterfaceType) AsInterfaceType() *InterfaceType { return t }

func (t *InterfaceType) OuterTypeParameters() []*Type {
	if len(t.allTypeParameters) == 0 {
		return nil
	}
	return slices.Clip(t.allTypeParameters[:t.outerTypeParameterCount])
}

func (t *InterfaceType) LocalTypeParameters() []*Type {
	if len(t.allTypeParameters) == 0 {
		return nil
	}
	return slices.Clip(t.allTypeParameters[t.outerTypeParameterCount : len(t.allTypeParameters)-1])
}

func (t *InterfaceType) TypeParameters() []*Type {
	if len(t.allTypeParameters) == 0 {
		return nil
	}
	return slices.Clip(t.allTypeParameters[:len(t.allTypeParameters)-1])
}

func (t *InterfaceType) ThisType() *Type {
	return t.thisType
}

// TupleType

type ElementFlags uint32

const (
	ElementFlagsNone        ElementFlags = 0
	ElementFlagsRequired    ElementFlags = 1 << 0 // T
	ElementFlagsOptional    ElementFlags = 1 << 1 // T?
	ElementFlagsRest        ElementFlags = 1 << 2 // ...T[]
	ElementFlagsVariadic    ElementFlags = 1 << 3 // ...T
	ElementFlagsFixed                    = ElementFlagsRequired | ElementFlagsOptional
	ElementFlagsVariable                 = ElementFlagsRest | ElementFlagsVariadic
	ElementFlagsNonRequired              = ElementFlagsOptional | ElementFlagsRest | ElementFlagsVariadic
	ElementFlagsNonRest                  = ElementFlagsRequired | ElementFlagsOptional | ElementFlagsVariadic
)

type TupleElementInfo struct {
	flags              ElementFlags
	labeledDeclaration *ast.Node // NamedTupleMember | ParameterDeclaration | nil
}

func (t *TupleElementInfo) TupleElementFlags() ElementFlags { return t.flags }
func (t *TupleElementInfo) LabeledDeclaration() *ast.Node   { return t.labeledDeclaration }

type TupleType struct {
	InterfaceType
	elementInfos  []TupleElementInfo
	minLength     int // Number of required or variadic elements
	fixedLength   int // Number of initial required or optional elements
	combinedFlags ElementFlags
	readonly      bool
}

func (t *TupleType) FixedLength() int { return t.fixedLength }
func (t *TupleType) IsReadonly() bool { return t.readonly }
func (t *TupleType) ElementFlags() []ElementFlags {
	elementFlags := make([]ElementFlags, len(t.elementInfos))
	for i, info := range t.elementInfos {
		elementFlags[i] = info.flags
	}
	return elementFlags
}
func (t *TupleType) ElementInfos() []TupleElementInfo { return t.elementInfos }

// InstantiationExpressionType

type InstantiationExpressionType struct {
	ObjectType
	node   *ast.Node
	source *Type
}

// MappedType

type MappedType struct {
	ObjectType
	declaration          *ast.MappedTypeNode
	typeParameter        memo[*Type]
	constraintType       memo[*Type]
	nameType             memo[*Type]
	templateType         memo[*Type]
	modifiersType        memo[*Type]
	resolvedApparentType memo[*Type]
	containsError        memo[bool]
}

// ReverseMappedType

type ReverseMappedType struct {
	ObjectType
	source         *Type
	mappedType     *Type
	constraintType *Type
}

// EvolvingArrayType

type EvolvingArrayType struct {
	ObjectType
	elementType    *Type
	finalArrayType memo[*Type]
}

// UnionOrIntersectionTypeData

type UnionOrIntersectionType struct {
	StructuredType
	types                                       []*Type
	propertyCache                               memoMap[string, *ast.Symbol] // Augmented entries, except complete ones already in the non-augmented cache.
	propertyCacheWithoutFunctionPropertyAugment memoMap[string, *ast.Symbol]
	resolvedProperties                          memo[[]*ast.Symbol]
}

func (t *UnionOrIntersectionType) AsUnionOrIntersectionType() *UnionOrIntersectionType { return t }

func (t *UnionOrIntersectionType) Types() []*Type {
	return t.types
}

// UnionType

type UnionType struct {
	UnionOrIntersectionType
	resolvedReducedType memo[*Type]
	regularType         *Type
	origin              *Type           // Denormalized union, intersection, or index type in which union originates
	keyPropertyName     memo[string]    // Property with unique unit type that exists in every object/intersection in union type
	constituentMap      map[*Type]*Type // Constituents keyed by unit type discriminants
}

func (t *UnionType) Origin() *Type { return t.origin }

// IntersectionType

type IntersectionType struct {
	UnionOrIntersectionType
	resolvedApparentType             memo[*Type]
	uniqueLiteralFilledInstantiation memo[*Type] // Instantiation with type parameters mapped to never type
}

// TypeParameter

type TypeParameter struct {
	ConstrainedType
	constraint          memo[*Type]
	target              *Type
	mapper              *TypeMapper
	isThisType          bool
	isDistributed       bool
	resolvedDefaultType memo[*Type]
	distributedType     *Type // The distributed counterpart, or for a distributed type parameter, its original
	origin              *Type // The type parameter a restrictive type parameter was made from, or the tuple target of a tuple element type parameter
}

func (t *TypeParameter) IsThisType() bool { return t.isThisType }

// constraintOfCreation returns the constraint of a type parameter whose
// creator supplies it, such as the this type of a tuple or a distributed type
// parameter.
func (t *TypeParameter) constraintOfCreation() *Type { return t.constraint.peek() }

// IndexFlags

type IndexFlags uint32

const (
	IndexFlagsNone              IndexFlags = 0
	IndexFlagsStringsOnly       IndexFlags = 1 << 0
	IndexFlagsNoIndexSignatures IndexFlags = 1 << 1
	IndexFlagsNoReducibleCheck  IndexFlags = 1 << 2
)

// IndexType

type IndexType struct {
	ConstrainedType
	target     *Type
	indexFlags IndexFlags
}

func (t *IndexType) Target() *Type { return t.target }

// IndexedAccessType

type IndexedAccessType struct {
	ConstrainedType
	objectType         *Type
	indexType          *Type
	accessFlags        AccessFlags // Only includes AccessFlags.Persistent
	resolvedConstraint memo[*Type]
}

func (t *IndexedAccessType) ObjectType() *Type { return t.objectType }
func (t *IndexedAccessType) IndexType() *Type  { return t.indexType }

type TemplateLiteralType struct {
	ConstrainedType
	texts []string // Always one element longer than types
	types []*Type  // Always at least one element
}

func (t *TemplateLiteralType) Texts() []string { return t.texts }
func (t *TemplateLiteralType) Types() []*Type  { return t.types }

type StringMappingType struct {
	ConstrainedType
	target *Type
}

func (t *StringMappingType) Target() *Type { return t.target }

type SubstitutionType struct {
	ConstrainedType
	baseType   *Type // Target type
	constraint *Type // Constraint that target type is known to satisfy
}

func (t *SubstitutionType) BaseType() *Type        { return t.baseType }
func (t *SubstitutionType) SubstConstraint() *Type { return t.constraint }

type ConditionalRoot struct {
	node                *ast.ConditionalTypeNode
	checkType           *Type
	extendsType         *Type
	isDistributive      bool
	inferTypeParameters []*Type
	outerTypeParameters []*Type
	instantiations      memoMap[CacheHashKey, *Type]
	alias               *TypeAlias
}

func (r *ConditionalRoot) Node() *ast.Node              { return r.node.AsNode() }
func (r *ConditionalRoot) CheckType() *Type             { return r.checkType }
func (r *ConditionalRoot) ExtendsType() *Type           { return r.extendsType }
func (r *ConditionalRoot) IsDistributive() bool         { return r.isDistributive }
func (r *ConditionalRoot) InferTypeParameters() []*Type { return r.inferTypeParameters }
func (r *ConditionalRoot) OuterTypeParameters() []*Type { return r.outerTypeParameters }
func (r *ConditionalRoot) Alias() *TypeAlias            { return r.alias }

type ConditionalType struct {
	ConstrainedType
	root                             *ConditionalRoot
	checkType                        *Type
	extendsType                      *Type
	resolvedTrueType                 memo[*Type]
	resolvedFalseType                memo[*Type]
	resolvedInferredTrueType         memo[*Type] // The `trueType` instantiated with the `combinedMapper`, if present
	resolvedDefaultConstraint        memo[*Type]
	resolvedConstraintOfDistributive memo[*Type]
	mapper                           *TypeMapper
	combinedMapper                   *TypeMapper
	restrictive                      bool // Whether the outer type parameters are mapped to restrictive forms
}

func (t *ConditionalType) Root() *ConditionalRoot { return t.root }
func (t *ConditionalType) CheckType() *Type       { return t.checkType }
func (t *ConditionalType) ExtendsType() *Type     { return t.extendsType }

// SignatureFlags

type SignatureFlags uint32

const (
	SignatureFlagsNone SignatureFlags = 0
	// Propagating flags
	SignatureFlagsHasRestParameter SignatureFlags = 1 << 0 // Indicates last parameter is rest parameter
	SignatureFlagsHasLiteralTypes  SignatureFlags = 1 << 1 // Indicates signature is specialized
	SignatureFlagsConstruct        SignatureFlags = 1 << 2 // Indicates signature is a construct signature
	SignatureFlagsAbstract         SignatureFlags = 1 << 3 // Indicates signature comes from an abstract class, abstract construct signature, or abstract constructor type
	// Non-propagating flags
	SignatureFlagsIsInnerCallChain                       SignatureFlags = 1 << 4 // Indicates signature comes from a CallChain nested in an outer OptionalChain
	SignatureFlagsIsOuterCallChain                       SignatureFlags = 1 << 5 // Indicates signature comes from a CallChain that is the outermost chain of an optional expression
	SignatureFlagsIsUntypedSignatureInJSFile             SignatureFlags = 1 << 6 // Indicates signature is from a js file and has no types
	SignatureFlagsIsNonInferrable                        SignatureFlags = 1 << 7 // Indicates signature comes from a non-inferrable type
	SignatureFlagsIsSignatureCandidateForOverloadFailure SignatureFlags = 1 << 8
	signatureFlagsNoTypePredicate                        SignatureFlags = 1 << 9
	// We do not propagate `IsInnerCallChain` or `IsOuterCallChain` to instantiated signatures, as that would result in us
	// attempting to add `| undefined` on each recursive call to `getReturnTypeOfSignature` when
	// instantiating the return type.
	SignatureFlagsPropagatingFlags = SignatureFlagsHasRestParameter | SignatureFlagsHasLiteralTypes | SignatureFlagsConstruct | SignatureFlagsAbstract | SignatureFlagsIsUntypedSignatureInJSFile | SignatureFlagsIsSignatureCandidateForOverloadFailure
	SignatureFlagsCallChainFlags   = SignatureFlagsIsInnerCallChain | SignatureFlagsIsOuterCallChain
)

// Signature

type Signature struct {
	id                       SignatureId
	flags                    SignatureFlags
	minArgumentCount         int32
	resolvedMinArgumentCount memo[int32]
	declaration              *ast.Node
	parameters               []*ast.Symbol
	resolvedReturnType       memo[*Type]
	target                   *Signature
	mapper                   *TypeMapper
	extra                    *signatureExtra
}

type signatureExtra struct {
	typeParameters        []*Type
	thisParameter         *ast.Symbol
	resolvedTypePredicate *TypePredicate
	isolatedSignatureType *Type
	composite             *CompositeSignature
}

func (s *Signature) ensureExtra(c *Checker) *signatureExtra {
	if s.extra == nil {
		s.extra = c.signatureExtraArena.New()
	}
	return s.extra
}

func (s *Signature) setTypeParameters(c *Checker, types []*Type) {
	if types != nil || s.extra != nil {
		s.ensureExtra(c).typeParameters = types
	}
}

func (s *Signature) setThisParameter(c *Checker, parameter *ast.Symbol) {
	if parameter != nil || s.extra != nil {
		s.ensureExtra(c).thisParameter = parameter
	}
}

func (s *Signature) getResolvedTypePredicate(c *Checker) *TypePredicate {
	if s.flags&signatureFlagsNoTypePredicate != 0 {
		return c.noTypePredicate
	}
	if s.extra == nil {
		return nil
	}
	return s.extra.resolvedTypePredicate
}

// setResolvedTypePredicate caches the type predicate of the signature, a flag
// memo; see initResolvedTypePredicate.
func (s *Signature) setResolvedTypePredicate(c *Checker, predicate *TypePredicate) {
	if c.logResults() {
		old := s.getResolvedTypePredicate(c)
		c.logMemoDiscard(nil, memoKeyOf(s, memoTypePredicate), func() { s.initResolvedTypePredicate(c, old) })
	}
	s.initResolvedTypePredicate(c, predicate)
	c.setFlagMemo(memoKeyOf(s, memoTypePredicate))
}

// initResolvedTypePredicate sets the type predicate of a signature being
// created.
func (s *Signature) initResolvedTypePredicate(c *Checker, predicate *TypePredicate) {
	s.flags &^= signatureFlagsNoTypePredicate
	if predicate != nil && predicate == c.noTypePredicate {
		s.flags |= signatureFlagsNoTypePredicate
		predicate = nil
	}
	if predicate != nil || s.extra != nil {
		s.ensureExtra(c).resolvedTypePredicate = predicate
	}
}

func (s *Signature) getComposite() *CompositeSignature {
	if s.extra == nil {
		return nil
	}
	return s.extra.composite
}

func (s *Signature) setComposite(c *Checker, composite *CompositeSignature) {
	if composite != nil || s.extra != nil {
		s.ensureExtra(c).composite = composite
	}
}

func (s *Signature) getIsolatedSignatureType() *Type {
	if s.extra == nil {
		return nil
	}
	return s.extra.isolatedSignatureType
}

func (s *Signature) Id() SignatureId {
	return s.id
}

func (s *Signature) Flags() SignatureFlags {
	return s.flags &^ signatureFlagsNoTypePredicate
}

func (s *Signature) TypeParameters() []*Type {
	if s.extra == nil {
		return nil
	}
	return s.extra.typeParameters
}

func (s *Signature) Declaration() *ast.Node {
	return s.declaration
}

func (s *Signature) Target() *Signature {
	return s.target
}

func (s *Signature) ThisParameter() *ast.Symbol {
	if s.extra == nil {
		return nil
	}
	return s.extra.thisParameter
}

func (s *Signature) Parameters() []*ast.Symbol {
	return s.parameters
}

func (s *Signature) HasRestParameter() bool {
	return s.flags&SignatureFlagsHasRestParameter != 0
}

func (s *Signature) MinArgumentCount() int {
	return int(s.minArgumentCount)
}

type CompositeSignature struct {
	isUnion    bool         // True for union, false for intersection
	signatures []*Signature // Individual signatures
}

type TypePredicateKind int32

const (
	TypePredicateKindThis TypePredicateKind = iota
	TypePredicateKindIdentifier
	TypePredicateKindAssertsThis
	TypePredicateKindAssertsIdentifier
)

type TypePredicate struct {
	kind           TypePredicateKind
	parameterIndex int32
	parameterName  string
	t              *Type
}

func NewTypePredicate(kind TypePredicateKind, parameterName string, parameterIndex int32, t *Type) *TypePredicate {
	return &TypePredicate{kind: kind, parameterName: parameterName, parameterIndex: parameterIndex, t: t}
}

func (typePredicate *TypePredicate) Type() *Type {
	return typePredicate.t
}

func (typePredicate *TypePredicate) Kind() TypePredicateKind {
	return typePredicate.kind
}

func (typePredicate *TypePredicate) ParameterIndex() int32 {
	return typePredicate.parameterIndex
}

func (typePredicate *TypePredicate) ParameterName() string {
	return typePredicate.parameterName
}

// IndexInfo

type IndexInfo struct {
	keyType     *Type
	valueType   *Type
	isReadonly  bool
	declaration *ast.Node   // IndexSignatureDeclaration
	components  []*ast.Node // ElementWithComputedPropertyName
}

func NewIndexInfo(keyType *Type, valueType *Type, isReadonly bool, declaration *ast.Node) *IndexInfo {
	return &IndexInfo{keyType: keyType, valueType: valueType, isReadonly: isReadonly, declaration: declaration}
}

func (info *IndexInfo) KeyType() *Type {
	return info.keyType
}

func (info *IndexInfo) ValueType() *Type {
	return info.valueType
}

func (info *IndexInfo) IsReadonly() bool {
	return info.isReadonly
}

func (info *IndexInfo) Declaration() *ast.Node {
	return info.declaration
}

/**
 * Ternary values are defined such that
 * x & y picks the lesser in the order False < Unknown < Maybe < True, and
 * x | y picks the greater in the order False < Unknown < Maybe < True.
 * Generally, Ternary.Maybe is used as the result of a relation that depends on itself, and
 * Ternary.Unknown is used as the result of a variance check that depends on itself. We make
 * a distinction because we don't want to cache circular variance check results.
 */
type Ternary int8

const (
	TernaryFalse   Ternary = 0
	TernaryUnknown Ternary = 1
	TernaryMaybe   Ternary = 3
	TernaryTrue    Ternary = -1
)

type TypeComparer func(s *Type, t *Type, reportErrors bool) Ternary

type LanguageFeatureMinimumTargetMap struct {
	Exponentiation                    core.ScriptTarget
	AsyncFunctions                    core.ScriptTarget
	ForAwaitOf                        core.ScriptTarget
	AsyncGenerators                   core.ScriptTarget
	AsyncIteration                    core.ScriptTarget
	ObjectSpreadRest                  core.ScriptTarget
	RegularExpressionFlagsDotAll      core.ScriptTarget
	BindinglessCatch                  core.ScriptTarget
	BigInt                            core.ScriptTarget
	NullishCoalesce                   core.ScriptTarget
	OptionalChaining                  core.ScriptTarget
	LogicalAssignment                 core.ScriptTarget
	TopLevelAwait                     core.ScriptTarget
	ClassFields                       core.ScriptTarget
	PrivateNamesAndClassStaticBlocks  core.ScriptTarget
	RegularExpressionFlagsHasIndices  core.ScriptTarget
	ShebangComments                   core.ScriptTarget
	UsingAndAwaitUsing                core.ScriptTarget
	ClassAndClassElementDecorators    core.ScriptTarget
	RegularExpressionFlagsUnicodeSets core.ScriptTarget
}

var LanguageFeatureMinimumTarget = LanguageFeatureMinimumTargetMap{
	Exponentiation:                    core.ScriptTargetES2016,
	AsyncFunctions:                    core.ScriptTargetES2017,
	ForAwaitOf:                        core.ScriptTargetES2018,
	AsyncGenerators:                   core.ScriptTargetES2018,
	AsyncIteration:                    core.ScriptTargetES2018,
	ObjectSpreadRest:                  core.ScriptTargetES2018,
	RegularExpressionFlagsDotAll:      core.ScriptTargetES2018,
	BindinglessCatch:                  core.ScriptTargetES2019,
	BigInt:                            core.ScriptTargetES2020,
	NullishCoalesce:                   core.ScriptTargetES2020,
	OptionalChaining:                  core.ScriptTargetES2020,
	LogicalAssignment:                 core.ScriptTargetES2021,
	TopLevelAwait:                     core.ScriptTargetES2022,
	ClassFields:                       core.ScriptTargetES2022,
	PrivateNamesAndClassStaticBlocks:  core.ScriptTargetES2022,
	RegularExpressionFlagsHasIndices:  core.ScriptTargetES2022,
	ShebangComments:                   core.ScriptTargetESNext,
	UsingAndAwaitUsing:                core.ScriptTargetESNext,
	ClassAndClassElementDecorators:    core.ScriptTargetESNext,
	RegularExpressionFlagsUnicodeSets: core.ScriptTargetESNext,
}

// Aliases for types
type StringLiteralType = Type
