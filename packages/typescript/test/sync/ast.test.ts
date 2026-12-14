import type {
    BinaryExpression,
    CallExpression,
    ClassDeclaration,
    ClassElement,
    Declaration,
    ExportAssignment,
    ExpressionStatement,
    FunctionDeclaration,
    Identifier,
    InterfaceDeclaration,
    JSDoc,
    MethodDeclaration,
    Node,
    NodeArray,
    ObjectBindingPattern,
    ObjectLiteralElement,
    ObjectLiteralExpression,
    Scanner,
    SourceFile,
    StringLiteralLikeNode,
    TypeElement,
    VariableStatement,
} from "@typescript/typescript/ast";
import * as astModule from "@typescript/typescript/ast";
import {
    formatSyntaxKind,
    getChildren,
    getCombinedModifierFlags,
    getNameOfDeclaration,
    getOriginalNode,
    getTokenAtPosition,
    isClassDeclaration,
    isExternalModule,
    isImportDeclaration,
    isInterfaceDeclaration,
    isJSDocLink,
    isNamedImports,
    isValidTypeOnlyAliasUseSite,
    ModifierFlags,
    NodeFlags,
    SyntaxKind,
    TokenFlags,
} from "@typescript/typescript/ast";
import {
    getSynthesizedDeepClone,
    getSynthesizedDeepClones,
} from "@typescript/typescript/ast/clone";
import * as factory from "@typescript/typescript/ast/factory";
import {
    cloneNode,
    createBinaryExpression,
    createBlock,
    createExpressionStatement,
    createFunctionDeclaration,
    createIdentifier,
    createIfStatement,
    createIndexSignatureDeclaration,
    createMissingDeclaration,
    createNodeArray,
    createNumericLiteral,
    createStringLiteral,
    createToken,
} from "@typescript/typescript/ast/factory";
import {
    visitEachChild,
    visitNode,
    visitNodes,
} from "@typescript/typescript/ast/visitor";
import {
    Checker,
    isRemoteNode,
    SignatureKind,
    TypeFlags,
} from "@typescript/typescript/sync";
import assert from "node:assert";
import {
    describe,
    test,
} from "node:test";
import { fileURLToPath } from "node:url";
import {
    areTestsFiltered,
    createVirtualFileSystem,
} from "../testUtils.ts";
import { API } from "./api.testUtils.ts";
import { runBenchmarks } from "./ast.bench.ts";

const concurrency = areTestsFiltered();

test("canHaveModifiers includes the reparsed import kind in its narrowed type", () => {
    using api = spawnAPI();
    const source = api.createSourceFile("/imports.js", '/** @import { Foo } from "./foo" */\nlet value;').sourceFile;
    const node: Node = source.statements[0];
    assert.ok(astModule.canHaveModifiers(node));
    if (node.kind === SyntaxKind.JSImportDeclaration) {
        assert.strictEqual(node.moduleSpecifier.kind, SyntaxKind.StringLiteral);
        assert.strictEqual(node.importClause?.namedBindings?.kind, SyntaxKind.NamedImports);
    }
    else {
        assert.fail("Expected the reparsed JSDoc import");
    }
});

test("Node.getModifiers excludes decorators on parsed, synthesized, and cloned nodes", () => {
    using api = spawnAPI();
    const source = api.createSourceFile(
        "/nodeModifiers.ts",
        "@dec export class C { @dec public static method() {} } @dec class Decorated {} class Plain {}",
    ).sourceFile;
    const declaration = source.statements[0];
    assert.ok(astModule.isClassDeclaration(declaration));
    const node: Node = declaration;
    const modifiers: readonly astModule.Modifier[] | undefined = node.getModifiers();
    assert.deepStrictEqual(modifiers?.map(modifier => modifier.kind), [SyntaxKind.ExportKeyword]);
    assert.deepStrictEqual(
        declaration.members[0].getModifiers()?.map(modifier => modifier.kind),
        [SyntaxKind.PublicKeyword, SyntaxKind.StaticKeyword],
    );
    assert.strictEqual(source.statements[1].getModifiers(), /*expected*/ undefined);
    assert.strictEqual(source.statements[2].getModifiers(), /*expected*/ undefined);
    assert.strictEqual(source.getModifiers(), /*expected*/ undefined);
    const synthesized = factory.createClassDeclaration(declaration.modifiers, declaration.name, /*typeParameters*/ undefined, /*heritageClauses*/ undefined, []);
    assert.deepStrictEqual(synthesized.getModifiers()?.map(modifier => modifier.kind), [SyntaxKind.ExportKeyword]);
    assert.deepStrictEqual(cloneNode(synthesized).getModifiers()?.map(modifier => modifier.kind), [SyntaxKind.ExportKeyword]);
    assert.strictEqual(factory.createClassDeclaration([], /*name*/ undefined, /*typeParameters*/ undefined, /*heritageClauses*/ undefined, []).getModifiers(), /*expected*/ undefined);
    const recovery = factory.createMissingDeclaration([
        factory.createDecorator(factory.createIdentifier("dec")),
        factory.createToken(SyntaxKind.ExportKeyword),
    ]);
    assert.strictEqual(astModule.canHaveModifiers(recovery), /*expected*/ false);
    assert.deepStrictEqual(recovery.getModifiers()?.map(modifier => modifier.kind), [SyntaxKind.ExportKeyword]);
});

test("hasRestParameter handles syntax, JSDoc signatures, and empty parameter lists", () => {
    using api = spawnAPI();
    const source = api.createSourceFile(
        "/rest.ts",
        "function empty() {} function ordinary(value: string) {} function rest(first: number, ...values: string[]) {} type F = (...values: string[]) => void;",
    ).sourceFile;
    const functions = source.statements.filter(astModule.isFunctionDeclaration);
    assert.deepStrictEqual(functions.map(astModule.hasRestParameter), [false, false, true]);
    const alias = source.statements[3];
    assert.ok(astModule.isTypeAliasDeclaration(alias));
    assert.ok(astModule.isFunctionTypeNode(alias.type));
    assert.strictEqual(astModule.hasRestParameter(alias.type), /*expected*/ true);

    const js = api.createSourceFile(
        "/rest.js",
        `/**
 * @callback Callback
 * @param {...string} values
 */
function callback() {}
`,
    ).sourceFile;
    const callback = js.statements.find(astModule.isFunctionDeclaration)?.jsDoc?.[0];
    assert.ok(callback && astModule.isJSDoc(callback));
    const tag = callback.tags?.[0];
    assert.ok(tag && astModule.isJSDocCallbackTag(tag) && astModule.isJSDocSignature(tag.typeExpression));
    assert.strictEqual(astModule.hasRestParameter(tag.typeExpression), /*expected*/ true);
    const variadic = factory.createJSDocVariadicType(factory.createKeywordTypeNode(SyntaxKind.NumberKeyword));
    const parameter = factory.createParameterDeclaration(/*modifiers*/ undefined, /*dotDotDotToken*/ undefined, factory.createIdentifier("values"), /*questionToken*/ undefined, variadic);
    const fnType = factory.createFunctionTypeNode(/*typeParameters*/ undefined, [parameter], factory.createKeywordTypeNode(SyntaxKind.VoidKeyword));
    assert.strictEqual(astModule.hasRestParameter(fnType), /*expected*/ true);
    assert.strictEqual(astModule.hasRestParameter(factory.createJSDocSignature(/*typeParameters*/ undefined, [], /*type*/ undefined)), /*expected*/ false);
});

test("getCombinedNodeFlags follows binding declarations to their list and statement", () => {
    using api = spawnAPI();
    const source = api.createSourceFile(
        "/flags.ts",
        "/** @deprecated */ export const [{ value }] = input; let other = 1; var plain = 2;",
    ).sourceFile;
    for (const statement of source.statements) {
        assert.ok(astModule.isVariableStatement(statement));
        const list = statement.declarationList;
        const declaration = list.declarations[0];
        const expected = declaration.flags | list.flags | statement.flags;
        assert.strictEqual(astModule.getCombinedNodeFlags(declaration), expected);
        assert.strictEqual(astModule.getCombinedNodeFlags(list), list.flags | statement.flags);
        assert.strictEqual(astModule.getCombinedNodeFlags(statement), statement.flags);
        declaration.forEachChild(function walk(node) {
            if (astModule.isBindingElement(node)) {
                assert.strictEqual(astModule.getCombinedNodeFlags(node), expected);
            }
            node.forEachChild(walk);
        });
    }
    assert.strictEqual(astModule.getCombinedNodeFlags(source), source.flags);
    const detached = factory.createVariableDeclaration(factory.createIdentifier("detached"));
    assert.strictEqual(astModule.getCombinedNodeFlags(detached), detached.flags);
});

test("canHaveModifiers recognizes declarations without an existing modifier list", () => {
    using api = spawnAPI();
    const source = api.createSourceFile(
        "/modifiers.ts",
        `
export class C<T> {
    property;
    method(parameter) {}
    constructor() {}
    get value() {}
    set value(v) {}
    [key: string]: any;
}
interface I { property: string; method(): void; }
const fn = async () => {};
import x from "x";
export { x };
`,
    ).sourceFile;
    const supported = new Set([
        SyntaxKind.ClassDeclaration,
        SyntaxKind.TypeParameter,
        SyntaxKind.PropertyDeclaration,
        SyntaxKind.MethodDeclaration,
        SyntaxKind.Parameter,
        SyntaxKind.Constructor,
        SyntaxKind.GetAccessor,
        SyntaxKind.SetAccessor,
        SyntaxKind.IndexSignature,
        SyntaxKind.InterfaceDeclaration,
        SyntaxKind.PropertySignature,
        SyntaxKind.MethodSignature,
        SyntaxKind.VariableStatement,
        SyntaxKind.ArrowFunction,
        SyntaxKind.ImportDeclaration,
        SyntaxKind.ExportDeclaration,
    ]);
    const seen = new Set<SyntaxKind>();
    function walk(node: Node): void {
        assert.strictEqual(astModule.canHaveModifiers(node), supported.has(node.kind), formatSyntaxKind(node.kind));
        if (astModule.canHaveModifiers(node)) {
            const declaration: astModule.CanHaveModifiers = node;
            seen.add(declaration.kind);
        }
        node.forEachChild(walk);
    }
    walk(source);
    assert.deepStrictEqual(seen, supported);
});

test("canHaveDecorators narrows all supported declarations, even without decorators", () => {
    using api = spawnAPI();
    const source = api.createSourceFile(
        "/decorators.ts",
        "class C { property; method(parameter) {} get value() {} set value(v) {} } const expression = class {};",
    ).sourceFile;
    const supported = new Set([
        SyntaxKind.Parameter,
        SyntaxKind.PropertyDeclaration,
        SyntaxKind.MethodDeclaration,
        SyntaxKind.GetAccessor,
        SyntaxKind.SetAccessor,
        SyntaxKind.ClassExpression,
        SyntaxKind.ClassDeclaration,
    ]);
    const seen = new Set<SyntaxKind>();
    function walk(node: Node): void {
        assert.strictEqual(astModule.canHaveDecorators(node), supported.has(node.kind));
        if (astModule.canHaveDecorators(node)) {
            const declaration: astModule.CanHaveDecorators = node;
            assert.strictEqual(declaration.modifiers, /*expected*/ undefined);
            seen.add(node.kind);
        }
        node.forEachChild(walk);
    }
    walk(source);
    assert.deepStrictEqual(seen, supported);
});

