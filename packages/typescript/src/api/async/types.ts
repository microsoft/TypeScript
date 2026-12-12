import type { CompletionItemKind } from "../../../enums/completionItemKind.js";
import type { ElementFlags } from "../../../enums/elementFlags.js";
import type { ObjectFlags } from "../../../enums/objectFlags.js";
import type { TypeFlags } from "../../../enums/typeFlags.js";
import type { TypePredicateKind } from "../../../enums/typePredicateKind.js";
import type {
    __String,
    ConditionalTypeNode,
    IndexSignatureDeclaration,
    NamedTupleMember,
    ParameterDeclaration,
} from "../../ast/ast.ts";
import type { RootedFilePath } from "../../ast/index.ts";
import type {
    Diagnostic,
    RequestFileSystem,
} from "../proto.ts";
import type {
    NodeHandle,
    Signature,
    Symbol,
} from "./api.ts";

export type { Diagnostic } from "../proto.ts";

/**
 * A TypeScript type.
 *
 * Use TypeFlags to determine the specific kind of type and access
 * kind-specific properties. For example:
 *
 * ```ts
 * if (type.flags & TypeFlags.StringLiteral) {
 *     console.log((type as StringLiteralType).value); // string
 * }
 * ```
 */
export interface Type {
    /** Type flags — use to determine the specific kind of type. */
    readonly flags: TypeFlags;

    /** Unique identifier for this type */
    readonly id: number;

    /** Get the symbol associated with this type, if any */
    getSymbol(): Promise<Symbol | undefined>;

    /** Get the properties of this type. */
    getProperties(): Promise<readonly Symbol[]>;

    /** Get a named property of this type, if present. */
    getProperty(propertyName: string): Promise<Symbol | undefined>;

    /** Get the properties of the apparent type of this type. */
    getApparentProperties(): Promise<readonly Symbol[]>;

    /** Get the apparent type of this type. */
    getApparentType(): Promise<Type>;

    /** Get the reduced type of this type. */
    getReducedType(): Promise<Type>;

    /** Get the call signatures of this type. */
    getCallSignatures(): Promise<readonly Signature[]>;

    /** Get the construct signatures of this type. */
    getConstructSignatures(): Promise<readonly Signature[]>;

    /** Get this type with `null` and `undefined` removed. */
    getNonNullableType(): Promise<Type>;

    /** Get the negation of this type. */
    getNegatedType(): Promise<Type>;

    /** Get this type's string index value type, if present. */
    getStringIndexType(): Promise<Type | undefined>;

    /** Get this type's number index value type, if present. */
    getNumberIndexType(): Promise<Type | undefined>;

    /** Get all index information for this type. */
    getIndexInfos(): Promise<readonly IndexInfo[]>;

    /** Get the type arguments of the type alias this type was instantiated from, if any */
    getAliasTypeArguments(): Promise<readonly Type[]>;

    /** Get the symbol of the type alias this type was instantiated from, if any */
    getAliasSymbol(): Promise<Symbol | undefined>;

    /**
     * Get the base types of this type, or `undefined` if it is not a class or
     * interface type.
     */
    getBaseTypes(): Promise<readonly Type[] | undefined>;

    /** Whether this type is a class or interface type */
    isClassOrInterface(): this is InterfaceType;
    /** Whether this type is a union type */
    isUnionType(): this is UnionType;
    /** Whether this type is an intersection type */
    isIntersectionType(): this is IntersectionType;
    /** Whether this type is an object type */
    isObjectType(): this is ObjectType;
    /** Whether this type is an intrinsic primitive type */
    isIntrinsicType(): this is IntrinsicType;
    /**
     * Whether this is the error type — the placeholder produced when a type
     * cannot be determined (e.g. an unresolved reference).
     */
    isErrorType(): boolean;
    /** Whether this type is a literal type */
    isLiteralType(): this is LiteralType;
    /** Whether this type is a string literal type */
    isStringLiteralType(): this is StringLiteralType;
    /** Whether this type is a number literal type */
    isNumberLiteralType(): this is NumberLiteralType;
    /** Whether this type is a bigint literal type */
    isBigIntLiteralType(): this is BigIntLiteralType;
    /** Whether this type is a boolean literal type */
    isBooleanLiteralType(): this is BooleanLiteralType;
    /** Whether this type is a unique symbol type */
    isUniqueESSymbolType(): this is UniqueESSymbolType;
    /** Whether this type is a type reference */
    isTypeReference(): this is TypeReference;
    /** Whether this type is a tuple type reference */
    isTupleType(): this is TupleTypeReference;
    /** Whether this type owns tuple metadata */
    isTupleTypeTarget(): this is TupleType;
    /** Whether this type is an index type (`keyof T`) */
    isIndexType(): this is IndexType;
    /** Whether this type is an indexed access type (`T[K]`) */
    isIndexedAccessType(): this is IndexedAccessType;
    /** Whether this type is a conditional type */
    isConditionalType(): this is ConditionalType;
    /** Whether this type is a substitution type */
    isSubstitutionType(): this is SubstitutionType;
    /** Whether this type is a template literal type */
    isTemplateLiteralType(): this is TemplateLiteralType;
    /** Whether this type is a string mapping type */
    isStringMappingType(): this is StringMappingType;
    /** Whether this type is a type parameter */
    isTypeParameter(): this is TypeParameter;
    /** Whether this is a mapped type */
    isMappedType(): this is MappedType;
}