test("findAncestor visits the starting node and supports narrowing and early termination", () => {
    using api = spawnAPI();
    const source = api.createSourceFile("/ancestor.ts", "class C { method() { return 1; } }").sourceFile;
    const declaration = source.statements[0];
    assert.ok(astModule.isClassDeclaration(declaration));
    const member = declaration.members[0];
    assert.ok(astModule.isMethodDeclaration(member));
    const ancestor: ClassDeclaration | undefined = astModule.findAncestor(member, astModule.isClassDeclaration);
    assert.strictEqual(ancestor, declaration);
    assert.strictEqual(astModule.findAncestor(member, node => node === member), member);
    const visited: Node[] = [];
    assert.strictEqual(
        astModule.findAncestor(member, node => {
            visited.push(node);
            return node === declaration ? "quit" : false;
        }),
        /*expected*/ undefined,
    );
    assert.deepStrictEqual(visited, [member, declaration]);
    assert.strictEqual(astModule.findAncestor(source, () => false), /*expected*/ undefined);
    assert.strictEqual(astModule.findAncestor(/*node*/ undefined, () => true), /*expected*/ undefined);
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function collectKinds(node: Node): SyntaxKind[] {
    const kinds: SyntaxKind[] = [node.kind];
    node.forEachChild(child => {
        kinds.push(...collectKinds(child));
        return undefined;
    });
    return kinds;
}

describe("NodeObject + childrenIter", { concurrency }, () => {
    test("skips absent optional child lists", () => {
        const node = createMissingDeclaration();
        assert.deepStrictEqual([...node.childrenIter()], []);
    });
});

test("index signatures allow an omitted type", () => {
    using api = spawnAPI();
    const source = api.createSourceFile("/repro.ts", "interface I { [key: string]; next: number; }").sourceFile;
    const declaration = source.statements[0];
    assert.ok(astModule.isInterfaceDeclaration(declaration));
    const signature = declaration.members[0];
    assert.ok(astModule.isIndexSignatureDeclaration(signature));
    const type: astModule.TypeNode | undefined = signature.type;
    assert.strictEqual(type, /*expected*/ undefined);
    assert.strictEqual(createIndexSignatureDeclaration(/*modifiers*/ undefined, signature.parameters).type, /*expected*/ undefined);
    assert.strictEqual(declaration.members.length, 2);
});

describe("JSDoc helpers", { concurrency }, () => {
    test("isJSDocLinkLike narrows all three link kinds", () => {
        const isLink: (node: Node) => node is astModule.JSDocLink | astModule.JSDocLinkCode | astModule.JSDocLinkPlain = astModule.isJSDocLinkLike;
        const nodes: Node[] = [
            factory.createJSDocLink(createIdentifier("target"), "link text"),
            factory.createJSDocLinkCode(createIdentifier("target"), "code text"),
            factory.createJSDocLinkPlain(createIdentifier("target"), "plain text"),
            factory.createJSDocText("ordinary text"),
            factory.createJSDocNameReference(createIdentifier("target")),
            createIdentifier("target"),
        ];
        const links = nodes.filter(isLink);
        assert.deepStrictEqual(links, nodes.slice(0, 3));
        assert.deepStrictEqual(links.map(link => link.text), ["link text", "code text", "plain text"]);
    });

    test("getJSDocParameterTags matches identifiers by name", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/parameters.ts",
            `/**
 * @param second the second parameter
 * @param first the first parameter
 * @param first another description
 * @param first.property a nested property
 */
function f(first: object, second: string, undocumented: number) {}
`,
        ).sourceFile;
        const declaration = source.statements[0];
        assert.ok(astModule.isFunctionDeclaration(declaration));
        const tags = astModule.getJSDocTags(declaration).filter(astModule.isJSDocParameterTag);
        assert.deepStrictEqual(astModule.getJSDocParameterTags(declaration.parameters[0]), [tags[1], tags[2]]);
        assert.deepStrictEqual(astModule.getJSDocParameterTags(declaration.parameters[1]), [tags[0]]);
        assert.deepStrictEqual(astModule.getJSDocParameterTags(declaration.parameters[2]), []);
    });

    test("getJSDocTypeParameterTags matches names within template tags", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/templates.ts",
            `/**
 * @template U, V shared description
 * @template T the first description
 * @template T another description
 * @template Other an unrelated type parameter
 */
function f<T, U, V, Undocumented>() {}
`,
        ).sourceFile;
        const declaration = source.statements[0];
        assert.ok(astModule.isFunctionDeclaration(declaration));
        const parameters = declaration.typeParameters;
        assert.ok(parameters);
        const tags = astModule.getJSDocTags(declaration).filter(astModule.isJSDocTemplateTag);
        assert.deepStrictEqual(astModule.getJSDocTypeParameterTags(parameters[0]), [tags[1], tags[2]]);
        assert.deepStrictEqual(astModule.getJSDocTypeParameterTags(parameters[1]), [tags[0]]);
        assert.deepStrictEqual(astModule.getJSDocTypeParameterTags(parameters[2]), [tags[0]]);
        assert.deepStrictEqual(astModule.getJSDocTypeParameterTags(parameters[3]), []);
    });

    test("getJSDocParameterTags matches binding patterns by position", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/bindings.js",
            `/**
 * @param {string} named a named parameter
 * @param {object} options an object parameter
 * @param {Array} entries an array parameter
 */
function f(named, { value }, [entry], { undocumented }) {}
`,
        ).sourceFile;
        const declaration = source.statements[0];
        assert.ok(astModule.isFunctionDeclaration(declaration));
        const tags = astModule.getJSDocTags(declaration).filter(astModule.isJSDocParameterTag);
        assert.deepStrictEqual(astModule.getJSDocParameterTags(declaration.parameters[1]), [tags[1]]);
        assert.deepStrictEqual(astModule.getJSDocParameterTags(declaration.parameters[2]), [tags[2]]);
        assert.deepStrictEqual(astModule.getJSDocParameterTags(declaration.parameters[3]), []);
    });
});

describe("AST property contracts", { concurrency }, () => {
    test("JSDoc typedefs expose type nodes", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/typedef.js",
            `/** @typedef {string} Text */
function text() {}
/**
 * @typedef {Object} Options
 * @property {string} name
 */
function options() {}
/** @typedef Missing */
function missing() {}
`,
        ).sourceFile;
        const kinds = [SyntaxKind.JSDocTypeExpression, SyntaxKind.JSDocTypeLiteral, undefined];
        const declarations = source.statements.filter(astModule.isFunctionDeclaration);
        assert.strictEqual(declarations.length, kinds.length);
        for (const [index, declaration] of declarations.entries()) {
            const docs: readonly JSDoc[] | undefined = declaration.jsDoc;
            const tag = docs?.[0].tags?.[0];
            assert.ok(tag && astModule.isJSDocTypedefTag(tag));
            const type: astModule.JSDocTypeExpression | astModule.JSDocTypeLiteral | undefined = tag.typeExpression;
            assert.strictEqual(type?.kind, kinds[index]);
            assert.strictEqual(visitEachChild(tag, node => node), tag);
            assert.strictEqual(getSynthesizedDeepClone(tag).typeExpression?.kind, kinds[index]);
        }

        const tagName = factory.createIdentifier("typedef");
        const notAType = factory.createTypeReferenceNode(factory.createIdentifier("notAType"));
        // @ts-expect-error A typedef type expression must be a JSDoc type expression or literal.
        factory.createJSDocTypedefTag(tagName, notAType);
    });

    test("JSDoc signatures expose tags rather than declaration children", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/callback.js",
            `/**
 * @callback Callback
 * @this {Object}
 * @param {string} value
 * @returns {number}
 */
function f() {}
`,
        ).sourceFile;
        const declaration = source.statements.find(astModule.isFunctionDeclaration);
        assert.ok(declaration);
        const doc = declaration.jsDoc?.[0];
        assert.ok(doc && astModule.isJSDoc(doc));
        const callback = doc.tags?.[0];
        assert.ok(callback && astModule.isJSDocCallbackTag(callback));
        const signature = callback.typeExpression;
        assert.ok(astModule.isJSDocSignature(signature));
        const parameters: astModule.NodeArray<astModule.JSDocParameterTag | astModule.JSDocThisTag> = signature.parameters;
        const result: astModule.JSDocReturnTag | undefined = signature.type;
        assert.strictEqual(parameters[0].kind, SyntaxKind.JSDocThisTag);
        assert.strictEqual(parameters[1].kind, SyntaxKind.JSDocParameterTag);
        assert.strictEqual(result?.kind, SyntaxKind.JSDocReturnTag);
        assert.strictEqual(visitEachChild(signature, node => node), signature);

        const template = factory.createJSDocTemplateTag(factory.createIdentifier("template"), /*constraint*/ undefined, []);
        const typeParameters: readonly astModule.JSDocTemplateTag[] = [template];
        const synthesized = factory.createJSDocSignature(typeParameters, parameters, result);
        const clone = getSynthesizedDeepClone(synthesized);
        assert.strictEqual(clone.typeParameters?.[0].kind, SyntaxKind.JSDocTemplateTag);
        assert.deepStrictEqual(clone.parameters.map(parameter => parameter.kind), [SyntaxKind.JSDocThisTag, SyntaxKind.JSDocParameterTag]);
        assert.strictEqual(clone.type?.kind, SyntaxKind.JSDocReturnTag);
        assert.strictEqual(visitEachChild(clone, node => node), clone);
        assert.strictEqual(visitEachChild(synthesized, node => node), synthesized);
    });

    test("JSDoc namespace bodies include their final identifier", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/namespace.js",
            `/** @typedef {string} Outer.Inner.Value */
function f() {}
`,
        ).sourceFile;
        const declaration = source.statements.find(astModule.isFunctionDeclaration);
        assert.ok(declaration);
        const doc = declaration.jsDoc?.[0];
        assert.ok(doc && astModule.isJSDoc(doc));
        const tag = doc.tags?.[0];
        assert.ok(tag && astModule.isJSDocTypedefTag(tag));
        const outer = tag.name;
        assert.ok(outer && astModule.isModuleDeclaration(outer));
        const inner = outer.body;
        assert.ok(inner && astModule.isModuleDeclaration(inner));
        const body: astModule.ModuleBody = factory.createIdentifier("Value");
        assert.ok(astModule.isModuleBody(body));
        assert.ok(inner.body && astModule.isIdentifier(inner.body));
        assert.strictEqual(inner.body.text, "Value");
        assert.strictEqual(visitEachChild(inner, node => node), inner);
        assert.deepStrictEqual(collectKinds(getSynthesizedDeepClone(outer)), collectKinds(outer));
    });

    test("absent parser children have optional types", () => {
        const absent: {
            exportType: astModule.ExportAssignment["type"];
            propertyType: astModule.PropertyAssignment["type"];
            shorthandType: astModule.ShorthandPropertyAssignment["type"];
            signatureType: astModule.PropertySignatureDeclaration["type"];
            signatureInitializer: astModule.PropertySignatureDeclaration["initializer"];
            questionDotToken: astModule.TaggedTemplateExpression["questionDotToken"];
            constraint: astModule.JSDocTemplateTag["constraint"];
            nameExpression: astModule.JSDocSeeTag["nameExpression"];
        } = {
            exportType: undefined,
            propertyType: undefined,
            shorthandType: undefined,
            signatureType: undefined,
            signatureInitializer: undefined,
            questionDotToken: undefined,
            constraint: undefined,
            nameExpression: undefined,
        };
        using api = spawnAPI();
        const seen: Record<string, unknown> = {};
        function walk(node: Node): void {
            if (astModule.isDefaultClause(node)) assert.strictEqual((node as { expression?: unknown; }).expression, /*expected*/ undefined);
            if (astModule.isExportAssignment(node)) seen.exportType = node.type;
            if (astModule.isPropertyAssignment(node)) seen.propertyType = node.type;
            if (astModule.isShorthandPropertyAssignment(node)) seen.shorthandType = node.type;
            if (astModule.isPropertySignatureDeclaration(node)) {
                seen.signatureType = node.type;
                seen.signatureInitializer = node.initializer;
            }
            if (astModule.isTaggedTemplateExpression(node)) seen.questionDotToken = node.questionDotToken;
            if (astModule.isJSDocTemplateTag(node)) seen.constraint = node.constraint;
            if (astModule.isJSDocSeeTag(node)) seen.nameExpression = node.nameExpression;
            node.forEachChild(walk);
            node.jsDoc?.forEach(walk);
        }
        walk(
            api.createSourceFile(
                "/repro.ts",
                `
    switch (x) { default: break; }
    export default 0;
    const object = { x, y: 1 };
    interface I { p; [key: string]; }
    tag\`text\`;
    `,
            ).sourceFile,
        );
        walk(
            api.createSourceFile(
                "/repro.js",
                `
    /** @see */ function a() {}
    /** @template T */ function b() {}
    `,
            ).sourceFile,
        );
        assert.deepStrictEqual(Object.keys(seen).sort(), Object.keys(absent).sort());
        for (const name of Object.keys(absent)) {
            assert.strictEqual(seen[name] === undefined, /*expected*/ true, name);
        }
    });

    test("synthesized arrows have an equalsGreaterThanToken", () => {
        using programAPI = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": "declare function f(): number;",
        });
        const [source, checker] = getRemoteSourceFileAndChecker(programAPI, "/tsconfig.json", "/src/index.ts");
        const signature = checker.getSignaturesOfType(checker.getTypeAtLocation(source.statements[0]), SignatureKind.Call)[0];
        const arrow = checker.signatureToSignatureDeclaration(signature, SyntaxKind.ArrowFunction);
        assert.ok(arrow && astModule.isArrowFunction(arrow));
        const remoteToken: astModule.EqualsGreaterThanToken = arrow.equalsGreaterThanToken;
        assert.strictEqual(remoteToken.kind, SyntaxKind.EqualsGreaterThanToken);

        const body = factory.createBlock([]);
        const local = factory.createArrowFunction(/*modifiers*/ undefined, /*typeParameters*/ undefined, [], /*type*/ undefined, /*equalsGreaterThanToken*/ undefined, body);
        const localToken: astModule.EqualsGreaterThanToken = local.equalsGreaterThanToken;
        assert.strictEqual(localToken.kind, SyntaxKind.EqualsGreaterThanToken);
        assert.strictEqual(cloneNode(local).equalsGreaterThanToken, local.equalsGreaterThanToken);
        const explicitToken = factory.createToken(SyntaxKind.EqualsGreaterThanToken);
        const explicit = factory.createArrowFunction(/*modifiers*/ undefined, /*typeParameters*/ undefined, [], /*type*/ undefined, explicitToken, body);
        assert.strictEqual(explicit.equalsGreaterThanToken, explicitToken);
    });

    test("required parser children and binding holes retain their contracts", () => {
        using api = spawnAPI();
        const source = api.createSourceFile(
            "/repro.ts",
            `
    switch (x) { case 0: break; }
    type F = () => number;
    type C = new () => object;
    const [,, x] = value;
    `,
        ).sourceFile;
        let cases = 0;
        let returns = 0;
        let holes = 0;
        function walk(node: Node): void {
            if (astModule.isCaseClause(node)) {
                const expression: astModule.Expression = node.expression;
                assert.strictEqual(expression.kind, SyntaxKind.NumericLiteral);
                cases++;
            }
            if (astModule.isFunctionTypeNode(node) || astModule.isConstructorTypeNode(node)) {
                const type: astModule.TypeNode = node.type;
                assert.ok(type);
                returns++;
            }
            if (astModule.isBindingElement(node) && !node.name) holes++;
            node.forEachChild(walk);
        }
        walk(source);
        const docs = api.createSourceFile("/repro.js", "/** @see */ function f() {}").sourceFile.statements[0].jsDoc;
        assert.ok(docs && astModule.isJSDoc(docs[0]));
        assert.strictEqual(docs[0].comment.length, 0);
        assert.deepStrictEqual({ cases, returns, holes }, { cases: 1, returns: 2, holes: 2 });
    });

    test("factory scalar defaults agree with their declared types", () => {
        const type = factory.createKeywordTypeNode(SyntaxKind.UnknownKeyword);
        assert.deepStrictEqual({
            block: factory.createBlock([]).multiLine,
            array: factory.createArrayLiteralExpression([]).multiLine,
            object: factory.createObjectLiteralExpression([]).multiLine,
            attributes: factory.createImportAttributes(SyntaxKind.WithKeyword, []).multiLine,
            export: factory.createExportDeclaration().isTypeOnly,
            spread: factory.createSyntheticExpression(type).isSpread,
            whitespace: factory.createJsxText("text").containsOnlyTriviaWhiteSpaces,
            arrayType: factory.createJSDocTypeLiteral().isArrayType,
        }, {
            block: false,
            array: false,
            object: false,
            attributes: false,
            export: false,
            spread: false,
            whitespace: false,
            arrayType: false,
        });
        assert.strictEqual(factory.createNodeArray([]).transformFlags, 0);
    });

    test("factory modifierFlags are computed from modifiers", () => {
        assert.strictEqual(factory.createExportDeclaration().modifierFlags, ModifierFlags.None);
        const declaration = factory.createFunctionDeclaration(
            [factory.createToken(SyntaxKind.ExportKeyword), factory.createToken(SyntaxKind.AsyncKeyword)],
            /*asteriskToken*/ undefined,
            factory.createIdentifier("f"),
            /*typeParameters*/ undefined,
            [],
        );
        assert.strictEqual(declaration.modifierFlags, ModifierFlags.Export | ModifierFlags.Async);
        assert.strictEqual(cloneNode(declaration).modifierFlags, declaration.modifierFlags);
    });

    test("factory scalar accessors preserve explicit values", () => {
        assert.strictEqual(factory.createBlock([], /*multiLine*/ true).multiLine, /*expected*/ true);
        assert.strictEqual(factory.createArrayLiteralExpression([], /*multiLine*/ true).multiLine, /*expected*/ true);
        assert.strictEqual(factory.createObjectLiteralExpression([], /*multiLine*/ true).multiLine, /*expected*/ true);
        assert.strictEqual(factory.createImportAttributes(SyntaxKind.WithKeyword, [], /*multiLine*/ true).multiLine, /*expected*/ true);
        assert.strictEqual(factory.createJsxText(" ", /*containsOnlyTriviaWhiteSpaces*/ true).containsOnlyTriviaWhiteSpaces, /*expected*/ true);
        assert.strictEqual(factory.createJSDocTypeLiteral(/*jsdocPropertyTags*/ undefined, /*isArrayType*/ true).isArrayType, /*expected*/ true);
        assert.strictEqual(factory.createExportDeclaration(/*modifiers*/ undefined, /*isTypeOnly*/ true).isTypeOnly, /*expected*/ true);
        assert.strictEqual(factory.createSyntheticExpression(factory.createKeywordTypeNode(SyntaxKind.UnknownKeyword), /*isSpread*/ true).isSpread, /*expected*/ true);
    });

    test("optional factory children survive cloning and visiting", () => {
        const name = factory.createIdentifier("p");
        const property = factory.createPropertySignatureDeclaration(/*modifiers*/ undefined, name);
        assert.strictEqual(property.type, /*expected*/ undefined);
        assert.strictEqual(property.initializer, /*expected*/ undefined);
        assert.deepStrictEqual(collectKinds(getSynthesizedDeepClone(property)), [SyntaxKind.PropertySignature, SyntaxKind.Identifier]);

        const clause = factory.createDefaultClause([]);
        const hasExpression: "expression" extends keyof astModule.DefaultClause ? true : false = false;
        assert.strictEqual(hasExpression, /*expected*/ false);
        assert.strictEqual((clause as { expression?: unknown; }).expression, /*expected*/ undefined);
        assert.deepStrictEqual([...clause.childrenIter()], []);
        assert.strictEqual(visitEachChild(clause, node => node), clause);

        const type = factory.createKeywordTypeNode(SyntaxKind.StringKeyword);
        const initializer = factory.createStringLiteral("value", TokenFlags.None);
        const populated = factory.createPropertySignatureDeclaration(/*modifiers*/ undefined, name, /*postfixToken*/ undefined, type, initializer);
        assert.deepStrictEqual(collectKinds(getSynthesizedDeepClone(populated)), [
            SyntaxKind.PropertySignature,
            SyntaxKind.Identifier,
            SyntaxKind.StringKeyword,
            SyntaxKind.StringLiteral,
        ]);
    });
});

test("Benchmarks", async () => {
    await runBenchmarks({ singleIteration: true });
});

// ---------------------------------------------------------------------------
// cloneNode
// ---------------------------------------------------------------------------

describe("cloneNode", { concurrency }, () => {
    test("clones an identifier", () => {
        const id = createIdentifier("hello");
        const clone = cloneNode(id);

        assert.notStrictEqual(clone, id);
        assert.strictEqual(clone.kind, SyntaxKind.Identifier);
        assert.strictEqual(clone.text, "hello");
    });

    test("clones a numeric literal", () => {
        const num = createNumericLiteral("42", TokenFlags.None);
        const clone = cloneNode(num);

        assert.notStrictEqual(clone, num);
        assert.strictEqual(clone.kind, SyntaxKind.NumericLiteral);
        assert.strictEqual(clone.text, "42");
        assert.strictEqual(clone.tokenFlags, TokenFlags.None);
    });

    test("clones a string literal", () => {
        const str = createStringLiteral("world", TokenFlags.None);
        const clone = cloneNode(str);

        assert.notStrictEqual(clone, str);
        assert.strictEqual(clone.kind, SyntaxKind.StringLiteral);
        assert.strictEqual(clone.text, "world");
    });

    test("preserves text range", () => {
        // Synthesized nodes start at pos=-1,end=-1; verify clone preserves them
        const id = createIdentifier("x");
        const clone = cloneNode(id);

        assert.strictEqual(clone.pos, id.pos);
        assert.strictEqual(clone.end, id.end);
    });

    test("clone is shallow (children are shared)", () => {
        const left = createIdentifier("a");
        const right = createIdentifier("b");
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);
        const clone = cloneNode(bin);

        assert.notStrictEqual(clone, bin);
        assert.strictEqual(clone.left, bin.left);
        assert.strictEqual(clone.right, bin.right);
        assert.strictEqual(clone.operatorToken, bin.operatorToken);
    });

    test("clone has no parent", () => {
        const id = createIdentifier("x");
        const clone = cloneNode(id);
        assert.strictEqual(clone.parent, /*expected*/ undefined);
    });

    test("clones a token", () => {
        const tok = createToken(SyntaxKind.SemicolonToken);
        const clone = cloneNode(tok);

        assert.notStrictEqual(clone, tok);
        assert.strictEqual(clone.kind, SyntaxKind.SemicolonToken);
    });
});

// ---------------------------------------------------------------------------
// visitNode / visitNodes
// ---------------------------------------------------------------------------

describe("visitNode", { concurrency }, () => {
    test("returns undefined for undefined input", () => {
        const nothing: Node | undefined = undefined;
        const result = visitNode(nothing, () => undefined);
        assert.strictEqual(result, /*expected*/ undefined);
    });

    test("returns visitor result", () => {
        const id = createIdentifier("x");
        const replacement = createIdentifier("y");
        const result = visitNode(id, () => replacement);
        assert.strictEqual(result, replacement);
    });

    test("visitor can return undefined to remove node", () => {
        const id = createIdentifier("x");
        const result = visitNode(id, () => undefined);
        assert.strictEqual(result, /*expected*/ undefined);
    });
});

describe("visitNodes", { concurrency }, () => {
    test("returns undefined for undefined input", () => {
        const nothing: NodeArray<Node> | undefined = undefined;
        const result = visitNodes(nothing, () => undefined);
        assert.strictEqual(result, /*expected*/ undefined);
    });

    test("returns same array if nothing changed", () => {
        const a = createIdentifier("a");
        const b = createIdentifier("b");
        const arr = createNodeArray([a, b]);
        const result = visitNodes(arr, node => node);
        assert.strictEqual(result, arr);
    });

    test("filters out undefined results", () => {
        const a = createIdentifier("a");
        const b = createIdentifier("b");
        const arr = createNodeArray([a, b]);
        const result = visitNodes(arr, node => {
            if (node === a) return undefined;
            return node;
        });
        assert.strictEqual(result.length, 1);
    });

    test("replaces nodes", () => {
        const a = createIdentifier("a");
        const b = createIdentifier("b");
        const c = createIdentifier("c");
        const arr = createNodeArray([a, b]);
        const result = visitNodes(arr, node => {
            if (node === a) return c;
            return node;
        });
        assert.strictEqual(result.length, 2);
        assert.strictEqual(result.at(0), c);
        assert.strictEqual(result.at(1), b);
    });
});

// ---------------------------------------------------------------------------
// visitEachChild
// ---------------------------------------------------------------------------

describe("visitEachChild", { concurrency }, () => {
    test("returns same node if nothing changed (identity visitor)", () => {
        const left = createIdentifier("a");
        const right = createIdentifier("b");
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);

        const result = visitEachChild(bin, node => node);
        assert.strictEqual(result, bin);
    });

    test("returns undefined for undefined input", () => {
        const nothing: Node | undefined = undefined;
        const result = visitEachChild(nothing, node => node);
        assert.strictEqual(result, /*expected*/ undefined);
    });

    test("creates new node when child changes", () => {
        const left = createIdentifier("a");
        const right = createIdentifier("b");
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);

        const newRight = createIdentifier("c");
        const result = visitEachChild(bin, node => {
            if (node === right) return newRight;
            return node;
        });

        assert.notStrictEqual(result, bin);
        assert.strictEqual(result.kind, SyntaxKind.BinaryExpression);
        assert.strictEqual(result.left, left);
        assert.strictEqual(result.right, newRight);
    });

    test("works on if statement with optional else", () => {
        const cond = createIdentifier("ok");
        const thenBranch = createBlock([]);
        const ifStmt = createIfStatement(cond, thenBranch, /*elseStatement*/ undefined);

        const newCond = createIdentifier("notOk");
        const result = visitEachChild(ifStmt, node => {
            if (node === cond) return newCond;
            return node;
        });

        assert.notStrictEqual(result, ifStmt);
        assert.strictEqual(result.expression, newCond);
        assert.strictEqual(result.thenStatement, thenBranch);
        assert.strictEqual(result.elseStatement, /*expected*/ undefined);
    });

    test("works on nodes with NodeArray children", () => {
        const stmtA = createExpressionStatement(createIdentifier("a"));
        const stmtB = createExpressionStatement(createIdentifier("b"));
        const block = createBlock([stmtA, stmtB]);

        const stmtC = createExpressionStatement(createIdentifier("c"));
        const result = visitEachChild(block, node => {
            // visitEachChild visits immediate children (the expression statements)
            if (node === stmtA) return stmtC;
            return node;
        });

        assert.notStrictEqual(result, block);
        assert.strictEqual(result.kind, SyntaxKind.Block);
        assert.strictEqual(result.statements.length, 2);
        assert.strictEqual(result.statements.at(0), stmtC);
        assert.strictEqual(result.statements.at(1), stmtB);
    });

    test("returns same node for leaf nodes", () => {
        const id = createIdentifier("x");
        const result = visitEachChild(id, () => {
            throw new Error("should not be called for leaf node");
        });
        // Identifier has no children, so visitor shouldn't be called
        assert.strictEqual(result, id);
    });
});