/**
 * Freshable types (TypeFlags.Freshable) - literal types (TypeFlags.Literal) and computed enum types (TypeFlags.Enum).
 */
export interface FreshableType extends Type {
    /** Get the fresh version of this type, if any */
    getFreshType(): Promise<FreshableType | undefined>;
    /** Get the regular (non-fresh) version of this type, if any */
    getRegularType(): Promise<FreshableType | undefined>;
}

/** Literal types: StringLiteral, NumberLiteral, BigIntLiteral, BooleanLiteral */
export interface LiteralType extends FreshableType {
    /** The literal value. Use TypeFlags to narrow to a specific literal subtype with a concrete value type. */
    readonly value: string | number | boolean | bigint;
}

/** String literal types (TypeFlags.StringLiteral) */
export interface StringLiteralType extends LiteralType {
    /** The string value of the literal */
    readonly value: string;
}

/** Numeric literal types (TypeFlags.NumberLiteral) */
export interface NumberLiteralType extends LiteralType {
    /** The numeric value of the literal */
    readonly value: number;
}

/** BigInt literal types (TypeFlags.BigIntLiteral) */
export interface BigIntLiteralType extends LiteralType {
    /** The bigint value of the literal */
    readonly value: bigint;
}

/** Boolean literal types (TypeFlags.BooleanLiteral) */
export interface BooleanLiteralType extends LiteralType {
    /** The boolean value of the literal */
    readonly value: boolean;
}

/** Unique symbol types (TypeFlags.UniqueESSymbol) */
export interface UniqueESSymbolType extends Type {
    /** The escaped name used for properties keyed by this unique symbol */
    readonly escapedName: __String;
}

/** Object types (TypeFlags.Object) */
export interface ObjectType extends Type {
    /** Object flags — use to determine the specific kind of object type. */
    readonly objectFlags: ObjectFlags;
}

/** Mapped types (ObjectFlags.Mapped) */
export interface MappedType extends ObjectType {
    /** Get the type parameter iterated by the mapped type */
    getTypeParameter(): Promise<TypeParameter>;
    /** Get the constraint over which the mapped type iterates */
    getConstraintType(): Promise<Type>;
    /** Get the remapped property name type, if present */
    getNameType(): Promise<Type | undefined>;
    /** Get the property value template type */
    getTemplateType(): Promise<Type>;
}

/** Type references (ObjectFlags.Reference) — e.g. Array<string>, Map<K, V> */
export interface TypeReference extends ObjectType {
    /** Get the generic target type (e.g. Array for Array<string>) */
    getTarget(): Promise<GenericType>;
}

/** References to tuple types */
export interface TupleTypeReference extends TypeReference {
    /** Get the tuple type that describes this reference's shape */
    getTarget(): Promise<TupleType>;
}

/** Interface types — classes and interfaces (ObjectFlags.ClassOrInterface) */
export interface InterfaceType extends TypeReference {
    /** Get all type parameters (outer + local, excluding thisType) */
    getTypeParameters(): Promise<readonly TypeParameter[]>;
    /** Get outer type parameters from enclosing declarations */
    getOuterTypeParameters(): Promise<readonly TypeParameter[]>;
    /** Get local type parameters declared on this interface/class */
    getLocalTypeParameters(): Promise<readonly TypeParameter[]>;
    /** Get the synthetic `this` type of this interface/class */
    getThisType(): Promise<TypeParameter | undefined>;
}

/** Generic types */
export interface GenericType extends InterfaceType, TypeReference {
}