// ---------------------------------------------------------------------------
// getSynthesizedDeepClone
// ---------------------------------------------------------------------------

describe("getSynthesizedDeepClone", { concurrency }, () => {
    test("deeply clones identifier", () => {
        const id = createIdentifier("hello");
        const clone = getSynthesizedDeepClone(id);

        assert.notStrictEqual(clone, id);
        assert.strictEqual(clone.kind, SyntaxKind.Identifier);
        assert.strictEqual(clone.text, "hello");
    });

    test("deeply clones binary expression", () => {
        const left = createIdentifier("a");
        const right = createNumericLiteral("42", TokenFlags.None);
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);

        const clone = getSynthesizedDeepClone(bin);

        // Root is different object
        assert.notStrictEqual(clone, bin);
        assert.strictEqual(clone.kind, SyntaxKind.BinaryExpression);

        // Children are also different objects (deep clone)
        assert.notStrictEqual(clone.left, left);
        assert.strictEqual(clone.left.kind, SyntaxKind.Identifier);
        assert.strictEqual((clone.left as Identifier).text, "a");

        assert.notStrictEqual(clone.right, right);
        assert.strictEqual(clone.right.kind, SyntaxKind.NumericLiteral);
        assert.strictEqual((clone.right as Identifier).text, "42");

        assert.notStrictEqual(clone.operatorToken, op);
        assert.strictEqual(clone.operatorToken.kind, SyntaxKind.PlusToken);
    });

    test("sets parent pointers on deep clone", () => {
        const left = createIdentifier("a");
        const right = createIdentifier("b");
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);

        const clone = getSynthesizedDeepClone(bin);

        assert.strictEqual(clone.left.parent, clone);
        assert.strictEqual(clone.right.parent, clone);
        assert.strictEqual(clone.operatorToken.parent, clone);
    });

    test("records each cloned node's original", () => {
        const left = createIdentifier("a");
        const right = createNumericLiteral("42", TokenFlags.None);
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);

        const clone = getSynthesizedDeepClone(bin);
        const cloneOfClone = getSynthesizedDeepClone(clone);

        assert.strictEqual(getOriginalNode(clone), bin);
        assert.strictEqual(getOriginalNode(clone.left), left);
        assert.strictEqual(getOriginalNode(clone.right), right);
        assert.strictEqual(getOriginalNode(cloneOfClone.operatorToken), op);
        assert.strictEqual(getOriginalNode(bin), bin);
    });

    test("returns undefined for undefined input", () => {
        const result = getSynthesizedDeepClone(/*node*/ undefined);
        assert.strictEqual(result, /*expected*/ undefined);
    });

    test("deeply clones if statement with optional else", () => {
        const cond = createIdentifier("ok");
        const thenBlock = createBlock([]);
        const ifStmt = createIfStatement(cond, thenBlock, /*elseStatement*/ undefined);

        const clone = getSynthesizedDeepClone(ifStmt);

        assert.notStrictEqual(clone, ifStmt);
        assert.strictEqual(clone.kind, SyntaxKind.IfStatement);
        assert.notStrictEqual(clone.expression, cond);
        assert.strictEqual(clone.expression.kind, SyntaxKind.Identifier);
        assert.notStrictEqual(clone.thenStatement, thenBlock);
        assert.strictEqual(clone.thenStatement.kind, SyntaxKind.Block);
        assert.strictEqual(clone.elseStatement, /*expected*/ undefined);
    });

    test("preserves tree structure with nested children", () => {
        const a = createIdentifier("a");
        const b = createIdentifier("b");
        const stmts = [
            createExpressionStatement(a),
            createExpressionStatement(b),
        ];
        const block = createBlock(stmts);

        const clone = getSynthesizedDeepClone(block);

        assert.notStrictEqual(clone, block);
        assert.strictEqual(clone.statements.length, 2);

        const cloneStmt0 = clone.statements.at(0)!;
        const cloneStmt1 = clone.statements.at(1)!;
        assert.notStrictEqual(cloneStmt0, stmts[0]);
        assert.notStrictEqual(cloneStmt1, stmts[1]);
        assert.strictEqual(cloneStmt0.kind, SyntaxKind.ExpressionStatement);
        assert.strictEqual(cloneStmt1.kind, SyntaxKind.ExpressionStatement);
    });

    test("deeply clones string literal", () => {
        const str = createStringLiteral("test", TokenFlags.None);
        const clone = getSynthesizedDeepClone(str);
        assert.notStrictEqual(clone, str);
        assert.strictEqual(clone.kind, SyntaxKind.StringLiteral);
        assert.strictEqual(clone.text, "test");
    });

    test("deeply clones numeric literal", () => {
        const num = createNumericLiteral("3.14", TokenFlags.None);
        const clone = getSynthesizedDeepClone(num);
        assert.notStrictEqual(clone, num);
        assert.strictEqual(clone.kind, SyntaxKind.NumericLiteral);
        assert.strictEqual(clone.text, "3.14");
    });

    test("clone has same syntax structure", () => {
        const left = createIdentifier("x");
        const right = createNumericLiteral("1", TokenFlags.None);
        const op = createToken(SyntaxKind.PlusToken);
        const bin = createBinaryExpression(/*modifiers*/ undefined, left, /*type*/ undefined, op, right);
        const stmt = createExpressionStatement(bin);

        const clone = getSynthesizedDeepClone(stmt);
        assert.deepStrictEqual(collectKinds(clone), collectKinds(stmt));
    });
});

// ---------------------------------------------------------------------------
// getSynthesizedDeepClones (NodeArray)
// ---------------------------------------------------------------------------

describe("getSynthesizedDeepClones", { concurrency }, () => {
    test("deeply clones a NodeArray", () => {
        const a = createIdentifier("a");
        const b = createIdentifier("b");
        const arr = createNodeArray([a, b]);

        const clone = getSynthesizedDeepClones(arr);

        assert.notStrictEqual(clone, arr);
        assert.strictEqual(clone.length, 2);
        assert.notStrictEqual(clone.at(0), a);
        assert.notStrictEqual(clone.at(1), b);
        assert.strictEqual(clone.at(0)!.kind, SyntaxKind.Identifier);
        assert.strictEqual(clone.at(1)!.kind, SyntaxKind.Identifier);
    });

    test("returns undefined for undefined input", () => {
        const result = getSynthesizedDeepClones(/*nodes*/ undefined);
        assert.strictEqual(result, /*expected*/ undefined);
    });

    test("preserves pos and end on NodeArray", () => {
        const a = createIdentifier("a");
        const arr = createNodeArray([a], 5, 10);

        const clone = getSynthesizedDeepClones(arr);
        assert.strictEqual(clone.pos, 5);
        assert.strictEqual(clone.end, 10);
    });
});

// ---------------------------------------------------------------------------
// Type-only import use sites
// ---------------------------------------------------------------------------

describe("isValidTypeOnlyAliasUseSite", { concurrency }, () => {
    test("classifies syntactic type-only import use sites", () => {
        const source = `
type TypeUse = TypeOnlyName;
const valueUse = ValueName;
const shorthandUse = { ShorthandName };
interface InterfaceUse extends InterfaceBase {}
class ImplementsUse implements ImplementsBase {}
class ExtendsUse extends ExtendsBase {}
abstract class AbstractComputed {
    abstract [AbstractKey](): void;
}
interface InterfaceComputed {
    [InterfaceKey]: string;
}
type TypeQueryUse = typeof TypeQueryName;
/** @link JSDocLinkBase#JSDocLinkMember */
class JSDocLinkUse {}
/** @augments JSDocAugmentsBase */
class JSDocAugmentsUse {}
`;
        const api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
        });
        try {
            const sourceFile = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const tokenAt = (text: string) => getTokenAtPosition(sourceFile, source.indexOf(text));

            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("TypeOnlyName")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("ValueName")), false);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("ShorthandName")), false);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("InterfaceBase")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("ImplementsBase")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("ExtendsBase")), false);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("AbstractKey")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("InterfaceKey")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("TypeQueryName")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("JSDocLinkBase")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("JSDocLinkMember")), true);
            assert.equal(isValidTypeOnlyAliasUseSite(tokenAt("JSDocAugmentsBase")), true);
        }
        finally {
            api.close();
        }
    });
});

// ---------------------------------------------------------------------------
// Integration: visitor transformation
// ---------------------------------------------------------------------------

describe("visitor transformation", { concurrency }, () => {
    test("rename all identifiers via recursive visitor", () => {
        const a = createIdentifier("oldName");
        const b = createIdentifier("oldName");
        const stmtA = createExpressionStatement(a);
        const stmtB = createExpressionStatement(b);
        const block = createBlock([stmtA, stmtB]);

        // Use a recursive visitor to rename identifiers at any depth
        function renameVisitor(node: Node): Node {
            if (node.kind === SyntaxKind.Identifier && (node as Identifier).text === "oldName") {
                return createIdentifier("newName");
            }
            return visitEachChild(node, renameVisitor);
        }
        const result = visitEachChild(block, renameVisitor);

        assert.notStrictEqual(result, block);
        const stmt0 = result.statements.at(0)! as ExpressionStatement;
        assert.strictEqual((stmt0.expression as Identifier).text, "newName");
        const stmt1 = result.statements.at(1)! as ExpressionStatement;
        assert.strictEqual((stmt1.expression as Identifier).text, "newName");
    });

    test("deep clone + modify produces independent tree", () => {
        const id = createIdentifier("original");
        const stmt = createExpressionStatement(id);
        const block = createBlock([stmt]);

        // Deep clone
        const cloned = getSynthesizedDeepClone(block);

        // Modify original using recursive visitor
        function modVisitor(node: Node): Node {
            if (node.kind === SyntaxKind.Identifier) return createIdentifier("modified");
            return visitEachChild(node, modVisitor);
        }
        const modified = visitEachChild(block, modVisitor);

        // Cloned tree should be untouched
        const clonedStmt = cloned.statements.at(0)! as ExpressionStatement;
        assert.strictEqual((clonedStmt.expression as Identifier).text, "original");

        // Modified tree should have new name
        const modifiedStmt = modified.statements.at(0)! as ExpressionStatement;
        assert.strictEqual((modifiedStmt.expression as Identifier).text, "modified");
    });
});

// ---------------------------------------------------------------------------
// RemoteNode: cloneNode, visitEachChild, getSynthesizedDeepClone
// ---------------------------------------------------------------------------

function spawnAPI(files: Record<string, string> = {
    "/tsconfig.json": "{}",
    "/src/index.ts": `import { foo } from './foo';\nconst x = foo + 1;\n`,
    "/src/foo.ts": `export const foo = 42;`,
}) {
    return new API({
        cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
        tsserverPath: fileURLToPath(new URL(`../../../../built/local/tsc${process.platform === "win32" ? ".exe" : ""}`, import.meta.url).toString()),
        fs: createVirtualFileSystem(files),
    });
}

function getRemoteSourceFileAndChecker(api: API, configPath: string, filePath: string) {
    const snapshot = api.createSnapshot({ openProjects: [configPath] });
    const project = snapshot.getConfiguredProject(configPath)!;
    return [project.program.getSourceFile(filePath)!, project.checker] as const;
}

function getRemoteSourceFile(api: API, configPath: string, filePath: string) {
    return getRemoteSourceFileAndChecker(api, configPath, filePath)[0];
}

describe("declaration utilities", { concurrency }, () => {
    test("isExternalModule distinguishes external modules from scripts and CommonJS", () => {
        using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true, moduleDetection: "legacy" } }),
            "/src/module.ts": "export const x = 1;",
            "/src/import.ts": 'import { x } from "./module";',
            "/src/script.ts": "const y = 1;",
            "/src/commonjs.js": "module.exports = 1;",
        });
        for (
            const [fileName, expected] of [
                ["module.ts", true],
                ["import.ts", true],
                ["script.ts", false],
                ["commonjs.js", false],
            ] as const
        ) {
            const sourceFile = getRemoteSourceFile(api, "/tsconfig.json", `/src/${fileName}`);
            assert.strictEqual(isExternalModule(sourceFile), expected, fileName);
            assert.strictEqual(isExternalModule(cloneNode(sourceFile)), expected, `cloned ${fileName}`);
        }
    });

    test("commonJsModuleIndicator refers to the CommonJS syntax node", () => {
        using api = spawnAPI();
        const sourceFile = api.createSourceFile("/common.js", "module.exports = 1;\nexports.other = 2;").sourceFile;
        const statement = sourceFile.statements[0];
        assert.ok(astModule.isExpressionStatement(statement));
        assert.ok(sourceFile.commonJsModuleIndicator === statement.expression);
        assert.ok(cloneNode(sourceFile).commonJsModuleIndicator === statement.expression);

        const script = api.createSourceFile("/script.js", "const x = 1;").sourceFile;
        assert.strictEqual(script.commonJsModuleIndicator, /*expected*/ undefined);
        const esm = api.createSourceFile("/esm.js", "export {}; module.exports = 1;").sourceFile;
        assert.strictEqual(esm.commonJsModuleIndicator, /*expected*/ undefined);
    });

    test("getCombinedModifierFlags includes modifiers on factory nodes", () => {
        const declaration = createFunctionDeclaration(
            [createToken(SyntaxKind.ExportKeyword), createToken(SyntaxKind.AsyncKeyword)],
            /*asteriskToken*/ undefined,
            createIdentifier("f"),
            /*typeParameters*/ undefined,
            [],
            /*type*/ undefined,
            createBlock([]),
        );

        assert.strictEqual(
            getCombinedModifierFlags(declaration),
            ModifierFlags.Export | ModifierFlags.Async,
        );
    });

    test("getCombinedModifierFlags includes variable statement flags for binding elements", () => {
        using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": "export const { x } = value;",
        });
        const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
        const statement = sf.statements[0] as VariableStatement;
        const declaration = statement.declarationList.declarations[0];
        const binding = (declaration.name as ObjectBindingPattern).elements[0];

        assert.strictEqual(
            getCombinedModifierFlags(binding),
            ModifierFlags.Export,
        );
    });

    test("element categories are named declarations", () => {
        using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `
class C { public member = 1; }
interface I { member?: number; }
const object = { member: 1 };
`,
        });
        const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
        const classElement: ClassElement = (sf.statements[0] as ClassDeclaration).members[0];
        const typeElement: TypeElement = (sf.statements[1] as InterfaceDeclaration).members[0];
        const variable = sf.statements[2] as VariableStatement;
        const objectLiteral = variable.declarationList.declarations[0].initializer as ObjectLiteralExpression;
        const objectLiteralElement: ObjectLiteralElement = objectLiteral.properties[0];
        const declarations: readonly Declaration[] = [classElement, typeElement, objectLiteralElement];

        assert.deepStrictEqual(declarations.map(declaration => getNameOfDeclaration(declaration)?.getText()), ["member", "member", "member"]);
        assert.strictEqual(getCombinedModifierFlags(classElement), ModifierFlags.Public);
    });

    test("getNameOfDeclaration returns declared and assigned names", () => {
        using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `
function declared() {}
const assigned = class {};
export default declared;
`,
        });
        const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
        const variable = sf.statements[1] as VariableStatement;
        const classExpression = variable.declarationList.declarations[0].initializer!;

        assert.strictEqual(getNameOfDeclaration(sf.statements[0] as FunctionDeclaration)?.getText(), "declared");
        assert.strictEqual(getNameOfDeclaration(classExpression)?.getText(), "assigned");
        assert.strictEqual(getNameOfDeclaration(sf.statements[2] as ExportAssignment)?.getText(), "declared");
        assert.strictEqual(getNameOfDeclaration(/*declaration*/ undefined), /*expected*/ undefined);
    });

    test("getNameOfDeclaration returns JavaScript assignment declaration names", () => {
        using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true } }),
            "/src/index.js": `
exports.foo = () => {};
Object.defineProperty(exports, "bar", { value: 1 });
class C { #x; method() { this.#x = 1; } }
`,
        });
        const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.js");
        const assignment = (sf.statements[0] as ExpressionStatement).expression as BinaryExpression;
        const defineProperty = (sf.statements[1] as ExpressionStatement).expression as CallExpression;
        const classDeclaration = sf.statements[2] as ClassDeclaration;
        const method = classDeclaration.members[1] as MethodDeclaration;
        const privateAssignment = (method.body!.statements[0] as ExpressionStatement).expression as BinaryExpression;

        assert.strictEqual(getNameOfDeclaration(assignment)?.getText(), "foo");
        assert.strictEqual(getNameOfDeclaration(defineProperty)?.getText(), '"bar"');
        assert.strictEqual(getNameOfDeclaration(privateAssignment), privateAssignment.left);
    });
});