/** Tuple type targets (ObjectFlags.Tuple) */
export interface TupleType extends GenericType {
    /** Get this tuple target */
    getTarget(): Promise<TupleType>;
    /** Per-element flags (Required, Optional, Rest, Variadic) */
    readonly elementFlags: readonly ElementFlags[];
    /** Number of initial required or optional elements */
    readonly fixedLength: number;
    /** Whether the tuple is readonly */
    readonly readonly: boolean;
    /** Declarations providing tuple element names */
    readonly labeledElementDeclarations?: readonly (NodeHandle<NamedTupleMember | ParameterDeclaration> | undefined)[];
}

/** Union or intersection types (TypeFlags.Union | TypeFlags.Intersection) */
export interface UnionOrIntersectionType extends Type {
    /** Get the constituent types */
    getTypes(): Promise<readonly Type[]>;
}

/** Union types (TypeFlags.Union) */
export interface UnionType extends UnionOrIntersectionType {
    /** Get the denormalized union, intersection, or index type this union originates from, if any */
    getOrigin(): Promise<Type | undefined>;
}

/** Intersection types (TypeFlags.Intersection) */
export interface IntersectionType extends UnionOrIntersectionType {
}

/** Structured types (TypeFlags.StructuredType) */
export type StructuredType = ObjectType | UnionType | IntersectionType;

/** Type parameters (TypeFlags.TypeParameter) */
export interface TypeParameter extends Type {
    /** True if this is the synthetic `this` type of an interface, class, or tuple */
    readonly isThisType?: boolean | undefined;
    /** Get the constraint (the `T` in `<U extends T>`), or undefined if it has none */
    getConstraint(): Promise<Type | undefined>;
    /** Get the default type (the `T` in `<U = T>`), or undefined if it has none */
    getDefault(): Promise<Type | undefined>;
}

/** Index types — keyof T (TypeFlags.Index) */
export interface IndexType extends Type {
    /** Get the target type T in `keyof T` */
    getTarget(): Promise<Type>;
}

/** Indexed access types — T[K] (TypeFlags.IndexedAccess) */
export interface IndexedAccessType extends Type {
    /** Get the object type T in `T[K]` */
    getObjectType(): Promise<Type>;
    /** Get the index type K in `T[K]` */
    getIndexType(): Promise<Type>;
}

/** Conditional types — T extends U ? X : Y (TypeFlags.Conditional) */
export interface ConditionalType extends Type {
    /** Get the root shared by this conditional type and its instantiations. */
    getRoot(): Promise<ConditionalTypeRoot>;
    /** Get the check type T in `T extends U ? X : Y` */
    getCheckType(): Promise<Type>;
    /** Get the extends type U in `T extends U ? X : Y` */
    getExtendsType(): Promise<Type>;
    /** Get the true type X in `T extends U ? X : Y` */
    getTrueType(): Promise<Type>;
    /** Get the false type Y in `T extends U ? X : Y` */
    getFalseType(): Promise<Type>;
}

/** The original, uninstantiated definition of a conditional type. */
export interface ConditionalTypeRoot {
    readonly node: NodeHandle<ConditionalTypeNode>;
    readonly checkType: Type;
    readonly extendsType: Type;
    readonly isDistributive: boolean;
    readonly inferTypeParameters: readonly TypeParameter[];
    readonly outerTypeParameters: readonly TypeParameter[];
    readonly alias: TypeAlias | undefined;
}

/** A type's alias symbol and the type arguments supplied to it. */
export interface TypeAlias {
    readonly symbol: Symbol;
    readonly typeArguments: readonly Type[];
}

/** Substitution types (TypeFlags.Substitution) */
export interface SubstitutionType extends Type {
    getBaseType(): Promise<Type>;
    getConstraint(): Promise<Type>;
}

/** Template literal types (TypeFlags.TemplateLiteral) */
export interface TemplateLiteralType extends Type {
    /** Text segments (always one more than the number of type spans) */
    readonly texts: readonly string[];
    /** Get the types interspersed between text segments */
    getTypes(): Promise<readonly Type[]>;
}

/** String mapping types — Uppercase<T>, Lowercase<T>, etc. (TypeFlags.StringMapping) */
export interface StringMappingType extends Type {
    /** Get the mapped type */
    getTarget(): Promise<Type>;
}

/** Intrinsic types — any, unknown, string, number, bigint, symbol, void, undefined, null, never, object (TypeFlags.Intrinsic) */
export interface IntrinsicType extends Type {
    /** The intrinsic type name (e.g. "any", "string", "never") */
    readonly intrinsicName: string;
}