describe("RemoteNode + cloneNode", { concurrency }, () => {
    test("does not read a sibling as an invalid JSDoc link name", () => {
        const api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `/**
 * {@link #toggled} property
 */
export const x = 1;`,
        });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const jsDoc = sf.statements[0].jsDoc?.[0];
            assert.ok(jsDoc?.kind === SyntaxKind.JSDoc);
            const comment = jsDoc.comment;
            assert.ok(typeof comment !== "string");
            const link = comment?.[1];
            assert.ok(link && isJSDocLink(link));
            assert.strictEqual(link.name, /*expected*/ undefined);
        }
        finally {
            api.close();
        }
    });

    test("uses distinct nodes for expression and type heritage", () => {
        const api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/heritage.ts": `
class C extends Base<number> implements Contract<string> {}
interface I extends Parent<boolean> {}
`,
        });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/heritage.ts");
            const classDecl = sf.statements[0];
            const interfaceDecl = sf.statements[1];
            assert.ok(isClassDeclaration(classDecl));
            assert.ok(isInterfaceDeclaration(interfaceDecl));
            assert.strictEqual(classDecl.heritageClauses?.[0].types[0].kind, SyntaxKind.ExpressionWithTypeArguments);
            assert.strictEqual(classDecl.heritageClauses?.[1].types[0].kind, SyntaxKind.TypeReference);
            assert.strictEqual(interfaceDecl.heritageClauses?.[0].types[0].kind, SyntaxKind.TypeReference);
        }
        finally {
            api.close();
        }
    });

    test("cloneNode produces a synthesized node from a remote node", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/foo.ts");
            const clone = cloneNode(sf);
            assert.notStrictEqual(clone, sf);
            assert.ok(isRemoteNode(sf));
            assert.ok(!isRemoteNode(clone));
            assert.strictEqual(clone.statements, sf.statements);
            assert.strictEqual(clone.text, sf.text);
            assert.strictEqual(clone.fileName, sf.fileName);
            assert.strictEqual(clone.path, sf.path);
            assert.strictEqual(clone.scriptKind, sf.scriptKind);
            assert.strictEqual(clone.languageVariant, sf.languageVariant);
            assert.strictEqual(clone.isDeclarationFile, sf.isDeclarationFile);
            assert.strictEqual(clone.referencedFiles, sf.referencedFiles);
            assert.strictEqual(clone.typeReferenceDirectives, sf.typeReferenceDirectives);
            assert.strictEqual(clone.libReferenceDirectives, sf.libReferenceDirectives);
            assert.strictEqual(clone.imports, sf.imports);
            assert.strictEqual(clone.moduleAugmentations, sf.moduleAugmentations);
            assert.strictEqual(clone.ambientModuleNames, sf.ambientModuleNames);
            assert.strictEqual(clone.externalModuleIndicator, sf.externalModuleIndicator);

            assert.strictEqual(clone.kind, sf.kind);
            assert.strictEqual(clone.pos, sf.pos);
            assert.strictEqual(clone.end, sf.end);
        }
        finally {
            api.close();
        }
    });

    test("cloneNode clones a remote import declaration", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const importDecl = sf.statements[0];
            assert.ok(isImportDeclaration(importDecl));

            const clone = cloneNode(importDecl);
            assert.notStrictEqual(clone, importDecl);
            assert.strictEqual(clone.kind, SyntaxKind.ImportDeclaration);
            // moduleSpecifier should be the same reference (shallow clone)
            assert.ok(clone.moduleSpecifier);
        }
        finally {
            api.close();
        }
    });

    test("cloneNode preserves text on remote identifier", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const importDecl = sf.statements[0];
            assert.ok(isImportDeclaration(importDecl));
            const named = importDecl.importClause?.namedBindings;
            assert.ok(named && isNamedImports(named));
            const fooName = named.elements[0].name;

            const clone = cloneNode(fooName);
            assert.strictEqual(clone.kind, SyntaxKind.Identifier);
            assert.strictEqual(clone.text, "foo");
        }
        finally {
            api.close();
        }
    });
});

describe("text ranges of updated and cloned nodes", { concurrency }, () => {
    const text = `import { foo } from "./foo";\nfunction f(a: number) {\n    return a + foo;\n}\n`;

    function collectRanges(node: Node): [SyntaxKind, number, number][] {
        const ranges: [SyntaxKind, number, number][] = [[node.kind, node.pos, node.end]];
        node.forEachChild(child => {
            ranges.push(...collectRanges(child));
            return undefined;
        });
        return ranges;
    }

    test("update functions preserve the original node's range", () => {
        using api = spawnAPI();
        using lease = api.createSourceFile("/test.ts", text);
        const fn = lease.sourceFile.statements[1] as FunctionDeclaration;
        function rename(node: Node): Node {
            if (node.kind === SyntaxKind.Identifier && (node as Identifier).text === "foo") return createIdentifier("bar");
            return visitEachChild(node, rename);
        }
        const updated = visitEachChild(fn, rename);

        assert.notStrictEqual(updated, fn);
        assert.strictEqual(updated.pos, fn.pos);
        assert.strictEqual(updated.end, fn.end);
        const statement = updated.body!.statements[0];
        assert.notStrictEqual(statement, fn.body!.statements[0]);
        assert.strictEqual(statement.pos, fn.body!.statements[0].pos);
        assert.strictEqual(statement.end, fn.body!.statements[0].end);
    });

    test("updateSourceFile preserves the original source file's range", () => {
        using api = spawnAPI();
        using lease = api.createSourceFile("/test.ts", text);
        const { sourceFile } = lease;
        const updated = factory.updateSourceFile(sourceFile, createNodeArray(sourceFile.statements.slice(1)), sourceFile.endOfFileToken);

        assert.notStrictEqual(updated, sourceFile);
        assert.strictEqual(updated.pos, sourceFile.pos);
        assert.strictEqual(updated.end, sourceFile.end);
    });

    test("getSynthesizedDeepClone preserves ranges of every node", () => {
        using api = spawnAPI();
        using lease = api.createSourceFile("/test.ts", text);
        const { sourceFile } = lease;
        const clone = getSynthesizedDeepClone(sourceFile);

        assert.deepStrictEqual(collectRanges(clone), collectRanges(sourceFile));
        const statement = clone.statements[1] as FunctionDeclaration;
        assert.strictEqual(statement.parameters.pos, (sourceFile.statements[1] as FunctionDeclaration).parameters.pos);
        assert.strictEqual(statement.parameters.end, (sourceFile.statements[1] as FunctionDeclaration).parameters.end);
    });
});

describe("JSDoc parameter tag visiting", { concurrency }, () => {
    for (
        const [description, tagText, expected] of [
            ["type first", "@param {string} x comment", [SyntaxKind.Identifier, SyntaxKind.JSDocTypeExpression, SyntaxKind.Identifier, SyntaxKind.JSDocText]],
            ["name first", "@param x {string} comment", [SyntaxKind.Identifier, SyntaxKind.Identifier, SyntaxKind.JSDocTypeExpression, SyntaxKind.JSDocText]],
        ] as const
    ) {
        test(`visitEachChild visits children in source order (${description})`, () => {
            using api = spawnAPI();
            using lease = api.createSourceFile("/test.js", `/** ${tagText} */\nfunction f(x) {}\n`);
            const declaration = lease.sourceFile.statements[0] as FunctionDeclaration;
            const tag = astModule.getJSDocTags(declaration).find(astModule.isJSDocParameterTag);
            assert.ok(tag);

            const visitOrder: SyntaxKind[] = [];
            visitEachChild(tag, child => {
                visitOrder.push(child.kind);
                return child;
            });
            assert.deepStrictEqual(visitOrder, expected);
        });
    }
});

describe("RemoteNode + visitEachChild", { concurrency }, () => {
    test("identity visitor returns same remote node", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/foo.ts");
            const firstStmt = sf.statements[0];
            assert.ok(firstStmt);

            // visitEachChild with identity should return the same node
            const result = visitEachChild(firstStmt, node => node);
            assert.strictEqual(result, firstStmt);
        }
        finally {
            api.close();
        }
    });

    test("visitor can transform a remote tree into a synthesized tree", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const importDecl = sf.statements[0];
            assert.ok(isImportDeclaration(importDecl));

            // Replace the module specifier with a new string literal
            const result = visitEachChild(importDecl, node => {
                if (node.kind === SyntaxKind.StringLiteral) {
                    return createStringLiteral("./bar", TokenFlags.None);
                }
                return node;
            });

            assert.notStrictEqual(result, importDecl);
            assert.strictEqual(result.kind, SyntaxKind.ImportDeclaration);
            assert.strictEqual((result.moduleSpecifier as StringLiteralLikeNode).text, "./bar");
        }
        finally {
            api.close();
        }
    });
});

describe("RemoteNodeList inherited array methods", { concurrency }, () => {
    test("filter/map/slice return plain arrays without throwing", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const statements = sf.statements;
            assert.strictEqual(statements.length, 2);

            // These inherited Array methods previously threw
            // "this.view.getUint32 is not a function" via ArraySpeciesCreate.
            const filtered = statements.filter(() => true);
            assert.ok(Array.isArray(filtered));
            assert.strictEqual(Object.getPrototypeOf(filtered), Array.prototype);
            assert.strictEqual(filtered.length, 2);
            assert.strictEqual(filtered[0], statements[0]);

            const mapped = statements.map(s => s.kind);
            assert.ok(Array.isArray(mapped));
            assert.strictEqual(Object.getPrototypeOf(mapped), Array.prototype);
            assert.deepStrictEqual(mapped, [statements[0].kind, statements[1].kind]);

            const sliced = statements.slice(1);
            assert.ok(Array.isArray(sliced));
            assert.strictEqual(Object.getPrototypeOf(sliced), Array.prototype);
            assert.strictEqual(sliced.length, 1);
            assert.strictEqual(sliced[0], statements[1]);
        }
        finally {
            api.close();
        }
    });
});

describe("RemoteNode + getSynthesizedDeepClone", { concurrency }, () => {
    test("deep clones a remote import declaration", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/index.ts");
            const importDecl = sf.statements[0];
            assert.ok(isImportDeclaration(importDecl));

            const clone = getSynthesizedDeepClone(importDecl);

            assert.notStrictEqual(clone, importDecl);
            assert.strictEqual(clone.kind, SyntaxKind.ImportDeclaration);
            // Deep clone — children should be different objects
            assert.notStrictEqual(clone.moduleSpecifier, importDecl.moduleSpecifier);
            assert.strictEqual(clone.moduleSpecifier.kind, SyntaxKind.StringLiteral);
        }
        finally {
            api.close();
        }
    });

    test("deep clone of remote tree produces an independent synthesized tree", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/foo.ts");
            const firstStmt = sf.statements[0];
            assert.ok(firstStmt);

            const clone = getSynthesizedDeepClone(firstStmt);

            // Clone should have all the same kinds as the original
            assert.deepStrictEqual(collectKinds(clone), collectKinds(firstStmt));

            // But be entirely separate objects
            clone.forEachChild(function visit(node) {
                assert.ok(!isRemoteNode(node));
                node.forEachChild(visit);
            });
        }
        finally {
            api.close();
        }
    });

    test("deep clone of remote SourceFile preserves top-level metadata references", () => {
        const api = spawnAPI();
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/foo.ts");
            const referencedFiles = sf.referencedFiles;
            const typeReferenceDirectives = sf.typeReferenceDirectives;
            const libReferenceDirectives = sf.libReferenceDirectives;
            const imports = sf.imports;
            const moduleAugmentations = sf.moduleAugmentations;
            const ambientModuleNames = sf.ambientModuleNames;

            const clone = getSynthesizedDeepClone(sf);

            assert.notStrictEqual(clone, sf);
            assert.strictEqual(clone.referencedFiles, referencedFiles);
            assert.strictEqual(clone.typeReferenceDirectives, typeReferenceDirectives);
            assert.strictEqual(clone.libReferenceDirectives, libReferenceDirectives);
            assert.strictEqual(clone.imports, imports);
            assert.strictEqual(clone.moduleAugmentations, moduleAugmentations);
            assert.strictEqual(clone.ambientModuleNames, ambientModuleNames);
            assert.strictEqual(clone.externalModuleIndicator, sf.externalModuleIndicator);
            assert.strictEqual(clone.originalText, sf.originalText);
            assert.strictEqual(clone.spanMap, sf.spanMap);
            assert.strictEqual(clone.contentMapper, sf.contentMapper);
            assert.strictEqual(clone.virtualFileName, sf.virtualFileName);
            assert.strictEqual(clone.diagnosticDirectives, sf.diagnosticDirectives);
            assert.strictEqual(clone.supplementalSourceFileNames, sf.supplementalSourceFileNames);
            assert.strictEqual(clone.canonicalSourceFileName, sf.canonicalSourceFileName);
        }
        finally {
            api.close();
        }
    });
});

// ---------------------------------------------------------------------------
// RemoteNode: position and text getters
// ---------------------------------------------------------------------------

// Relationships that must hold between the position/text getters on any node.
function assertGetterInvariants(node: Node, sf: SourceFile) {
    const fullStart = node.getFullStart();
    const start = node.getStart(sf);
    const end = node.getEnd();

    assert.strictEqual(fullStart, node.pos);
    assert.strictEqual(end, node.end);
    assert.ok(start >= fullStart, `getStart (${start}) must be >= getFullStart (${fullStart})`);
    assert.ok(end >= start, `getEnd (${end}) must be >= getStart (${start})`);

    assert.strictEqual(node.getFullWidth(), end - fullStart);
    assert.strictEqual(node.getWidth(sf), end - start);
    assert.strictEqual(node.getLeadingTriviaWidth(sf), start - fullStart);

    const fullText = node.getFullText(sf);
    const text = node.getText(sf);
    assert.strictEqual(fullText.length, node.getFullWidth());
    assert.strictEqual(text, fullText.slice(node.getLeadingTriviaWidth(sf)));

    // No-argument variants resolve the source file themselves and must agree.
    assert.strictEqual(node.getStart(), start);
    assert.strictEqual(node.getFullText(), fullText);
    assert.strictEqual(node.getText(), text);

    node.forEachChild(child => {
        assertGetterInvariants(child, sf);
        return undefined;
    });
}

describe("RemoteNode + position/text getters", { concurrency }, () => {
    const source = "/* lead */ const value = 123;";
    const files = {
        "/tsconfig.json": "{}",
        "/src/getters.ts": source,
    };

    test("position and text getters on a parsed statement", () => {
        const api = spawnAPI(files);
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/getters.ts");
            const stmt = sf.statements[0];
            assert.ok(stmt);

            const tokenStart = source.indexOf("const");

            // Full start includes leading trivia; start skips it.
            assert.strictEqual(stmt.getFullStart(), 0);
            assert.strictEqual(stmt.getStart(), tokenStart);
            assert.strictEqual(stmt.getStart(sf), tokenStart);
            assert.strictEqual(stmt.getLeadingTriviaWidth(), tokenStart);

            // End and widths.
            assert.strictEqual(stmt.getEnd(), source.length);
            assert.strictEqual(stmt.getFullWidth(), source.length);
            assert.strictEqual(stmt.getWidth(), source.length - tokenStart);

            // Text slices, with and without leading trivia.
            assert.strictEqual(stmt.getFullText(), source);
            assert.strictEqual(stmt.getText(), source.slice(tokenStart));
        }
        finally {
            api.close();
        }
    });

    test("getText/getFullText on a nested node", () => {
        const api = spawnAPI(files);
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/getters.ts");
            const stmt = sf.statements[0] as VariableStatement;
            const name = stmt.declarationList.declarations[0].name;

            assert.strictEqual(name.getText(), "value");
            // getFullText keeps the leading whitespace trivia before the identifier.
            assert.strictEqual(name.getFullText().trimStart(), "value");
            assert.ok(name.getFullText().endsWith("value"));
        }
        finally {
            api.close();
        }
    });

    test("getStart can include leading JSDoc comments", () => {
        const docSource = "/** doc */\nfunction f() {}\n";
        const api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/doc.ts": docSource,
        });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/doc.ts");
            const fn = sf.statements[0];
            assert.ok(fn);

            // By default the JSDoc comment is treated as leading trivia and skipped.
            assert.strictEqual(fn.getStart(), docSource.indexOf("function"));

            // With includeJsDocComment, the start moves back to the JSDoc comment.
            assert.ok(fn.jsDoc && fn.jsDoc.length > 0, "function declaration should have attached JSDoc");
            assert.strictEqual(fn.getStart(sf, /*includeJsDocComment*/ true), 0);
        }
        finally {
            api.close();
        }
    });

    test("a node without leading trivia has zero leading trivia width", () => {
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/plain.ts": "const x = 1;\n" });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/plain.ts");
            const stmt = sf.statements[0];
            assert.ok(stmt);

            assert.strictEqual(stmt.getFullStart(), 0);
            assert.strictEqual(stmt.getStart(), 0);
            assert.strictEqual(stmt.getLeadingTriviaWidth(), 0);
            assert.strictEqual(stmt.getText(), "const x = 1;");
            assert.strictEqual(stmt.getText(), stmt.getFullText());
        }
        finally {
            api.close();
        }
    });

    test("the SourceFile node spans the whole file text", () => {
        const text = "/* head */ const y = 2;\n";
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/whole.ts": text });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/whole.ts");

            assert.strictEqual(sf.getFullStart(), 0);
            assert.strictEqual(sf.getFullText(), sf.text);
            assert.strictEqual(sf.getEnd(), sf.text.length);
            // getStart skips the file's leading comment trivia.
            assert.strictEqual(sf.getStart(), text.indexOf("const"));
        }
        finally {
            api.close();
        }
    });

    test("getter invariants hold for every node in a representative tree", () => {
        const treeSource = [
            `import { foo } from "./foo";`,
            ``,
            `/** docs */`,
            `export function add(a: number, b: number): number {`,
            `    // body comment`,
            `    return a + b;`,
            `}`,
            ``,
            `const obj = { x: 1, y: "two" };`,
            ``,
        ].join("\n");
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/tree.ts": treeSource });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/tree.ts");
            assertGetterInvariants(sf, sf);
        }
        finally {
            api.close();
        }
    });

    test("getter invariants hold even for malformed source with missing nodes", () => {
        // Error recovery produces zero-width / missing nodes; the getters must
        // still satisfy their invariants and must not throw.
        const malformed = "const a = b +;\nfunction (";
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/broken.ts": malformed });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/broken.ts");
            assertGetterInvariants(sf, sf);
        }
        finally {
            api.close();
        }
    });
});

// ---------------------------------------------------------------------------
// RemoteNode: child/token getters
// ---------------------------------------------------------------------------

describe("RemoteNode + child/token getters", { concurrency }, () => {
    function withFirstStatement(source: string, fn: (stmt: Node, sf: SourceFile) => void) {
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/children.ts": source });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/children.ts");
            fn(sf.statements[0], sf);
        }
        finally {
            api.close();
        }
    }

    async function withFirstStatementAsync(source: string, fn: (stmt: Node, sf: SourceFile, api: API<false>, checker: Checker) => Promise<void>) {
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/children.ts": source });
        try {
            const [sf, checker] = getRemoteSourceFileAndChecker(api, "/tsconfig.json", "/src/children.ts");
            await fn(sf.statements[0], sf, api, checker);
        }
        finally {
            api.close();
        }
    }

    function findFirstOfKind(node: Node, kind: SyntaxKind): Node | undefined {
        let found: Node | undefined;
        const walk = (n: Node): undefined => {
            if (found) return;
            if (n.kind === kind) {
                found = n;
                return;
            }
            n.forEachChild(walk);
        };
        walk(node);
        return found;
    }

    test("childrenIter generates all node children and supports early return value passthru", () => {
        withFirstStatement("if (x) {}", stmt => {
            const texts: string[] = [];
            for (const c of stmt.childrenIter()) {
                texts.push(c.getText());
            }
            assert.deepStrictEqual(texts, ["x", "{}"]);
            const cGen = stmt.childrenIter<Node | undefined>();
            let state = cGen.next();
            while (!state.done) {
                const n = state.value;
                let foundX: Node | undefined;
                if (n.getText() === "x") {
                    foundX = n;
                }
                state = cGen.next(foundX);
            }
            assert.strictEqual(
                state.value,
                stmt.forEachChild(n => {
                    return n;
                }),
            );
        });
    });

    test("childrenIter works with async generators", async () => {
        await withFirstStatementAsync("class X { p: any }", async (stmt, sf, api, checker) => {
            async function* visitNodeForFirstAnyChild(node: Node): AsyncGenerator<Node | undefined, Node | undefined, Node | undefined> {
                for (const n of node.childrenIter()) {
                    const t = await checker.getTypeAtLocation(n);
                    if (t.flags & TypeFlags.Any) return n;
                    const res = yield* visitNodeForFirstAnyChild(n);
                    if (res) return res;
                }
            }
            const res = (await visitNodeForFirstAnyChild(stmt).next()).value;
            assert.strictEqual(res!.getText(), "p: any");
        });
    });

    test("childrenIter skips empty NodeArrays", () => {
        withFirstStatement("function f() {}", stmt => {
            const body = findFirstOfKind(stmt, SyntaxKind.Block)!;
            assert.deepStrictEqual([...body.childrenIter()], []);
        });
    });

    test("getChildren materializes the punctuation/keyword tokens the AST omits", () => {
        withFirstStatement("if (x) {}", stmt => {
            const texts = stmt.getChildren().map(c => c.getText());
            assert.deepStrictEqual(texts, ["if", "(", "x", ")", "{}"]);
        });
    });

    test("getChildCount and getChildAt agree with getChildren", () => {
        withFirstStatement("if (x) {}", stmt => {
            const children = stmt.getChildren();
            assert.strictEqual(stmt.getChildCount(), children.length);
            for (let i = 0; i < children.length; i++) {
                assert.strictEqual(stmt.getChildAt(i), children[i]);
            }
        });
    });

    test("getFirstToken and getLastToken descend to the edge tokens", () => {
        withFirstStatement("if (x) {}", stmt => {
            assert.strictEqual(stmt.getFirstToken()?.getText(), "if");
            assert.strictEqual(stmt.getLastToken()?.getText(), "}");
        });
    });

    test("a token node has no children and no first/last token", () => {
        withFirstStatement("if (x) {}", stmt => {
            const ifToken = stmt.getFirstToken()!;
            assert.strictEqual(ifToken.getChildCount(), 0);
            assert.deepStrictEqual(ifToken.getChildren(), []);
            assert.strictEqual(ifToken.getFirstToken(), /*expected*/ undefined);
            assert.strictEqual(ifToken.getLastToken(), /*expected*/ undefined);
        });
    });

    test("NodeArrays are wrapped in a SyntaxList that holds the elements and separators", () => {
        withFirstStatement("[1, 2, 3];", stmt => {
            const arr = findFirstOfKind(stmt, SyntaxKind.ArrayLiteralExpression)!;
            assert.ok(arr, "expected an array literal");
            const list = arr.getChildren().find(c => c.kind === SyntaxKind.SyntaxList);
            assert.ok(list, "array literal children should include a SyntaxList");
            assert.deepStrictEqual(list.getChildren().map(c => c.getText()), ["1", ",", "2", ",", "3"]);
        });
    });

    test("getChildren tiles [pos, end) contiguously, absorbing interior trivia into tokens", () => {
        // The interior comment must be absorbed into a token's leading trivia, not dropped.
        withFirstStatement("const a = /* c */ 1;", (stmt, sf) => {
            const children = stmt.getChildren();
            assert.ok(children.length > 0);
            assert.strictEqual(children[0].pos, stmt.pos);
            assert.strictEqual(children[children.length - 1].end, stmt.end);
            for (let i = 1; i < children.length; i++) {
                assert.strictEqual(children[i].pos, children[i - 1].end, "children must be contiguous");
            }
            assert.strictEqual(children.map(c => c.getFullText(sf)).join(""), stmt.getFullText(sf));
        });
    });

    test("a JSDoc comment is exposed as the first child", () => {
        // Per tsc, the JSDoc is both its own child node and the leading trivia of the first token.
        withFirstStatement("/** doc */\nfunction f() {}", stmt => {
            const first = stmt.getChildren()[0];
            assert.strictEqual(first.kind, SyntaxKind.JSDoc);
            assert.strictEqual(first.getText().trim(), "/** doc */");
        });
    });

    test("getChildren throws on a synthesized node without a real position", () => {
        const synthesized = createBlock([]); // a non-token node with pos/end === -1
        assert.throws(() => synthesized.getChildren(), /real position/);
    });

    test("the else keyword is materialized as a synthetic token", () => {
        withFirstStatement("if (a) {} else {}", stmt => {
            const texts = stmt.getChildren().map(c => c.getText());
            assert.ok(texts.includes("else"), `expected an 'else' token, got ${JSON.stringify(texts)}`);
        });
    });

    test("getFirstToken skips leading JSDoc and returns the first real token", () => {
        withFirstStatement("/** d */ export function f() {}", stmt => {
            const first = stmt.getFirstToken()!;
            assert.ok(
                first.kind < SyntaxKind.FirstJSDocNode || first.kind > SyntaxKind.LastJSDocNode,
                "getFirstToken should skip the JSDoc node",
            );
            assert.strictEqual(first.getText(), "export");
        });
    });

    test("SourceFile children are the statements SyntaxList and the EndOfFile token", () => {
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/eof.ts": "const x = 1;\n" });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/eof.ts");
            const children = sf.getChildren();
            assert.ok(children.some(c => c.kind === SyntaxKind.SyntaxList), "should contain a statements SyntaxList");
            assert.strictEqual(children[children.length - 1].kind, SyntaxKind.EndOfFile);
            assert.strictEqual(sf.getLastToken()?.kind, SyntaxKind.EndOfFile);
        }
        finally {
            api.close();
        }
    });

    test("getChildren is cached: repeat calls return the same array", () => {
        withFirstStatement("const x = 1;", stmt => {
            assert.strictEqual(stmt.getChildren(), stmt.getChildren());
        });
    });

    test("getChildren on an EndOfFile token carrying JSDoc is cached", () => {
        // A trailing orphan JSDoc attaches to the EndOfFile token; remote nodes rebuild
        // .jsDoc on every access, so this only holds if the EndOfFile branch is cached too.
        const api = spawnAPI({ "/tsconfig.json": "{}", "/src/eof.ts": "const x = 1;\n/** orphan */" });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", "/src/eof.ts");
            const eof = sf.getLastToken()!;
            assert.strictEqual(eof.kind, SyntaxKind.EndOfFile);
            const children = eof.getChildren(sf);
            assert.strictEqual(children.length, 1);
            assert.strictEqual(children[0].kind, SyntaxKind.JSDoc);
            assert.strictEqual(eof.getChildren(sf), children, "EndOfFile children should be cached");
            assert.strictEqual(eof.getChildAt(0, sf), children[0]);
        }
        finally {
            api.close();
        }
    });

    const isJsDocKind = (n: Node) => n.kind >= SyntaxKind.FirstJSDocNode && n.kind <= SyntaxKind.LastJSDocNode;

    // Recursively asserts getChildren's invariants at every node: count/at agreement, caching,
    // first/last token correctness, and contiguous tiling of [pos, end).
    function assertChildInvariants(root: Node, sf: SourceFile): void {
        const visit = (node: Node): void => {
            const children = node.getChildren(sf);

            // Reparsed subtrees (JSDoc types materialized into the AST) must never surface:
            // their positions point inside the comment, not into the parent's token range.
            for (const child of children) {
                assert.ok(!(child.flags & NodeFlags.Reparsed), `reparsed child leaked (kind ${child.kind} in kind ${node.kind})`);
            }

            assert.strictEqual(node.getChildCount(sf), children.length);
            for (let i = 0; i < children.length; i++) {
                assert.strictEqual(node.getChildAt(i, sf), children[i]);
            }
            assert.strictEqual(node.getChildAt(children.length, sf), /*expected*/ undefined);
            assert.strictEqual(node.getChildren(sf), children, "getChildren should be cached");

            // JSDoc nodes don't synthesize tokens, so the token/tiling invariants don't apply.
            if (children.length > 0 && !isJsDocKind(node)) {
                // first/last token can be undefined when an edge child is an empty list (e.g. an
                // empty `case` clause) — same as tsc; when defined they must be aligned tokens.
                const first = node.getFirstToken(sf);
                const last = node.getLastToken(sf);
                if (first) {
                    assert.ok(first.kind < SyntaxKind.FirstNode, `getFirstToken must be a token (kind ${node.kind})`);
                    assert.strictEqual(first.getStart(sf), node.getStart(sf), `firstToken start mismatch (kind ${node.kind})`);
                }
                if (last) {
                    assert.ok(last.kind < SyntaxKind.FirstNode, `getLastToken must be a token (kind ${node.kind})`);
                    assert.strictEqual(last.end, node.end, `lastToken end mismatch (kind ${node.kind})`);
                }

                assert.strictEqual(children[0].pos, node.pos, `first child pos mismatch (kind ${node.kind})`);
                assert.strictEqual(children[children.length - 1].end, node.end, `last child end mismatch (kind ${node.kind})`);
                for (let i = 1; i < children.length; i++) {
                    if (isJsDocKind(children[i - 1])) continue;
                    assert.strictEqual(children[i].pos, children[i - 1].end, `gap/overlap between children (kind ${node.kind})`);
                }
            }

            for (const child of children) {
                if (!isJsDocKind(child)) {
                    visit(child);
                }
            }
        };
        visit(root);
    }

    function checkSource(source: string, opts?: { jsx?: boolean; js?: boolean; }): void {
        const ext = opts?.js ? (opts?.jsx ? "jsx" : "js") : opts?.jsx ? "tsx" : "ts";
        const tsconfig = opts?.js ? `{ "compilerOptions": { "allowJs": true, "checkJs": true, "jsx": "react-jsx" } }`
            : opts?.jsx ? `{ "compilerOptions": { "jsx": "react-jsx" } }`
            : "{}";
        const api = spawnAPI({ "/tsconfig.json": tsconfig, [`/src/c.${ext}`]: source });
        try {
            const sf = getRemoteSourceFile(api, "/tsconfig.json", `/src/c.${ext}`);
            assertChildInvariants(sf, sf);
        }
        finally {
            api.close();
        }
    }

    test("structural invariants hold recursively across a rich tree", () => {
        checkSource([
            "/** docs */",
            "export function greet(name: string, count = 1): string {",
            "    const parts: string[] = [];",
            "    for (let i = 0; i < count; i++) {",
            // eslint-disable-next-line no-template-curly-in-string -- This string is TypeScript source.
            "        parts.push(`hi ${name}`);",
            "    }",
            "    if (parts.length) {",
            '        return parts.join(", ");',
            "    }",
            "    else {",
            '        return "none";',
            "    }",
            "}",
            "",
        ].join("\n"));
    });

    // Representative constructs, each exercising a distinct structural path of getChildren
    // (token synthesis, SyntaxList wrapping, empty lists, decorator lists, JSDoc, JSX, nesting).
    const corpus: { name: string; source: string; jsx?: boolean; js?: boolean; }[] = [
        { name: "variable declarations", source: "const a = 1; let b: number = 2; var c, d = 3;" },
        { name: "function with optional, default and rest params", source: "function f(a: number, b?: string, c = 1, ...d: any[]): void {}" },
        { name: "class with members", source: "class C { x = 1; #y = 2; static s = 3; readonly r: string; constructor(public p: number) {} m() {} get g() { return 1; } set v(x) {} static {} }" },
        { name: "class with decorators", source: "@dec class C { @prop x = 1; @meth() m(@param p: number) {} accessor a = 1; }" },
        { name: "interface with signature members", source: "interface I extends A, B { x: number; y?: string; readonly z: boolean; (a: number): void; new (): I; [k: string]: any; m(p: number): void; }" },
        { name: "generics with constraints and defaults", source: "function f<T extends object, U = T, const V>(x: T): U { return x as any; }\nclass C<T extends keyof U, U> {}" },
        { name: "enums", source: "enum E { A, B = 2, C = A | B } const enum CE { X = 'x', Y = 'y' }" },
        { name: "import declarations", source: "import d from 'a';\nimport { x, y as z } from 'b';\nimport * as ns from 'c';\nimport type { T } from 'd';\nimport 'e';\nimport def, { named } from 'f';" },
        { name: "if/else chains", source: "if (a) { x(); } else if (b) { y(); } else { z(); }" },
        { name: "for variants", source: "for (let i = 0; i < n; i++) {} for (const k in o) {} for (const v of a) {} for (;;) { break; }" },
        { name: "switch with an empty case clause", source: "switch (x) { case 1: y(); break; case 2: case 3: z(); default: w(); }" },
        { name: "object literal with all member kinds", source: "const o = { a: 1, b, [c]: 2, ...d, m() {}, get g() { return 1; }, set s(v) {}, async am() {}, *gm() {} };" },
        // eslint-disable-next-line no-template-curly-in-string -- This string is TypeScript source.
        { name: "tagged and nested template literals", source: "const r = tag`a${b}c${`inner${d}`}e`;" },
        { name: "comments and jsdoc with tags", source: "// line\n/* block */\n/**\n * @param a the a\n * @returns nothing\n */\nfunction f(a: number) {} // trailing" },
        { name: "empty constructs", source: "function f() {} class C {} interface I {} enum E {} { } ; namespace N {}" },
        { name: "JSX element with attributes and children", source: 'const e = <div id="a" className={cls} {...rest}>hello {name}<Child /></div>;', jsx: true },
        // Reparsed JSDoc types in .js files must not surface as children: their positions
        // point inside the comment, not into the parent's token range. Each entry stresses a
        // different reparse shape (single nodes, whole NodeArrays, mixed arrays, statements).
        { name: "JS with reparsed @param/@returns types", source: "/**\n * @param {number} a the a\n * @returns {string} something\n */\nfunction f(a) { return String(a); }\n", js: true },
        { name: "JS with @type, @template and reparsed type parameters", source: "/** @type {number} */\nconst n = 1;\n/**\n * @template T\n * @param {T} x\n */\nfunction id(x) { return x; }\n", js: true },
        { name: "JS with optional, default and rest @param variants", source: '/**\n * @param {number} [a]\n * @param {string} [b="x"]\n * @param {...number} rest\n */\nfunction f(a, b, ...rest) {}\n', js: true },
        { name: "JS with a @type cast on a parenthesized expression", source: "function g() { return 1; }\nconst x = /** @type {number} */ (g());\n", js: true },
        { name: "JS with @typedef and @property hoisted into statements", source: "/**\n * @typedef {Object} Pt\n * @property {number} x\n * @property {number} y\n */\nconst p = { x: 1, y: 2 };\n", js: true },
        { name: "JS with @callback", source: "/**\n * @callback Cb\n * @param {number} n\n * @returns {void}\n */\nlet cb;\n", js: true },
        { name: "JS with constrained and multiple @template tags", source: "/**\n * @template {object} T\n * @template U\n * @param {T} a\n * @param {U} b\n */\nfunction pair(a, b) { return [a, b]; }\n", js: true },
        { name: "JS with @this inserted into the parameter list", source: "/**\n * @this {object}\n * @param {number} n\n */\nfunction handler(n) { return this; }\n", js: true },
        { name: "JS class with @extends type arguments and member tags", source: "class Base {}\n/** @extends {Base} */\nclass C extends Base {\n    /** @param {number} v */\n    constructor(v) { super(); this.v = v; }\n    /** @returns {number} */\n    get value() { return this.v; }\n}\n", js: true },
        { name: "JS with @enum", source: "/** @enum {number} */\nconst E = { A: 1, B: 2 };\n", js: true },
        { name: "JS with trailing orphan @typedef attached to EndOfFile", source: "let x = 1;\n/** @typedef {number} N */", js: true },
        { name: "JS with @satisfies", source: "/** @satisfies {{ a: number }} */\nconst o = { a: 1 };\n", js: true },
        { name: "JS with @import declaration", source: '/** @import { T } from "./t" */\n/** @type {number} */\nlet v = 1;\n', js: true },
        { name: "JS with reparsed types on exported and nested functions", source: "/** @param {number} a */\nexport function outer(a) {\n    /** @returns {number} */\n    function inner() { return a; }\n    return inner();\n}\n", js: true },
        { name: "JSX component with reparsed @param props type", source: '/**\n * @param {{ name: string }} props\n * @returns {object}\n */\nexport function Greeting(props) {\n    return <div className="greeting">hello {props.name}<br /></div>;\n}\n', js: true, jsx: true },
        { name: "JSX with @type cast and @typedef around elements", source: '/**\n * @typedef {Object} Item\n * @property {string} label\n */\nconst item = /** @type {Item} */ ({ label: "x" });\nconst el = <span title={item.label}>{item.label}</span>;\n', js: true, jsx: true },
    ];

    for (const entry of corpus) {
        test(`invariants: ${entry.name}`, () => {
            checkSource(entry.source, { jsx: entry.jsx ?? false, js: entry.js ?? false });
        });
    }
});