/** Base for all type predicates */
export interface TypePredicateBase {
    readonly kind: TypePredicateKind;
    readonly type: Type | undefined;
}

/** `this is T` */
export interface ThisTypePredicate extends TypePredicateBase {
    readonly kind: TypePredicateKind.This;
    readonly parameterName: undefined;
    readonly parameterIndex: undefined;
    readonly type: Type;
}

/** `x is T` */
export interface IdentifierTypePredicate extends TypePredicateBase {
    readonly kind: TypePredicateKind.Identifier;
    readonly parameterName: string;
    readonly parameterIndex: number;
    readonly type: Type;
}

/** `asserts this is T` */
export interface AssertsThisTypePredicate extends TypePredicateBase {
    readonly kind: TypePredicateKind.AssertsThis;
    readonly parameterName: undefined;
    readonly parameterIndex: undefined;
    readonly type: Type | undefined;
}

/** `asserts x is T` */
export interface AssertsIdentifierTypePredicate extends TypePredicateBase {
    readonly kind: TypePredicateKind.AssertsIdentifier;
    readonly parameterName: string;
    readonly parameterIndex: number;
    readonly type: Type | undefined;
}

/** A type predicate — e.g. `x is T` or `asserts x is T` */
export type TypePredicate = ThisTypePredicate | IdentifierTypePredicate | AssertsThisTypePredicate | AssertsIdentifierTypePredicate;

/** An index signature — e.g. `[key: string]: T` */
export interface IndexInfo {
    /** The index key type (e.g. string or number) */
    readonly keyType: Type;
    /** The index value type */
    readonly valueType: Type;
    /** Whether the index signature is readonly */
    readonly isReadonly: boolean;
    /** The index signature declaration, if any */
    readonly declaration?: NodeHandle<IndexSignatureDeclaration> | undefined;
}

/**
 * A single JSDoc tag attached to a symbol — e.g. `@param`, `@returns`.
 */
export interface JSDocTagInfo {
    /** The tag name, without the leading `@` — e.g. `"param"`. */
    readonly name: string;
    /** The rendered tag text, if any — e.g. `"a the first number"` for `@param a the first number`. */
    readonly text?: string | undefined;
}

export interface CompletionEntryLabelDetails {
    detail?: string | undefined;
    description?: string | undefined;
}

/** Options for {@link LanguageService.getCompletionsAtPosition}. */
export interface CompletionOptions {
    triggerCharacter?: string | undefined;
    /** Include a `symbol` property on each completion entry. Only populated for symbol-based completions (not keywords or literals). */
    includeSymbol?: boolean | undefined;
}

/** A single completion item returned by {@link LanguageService.getCompletionsAtPosition}. */
export interface CompletionEntry {
    readonly name: string;
    readonly kind?: CompletionItemKind | undefined;
    readonly sortText?: string | undefined;
    readonly insertText?: string | undefined;
    readonly filterText?: string | undefined;
    readonly detail?: string | undefined;
    readonly labelDetails?: CompletionEntryLabelDetails | undefined;
    /** The symbol associated with this completion entry. Only set when `includeSymbol: true` is passed and a symbol is available. */
    readonly symbol?: Symbol | undefined;
}

/** The result of {@link LanguageService.getCompletionsAtPosition}. */
export interface CompletionInfo {
    readonly isIncomplete: boolean;
    readonly entries: readonly CompletionEntry[];
}

export type { FormatDiagnosticsHost } from "../diagnosticFormatter.ts";

export interface EmitOutputFile {
    readonly text: string;
    readonly sourceFileName?: RootedFilePath | undefined;
}

export interface EmitResult {
    readonly emitSkipped: boolean;
    readonly diagnostics: readonly Diagnostic[];
    readonly emittedFiles: readonly RootedFilePath[];
    /** Emitted files captured as a filesystem layer suitable for {@link Snapshot.update}. */
    readonly fileSystem?: RequestFileSystem | undefined;
}

export interface EmitOutput {
    readonly emitSkipped: boolean;
    readonly diagnostics: readonly Diagnostic[];
    readonly outputFiles: ReadonlyMap<RootedFilePath, EmitOutputFile>;
}

export interface ImportSymbolAction {
    readonly kind: "importSymbol";
    readonly symbol: Symbol;
    readonly isValidTypeOnlyUseSite?: boolean | undefined;
}

export type ImportAdderAction = ImportSymbolAction;

export interface GetImportEditsForSymbolsOptions {
    readonly isValidTypeOnlyUseSite?: boolean | undefined;
}