describe("getChildren scanner reuse", { concurrency }, () => {
    // Not part of the public declarations; reached through the module namespace for tests.
    const getPooledScanners = (astModule as unknown as {
        getPooledScannersForTesting(sourceFile: SourceFile): readonly Scanner[];
    }).getPooledScannersForTesting;

    type TreeSnapshot = [kind: string, pos: number, end: number, children: TreeSnapshot[]];

    function snapshotTree(node: Node, sf: SourceFile): TreeSnapshot {
        const children = node.getChildren(sf);
        return [formatSyntaxKind(node.kind), node.pos, node.end, children.map(child => snapshotTree(child, sf))];
    }

    function leafTokenTexts(node: Node, sf: SourceFile): string[] {
        const children = node.getChildren(sf);
        if (children.length === 0) {
            return [node.getText(sf)];
        }
        return children.flatMap(child => leafTokenTexts(child, sf));
    }

    function withSourceFiles(files: Record<string, string>, fn: (sourceFiles: SourceFile[]) => void): void {
        const tsconfig = { compilerOptions: { jsx: "react-jsx", allowJs: true, checkJs: true } };
        const api = spawnAPI({ "/tsconfig.json": JSON.stringify(tsconfig), ...files });
        try {
            const snapshot = api.createSnapshot({ openProjects: ["/tsconfig.json"] });
            const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
            fn(Object.keys(files).map(fileName => program.getSourceFile(fileName)!));
        }
        finally {
            api.close();
        }
    }

    // Snapshots each file in isolation (its own API process) so results can't depend on pooling.
    function referenceSnapshot(fileName: string, text: string): TreeSnapshot {
        let result!: TreeSnapshot;
        withSourceFiles({ [fileName]: text }, ([sf]) => {
            result = snapshotTree(sf, sf);
        });
        return result;
    }

    // Wraps `node` so that `during` runs right after forEachChild visits its first child,
    // i.e. while getChildren has a scanner checked out for the wrapped node mid-traversal.
    // Methods are bound to the real node, so pass the wrapper to the free getChildren.
    function interceptForEachChild(node: Node, during: () => void): Node {
        return new Proxy(node, {
            get(target, prop) {
                if (prop === "forEachChild") {
                    return <T>(visitor: (node: Node) => T, visitArray?: (nodes: NodeArray<Node>) => T) => {
                        let ran = false;
                        return target.forEachChild(child => {
                            const result = visitor(child);
                            if (!ran) {
                                ran = true;
                                during();
                            }
                            return result;
                        }, visitArray);
                    };
                }
                const value = Reflect.get(target, prop, target);
                return typeof value === "function" ? value.bind(target) : value;
            },
        });
    }

    function assertIdle(scanner: Scanner, sf: SourceFile): void {
        assert.strictEqual(scanner.getText(), sf.text);
        assert.strictEqual(scanner.getToken(), SyntaxKind.Unknown);
        assert.strictEqual(scanner.getTokenFullStart(), 0);
        assert.strictEqual(scanner.getTokenEnd(), 0);
        assert.strictEqual(scanner.getTokenValue(), /*expected*/ undefined);
        assert.strictEqual(scanner.getTokenFlags(), TokenFlags.None);
        assert.strictEqual(scanner.getCommentDirectives(), /*expected*/ undefined);
    }

    const sample = [
        "/** docs */",
        "export function f(a: number, b = [1, 2]): number {",
        "    if (a) { return b[0]; } else { return a ?? 0; }",
        "}",
        "",
    ].join("\n");

    test("a full traversal and repeated cached calls reuse a single scanner", () => {
        withSourceFiles({ "/src/a.ts": sample }, ([sf]) => {
            assert.strictEqual(getPooledScanners(sf).length, 0);
            const first = snapshotTree(sf, sf);
            const pool = getPooledScanners(sf);
            assert.strictEqual(pool.length, 1);
            const scanner = pool[0];

            assert.deepStrictEqual(snapshotTree(sf, sf), first);
            const stmt = sf.statements[0];
            assert.strictEqual(stmt.getChildren(sf), stmt.getChildren(sf));
            assert.deepStrictEqual(getPooledScanners(sf), [scanner]);

            // Token lookups that scan between AST children check out the same pooled scanner.
            for (let pos = 0; pos <= sf.end; pos++) {
                getTokenAtPosition(sf, pos);
            }
            assert.deepStrictEqual(getPooledScanners(sf), [scanner]);
            assertIdle(scanner, sf);

            assert.deepStrictEqual(first, referenceSnapshot("/src/a.ts", sample));
        });
    });

    test("nested child creation uses a distinct scanner and does not disturb the outer one", () => {
        const text = "if (a) { x(1, 2); } else { y[0] = 3; }\nwhile (b) { z(); }\n";
        const reference = referenceSnapshot("/src/n.ts", text);
        withSourceFiles({ "/src/n.ts": text }, ([sf]) => {
            const [ifStmt, whileStmt] = sf.statements;
            let nestedRuns = 0;
            let poolSizeDuringNested = -1;
            const wrapped = interceptForEachChild(ifStmt, () => {
                nestedRuns++;
                // The outer scanner is still checked out, so the pool is empty here.
                poolSizeDuringNested = getPooledScanners(sf).length;
                // Materialize a whole other subtree, including its own nested getChildren calls.
                snapshotTree(whileStmt, sf);
            });

            const outerChildren = getChildren(wrapped, sf);
            assert.strictEqual(nestedRuns, 1);
            assert.strictEqual(poolSizeDuringNested, 0);
            assert.deepStrictEqual(
                outerChildren.map(c => [formatSyntaxKind(c.kind), c.pos, c.end]),
                reference[3][0][3][0][3].map(([kind, pos, end]) => [kind, pos, end]),
            );
            assert.deepStrictEqual(snapshotTree(whileStmt, sf), reference[3][0][3][1]);

            const pool = getPooledScanners(sf);
            assert.strictEqual(pool.length, 2);
            assert.notStrictEqual(pool[0], pool[1]);
            for (const scanner of pool) {
                assertIdle(scanner, sf);
            }
        });
    });

    test("a scanner is returned to the pool when child creation throws", () => {
        const text = "if (a) { b(); } else { c(); }\n";
        withSourceFiles({ "/src/t.ts": text }, ([sf]) => {
            const stmt = sf.statements[0];
            const throwing = interceptForEachChild(stmt, () => {
                throw new Error("boom");
            });
            assert.throws(() => getChildren(throwing, sf), /boom/);
            const pool = getPooledScanners(sf);
            assert.strictEqual(pool.length, 1);
            assertIdle(pool[0], sf);

            // A failed attempt is not cached, and the pooled scanner works for later calls.
            assert.throws(() => getChildren(throwing, sf), /boom/);
            assert.strictEqual(getPooledScanners(sf).length, 1);
            assert.deepStrictEqual(stmt.getChildren(sf).map(c => c.getText(sf)), ["if", "(", "a", ")", "{ b(); }", "else", "{ c(); }"]);
            assert.strictEqual(getPooledScanners(sf).length, 1);
        });
    });

    test("trivia, comment directives and JSDoc do not leak state between uses", () => {
        const text = [
            "/** leading doc */",
            "function f(/* a */ a: number /* b */, b: string) // @ts-ignore",
            "{",
            "    // @ts-expect-error",
            "    return a /* mid */ + 1;",
            "}",
            "/** @type {number} */",
            "const x = /* @ts-ignore */ (1);",
            "",
        ].join("\n");
        const reference = referenceSnapshot("/src/c.ts", text);
        withSourceFiles({ "/src/c.ts": text }, ([sf]) => {
            const fn = sf.statements[0];
            assert.strictEqual(fn.getChildren(sf)[0].kind, SyntaxKind.JSDoc);
            assert.strictEqual(sf.statements[1].getChildren(sf)[0].kind, SyntaxKind.JSDoc);
            assert.deepStrictEqual(snapshotTree(sf, sf), reference);
            // Leaf tokens absorb all interior trivia (including JSDoc, which is also exposed
            // as its own child), so their full texts tile the file.
            const leaves: Node[] = [];
            const collect = (node: Node): void => {
                if (node.kind === SyntaxKind.JSDoc) {
                    return;
                }
                const children = node.getChildren(sf);
                if (children.length === 0) {
                    leaves.push(node);
                    return;
                }
                children.forEach(collect);
            };
            collect(sf);
            assert.strictEqual(leaves.map(leaf => leaf.getFullText(sf)).join(""), sf.text);

            const pool = getPooledScanners(sf);
            assert.strictEqual(pool.length, 1);
            assertIdle(pool[0], sf);
        });
    });

    test("token boundaries between adjacent tokens are exact", () => {
        const text = "a?.b!(c)[d] ??= e=>f;x>>=y>>>z;q=<T,>(v:T)=>v\n";
        withSourceFiles({ "/src/b.ts": text }, ([sf]) => {
            const expected = "a ?. b ! ( c ) [ d ] ??= e => f ; x >>= y >>> z ; q = < T , > ( v : T ) => v".split(" ");
            // The trailing EndOfFile token is empty.
            assert.deepStrictEqual(leafTokenTexts(sf, sf), [...expected, ""]);
            assert.strictEqual(getPooledScanners(sf).length, 1);
        });
    });

    test("source files with different language variants keep independent scanners", () => {
        const files = {
            "/src/plain.ts": "const a = <number>x;\nconst f = <T,>(v: T) => v;\nlet c = a < b && b > c;\n",
            "/src/element.tsx": 'const e = <div id="a" {...p}>hi {name}<br /></div>;\nconst g = <T,>(v: T) => v;\n',
            "/src/component.jsx": "/** @param {string} s */\nexport const h = s => <span title={s}>{s}</span>;\n",
        };
        const references = Object.entries(files).map(([fileName, text]) => referenceSnapshot(fileName, text));
        withSourceFiles(files, sourceFiles => {
            // Interleave materialization across files so each file's scanner is used between
            // uses of the others.
            const queues = sourceFiles.map(sf => [sf as Node]);
            while (queues.some(queue => queue.length > 0)) {
                queues.forEach((queue, i) => {
                    const node = queue.shift();
                    if (node) {
                        queue.push(...node.getChildren(sourceFiles[i]));
                    }
                });
            }
            sourceFiles.forEach((sf, i) => {
                assert.deepStrictEqual(snapshotTree(sf, sf), references[i]);
                const pool = getPooledScanners(sf);
                assert.strictEqual(pool.length, 1);
                assertIdle(pool[0], sf);
            });
            const scanners = new Set(sourceFiles.map(sf => getPooledScanners(sf)[0]));
            assert.strictEqual(scanners.size, sourceFiles.length);
        });
    });
});
