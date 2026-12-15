import {
    type __String,
    type ArrayLiteralExpression,
    cast,
    escapeLeadingUnderscores,
    type Expression,
    getJSDocCommentsAndTags,
    getJSDocTags,
    getSynthesizedDeepClone,
    getSynthesizedDeepClones,
    getTextOfJSDocComment,
    type Identifier,
    InternalSymbolName,
    isArrayLiteralExpression,
    isBinaryExpression,
    isCallExpression,
    isClassDeclaration,
    isConstructorDeclaration,
    isExpressionStatement,
    isExternalModule,
    isFunctionDeclaration,
    isIdentifier,
    isImportDeclaration,
    isInterfaceDeclaration,
    isJSDoc,
    isJSDocParameterTag,
    isJSDocPropertyTag,
    isJSDocTypedefTag,
    isJSDocTypeLiteral,
    isJsxSelfClosingElement,
    isMethodDeclaration,
    isModuleDeclaration,
    isNamedImports,
    isObjectLiteralExpression,
    isParameterDeclaration,
    isPrivateIdentifier,
    isPropertyAccessExpression,
    isPropertyAssignment,
    isPropertyDeclaration,
    isReturnStatement,
    isShorthandPropertyAssignment,
    isStringLiteral,
    isTemplateHead,
    isTemplateMiddle,
    isTemplateTail,
    isTypeAliasDeclaration,
    isTypeNode,
    isVariableDeclarationList,
    isVariableStatement,
    type Node,
    type NodeArray,
    NodeFlags,
    type ObjectLiteralExpression,
    type ParameterDeclaration,
    type PathKey,
    type PropertyAccessExpression,
    type RootedFilePath,
    type Statement,
    symbolName,
    SyntaxKind,
    TokenFlags,
    tryGetAmbientModuleNameFromSymbolName,
    unescapeLeadingUnderscores,
} from "@typescript/typescript/ast";
import {
    cloneNode,
    createArrayTypeNode,
    createCallExpression,
    createExpressionStatement,
    createFunctionTypeNode,
    createIdentifier,
    createKeywordTypeNode,
    createNumericLiteral,
    createObjectLiteralExpression,
    createParameterDeclaration,
    createPropertyAssignment,
    createPropertySignatureDeclaration,
    createSourceFile,
    createStringLiteral,
    createToken,
    createTypeAliasDeclaration,
    createTypeLiteralNode,
    createTypeReferenceNode,
    createUnionTypeNode,
    createVariableDeclaration,
    createVariableDeclarationList,
    createVariableStatement,
    updateArrayLiteralExpression,
    updateBinaryExpression,
    updateExpressionStatement,
    updateSourceFile,
} from "@typescript/typescript/ast/factory";
import { visitEachChild } from "@typescript/typescript/ast/visitor";
import {
    type BigIntLiteralType,
    CheckFlags,
    type CompilerOptions,
    type ConditionalType,
    type ConfiguredProjectId,
    type CreateSnapshotParams,
    DiagnosticCategory,
    type DocumentIdentifier,
    type EmitContext,
    EmitFlags,
    EmitOnly,
    type FormatDiagnosticsHost,
    type FreshableType,
    getSymbol,
    type ImportAdderAction,
    type IndexedAccessType,
    IndexKind,
    type IndexType,
    type InferredProjectId,
    type InProgressSnapshot,
    type InterfaceType,
    type IntrinsicType,
    isErrorType,
    isUniqueESSymbolType,
    JsxEmit,
    type LiteralType,
    type MappedType,
    ModifierFlags,
    ModuleKind,
    ModuleResolutionKind,
    type ModuleResolver,
    NodeBuilderFlags,
    type NumberLiteralType,
    ObjectFlags,
    type Program,
    type Project,
    type ProjectId,
    type RawCompilerOptions,
    ScriptKind,
    type Signature,
    SignatureKind,
    type Snapshot,
    type StringMappingType,
    SymbolFlags,
    SymbolFormatFlags,
    type SyntheticProjectId,
    type TemplateLiteralType,
    type TextEdit,
    TypeFlags,
    TypeFormatFlags,
    type TypeParameter,
    TypePredicateKind,
    type TypeReference,
    type UnionOrIntersectionType,
    type UniqueESSymbolType,
    type UserPreferences,
} from "@typescript/typescript/async"; // @sync: } from "@typescript/typescript/sync";
import {
    createFileSystem,
    createFileSystemFromSnapshot,
    createFileSystemLayer,
    createFileSystemWithLib,
    type FileSystemCallbacks,
    serverFS,
} from "@typescript/typescript/fs";
import {
    rootedDirectoryPathFromPath,
    rootedFilePathFromPath,
    toRootedDirectoryPath,
    toRootedFilePath,
} from "@typescript/typescript/path";
import assert from "node:assert";
import {
    existsSync,
    globSync,
    mkdirSync,
    mkdtempSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
    join,
    resolve,
} from "node:path";
import {
    describe,
    test,
} from "node:test";
import { fileURLToPath } from "node:url";
import {
    getNodeId,
    parseNodeHandleFromCompiler,
    RemoteSourceFile,
} from "../../src/api/node/node.ts";
// @ts-ignore -- Internal request format is exercised by source tests.
import { getNodeRequestHandle } from "../../src/api/node/node.ts";
import { isSignatureDeclaration } from "../../src/ast/is.ts";
import {
    areTestsFiltered,
    createVirtualFileSystem,
} from "../testUtils.ts";
import {
    API,
    defaultFiles,
    spawnAPI,
} from "./api.testUtils.ts";

const concurrency = areTestsFiltered();

describe("Checker - getRootSymbols", { concurrency }, () => {
    test("follows synthetic union and mapped properties to their original declarations", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/index.ts": `
interface A { value: string }
interface B { value: number }
declare const union: A | B;
declare const mapped: { [K in keyof A]: A[K] };
union.value;
mapped.value;
`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const a = await project.checker.getSymbolAtPosition("/index.ts", "\ninterface ".length);
        assert.ok(a);
        const aValue = await (await project.checker.getDeclaredTypeOfSymbol(a)).getProperty("value");
        assert.ok(aValue);
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const union = await project.checker.getSymbolAtPosition("/index.ts", file.text.indexOf("union.value") + "union.".length);
        const mapped = await project.checker.getSymbolAtPosition("/index.ts", file.text.indexOf("mapped.value") + "mapped.".length);
        assert.ok(union && mapped);
        const roots = await project.checker.getRootSymbols(union);
        assert.equal(roots.length, 2);
        assert.strictEqual(roots[0], aValue);
        assert.equal(roots[1].name, "value");
        assert.notStrictEqual(roots[1], aValue);
        assert.deepEqual(await project.checker.getRootSymbols(mapped), [aValue]);
        assert.deepEqual(await project.checker.getRootSymbols(aValue), [aValue]);
    });

    test("queries a shared file-owned symbol through each requesting checker", async () => {
        await using api = spawnAPI({
            "/a/tsconfig.json": JSON.stringify({ files: ["../shared.ts"] }),
            "/b/tsconfig.json": JSON.stringify({ files: ["../shared.ts"] }),
            "/shared.ts": "export interface Shared { value: string }",
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/a/tsconfig.json", "/b/tsconfig.json"] });
        const first = snapshot.getConfiguredProject("/a/tsconfig.json")!;
        const second = snapshot.getConfiguredProject("/b/tsconfig.json")!;
        const symbol = await first.checker.getSymbolAtPosition("/shared.ts", "export interface Shared { ".length);
        assert.ok(symbol);
        assert.strictEqual(symbol, await second.checker.getSymbolAtPosition("/shared.ts", "export interface Shared { ".length));
        assert.deepEqual(await first.checker.getRootSymbols(symbol), [symbol]);
        assert.deepEqual(await second.checker.getRootSymbols(symbol), [symbol]);
    });
});

describe("Checker - getTypeArgumentsForResolvedSignature", { concurrency }, () => {
    test("instantiates inferred, explicit, and defaulted type arguments and handles non-generic calls", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/index.ts": `
declare function f<T, U = number>(value?: T): [T, U];
declare function plain(): void;
f("inferred");
f<boolean>(true);
f();
plain();
`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const calls: Node[] = [];
        file.forEachChild(function visit(node) {
            if (isCallExpression(node)) calls.push(node);
            node.forEachChild(visit);
        });
        const results: string[][] = [];
        for (const call of calls) {
            const signature = await project.checker.getResolvedSignature(call);
            const types = await project.checker.getTypeArgumentsForResolvedSignature(signature);
            assert.deepEqual(await signature.getTypeArguments(), types);
            results.push(await Promise.all(types.map(type => project.checker.typeToString(type))));
        }
        assert.deepEqual(results, [["string", "number"], ["boolean", "number"], ["unknown", "number"], []]);
    });
});

describe("Checker - getTypeOfAssignmentPattern", { concurrency }, () => {
    test("rejects object literals that are not assignment patterns", async () => {
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/index.ts": "const value = {};" });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const statement = file.statements[0];
        assert.ok(isVariableStatement(statement));
        const node = statement.declarationList.declarations[0].initializer;
        assert.ok(node && isObjectLiteralExpression(node));
        await assert.rejects(project.checker.getTypeOfAssignmentPattern(node), /expected an object or array assignment pattern/); // @sync: assert.throws(() => project.checker.getTypeOfAssignmentPattern(node), /expected an object or array assignment pattern/);
    });

    test("gets source types of object, nested object, array, and for-of patterns", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/index.ts": `
declare const source: { nested: { value: number } };
declare const tuple: [string, { value: number }];
declare const items: { value: number }[];
let value: number, text: string;
({ nested: { value } } = source);
[text, { value }] = tuple;
for ({ value } of items) {}
`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const types: string[] = [];
        const patterns: (ObjectLiteralExpression | ArrayLiteralExpression)[] = [];
        file.forEachChild(function visit(node) {
            if (isObjectLiteralExpression(node) || isArrayLiteralExpression(node)) patterns.push(node);
            node.forEachChild(visit);
        });
        for (const pattern of patterns) {
            const type = await project.checker.getTypeOfAssignmentPattern(pattern);
            assert.ok(type);
            types.push(await project.checker.typeToString(type));
        }
        assert.deepEqual(types, ["{ nested: { value: number; }; }", "{ value: number; }", "[string, { value: number; }]", "{ value: number; }", "{ value: number; }"]);
    });
});

describe("Checker - getSymbolsOfParameterPropertyDeclaration", { concurrency }, () => {
    test("returns distinct parameter and property symbols with canonical identities", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/index.ts": `class C { constructor(public __value: string) { __value; this.__value; } }`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const cls = file.statements[0];
        assert.ok(isClassDeclaration(cls));
        const ctor = cls.members[0];
        assert.ok(isConstructorDeclaration(ctor));
        const node = ctor.parameters[0];
        const result = await project.checker.getSymbolsOfParameterPropertyDeclaration(node);
        assert.notStrictEqual(result.parameter, result.property);
        assert.equal(result.parameter.name, "__value");
        assert.equal(result.property.name, "__value");
        assert.strictEqual(result.parameter, await project.checker.getSymbolAtPosition("/index.ts", file.text.indexOf("__value;")));
        assert.strictEqual(result.property, await project.checker.getSymbolAtLocation(node.name));
        const type = await project.checker.getDeclaredTypeOfSymbol(await project.checker.getSymbolOfDeclaration(cls));
        assert.strictEqual(result.property, await type.getProperty("__value"));
    });
});

describe("Checker - isValidPropertyAccess", { concurrency }, () => {
    test("checks existence and private/protected accessibility without changing the accessed name", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/index.ts": `
class C {
    public visible = 1;
    private secret = 2;
    protected inherited = 3;
    method() { this.visible; }
}
new C().visible;
declare const anything: any;
anything.unknown;
`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const accesses: PropertyAccessExpression[] = [];
        file.forEachChild(function visit(node) {
            if (isPropertyAccessExpression(node)) accesses.push(node);
            node.forEachChild(visit);
        });
        assert.equal(accesses.length, 3);
        for (const name of ["visible", "secret", "inherited", "missing"]) {
            const results = await Promise.all(accesses.map(node => project.checker.isValidPropertyAccess(node, name)));
            assert.deepEqual(results, name === "visible" ? [true, true, true] : name === "missing" ? [false, false, true] : [true, false, true]);
        }
    });
});

describe("Checker - isOptionalParameter", { concurrency }, () => {
    test("distinguishes defaults before required parameters and omitted IIFE arguments", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/index.ts": `
function f(required: number, optional?: string) {}
function g(before = 1, required: number, after = 2, ...rest: number[]) {}
(function (provided, omitted, ...rest) {})(1);
`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/index.ts");
        assert.ok(file);
        const parameters: ParameterDeclaration[] = [];
        file.forEachChild(function visit(node) {
            if (isParameterDeclaration(node)) parameters.push(node);
            node.forEachChild(visit);
        });
        const optional = await Promise.all(parameters.map(node => project.checker.isOptionalParameter(node)));
        assert.deepEqual(optional, [false, true, false, false, true, false, false, true, false]);
    });
});

describe("API", { concurrency }, () => {
    test("getDefaultFormatCodeSettings returns native defaults independently of snapshot preferences", async () => {
        await using api = spawnAPI();
        const defaults = await api.getDefaultFormatCodeSettings();
        const { indentSize, convertTabsToSpaces } = defaults;
        assert.ok(typeof indentSize === "number");
        assert.ok(typeof convertTabsToSpaces === "boolean");
        const snapshot = await api.createSnapshot({ userPreferences: { indentSize: indentSize + 1, convertTabsToSpaces: !convertTabsToSpaces } });
        assert.ok(snapshot);
        defaults.indentSize = indentSize + 1;
        const next = await api.getDefaultFormatCodeSettings();
        assert.strictEqual(next.indentSize, indentSize);
        assert.strictEqual(next.convertTabsToSpaces, convertTabsToSpaces);
    });

    test("getCurrentLanguageServerSnapshot is LSP-only", async () => {
        async function _checkTypes() {
            await using standalone = new API();
            // @ts-expect-error The standalone API has no canonical language server state.
            void standalone.getCurrentLanguageServerSnapshot();

            const lsp = undefined! as API<true>;
            void lsp.getCurrentLanguageServerSnapshot({ openProjects: ["/tsconfig.json"] });
            const moduleResolver = undefined! as ModuleResolver;
            void lsp.getCurrentLanguageServerSnapshot({
                createPrograms: [{
                    rootFiles: ["/index.ts"],
                    compilerOptions: {},
                    options: { moduleResolver },
                }],
            });
            const baseSnapshot = undefined! as Snapshot;
            void lsp.getCurrentLanguageServerSnapshot(/*args*/ undefined, baseSnapshot);

            void standalone.createSnapshot({ createPrograms: [{ rootFiles: [], compilerOptions: {}, options: { projectReferences: [{ path: "/tsconfig.json" }] } }] });
            void standalone.createModuleResolver({ outDir: "dist", rootDirs: ["src"], typeRoots: ["types"] });
            void standalone.transpileModule("", { compilerOptions: { outDir: "dist" } });

            const formatDiagnosticsHost: FormatDiagnosticsHost = {
                getCurrentDirectory: () => "/workspace",
                getCanonicalFileName: fileName => fileName,
                getNewLine: () => "\n",
            };
            void formatDiagnosticsHost;

            // @ts-expect-error Snapshot parameters are excess-property checked.
            void standalone.createSnapshot({ fileChanges: { changed: ["/index.ts"] } });
            // @ts-expect-error Synthetic program parameters are contextually typed and excess-property checked.
            void standalone.createSnapshot({ createPrograms: [{ rootFiles: [], compilerOptions: {}, unexpected: true }] });
            // @ts-expect-error Compiler options in synthetic program parameters are contextually typed and excess-property checked.
            void standalone.createSnapshot({ createPrograms: [{ rootFiles: [], compilerOptions: { unexpected: true } }] });
            // @ts-expect-error Snapshot update parameters are excess-property checked.
            void baseSnapshot.update({ fileChanges: { changed: ["/index.ts"] } });
            // @ts-expect-error Snapshot updates require an explicit changes object.
            void baseSnapshot.update(/*params*/ undefined);
            // @ts-expect-error Language server snapshot parameters are excess-property checked.
            void lsp.getCurrentLanguageServerSnapshot({ fileChanges: { changed: ["/index.ts"] } });

            const configured = undefined! as ConfiguredProjectId;
            const inferred = undefined! as InferredProjectId;
            const synthetic = undefined! as SyntheticProjectId;
            const path: PathKey = configured;
            const projectIds: ProjectId[] = [configured, inferred, synthetic];
            void path;
            void projectIds;
            // @ts-expect-error Project ID brands are not interchangeable.
            const invalid: ConfiguredProjectId = synthetic;
            void invalid;

            const callbacks: FileSystemCallbacks = {
                directoryExists: serverFS.useOS,
                fileExists: serverFS.useOS,
                getAccessibleEntries: serverFS.useOS,
                readFile: serverFS.useOS,
                realpath: path => `${path}`,
                stat: serverFS.fakeStat,
                writeFile: serverFS.useOS,
                removeFile: serverFS.useOS,
            };
            void new API({ fs: callbacks });
            void new API({ fs: { ...callbacks, writeFile: serverFS.noop } });
            void new API({
                fs: {
                    ...callbacks,
                    realpath: () => serverFS.identity,
                    stat: () => serverFS.fakeStat,
                    writeFile: () => serverFS.noop,
                },
            });
            void new API({
                fs: {
                    directoryExists: serverFS.error,
                    fileExists: serverFS.error,
                    getAccessibleEntries: serverFS.error,
                    readFile: serverFS.error,
                    realpath: serverFS.error,
                    stat: serverFS.error,
                    writeFile: serverFS.error,
                    removeFile: serverFS.error,
                },
            });
            void new API({
                fs: {
                    directoryExists: () => serverFS.error,
                    fileExists: () => serverFS.error,
                    getAccessibleEntries: () => serverFS.error,
                    readFile: () => serverFS.error,
                    realpath: () => serverFS.error,
                    stat: () => serverFS.error,
                    writeFile: () => serverFS.error,
                    removeFile: () => serverFS.error,
                },
            });
            // @ts-expect-error Filesystem callback configurations must specify every operation.
            void new API({ fs: { readFile: serverFS.useOS } });
            void new API({
                fs: {
                    ...callbacks,
                    // @ts-expect-error Identity is only a valid realpath implementation.
                    readFile: serverFS.identity,
                },
            });
            void new API({
                fs: {
                    ...callbacks,
                    // @ts-expect-error fakeStat is only a valid stat implementation.
                    fileExists: serverFS.fakeStat,
                },
            });
            void new API({
                fs: {
                    ...callbacks,
                    // @ts-expect-error Noop is only a valid writeFile implementation.
                    readFile: serverFS.noop,
                },
            });
        }
    });

    test("initializes once for concurrent first requests", async () => {
        await using api = spawnAPI();
        // @sync-skip-block-start
        const [commandLine, config] = await Promise.all([
            api.parseCommandLine(["--strict"]),
            api.readConfigFile("/tsconfig.json"),
        ]);
        // @sync-skip-block-end
        // @sync-only-start
        // const [commandLine, config] = api.batch(
        //     api.parseCommandLine.gen(["--strict"]),
        //     api.readConfigFile.gen("/tsconfig.json"),
        // );
        // @sync-only-end
        assert.equal(commandLine.options.strict, true);
        assert.deepEqual(config.config, {});
    });

    test("disposes", async () => {
        let disposedAPI: API;
        {
            await using api = spawnAPI();
            await api.parseCommandLine([]);
            disposedAPI = api;
        }
        await assert.rejects(disposedAPI.parseCommandLine([])); // @sync: assert.throws(() => disposedAPI.parseCommandLine([]));
    });

    // @sync-skip-block-start
    test("disposal handles concurrent initialization", async () => {
        const api = spawnAPI();
        const initialization = api.parseCommandLine([]);
        const [initializationResult] = await Promise.allSettled([initialization, api[Symbol.asyncDispose]()]);
        if (initializationResult.status !== "rejected") assert.fail("Initialization should reject when disposal closes the client");
        assert.match(String(initializationResult.reason), /Client is closed/);
        await assert.rejects(api.parseCommandLine([]), /Client is closed/);
    });
    // @sync-skip-block-end

    test("parseCommandLine", async () => {
        await using api = spawnAPI();

        const commandLine = await api.parseCommandLine([
            "--strict",
            "--outDir",
            "dist",
            "/src/index.ts",
        ]);
        assert.deepEqual(commandLine.fileNames, ["/src/index.ts"]);
        assert.equal(commandLine.options.strict, true);
        assert.equal(
            resolve(commandLine.options.outDir!),
            resolve(fileURLToPath(new URL("../../../../", import.meta.url)), "dist"),
        );
        assert.deepEqual(commandLine.raw, {
            strict: true,
            outDir: "dist",
        });
        assert.deepEqual(commandLine.errors, []);
    });

    test("parseCommandLine reports diagnostics", async () => {
        await using api = spawnAPI();

        const commandLine = await api.parseCommandLine(["--notAnOption"]);
        assert.deepEqual(commandLine.fileNames, []);
        assert.equal(commandLine.errors.length, 1);
        assert.equal(commandLine.errors[0].code, 5023);
    });

    test("readConfigFile", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": `{
                // Comments and trailing commas are supported.
                "compilerOptions": { "strict": true, },
            }`,
        });

        const result = await api.readConfigFile("/tsconfig.json");
        assert.deepEqual(result, {
            config: { compilerOptions: { strict: true } },
        });
    });

    test("readConfigFile reports read and parse errors", async () => {
        await using api = spawnAPI({
            "/invalid.json": `{ "compilerOptions": { "strict": true,, } }`,
        });

        const invalid = await api.readConfigFile("/invalid.json");
        assert.deepEqual(invalid.config, { compilerOptions: { strict: true } });
        assert.ok(invalid.error);

        const missing = await api.readConfigFile("/missing.json");
        assert.deepEqual(missing.config, {});
        assert.equal(missing.error?.code, 5083);
    });

    test("getEffectiveTypeRoots uses native candidate directories and normalized options", async () => {
        await using api = new API({ cwd: "/workspace/project", fs: createVirtualFileSystem({}) });

        assert.deepEqual(await api.getEffectiveTypeRoots({}), [
            "/workspace/project/node_modules/@types",
            "/workspace/node_modules/@types",
            "/node_modules/@types",
        ]);
        assert.deepEqual(await api.getEffectiveTypeRoots({ configFilePath: "/config/tsconfig.json" }), [
            "/config/node_modules/@types",
            "/node_modules/@types",
        ]);
        assert.deepEqual(await api.getEffectiveTypeRoots({ typeRoots: ["types", "../shared"] }), [
            "/workspace/project/types",
            "/workspace/shared",
        ]);
        assert.deepEqual(await api.getEffectiveTypeRoots({ typeRoots: [] }), []);
        await assert.rejects( // @sync: assert.throws(
            () => api.getEffectiveTypeRoots({ module: "nodenext" } as unknown as RawCompilerOptions),
            /invalid request.*unmarshal JSON string into Go core\.ModuleKind/,
        );
    });

    test("getTsBuildInfoEmitOutputFilePath uses native incremental output paths", async () => {
        await using api = new API({ cwd: "/workspace/project", fs: createVirtualFileSystem({}) });

        assert.equal(await api.getTsBuildInfoEmitOutputFilePath({}), undefined);
        assert.equal(await api.getTsBuildInfoEmitOutputFilePath({ tsBuildInfoFile: "cache/build.tsbuildinfo" }), undefined);
        assert.equal(await api.getTsBuildInfoEmitOutputFilePath({ incremental: true }), undefined);
        const buildOptions = { build: true, configFilePath: "tsconfig.json" };
        assert.equal(await api.getTsBuildInfoEmitOutputFilePath(buildOptions), "/workspace/project/tsconfig.tsbuildinfo");
        const nonBuildOptions = { build: false, configFilePath: "tsconfig.json" };
        assert.equal(await api.getTsBuildInfoEmitOutputFilePath(nonBuildOptions), undefined);
        assert.equal(
            await api.getTsBuildInfoEmitOutputFilePath({ incremental: true, configFilePath: "/config/tsconfig.json", outDir: "dist" }),
            "/workspace/project/dist/tsconfig.tsbuildinfo",
        );
        assert.equal(
            await api.getTsBuildInfoEmitOutputFilePath({ composite: true, tsBuildInfoFile: "cache/build.tsbuildinfo" }),
            "/workspace/project/cache/build.tsbuildinfo",
        );
        assert.equal(
            await api.getTsBuildInfoEmitOutputFilePath({ incremental: true, configFilePath: "tsconfig.app.json", outDir: "dist" }),
            "/workspace/project/dist/tsconfig.app.tsbuildinfo",
        );
        assert.equal(
            await api.getTsBuildInfoEmitOutputFilePath({ incremental: true, configFilePath: "tsconfig.app.json", rootDir: "src", outDir: "dist" }),
            "/workspace/project/tsconfig.app.tsbuildinfo",
        );
        assert.equal(
            await api.getTsBuildInfoEmitOutputFilePath({ composite: true, configFilePath: "tsconfig.json", noEmit: true }),
            "/workspace/project/tsconfig.tsbuildinfo",
        );
    });

    test("parseConfigFileTextToJson", async () => {
        await using api = spawnAPI();

        const result = await api.parseConfigFileTextToJson(
            "/tsconfig.json",
            `{
                // Comments and trailing commas are supported.
                "compilerOptions": { "strict": true, },
            }`,
        );
        assert.deepEqual(result, {
            config: { compilerOptions: { strict: true } },
        });
    });

    test("parseConfigFileTextToJson reports parse errors", async () => {
        await using api = spawnAPI();

        const result = await api.parseConfigFileTextToJson(
            "/tsconfig.json",
            `{ "compilerOptions": { "strict": true,, } }`,
        );
        assert.deepEqual(result.config, { compilerOptions: { strict: true } });
        assert.ok(result.error);
    });

    test("parseJsonConfigFileContent with configDirectory", async () => {
        await using api = spawnAPI();

        const config = await api.parseJsonConfigFileContent(
            {
                compilerOptions: { strict: true },
                files: ["index.ts"],
            },
            { configDirectory: "/src" },
        );
        assert.deepEqual(config.fileNames, ["/src/index.ts"]);
        assert.equal(config.options.strict, true);
        assert.equal(Reflect.has(config.options, "configFilePath"), false);
        assert.equal(config.compileOnSave, false);
        assert.deepEqual(config.errors, []);
    });

    test("parseJsonConfigFileContent accepts non-object JSON", async () => {
        await using api = spawnAPI();

        // eslint-disable-next-line no-restricted-syntax -- Exercise a null JSON configuration.
        const config = await api.parseJsonConfigFileContent(/*json*/ null, { configDirectory: "/src" });
        assert.deepEqual([...config.fileNames].sort(), ["/src/foo.ts", "/src/index.ts"]);
        assert.deepEqual(config.errors, []);
    });

    test("parseJsonConfigFileContent with configFileName", async () => {
        await using api = spawnAPI();

        const config = await api.parseJsonConfigFileContent(
            {
                compilerOptions: { strict: true },
                files: ["index.ts"],
            },
            { configFileName: "/src/tsconfig.json" },
        );
        assert.deepEqual(config.fileNames, ["/src/index.ts"]);
        assert.equal(config.options.strict, true);
        assert.equal(config.options.configFilePath, "/src/tsconfig.json");
        assert.deepEqual(config.errors, []);
    });

    test("parseJsonConfigFileContent preserves raw config", async () => {
        await using api = spawnAPI();

        const input = {
            compileOnSave: true,
            customSetting: { enabled: true },
            files: ["index.ts"],
        };
        const config = await api.parseJsonConfigFileContent(input, { configDirectory: "/src" });
        assert.deepEqual(config.raw, input);
        assert.equal(config.compileOnSave, true);
    });

    test("parseJsonConfigFileContent preserves an empty files list", async () => {
        await using api = spawnAPI();

        const config = await api.parseJsonConfigFileContent(
            { files: [] },
            { configDirectory: "/src" },
        );
        assert.deepEqual(config.fileNames, []);
        assert.equal(config.errors.length, 1);
        assert.equal(config.errors[0].code, 18002);
    });

    test("parseJsonConfigFileContent reports null array elements", async () => {
        await using api = spawnAPI();

        const config = await api.parseJsonConfigFileContent(
            // eslint-disable-next-line no-restricted-syntax -- Exercise invalid null JSON array elements.
            { files: [null], include: [null], exclude: [null] },
            { configDirectory: "/src" },
        );
        assert.equal(config.errors.length, 3);
        assert.ok(config.errors.every(diagnostic => diagnostic.code === 5024));
    });

    test("transpile", async () => {
        await using api = spawnAPI({
            "/input.ts": "export const x: number = 1;",
        });

        const moduleOutput = await api.transpileModule("export const x: number = 1;", {
            compilerOptions: { module: ModuleKind.CommonJS },
        });
        assert.match(moduleOutput.outputText, /exports\.x = 1/);

        const isolatedDeclarationModuleOutput = await api.transpileModule("export const x: number = 1;", {
            compilerOptions: { declaration: true, isolatedDeclarations: true },
            reportDiagnostics: true,
        });
        assert.equal(isolatedDeclarationModuleOutput.diagnostics?.length ?? 0, 0);

        const moduleFileOutput = await api.transpileModuleFromFile({ uri: "file:///input.ts" }, { compilerOptions: { module: ModuleKind.CommonJS } });
        assert.match(moduleFileOutput.outputText, /exports\.x = 1/);

        const declarationOutput = await api.transpileDeclaration("export const x: number = 1;");
        assert.equal(declarationOutput.outputText, "export declare const x: number;\n");

        const windowsDeclarationOutput = await api.transpileDeclaration("export const x: number = 1;", {
            fileName: "C:/Users/me/project/input.ts",
        });
        assert.equal(windowsDeclarationOutput.outputText, "export declare const x: number;\n");

        const declarationFileOutput = await api.transpileDeclarationFromFile({ uri: "file:///input.ts" });
        assert.equal(declarationFileOutput.outputText, "export declare const x: number;\n");
    });

    test("createSourceFile", async () => {
        await using api = spawnAPI();
        const sourceText = "export const element = <div />;";
        await using retained = await api.createSourceFile("/component.tsx", sourceText);
        const sourceFile = retained.sourceFile;
        assert.equal(sourceFile.fileName, "/component.tsx");
        assert.match(sourceFile.path, /\/component\.tsx$/);
        assert.equal(sourceFile.text, sourceText);
        assert.equal(sourceFile.scriptKind, ScriptKind.TSX);
        assert.equal(sourceFile.statements.length, 1);
        assert.strictEqual(sourceFile.statements[0].parent, sourceFile);

        await using retainedAgain = await api.createSourceFile("/component.tsx", sourceText);
        assert.strictEqual(retainedAgain.sourceFile, sourceFile);
        await assert.rejects(api.createSourceFile("", ""), /fileName must not be empty/); // @sync: assert.throws(() => api.createSourceFile("", ""), /fileName must not be empty/);
        await using dot = await api.createSourceFile(".", "");
        assert.equal(dot.sourceFile.scriptKind, ScriptKind.TS);

        await using overridden = await api.createSourceFile("/component.txt", sourceText, { scriptKind: ScriptKind.TSX });
        assert.equal(overridden.sourceFile.scriptKind, ScriptKind.TSX);
        assert.equal(overridden.sourceFile.statements.length, 1);
        await using defaultKind = await api.createSourceFile("/component.txt", sourceText);
        assert.notStrictEqual(defaultKind.sourceFile, overridden.sourceFile);

        await using upperCase = await api.createSourceFile("/CaseSensitive.ts", "");
        await using lowerCase = await api.createSourceFile("/casesensitive.ts", "");
        assert.notStrictEqual(lowerCase.sourceFile, upperCase.sourceFile);
        assert.equal(upperCase.sourceFile.fileName, "/CaseSensitive.ts");
        assert.equal(lowerCase.sourceFile.fileName, "/casesensitive.ts");

        await assert.rejects(api.createSourceFile("/invalid.ts", "", { scriptKind: 999 as ScriptKind }), /invalid scriptKind 999/); // @sync: assert.throws(() => api.createSourceFile("/invalid.ts", "", { scriptKind: 999 as ScriptKind }), /invalid scriptKind 999/);

        // Each lease can be disposed repeatedly without throwing or releasing another lease.
        const firstDispose = retained.dispose();
        const secondDispose = retained.dispose();
        assert.strictEqual(firstDispose, secondDispose); // @sync-skip
        await firstDispose; // @sync: retained.dispose();
        await using retainedAfterDispose = await api.createSourceFile("/component.tsx", sourceText);
        assert.strictEqual(retainedAfterDispose.sourceFile, retainedAgain.sourceFile);
    });

    test("remote declarations lazily fetch and cache binder symbols", async () => {
        const sourceText = "function present() {}";
        await using api = spawnAPI({
            "/symbols.ts": sourceText,
        });
        const snapshot = await api.createSnapshot({ openFiles: ["/symbols.ts"] });
        const project = snapshot.getProjects()[0];
        const sourceFile = await project.program.getSourceFile("/symbols.ts");
        assert.ok(sourceFile);
        const declaration = sourceFile.statements[0];
        assert.ok(isFunctionDeclaration(declaration));
        const checkerSymbol = await project.checker.getSymbolAtPosition("/symbols.ts", sourceText.indexOf("present")); // @sync: const checkerSymbol = project.checker.getSymbolAtPosition("/symbols.ts", sourceText.indexOf("present"));
        assert.ok(checkerSymbol);

        const client = (api as unknown as {
            client: { apiRequest(method: string, params: unknown): Promise<unknown>; };
        }).client;
        const apiRequest = client.apiRequest.bind(client);
        let symbolRequests = 0;
        client.apiRequest = async (method, params) => {
            if (method === "getSymbolOfDeclaration") symbolRequests++;
            return apiRequest(method, params);
        };

        const [first, concurrent] = await Promise.all([getSymbol(declaration), api.getSymbol(declaration)]); // @sync: const first = getSymbol(declaration); const concurrent = api.getSymbol(declaration);
        assert.ok(first);
        assert.strictEqual(first, checkerSymbol);
        assert.strictEqual(concurrent, first);
        assert.strictEqual(await getSymbol(declaration), first); // @sync: assert.strictEqual(getSymbol(declaration), first);
        assert.equal(symbolRequests, 1);

        await snapshot.dispose();
    });

    test("getSymbol rejects synthesized declarations", async () => {
        await using api = spawnAPI();
        const local = createVariableDeclaration(createIdentifier("local"), /*exclamationToken*/ undefined, /*type*/ undefined, /*initializer*/ undefined);
        await assert.rejects(getSymbol(local), /Source file not found/); // @sync: assert.throws(() => getSymbol(local), /Source file not found/);
        await assert.rejects(api.getSymbol(local), /Source file not found/); // @sync: assert.throws(() => api.getSymbol(local), /Source file not found/);

        await using lease = await api.createSourceFile("/symbols.ts", "function present() {}");
        const declaration = cast(lease.sourceFile.statements[0], isFunctionDeclaration);
        assert.ok(await getSymbol(declaration));
        const shallowClone = cloneNode(declaration);
        const deepClone = getSynthesizedDeepClone(declaration);
        await assert.rejects(getSymbol(shallowClone), /Source file not found/); // @sync: assert.throws(() => getSymbol(shallowClone), /Source file not found/);
        await assert.rejects(api.getSymbol(deepClone), /Source file not found/); // @sync: assert.throws(() => api.getSymbol(deepClone), /Source file not found/);
        assert.equal(Reflect.has(declaration, "getSymbol"), false);
    });

    test("getSymbol accepts arbitrary nodes and narrows external module symbols", async () => {
        await using api = spawnAPI();
        await using module = await api.createSourceFile("/module.ts", "export function present() {}");
        await using script = await api.createSourceFile("/script.ts", "function present() {}");
        const declaration = cast(module.sourceFile.statements[0], isFunctionDeclaration);
        const node: Node = declaration;
        const symbol = await getSymbol(declaration);
        assert.equal(symbol.name, "present");
        assert.strictEqual(await getSymbol(node), symbol);
        assert.strictEqual(await api.getSymbol(node), symbol);
        assert.equal((await api.getSymbol(declaration)).name, "present");

        assert.equal(await getSymbol(declaration.body!), undefined);
        assert.equal(await api.getSymbol(declaration.body!), undefined);
        assert.equal(await getSymbol(script.sourceFile), undefined);
        assert.equal(await api.getSymbol(script.sourceFile), undefined);

        assert.ok(isExternalModule(module.sourceFile));
        const moduleSymbol = await getSymbol(module.sourceFile);
        assert.ok(moduleSymbol.name);
        assert.equal((await api.getSymbol(module.sourceFile)).name, moduleSymbol.name);
        assert.strictEqual(await api.getSymbol(module.sourceFile), moduleSymbol);
    });

    test("source files own separate declaration result and request caches", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/symbols.ts", "function present() {}");
        const file = lease.sourceFile;
        assert.ok(file instanceof RemoteSourceFile);
        const cache = file.symbolCache;
        assert.ok(cache);
        const declaration = cast(file.statements[0], isFunctionDeclaration);
        const index = parseNodeHandleFromCompiler(getNodeId(declaration)).index;
        const request = getSymbol(declaration);
        assert.ok(cache.declarationSymbolRequests.get(index) instanceof Promise); // @sync-skip
        assert.equal(cache.symbolsByDeclarationNodeIndex.has(index), false); // @sync-skip
        const symbol = await request;
        assert.ok(symbol);
        assert.strictEqual(cache.symbolsByDeclarationNodeIndex.get(index), symbol);
        // @ts-ignore -- Internal symbol identity is exercised by source tests.
        assert.strictEqual(cache.symbolsById.get(symbol.reference.id), symbol);
        assert.equal(cache.declarationSymbolRequests.has(index), false);
        api.clearSourceFileCache();
        assert.strictEqual(file.symbolCache, cache);
    });

    test("standalone getSymbol delegates to the source file's API", async context => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/symbols.ts", "function present() {}");
        assert.ok(lease.sourceFile instanceof RemoteSourceFile);
        assert.strictEqual(lease.sourceFile.api, api);
        const declaration = cast(lease.sourceFile.statements[0], isFunctionDeclaration);
        // Materialize the sync API's lazy method before mocking it.
        void api.getSymbol;
        const method = context.mock.method(api, "getSymbol");
        const symbol = await getSymbol(declaration);
        assert.ok(symbol);
        assert.equal(method.mock.callCount(), 1);
        assert.strictEqual(await api.getSymbol(declaration), symbol);
    });

    test("declaration symbol results survive releasing the last lease", async () => {
        await using api = spawnAPI();
        const lease = await api.createSourceFile("/symbols.ts", "function present() {}");
        const declaration = cast(lease.sourceFile.statements[0], isFunctionDeclaration);
        const symbol = await getSymbol(declaration);
        assert.ok(symbol);

        await lease.dispose();
        assert.strictEqual(await getSymbol(declaration), symbol);
    });

    test("declaration symbols can be fetched after clearing the client cache", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/symbols.ts", "function first() {} function second() {}");
        const first = cast(lease.sourceFile.statements[0], isFunctionDeclaration);
        const second = cast(lease.sourceFile.statements[1], isFunctionDeclaration);
        const firstSymbol = await getSymbol(first);
        assert.ok(firstSymbol);

        api.clearSourceFileCache();
        const secondSymbol = await getSymbol(second);
        assert.ok(secondSymbol);
        assert.equal(secondSymbol.name, "second");
        assert.strictEqual(await getSymbol(first), firstSymbol);

        await using retained = await api.retainSourceFile(lease.sourceFile);
        assert.strictEqual(retained.sourceFile, lease.sourceFile);
        assert.strictEqual(await getSymbol(first), firstSymbol);
        assert.strictEqual(await getSymbol(second), secondSymbol);
    });

    test("declaration lookup rejects unavailable and recreated files without caching failures", async () => {
        await using api = spawnAPI();
        const text = "function present() {}";
        const lease = await api.createSourceFile("/symbols.ts", text);
        const declaration = cast(lease.sourceFile.statements[0], isFunctionDeclaration);
        assert.ok(lease.sourceFile instanceof RemoteSourceFile);
        const cache = lease.sourceFile.symbolCache;
        assert.ok(cache);
        const index = parseNodeHandleFromCompiler(getNodeId(declaration)).index;
        await lease.dispose();

        await assert.rejects(getSymbol(declaration), /source file is not available/); // @sync: assert.throws(() => getSymbol(declaration), /source file is not available/);
        assert.equal(cache.symbolsByDeclarationNodeIndex.has(index), false);
        assert.equal(cache.declarationSymbolRequests.has(index), false);
        await using recreated = await api.createSourceFile("/symbols.ts", text);
        await assert.rejects(getSymbol(declaration), /source file descriptor no longer identifies/); // @sync: assert.throws(() => getSymbol(declaration), /source file descriptor no longer identifies/);
        assert.equal(cache.symbolsByDeclarationNodeIndex.has(index), false);
        assert.equal(cache.declarationSymbolRequests.has(index), false);
        const recreatedDeclaration = cast(recreated.sourceFile.statements[0], isFunctionDeclaration);
        assert.equal((await getSymbol(recreatedDeclaration))?.name, "present");
    });

    test("createSourceFile cannot substitute a distinct program AST with the same text", async () => {
        const sourceText = "export const element = <div />;";
        await using api = spawnAPI({
            "/component.tsx": sourceText,
        });
        await using retained = await api.createSourceFile("/component.tsx", sourceText);
        const sourceFile = retained.sourceFile;
        const snapshot = await api.createSnapshot({ openFiles: ["/component.tsx"] });
        const project = snapshot.getProjects()[0];
        assert.equal((await api.printer.printNode(sourceFile)).trimEnd(), sourceText);
        assert.notStrictEqual(await project.program.getSourceFile("/component.tsx"), sourceFile);
        await assert.rejects(project.checker.getTypeAtLocation(sourceFile.statements[0]), /could not be resolved/); // @sync: assert.throws(() => project.checker.getTypeAtLocation(sourceFile.statements[0]), /could not be resolved/);
        assert.equal(await project.program.isSourceFileDefaultLibrary(sourceFile), false);
        await snapshot.dispose();
    });

    test("createSourceFile shares identity with a matching program file", async () => {
        const sourceText = "export declare const element: number;";
        await using api = spawnAPI({
            "/component.d.ts": sourceText,
        });
        await using retained = await api.createSourceFile("/component.d.ts", sourceText);
        const snapshot = await api.createSnapshot({ openFiles: ["/component.d.ts"] });
        const project = snapshot.getProjects()[0];
        assert.strictEqual(await project.program.getSourceFile("/component.d.ts"), retained.sourceFile);
        await snapshot.dispose();
    });

    test("node handles reject a different source-file version but accept an unchanged AST", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/index.ts": "export function f() { return 1; }",
            "/other.ts": "export const other = 1;",
        });
        await using api = disposableAPI;
        const first = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const firstProject = first.getConfiguredProject("/tsconfig.json")!;
        const file = await firstProject.program.getSourceFile("/index.ts");
        assert.ok(file instanceof RemoteSourceFile);
        const declaration = file.statements[0];
        const symbol = await firstProject.checker.getSymbolAtPosition("/index.ts", 16);
        assert.ok(symbol);
        const type = await firstProject.checker.getTypeOfSymbol(symbol);
        const signatures = await firstProject.checker.getSignaturesOfType(type, SignatureKind.Call);
        const handle = signatures[0].declaration;
        assert.ok(handle);
        assert.equal(handle.path, file.path);
        assert.equal(handle.sourceFileId, parseNodeHandleFromCompiler(getNodeId(file)).sourceFileId);
        const parsed = parseNodeHandleFromCompiler(getNodeId(declaration));
        assert.equal(getNodeRequestHandle(declaration), `${parsed.index}.#${parsed.sourceFileId}`);

        fs.writeFile(toRootedFilePath("/other.ts", /*currentDirectory*/ undefined), "export const other = 2;");
        const unchanged = await api.createSnapshot({ openProjects: ["/tsconfig.json"], fileNotifications: { changed: ["/other.ts"] } });
        const unchangedProject = unchanged.getConfiguredProject("/tsconfig.json")!;
        assert.ok(await unchangedProject.checker.getTypeAtLocation(declaration));
        assert.strictEqual(await handle.resolve(unchangedProject), declaration);

        fs.writeFile(toRootedFilePath("/index.ts", /*currentDirectory*/ undefined), "export function f() { return 'changed'; }");
        const changed = await api.createSnapshot({ openProjects: ["/tsconfig.json"], fileNotifications: { changed: ["/index.ts"] } });
        const changedProject = changed.getConfiguredProject("/tsconfig.json")!;
        await assert.rejects(changedProject.checker.getTypeAtLocation(declaration), /could not be resolved/); // @sync: assert.throws(() => changedProject.checker.getTypeAtLocation(declaration), /could not be resolved/);
        await assert.rejects(handle.resolve(changedProject), /source file is not part of the requested program/); // @sync: assert.throws(() => handle.resolve(changedProject), /source file is not part of the requested program/);
    });

    test("retainSourceFile keeps a borrowed program file available", async () => {
        const sourceText = "export declare const value: number;";
        await using api = spawnAPI({
            "/retained.d.ts": sourceText,
        });
        const snapshot = await api.createSnapshot({ openFiles: ["/retained.d.ts"] });
        const project = snapshot.getProjects()[0];
        const sourceFile = await project.program.getSourceFile("/retained.d.ts");
        assert.ok(sourceFile);

        await using retained = await api.retainSourceFile(sourceFile);
        assert.strictEqual(retained.sourceFile, sourceFile);
        await snapshot.dispose();

        await using recreated = await api.createSourceFile("/retained.d.ts", sourceText);
        assert.strictEqual(recreated.sourceFile, sourceFile);

        const local = createSourceFile([], createToken(SyntaxKind.EndOfFile), "", "/local.ts" as RootedFilePath, "/local.ts" as PathKey);
        await assert.rejects(api.retainSourceFile(local), /Only remote source files can be retained/); // @sync: assert.throws(() => api.retainSourceFile(local), /Only remote source files can be retained/);
    });

    test("createSourceFileFromFile", async () => {
        await using api = spawnAPI({
            "/input.ts": "export const fromFile = 1;",
        });
        await using retained = await api.createSourceFileFromFile({ uri: "file:///input.ts" });
        const fromFile = retained.sourceFile;
        assert.equal(fromFile.fileName, "/input.ts");
        assert.equal(fromFile.text, "export const fromFile = 1;");
        assert.equal(fromFile.scriptKind, ScriptKind.TS);

        await assert.rejects(api.createSourceFileFromFile("/missing.ts"), /could not read file "\/missing\.ts"/); // @sync: assert.throws(() => api.createSourceFileFromFile("/missing.ts"), /could not read file "\/missing\.ts"/);
    });

    test("createProgram", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `export const value: string = 1;`,
        });

        await using program = await api.createProgram(["/src/index.ts"], { noLib: true, strict: true });

        assert.deepEqual(program.getCompilerOptions(), { noLib: true, strict: true });
        assert.deepEqual(await program.getSourceFileNames(), ["/src/index.ts"]);
        assert.equal((await program.getSemanticDiagnostics("/src/index.ts")).length, 1);

        await program.dispose();
        await assert.rejects(program.getSourceFileNames(), /snapshot .* not found/); // @sync: assert.throws(() => program.getSourceFileNames(), /snapshot .* not found/);
    });

    test("createSnapshot creates independent synthetic programs", async () => {
        await using api = spawnAPI({
            "/src/a.ts": `export const a = 1;`,
            "/src/b.ts": `export const b = 2;`,
        });

        const snapshot = await api.createSnapshot({
            createPrograms: [
                { rootFiles: ["/src/a.ts"], compilerOptions: { noLib: true } },
                { rootFiles: ["/src/b.ts"], compilerOptions: { noLib: true, strict: true } },
            ],
        });
        assert.equal(snapshot.getProjects().length, 2);
        assert.deepEqual(snapshot.getProjects().map(project => project.parsedCommandLine.fileNames), [["/src/a.ts"], ["/src/b.ts"]]);
        assert.equal(snapshot.operation.createdPrograms.length, 2);
        for (const program of snapshot.operation.createdPrograms) {
            const syntheticProjectId: SyntheticProjectId = program.id;
            void syntheticProjectId;
            assert.strictEqual(snapshot.getProgram(program.id), program);
            assert.strictEqual(snapshot.getProject(program.id), program.getProject());
        }

        const empty = await api.createSnapshot();
        assert.deepEqual(empty.getProjects(), []);
        assert.equal(empty.operation.createdPrograms, undefined);
        assert.equal(empty.operation.openedFiles, undefined);
    });

    test("snapshot.update preserves identity when the server returns the same snapshot", async () => {
        await using api = spawnAPI();
        const snapshot = await api.createSnapshot();
        const client = (api as unknown as {
            client: { apiRequest(method: string, params: unknown): Promise<unknown>; };
        }).client;
        const apiRequest = client.apiRequest.bind(client);
        let duplicateReference = false;
        client.apiRequest = async (method, params) => {
            if (
                method === "release"
                && typeof params === "object"
                && params != undefined
                // eslint-disable-next-line local/no-in-operator -- Narrow the request parameters.
                && "snapshot" in params
                && params.snapshot === snapshot.id
                && duplicateReference
            ) {
                duplicateReference = false;
                return true;
            }
            const response = await apiRequest(method, params);
            if (method !== "updateSnapshot" || typeof response !== "object" || response == undefined) return response;
            // eslint-disable-next-line local/no-in-operator -- Narrow the response.
            if (!("snapshot" in response) || typeof response.snapshot !== "number") return response;
            await apiRequest("release", { snapshot: response.snapshot });
            duplicateReference = true;
            return { ...response, snapshot: snapshot.id };
        };

        assert.strictEqual(await snapshot.update({}), snapshot);
        assert.equal(duplicateReference, false);
    });

    test("snapshot.update reconfigures a synthetic program", async () => {
        await using api = spawnAPI({
            "/src/a.ts": `export const a = 1;`,
            "/src/b.ts": `export const b = 2;`,
        });
        const snapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: ["/src/a.ts"],
                compilerOptions: { noLib: true },
            }],
        });
        const originalProgram = snapshot.operation.createdPrograms[0];

        const updated = await snapshot.update({
            reconfigurePrograms: [{
                id: originalProgram.id,
                rootFiles: ["/src/b.ts"],
                compilerOptions: { noLib: true, strict: true },
            }],
        });
        const reconfiguredProgram = updated.getProgram(originalProgram.id);
        assert.ok(reconfiguredProgram);

        assert.equal(reconfiguredProgram.id, originalProgram.id);
        assert.deepEqual(await reconfiguredProgram.getSourceFileNames(), ["/src/b.ts"]);
        assert.deepEqual(reconfiguredProgram.getCompilerOptions(), { noLib: true, strict: true });
        assert.deepEqual(await originalProgram.getSourceFileNames(), ["/src/a.ts"]);
    });

    test("snapshot.update reconfigures module resolution providers", async () => {
        const root = toRootedFilePath("/src/index.ts", /*currentDirectory*/ undefined);
        const providedA = toRootedFilePath("/a.d.ts", /*currentDirectory*/ undefined);
        const providedB = toRootedFilePath("/b.d.ts", /*currentDirectory*/ undefined);
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            [root]: `import { value } from "pkg"; export { value };`,
            [providedA]: `export declare const value: "a";`,
            [providedB]: `export declare const value: "b";`,
        });

        await using api = disposableAPI;
        const compilerOptions = {
            noLib: true,
            module: ModuleKind.NodeNext,
            moduleResolution: ModuleResolutionKind.NodeNext,
        };
        const spec = (resolvedFileName: string) => ({
            fallback: "unresolved" as const,
            entries: [{ moduleName: "pkg", result: { resolvedFileName } }],
        });
        const resolverA = await api.createModuleResolver(compilerOptions, { moduleResolutions: spec(providedA) });
        const resolverB = await api.createModuleResolver(compilerOptions, { moduleResolutions: spec(providedB) });
        const inlineResolverA = await api.createModuleResolver(compilerOptions, { moduleResolutions: spec(providedA) });
        const inlineResolverB = await api.createModuleResolver(compilerOptions, { moduleResolutions: spec(providedA) });
        const createProgram = (moduleResolver?: ModuleResolver) => ({
            rootFiles: [root],
            compilerOptions,
            ...(moduleResolver ? { options: { moduleResolver } } : {}),
        });

        const initial = await api.createSnapshot({ createPrograms: [createProgram(resolverA)] });
        const programId = initial.operation.createdPrograms[0].id;
        assert.deepEqual([...await initial.getProgram(programId)!.getSourceFileNames()].sort(), [providedA, root]);
        assert.equal(
            (await resolverA.resolveModuleName("pkg", "/src", /*resolutionMode*/ undefined, { snapshot: initial })).resolvedModule?.resolvedFileName,
            providedA,
        );
        assert.equal((await resolverA.resolveModuleName("pkg", "/src")).resolvedModule?.resolvedFileName, providedA);

        const sameSet = await initial.update({
            reconfigurePrograms: [{ id: programId, ...createProgram(resolverA) }],
        });
        assert.deepEqual([...await sameSet.getProgram(programId)!.getSourceFileNames()].sort(), [providedA, root]);

        fs.writeFile(root, `import { value } from "pkg"; export const updated = value;`);
        const sameSetAfterEdit = await sameSet.update({
            reconfigurePrograms: [{ id: programId, ...createProgram(resolverA) }],
            fileNotifications: { changed: [root] },
        });
        assert.deepEqual([...await sameSetAfterEdit.getProgram(programId)!.getSourceFileNames()].sort(), [providedA, root]);

        const changedSet = await sameSetAfterEdit.update({
            reconfigurePrograms: [{ id: programId, ...createProgram(resolverB) }],
        });
        assert.deepEqual([...await changedSet.getProgram(programId)!.getSourceFileNames()].sort(), [providedB, root]);

        const removedSet = await sameSetAfterEdit.update({
            reconfigurePrograms: [{ id: programId, ...createProgram(/*moduleResolver*/ undefined) }],
        });
        assert.deepEqual(await removedSet.getProgram(programId)!.getSourceFileNames(), [root]);

        const inline = await sameSetAfterEdit.update({
            reconfigurePrograms: [{ id: programId, ...createProgram(inlineResolverA) }],
        });
        const repeatedInline = await inline.update({
            reconfigurePrograms: [{ id: programId, ...createProgram(inlineResolverB) }],
        });
        assert.deepEqual([...await repeatedInline.getProgram(programId)!.getSourceFileNames()].sort(), [providedA, root]);

        let callbackCalls = 0;
        const callbackResolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: (moduleName: string) => {
                callbackCalls++;
                return moduleName === "pkg" ? { resolvedFileName: providedA } : undefined;
            },
        });
        const callbackSnapshot = await api.createSnapshot({
            createPrograms: [createProgram(callbackResolver)],
        });
        const callbackProgramId = callbackSnapshot.operation.createdPrograms[0].id;
        const repeatedCallback = await callbackSnapshot.update({
            reconfigurePrograms: [{ id: callbackProgramId, ...createProgram(callbackResolver) }],
        });
        assert.deepEqual([...await repeatedCallback.getProgram(callbackProgramId)!.getSourceFileNames()].sort(), [providedA, root]);
        assert.equal(callbackCalls, 1);
    });

    test("module resolvers normalize URI document identifiers", async () => {
        const resolvedFileName = "/workspace/sub/node_modules/pkg/index.d.ts";
        await using api = spawnAPI({
            "/workspace/sub/node_modules/pkg/package.json": JSON.stringify({ name: "pkg", version: "1.0.0", types: "index.d.ts" }),
            [resolvedFileName]: "export {};",
        });
        const resolver = await api.createModuleResolver({
            typeRoots: [],
            moduleResolution: ModuleResolutionKind.NodeNext,
        });
        for (const prefix of ["file:///", "file:/", "file:", "/"]) {
            const directory = { uri: `${prefix}workspace/sub/src` };
            const file = { uri: `${prefix}workspace/sub/src/index.ts` };
            assert.equal((await resolver.resolveModuleName("pkg", directory)).resolvedModule?.resolvedFileName, resolvedFileName, directory.uri);
            assert.equal(
                (await resolver.resolveTypeReferenceDirective("pkg", file)).resolvedTypeReferenceDirective?.resolvedFileName,
                resolvedFileName,
                file.uri,
            );
        }
    });

    test("type reference resolver uses configured roots independently of module overrides", async () => {
        await using api = new API({
            cwd: "/workspace/project",
            fs: createVirtualFileSystem({
                "/workspace/project/types/pkg/package.json": JSON.stringify({ name: "@types/pkg", version: "1.0.0", types: "index.d.ts" }),
                "/workspace/project/types/pkg/index.d.ts": "export {};",
            }),
        });
        const resolver = await api.createModuleResolver(
            { typeRoots: ["types"], traceResolution: true },
            {
                moduleResolutions: { fallback: "unresolved", entries: [] },
                resolveModuleName: () => {
                    assert.fail("Type references must not invoke the module-name callback");
                },
            },
        );
        const result = await resolver.resolveTypeReferenceDirective("pkg", "src/index.ts");
        assert.equal(result.resolvedTypeReferenceDirective?.resolvedFileName, "/workspace/project/types/pkg/index.d.ts");
        assert.equal(result.resolvedTypeReferenceDirective?.primary, true);
        assert.ok(result.trace?.some(line => line.includes("successfully resolved")));
        const missing = await resolver.resolveTypeReferenceDirective("missing", "src/index.ts");
        assert.equal(missing.resolvedTypeReferenceDirective, undefined);
        assert.ok(missing.trace?.some(line => line.includes("was not resolved")));
    });

    test("type reference resolver honors conditional exports and resolution modes", async () => {
        await using api = spawnAPI({
            "/node_modules/pkg/package.json": JSON.stringify({
                name: "pkg",
                version: "1.0.0",
                exports: { ".": { import: "./import.d.mts", require: "./require.d.cts" } },
            }),
            "/node_modules/pkg/import.d.mts": "export {};",
            "/node_modules/pkg/require.d.cts": "export {};",
        });
        const resolver = await api.createModuleResolver({
            typeRoots: [],
            module: ModuleKind.NodeNext,
            moduleResolution: ModuleResolutionKind.NodeNext,
        });
        const esm = await resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts", ModuleKind.ESNext);
        assert.equal(esm.resolvedTypeReferenceDirective?.resolvedFileName, "/node_modules/pkg/import.d.mts");
        assert.equal(esm.resolvedTypeReferenceDirective?.packageId?.name, "pkg");
        assert.equal(esm.resolvedTypeReferenceDirective?.primary, false);
        assert.equal(esm.resolvedTypeReferenceDirective?.isExternalLibraryImport, true);
        assert.equal(
            (await resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts", ModuleKind.CommonJS)).resolvedTypeReferenceDirective?.resolvedFileName,
            "/node_modules/pkg/require.d.cts",
        );
    });

    test("type reference resolver retains snapshot filesystem state and checks disposal", async () => {
        const packageJson = toRootedFilePath("/node_modules/@types/pkg/package.json", /*currentDirectory*/ undefined);
        const packageB = toRootedFilePath("/node_modules/@types/pkg/b.d.ts", /*currentDirectory*/ undefined);
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            [packageJson]: JSON.stringify({ name: "@types/pkg", version: "1.0.0", types: "a.d.ts" }),
            "/node_modules/@types/pkg/a.d.ts": "export {};",
        });
        await using api = disposableAPI;
        const resolver = await api.createModuleResolver({});
        const firstSnapshot = await api.createSnapshot();
        assert.equal(
            (await resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts", /*resolutionMode*/ undefined, { snapshot: firstSnapshot })).resolvedTypeReferenceDirective?.resolvedFileName,
            "/node_modules/@types/pkg/a.d.ts",
        );
        fs.writeFile(packageJson, JSON.stringify({ name: "@types/pkg", version: "1.0.0", types: "b.d.ts" }));
        fs.writeFile(packageB, "export {};");
        const secondSnapshot = await firstSnapshot.update({
            fileNotifications: { changed: [packageJson], created: [packageB] },
        });
        assert.equal(
            (await resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts", /*resolutionMode*/ undefined, { snapshot: firstSnapshot })).resolvedTypeReferenceDirective?.resolvedFileName,
            "/node_modules/@types/pkg/a.d.ts",
        );
        assert.equal(
            (await resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts", /*resolutionMode*/ undefined, { snapshot: secondSnapshot })).resolvedTypeReferenceDirective?.resolvedFileName,
            "/node_modules/@types/pkg/b.d.ts",
        );
        assert.equal(
            (await resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts")).resolvedTypeReferenceDirective?.resolvedFileName,
            "/node_modules/@types/pkg/b.d.ts",
        );
        await firstSnapshot.dispose();
        await assert.rejects( // @sync: assert.throws(
            () => resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts", /*resolutionMode*/ undefined, { snapshot: firstSnapshot }),
            /Snapshot is disposed/,
        );
        await resolver.dispose();
        await assert.rejects( // @sync: assert.throws(
            () => resolver.resolveTypeReferenceDirective("pkg", "/src/index.ts"),
            /ModuleResolver is disposed/,
        );
    });

    test("type reference resolver uses the in-progress snapshot filesystem", async () => {
        await using api = spawnAPI({ "/src/index.ts": 'import "layered";' });
        const compilerOptions = { noLib: true, types: [] };
        const defaultResolver = await api.createModuleResolver(compilerOptions);
        const customResolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: async (name, containingDirectory, mode, { snapshot }) => {
                assert.equal(name, "layered");
                assert.ok(typeof snapshot === "number");
                const result = await defaultResolver.resolveTypeReferenceDirective(name, `${containingDirectory}/index.ts`, mode, { snapshot });
                assert.ok(result.resolvedTypeReferenceDirective);
                return { resolvedFileName: result.resolvedTypeReferenceDirective.resolvedFileName };
            },
        });
        const snapshot = await api.createSnapshot({
            fileSystem: createFileSystemLayer([
                ["/node_modules/@types/layered/package.json", JSON.stringify({ name: "@types/layered", version: "1.0.0", types: "index.d.ts" })],
                ["/node_modules/@types/layered/index.d.ts", "export {};"],
            ]),
            createPrograms: [{
                rootFiles: ["/src/index.ts"],
                compilerOptions,
                options: { moduleResolver: customResolver },
            }],
        });
        assert.deepEqual(
            [...await snapshot.operation.createdPrograms[0].getSourceFileNames()].sort(),
            ["/node_modules/@types/layered/index.d.ts", "/src/index.ts"],
        );
        assert.equal(
            (await defaultResolver.resolveTypeReferenceDirective("layered", "/src/index.ts")).resolvedTypeReferenceDirective,
            undefined,
        );
    });

    test("module resolver normalizes raw compiler option paths", async () => {
        await using api = spawnAPI();
        const resolver = await api.createModuleResolver({
            noLib: true,
            outDir: "dist",
            rootDirs: ["src", "generated"],
            tsBuildInfoFile: "cache/build.tsbuildinfo",
            typeRoots: ["types"],
        });
        const result = await resolver.resolveModuleName("./missing", "/src", /*resolutionMode*/ undefined);
        assert.equal(result.resolvedModule, undefined);
    });

    test("module resolver runs against snapshots or the host filesystem", async () => {
        const packageJson = toRootedFilePath("/node_modules/pkg/package.json", /*currentDirectory*/ undefined);
        const packageB = toRootedFilePath("/node_modules/pkg/b.d.ts", /*currentDirectory*/ undefined);
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            [packageJson]: JSON.stringify({ name: "pkg", version: "1.0.0", types: "a.d.ts" }),
            "/node_modules/pkg/a.d.ts": `export declare const value: "a";`,
        });
        await using api = disposableAPI;
        const resolver = await api.createModuleResolver({
            module: ModuleKind.NodeNext,
            moduleResolution: ModuleResolutionKind.NodeNext,
        });
        const firstSnapshot = await api.createSnapshot();
        assert.equal(
            (await resolver.resolveModuleName("pkg", "/src", /*resolutionMode*/ undefined, { snapshot: firstSnapshot })).resolvedModule?.resolvedFileName,
            toRootedFilePath("/node_modules/pkg/a.d.ts", /*currentDirectory*/ undefined),
        );

        fs.writeFile(packageJson, JSON.stringify({ name: "pkg", version: "1.0.0", types: "b.d.ts" }));
        fs.writeFile(packageB, `export declare const value: "b";`);
        const secondSnapshot = await firstSnapshot.update({
            fileNotifications: {
                changed: [packageJson],
                created: [packageB],
            },
        });

        assert.equal(
            (await resolver.resolveModuleName("pkg", "/src", /*resolutionMode*/ undefined, { snapshot: firstSnapshot })).resolvedModule?.resolvedFileName,
            toRootedFilePath("/node_modules/pkg/a.d.ts", /*currentDirectory*/ undefined),
        );
        assert.equal(
            (await resolver.resolveModuleName("pkg", "/src", /*resolutionMode*/ undefined, { snapshot: secondSnapshot })).resolvedModule?.resolvedFileName,
            toRootedFilePath("/node_modules/pkg/b.d.ts", /*currentDirectory*/ undefined),
        );
        assert.equal(
            (await resolver.resolveModuleName("pkg", "/src")).resolvedModule?.resolvedFileName,
            "/node_modules/pkg/b.d.ts",
        );
    });

    test("source imports do not request module resolution", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `import source a from "pkg";
import.source("missing");
import { value } from "pkg";`,
            "/pkg.d.ts": "export const value: number;",
        });
        const compilerOptions = { noLib: true, module: ModuleKind.ESNext };
        const requests: string[] = [];
        const resolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: async name => {
                requests.push(name);
                return { resolvedFileName: "/pkg.d.ts" };
            },
        });
        const program = await api.createProgram(["/src/index.ts"], compilerOptions, { moduleResolver: resolver });
        assert.deepEqual(requests, ["pkg"]);
        const file = await program.getSourceFile("/src/index.ts");
        assert.ok(file);
        const source = cast(cast(file.statements[0], isImportDeclaration).moduleSpecifier, isStringLiteral);
        const evaluation = cast(cast(file.statements[2], isImportDeclaration).moduleSpecifier, isStringLiteral);
        assert.equal(await program.getResolvedModuleFromModuleSpecifier(source), undefined);
        assert.equal((await program.getResolvedModuleFromModuleSpecifier(evaluation))?.resolvedFileName, "/pkg.d.ts");
    });

    test("module resolver callbacks can delegate to another resolver", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `import "custom"; import "native";`,
            "/custom.d.ts": `export {};`,
            "/node_modules/native/package.json": JSON.stringify({ name: "native", version: "1.0.0", types: "index.d.ts" }),
            "/node_modules/native/index.d.ts": `export {};`,
        });
        const compilerOptions = {
            noLib: true,
            module: ModuleKind.NodeNext,
            moduleResolution: ModuleResolutionKind.NodeNext,
        };
        const defaultResolver = await api.createModuleResolver(compilerOptions);
        const callbackSnapshots: (Snapshot | InProgressSnapshot | undefined)[] = [];
        const customResolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: async (moduleName, containingDirectory, resolutionMode, { snapshot }) => {
                callbackSnapshots.push(snapshot);
                if (moduleName === "custom") return { resolvedFileName: "/custom.d.ts" };
                assert.ok(snapshot);
                return (await defaultResolver.resolveModuleName(
                    moduleName,
                    containingDirectory,
                    resolutionMode,
                    { snapshot },
                )).resolvedModule;
            },
        });
        const snapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: ["/src/index.ts"],
                compilerOptions,
                options: { moduleResolver: customResolver },
            }],
        });
        assert.deepEqual(
            [...await snapshot.operation.createdPrograms[0].getSourceFileNames()].sort(),
            ["/custom.d.ts", "/node_modules/native/index.d.ts", "/src/index.ts"],
        );
        assert.equal(callbackSnapshots.length, 2);
        assert.equal(callbackSnapshots[0], callbackSnapshots[1]);
        assert.ok(typeof callbackSnapshots[0] === "number");
        assert.ok(callbackSnapshots[0] < 0);
    });

    test("module resolver callbacks can resolve against the in-progress snapshot filesystem", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `import "layered";`,
        });
        const compilerOptions = {
            noLib: true,
            module: ModuleKind.NodeNext,
            moduleResolution: ModuleResolutionKind.NodeNext,
        };
        const defaultResolver = await api.createModuleResolver({
            ...compilerOptions,
            customConditions: ["delegated"],
        });
        const customResolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: async (moduleName, containingDirectory, resolutionMode, { snapshot }) => {
                assert.ok(snapshot);
                return (await defaultResolver.resolveModuleName(
                    moduleName,
                    containingDirectory,
                    resolutionMode,
                    { snapshot },
                )).resolvedModule;
            },
        });
        const snapshot = await api.createSnapshot({
            fileSystem: createFileSystemLayer([
                [
                    "/node_modules/layered/package.json",
                    JSON.stringify({
                        name: "layered",
                        version: "1.0.0",
                        exports: { ".": { delegated: "./index.d.ts" } },
                    }),
                ],
                ["/node_modules/layered/index.d.ts", `export {};`],
            ]),
            createPrograms: [{
                rootFiles: ["/src/index.ts"],
                compilerOptions,
                options: { moduleResolver: customResolver },
            }],
        });
        assert.deepEqual(
            [...await snapshot.operation.createdPrograms[0].getSourceFileNames()].sort(),
            ["/node_modules/layered/index.d.ts", "/src/index.ts"],
        );
    });

    test("module resolver callback errors reject lib replacement", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `export {};`,
        });
        const resolver = await api.createModuleResolver(
            { moduleResolution: ModuleResolutionKind.Bundler },
            {
                resolveModuleName: () => {
                    throw new Error("lib replacement callback failed");
                },
            },
        );

        await assert.rejects( // @sync: assert.throws(
            () =>
                api.createSnapshot({
                    createPrograms: [{
                        rootFiles: ["/src/index.ts"],
                        compilerOptions: { libReplacement: true },
                        options: { moduleResolver: resolver },
                    }],
                }),
            /lib replacement callback failed/,
        );
    });

    test("program module resolution uses the resolver compiler options", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `/// <reference types="resolver-types" />
import "pkg/feature";`,
            "/node_modules/pkg/package.json": JSON.stringify({
                name: "pkg",
                version: "1.0.0",
                exports: { "./feature": { resolver: "./dist/feature.d.ts" } },
            }),
            "/node_modules/pkg/dist/feature.d.ts": `export {};`,
            "/node_modules/@types/resolver-types/index.d.ts": `export {};`,
        });
        const resolver = await api.createModuleResolver({
            module: ModuleKind.ESNext,
            moduleResolution: ModuleResolutionKind.Bundler,
            customConditions: ["resolver"],
        });
        const snapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: ["/src/index.ts"],
                compilerOptions: {
                    noLib: true,
                    module: ModuleKind.Node16,
                    moduleResolution: ModuleResolutionKind.Node16,
                },
                options: { moduleResolver: resolver },
            }],
        });

        assert.deepEqual(
            [...await snapshot.operation.createdPrograms[0].getSourceFileNames()].sort(),
            ["/node_modules/@types/resolver-types/index.d.ts", "/node_modules/pkg/dist/feature.d.ts", "/src/index.ts"],
        );
    });

    test("module resolver callbacks preserve retained and live filesystem context", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `export {};`,
            "/node_modules/pkg/package.json": JSON.stringify({ name: "pkg", version: "1.0.0", types: "index.d.ts" }),
            "/node_modules/pkg/index.d.ts": `export {};`,
        });
        const compilerOptions = {
            module: ModuleKind.NodeNext,
            moduleResolution: ModuleResolutionKind.NodeNext,
        };
        const defaultResolver = await api.createModuleResolver(compilerOptions);
        const callbackSnapshots: (Snapshot | InProgressSnapshot | undefined)[] = [];
        const passthroughResolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: async (moduleName, containingDirectory, resolutionMode, { snapshot }) => {
                callbackSnapshots.push(snapshot);
                return (await defaultResolver.resolveModuleName(
                    moduleName,
                    containingDirectory,
                    resolutionMode,
                    snapshot === undefined ? undefined : { snapshot },
                )).resolvedModule;
            },
        });
        const snapshot = await api.createSnapshot();

        assert.equal(
            (await passthroughResolver.resolveModuleName("pkg", "/src", ModuleKind.ESNext, { snapshot })).resolvedModule?.resolvedFileName,
            "/node_modules/pkg/index.d.ts",
        );
        assert.equal(callbackSnapshots[0], snapshot);

        assert.equal(
            (await passthroughResolver.resolveModuleName("pkg", "/src", ModuleKind.ESNext)).resolvedModule?.resolvedFileName,
            "/node_modules/pkg/index.d.ts",
        );
        assert.equal(callbackSnapshots[1], undefined);
    });

    test("static resolutions do not report native resolution provenance diagnostics", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `import { value } from "./value.ts"; export { value };`,
            "/value.ts": `export const value = 1;`,
        });
        const resolver = await api.createModuleResolver(
            {
                noLib: true,
                module: ModuleKind.NodeNext,
                moduleResolution: ModuleResolutionKind.NodeNext,
            },
            {
                moduleResolutions: {
                    fallback: "unresolved",
                    entries: [{
                        moduleName: "./value.ts",
                        result: {
                            resolvedFileName: "/value.ts",
                        },
                    }],
                },
            },
        );
        const snapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: ["/src/index.ts"],
                compilerOptions: {
                    noLib: true,
                    module: ModuleKind.NodeNext,
                    moduleResolution: ModuleResolutionKind.NodeNext,
                },
                options: {
                    moduleResolver: resolver,
                },
            }],
        });
        const program = snapshot.operation.createdPrograms[0];
        assert.deepEqual(await program.getSemanticDiagnostics("/src/index.ts"), []);
    });

    test("Program resolved modules and type reference directives", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `/// <reference types="pkg-types" />
import "pkg";
import "missing";
declare module "augmentation" {}`,
            "/node_modules/pkg/package.json": JSON.stringify({ name: "pkg", version: "1.0.0", types: "index.d.ts" }),
            "/node_modules/pkg/index.d.ts": `export {};`,
            "/node_modules/@types/pkg-types/package.json": JSON.stringify({ name: "@types/pkg-types", version: "1.0.0", types: "index.d.ts" }),
            "/node_modules/@types/pkg-types/index.d.ts": `export {};`,
        });

        const program = await api.createProgram(
            ["/src/index.ts"],
            { module: ModuleKind.ESNext, moduleResolution: ModuleResolutionKind.Bundler, noLib: true },
        );
        const sourceFile = await program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const pkgSpecifier = cast(cast(sourceFile.statements[0], isImportDeclaration).moduleSpecifier, isStringLiteral);

        assert.equal(await program.getModeForUsageLocation("/src/index.ts", pkgSpecifier), ModuleKind.ESNext);
        assert.equal(await program.getModeForResolutionAtIndex("/src/index.ts", 0), ModuleKind.ESNext);
        assert.equal(await program.getModeForResolutionAtIndex("/src/index.ts", 2), ModuleKind.ESNext);

        const resolvedModule = await program.getResolvedModule("/src/index.ts", "pkg", ModuleKind.ESNext);
        assert.ok(resolvedModule);
        assert.equal(resolvedModule.resolvedFileName, "/node_modules/pkg/index.d.ts");

        const resolvedModuleWithLocations = await program.getResolvedModuleFromModuleSpecifier(pkgSpecifier);
        assert.ok(resolvedModuleWithLocations);
        assert.equal(resolvedModuleWithLocations.packageId?.name, "pkg");

        const missingModule = await program.getResolvedModule(
            "/src/index.ts",
            "missing",
            ModuleKind.ESNext,
        );
        assert.equal(missingModule, undefined);

        const typeReference = sourceFile.typeReferenceDirectives[0];
        const resolvedTypeReference = await program.getResolvedTypeReferenceDirective(
            "/src/index.ts",
            "pkg-types",
            ModuleKind.None,
        );
        assert.equal(resolvedTypeReference?.resolvedFileName, "/node_modules/@types/pkg-types/index.d.ts");

        const resolvedTypeReferenceWithLocations = await program.getResolvedTypeReferenceDirectiveFromTypeReferenceDirective(
            typeReference,
            "/src/index.ts",
        );
        assert.ok(resolvedTypeReferenceWithLocations);
        assert.equal(resolvedTypeReferenceWithLocations.resolvedFileName, "/node_modules/@types/pkg-types/index.d.ts");

        await program.dispose();
    });

    test("createProgram resolves raw compiler option paths", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `import { value } from "ba"; export { value };`,
            "/src/first.ts": `export const value = 1;`,
            "/src/fallback.ts": `export const value = 2;`,
            "/src/component.vue": `export const component = 1;`,
        });
        const rawOptions: RawCompilerOptions = {
            noLib: true,
            allowNonTsExtensions: true,
            outDir: "dist",
            paths: { "*a": ["/src/first.ts"], "*": ["/src/fallback.ts"] },
            rootDirs: ["src", "generated"],
            suppressOutputPathCheck: true,
            tsBuildInfoFile: "cache/build.tsbuildinfo",
        };
        // @ts-expect-error raw path strings are not finalized compiler options
        const _finalizedOptions: CompilerOptions = rawOptions;
        const finalizedOptions: CompilerOptions = undefined!;
        const _rawOptions: RawCompilerOptions = finalizedOptions;

        const program = await api.createProgram(["/src/index.ts", "/src/component.vue"], rawOptions);
        const compilerOptions: CompilerOptions = program.getCompilerOptions();
        const serverCurrentDirectory = resolve("../..");
        assert.deepEqual(
            compilerOptions,
            {
                noLib: true,
                allowNonTsExtensions: true,
                outDir: toRootedDirectoryPath(resolve(serverCurrentDirectory, "dist"), /*currentDirectory*/ undefined),
                paths: { "*a": ["/src/first.ts"], "*": ["/src/fallback.ts"] },
                rootDirs: [
                    toRootedDirectoryPath(resolve(serverCurrentDirectory, "src"), /*currentDirectory*/ undefined),
                    toRootedDirectoryPath(resolve(serverCurrentDirectory, "generated"), /*currentDirectory*/ undefined),
                ],
                suppressOutputPathCheck: true,
                tsBuildInfoFile: toRootedFilePath(resolve(serverCurrentDirectory, "cache/build.tsbuildinfo"), /*currentDirectory*/ undefined),
            } satisfies CompilerOptions,
        );
        assert.equal((await program.getSemanticDiagnostics("/src/index.ts")).length, 0);
        assert(await program.getSourceFile("/src/first.ts"));
        assert.equal(await program.getSourceFile("/src/fallback.ts"), undefined);
        assert(await program.getSourceFile("/src/component.vue"));
        await program.dispose();
    });

    test("createProgram ignores an on-disk tsconfig", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: { noLib: false, strict: false },
                files: ["src/from-config.ts"],
            }),
            "/src/index.ts": `export const explicitRoot = 1;`,
            "/src/from-config.ts": `export const configRoot = 1;`,
        });

        const program = await api.createProgram(
            ["/src/index.ts"],
            { noLib: true, strict: true },
        );

        assert.deepEqual(program.getCompilerOptions(), { noLib: true, strict: true });
        assert.deepEqual(await program.getSourceFileNames(), ["/src/index.ts"]);
        assert.deepEqual(await program.getConfigFileNames(), []);
        assert.equal(await program.getSourceFile("/src/from-config.ts"), undefined);
        await program.dispose();
    });

    test("createProgram rejects invalid project reference paths", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `export const value = 1;`,
        });

        await assert.rejects( // @sync: assert.throws(
            () =>
                api.createProgram(
                    ["/src/index.ts"],
                    { noLib: true },
                    { projectReferences: [{ path: "" }] },
                ),
            /Path must not be empty/,
        );
    });

    test("createProgram includes config file parsing diagnostics", async () => {
        const diagnostic = {
            pos: 0,
            end: 0,
            code: 9001,
            category: DiagnosticCategory.Error,
            text: "Synthetic config parsing error.",
        };
        await using api = spawnAPI({ "/src/index.ts": `export const value = 1;` });

        const program = await api.createProgram(
            ["/src/index.ts"],
            { noLib: true },
            {
                configFileParsingDiagnostics: [diagnostic],
            },
        );

        assert.deepEqual(await program.getConfigFileParsingDiagnostics(), [diagnostic]);
        await program.dispose();
    });

    test("createProgram discovers imported non-root dependencies", async () => {
        await using api = spawnAPI({
            "/src/main.ts": `import { dependency } from "./dependency"; export const value = dependency;`,
            "/src/dependency.ts": `export const dependency = 1;`,
        });

        const program = await api.createProgram(["/src/main.ts"], { noLib: true });
        assert.deepEqual([...await program.getSourceFileNames()].sort(), ["/src/dependency.ts", "/src/main.ts"]);

        await program.dispose();
    });

    test("parseConfigFile", async () => {
        await using api = spawnAPI();

        const config = await api.parseConfigFile("/tsconfig.json");
        assert.deepEqual([...config.fileNames].sort(), ["/src/foo.ts", "/src/index.ts"]);
        assert.deepEqual(config.options, { configFilePath: "/tsconfig.json" });
        assert.equal(config.compileOnSave, false);
        assert.equal(config.typeAcquisition, undefined);
        assert.equal(config.projectReferences, undefined);
    });

    test("parseConfigFile includes projectReferences", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ references: [{ path: "./harness" }, { path: "./server" }] }),
        });

        const config = await api.parseConfigFile("/tsconfig.json");
        assert.deepEqual(config.fileNames, []);
        assert.deepEqual(config.options, { configFilePath: "/tsconfig.json" });
        assert.deepEqual(config.projectReferences, [
            { circular: false, originalPath: "./harness", path: "/harness" },
            { circular: false, originalPath: "./server", path: "/server" },
        ]);
    });

    test("parseConfigFile preserves raw config", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({
                compileOnSave: true,
                customSetting: { enabled: true },
                files: ["/src/index.ts"],
            }),
        });

        const config = await api.parseConfigFile("/tsconfig.json");
        assert.equal(config.compileOnSave, true);
        assert.deepEqual(config.raw, {
            compileOnSave: true,
            customSetting: { enabled: true },
            files: ["/src/index.ts"],
        });
    });

    test("parseConfigFile includes compileOnSave", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compileOnSave: true }),
        });

        const config = await api.parseConfigFile("/tsconfig.json");
        assert.equal(config.compileOnSave, true);
    });

    test("parseConfigFile includes typeAcquisition", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ typeAcquisition: { enable: true, include: ["jquery"] } }),
        });

        const config = await api.parseConfigFile("/tsconfig.json");
        assert.equal(config.typeAcquisition?.enable, true);
        assert.deepEqual(config.typeAcquisition?.include, ["jquery"]);
    });

    test("parseConfigFile includes inherited plugins", async () => {
        await using api = spawnAPI({
            "/tsconfig.base.json": JSON.stringify({ compilerOptions: { plugins: [{ name: "typescript-plugin" }] } }),
            "/tsconfig.json": JSON.stringify({ extends: "./tsconfig.base.json" }),
        });

        const config = await api.parseConfigFile("/tsconfig.json");
        assert.deepEqual(config.options.plugins, [{ name: "typescript-plugin" }]);
    });
});

// @sync-skip-block-start
describe("API - automatic batching", { concurrency }, () => {
    test("shares concurrent Program source file requests and retries failures", async context => {
        const file = "/src/main.ts";
        const text = "export const value = 1;";
        await using api = spawnAPI({ [file]: text });
        await using program = await api.createProgram([file], { noLib: true });
        // @ts-ignore -- Internal client requests are exercised by source tests.
        const client = api.client;
        const request = context.mock.method(client, "apiRequestBinary");
        const error = new Error("Source file request failed");
        request.mock.mockImplementationOnce(() => Promise.reject(error));

        await Promise.all([
            assert.rejects(program.getSourceFile(file), error),
            assert.rejects(program.getSourceFile("/src/./main.ts"), error),
        ]);
        assert.equal(request.mock.callCount(), 1);

        const [sourceFile, repeated] = await Promise.all([
            program.getSourceFile(file),
            program.getSourceFile("/src/./main.ts"),
        ]);
        assert.equal(request.mock.callCount(), 2);
        assert.equal(sourceFile?.text, text);
        assert.strictEqual(repeated, sourceFile);
        assert.strictEqual(await program.getSourceFile(file), sourceFile);
        assert.equal(request.mock.callCount(), 2);
    });

    test("fetches Program statistics for every request", async context => {
        await using api = spawnAPI({ "/src/main.ts": "export const value = 1;" });
        await using program = await api.createProgram(["/src/main.ts"], { noLib: true });
        await using empty = await api.createProgram([], { noLib: true });
        // @ts-ignore -- Internal client requests are exercised by source tests.
        const client = api.client;
        const request = context.mock.method(client, "apiRequest");

        const [statistics, repeated, emptyStatistics] = await Promise.all([
            program.getStatistics(),
            program.getStatistics(),
            empty.getStatistics(),
        ]);
        assert.equal(request.mock.callCount(), 3);
        assert.deepEqual(repeated, statistics);
        assert.ok(statistics.identifierCount > 0);
        assert.ok(statistics.nodeCount > statistics.identifierCount);
        assert.ok(statistics.symbolCount > 0);
        assert.ok(statistics.typeCount > 0);
        assert.equal(statistics.instantiationCount, 0);
        assert.deepEqual(statistics.relationCacheSizes, { assignable: 0, identity: 0, subtype: 0, strictSubtype: 0 });
        assert.equal(emptyStatistics.nodeCount, 0);

        assert.deepEqual(await program.getStatistics(), statistics);
        assert.equal(request.mock.callCount(), 4);
    });

    test("retries Program statistics requests after failure", async context => {
        await using api = spawnAPI({ "/src/main.ts": "export const value = 1;" });
        await using program = await api.createProgram(["/src/main.ts"], { noLib: true });
        // @ts-ignore -- Internal client requests are exercised by source tests.
        const client = api.client;
        const request = context.mock.method(client, "apiRequest");
        const error = new Error("Statistics request failed");
        request.mock.mockImplementationOnce(() => Promise.reject(error));

        await assert.rejects(program.getStatistics(), error);
        assert.equal(request.mock.callCount(), 1);
        assert.ok((await program.getStatistics()).nodeCount > 0);
        assert.equal(request.mock.callCount(), 2);
    });

    test("initializes only once for concurrent first requests", async () => {
        await using api = spawnAPI();
        const client = (api as unknown as {
            client: { apiRequest(method: string, params: unknown): Promise<unknown>; };
        }).client;
        const apiRequest = client.apiRequest.bind(client);
        let initializeCalls = 0;
        client.apiRequest = (method, params) => {
            if (method === "initialize") initializeCalls++;
            return apiRequest(method, params);
        };

        await Promise.all([
            api.parseCommandLine(["--strict"]),
            api.readConfigFile("/tsconfig.json"),
        ]);
        assert.equal(initializeCalls, 1);
    });

    test("batches multiple concurrent requests into one automatically", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: createVirtualFileSystem(defaultFiles),
            collectTiming: true,
        });

        await api.parseCommandLine([]); // initialize API
        await api.resetTimingInfo();
        let { totals: { requestCount } } = await api.getTimingInfo();
        assert.equal(requestCount, 0);
        const [parseCommandLine, readConfigFile] = await Promise.all([
            api.parseCommandLine(["--strict"]),
            api.readConfigFile("/tsconfig.json"),
        ]);
        ({ totals: { requestCount } } = await api.getTimingInfo());
        assert.equal(requestCount, 1);

        assert.equal(parseCommandLine.options.strict, true);
        assert.deepStrictEqual(readConfigFile.config, {});
    });
});

describe("API - batchContext", { concurrency }, () => {
    test("transparently paginates batch responses", async () => {
        const api = spawnAPI({ ...defaultFiles }, { maxResponseBytesPerPage: 1 });
        try {
            const requests = await (async () => {
                using _ = api.batchContext();
                return [
                    api.parseCommandLine(["--strict"]),
                    api.readConfigFile("/tsconfig.json"),
                    api.parseCommandLine(["--noImplicitAny"]),
                ] as const;
            })();

            const [strict, config, noImplicitAny] = await Promise.all(requests);
            assert.equal(strict.options.strict, true);
            assert.deepEqual(config.config, {});
            assert.equal(noImplicitAny.options.noImplicitAny, true);
        }
        finally {
            await api.close();
        }
    });

    test("holds requests until disposal", async () => {
        await using api = spawnAPI();

        await api.parseCommandLine([]);

        const requests = await (async () => {
            using _ = api.batchContext();
            const requests = [
                api.parseCommandLine(["--strict"]),
                api.readConfigFile("/tsconfig.json"),
            ] as const;
            let settled = false;
            void Promise.all(requests).then(() => {
                settled = true;
            });

            await new Promise<void>(resolve => setImmediate(resolve));
            assert.equal(settled, false, "requests should remain pending inside the batch context");
            return requests;
        })();

        const [commandLine, config] = await Promise.all(requests);
        assert.equal(commandLine.options.strict, true);
        assert.deepEqual(config.config, {});
    });

    test("settles an item error without dropping a sibling result", async () => {
        const src = `export const value: string = "";`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("value:"));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);

        const requests = await (async () => {
            using _ = api.batchContext();
            return [
                project.checker.getTypeArguments(type as unknown as TypeReference),
                project.checker.getStringType(),
            ] as const;
        })();

        await assert.rejects(requests[0], /panic:/);
        assert.ok((await requests[1]).flags & TypeFlags.String);
    });
});
// @sync-skip-block-end

describe("BuildOrchestrator", () => {
    const files = {
        "/a/tsconfig.json": JSON.stringify({
            compilerOptions: { composite: true, outDir: "dist", rootDir: "src" },
            files: ["src/index.ts"],
        }),
        "/a/src/index.ts": `export const a = 1;`,
        "/b/tsconfig.json": JSON.stringify({
            compilerOptions: { composite: true, outDir: "dist", rootDir: "src" },
            files: ["src/index.ts"],
        }),
        "/b/src/index.ts": `export const b = 2;`,
        "/c/tsconfig.json": JSON.stringify({
            compilerOptions: { composite: true, outDir: "dist", rootDir: "src" },
            files: ["src/index.ts"],
            references: [{ path: "../a" }, { path: "../b" }],
        }),
        "/c/src/index.ts": `export const c = 3;`,
    };

    test("dispose is idempotent", async () => {
        const { api: disposableApi } = spawnAPIWithFS({ ...files });
        await using api = disposableApi;
        const options = await api.parseCommandLine([]);
        // @ts-ignore -- Internal API exercised by source tests.
        await using orchestrator = await api.createBuildOrchestrator(
            ["/a/tsconfig.json"],
            { cwd: "/", ...options },
        );

        const firstDispose = orchestrator.dispose();
        const secondDispose = orchestrator.dispose();
        assert.strictEqual(firstDispose, secondDispose);
        await firstDispose; // @sync: orchestrator.dispose();
        // Second dispose should not throw
        await orchestrator.dispose();
        await assert.rejects(orchestrator.build(), /Build orchestrator is disposed/); // @sync: assert.throws(() => orchestrator.build(), /Build orchestrator is disposed/);
    });

    test("api.close disposes all build orchestrators", async () => {
        const { api } = spawnAPIWithFS({ ...files });
        const options = await api.parseCommandLine([]);
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator1 = await api.createBuildOrchestrator(
            ["/a/tsconfig.json"],
            { cwd: "/", ...options },
        );
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator2 = await api.createBuildOrchestrator(
            ["/b/tsconfig.json"],
            { cwd: "/", ...options },
        );
        assert.ok(!orchestrator1.isDisposed());
        assert.ok(!orchestrator2.isDisposed());
        await api.close();
        assert.ok(orchestrator1.isDisposed());
        assert.ok(orchestrator2.isDisposed());
        await orchestrator1.dispose();
        await orchestrator2.dispose();
    });

    test("builds the configured root projects", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableApi;
        const defaultOptions = {
            cwd: "/",
            dry: false,
            force: false,
            verbose: true,
            stopBuildOnErrors: false,
            overrideCompilerOptions: {
                incremental: true,
                assumeChangesOnlyAffectDirectDependencies: true,
                declaration: false,
                declarationMap: true,
                emitDeclarationOnly: false,
                sourceMap: false,
                inlineSourceMap: false,
                traceResolution: false,
            },
        };
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/a/tsconfig.json", "/b/tsconfig.json"],
            defaultOptions,
        );

        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 1/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);
    });

    test("returns diagnostics in build response information", async () => {
        const source = `export const value: string = 1;`;
        const { api: disposableApi } = spawnAPIWithFS({
            "/a/tsconfig.json": JSON.stringify({
                compilerOptions: { composite: true, noEmitOnError: true, outDir: "dist", rootDir: "src" },
                files: ["src/index.ts"],
            }),
            "/a/src/index.ts": source,
        });
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/a/tsconfig.json"],
            { cwd: "/" },
        );

        const response = await orchestrator.build();
        assert.equal(response.status, 1);
        assert.equal(response.statistics.Projects, 1);
        assert.equal(response.statistics.ProjectsBuilt, 1);
        assert.deepEqual(response.diagnostics, [{
            fileName: "/a/src/index.ts",
            pos: source.indexOf("value"),
            end: source.indexOf("value") + "value".length,
            startPosition: { line: 0, character: source.indexOf("value") },
            endPosition: { line: 0, character: source.indexOf("value") + "value".length },
            sourceLines: [{ line: 0, text: source }],
            code: 2322,
            category: 1,
            text: "Type 'number' is not assignable to type 'string'.",
        }]);
    });

    test("runs content mappers when the API allows external code", {
        skip: process.env.TS_API_TEST_WASM ? "WASM cannot spawn external content mapper processes" : false,
    }, async t => {
        const directory = mkdtempSync(join(tmpdir(), "ts-build-content-mapper-"));
        t.after(() => rmSync(directory, { recursive: true, force: true }));
        const mapperDirectory = join(directory, "node_modules", "mapper");
        mkdirSync(mapperDirectory, { recursive: true });
        const mapperScript = `
            import { createMessageConnection } from ${JSON.stringify(new URL("../../vendor/vscode-jsonrpc/lib/node/main.js", import.meta.url).href)};
            const connection = createMessageConnection(process.stdin, process.stdout);
            connection.onRequest("initialize", () => ({ positionEncoding: "utf-8", diagnosticSource: "mapper" }));
            connection.onRequest("openProject", () => ({}));
            connection.onRequest("closeProject", () => null);
            connection.onRequest("transform", ({ content }) => ({
                text: "export {};",
                extension: ".ts",
                supplemental: [{ text: content, extension: ".ts" }],
            }));
            connection.listen();
        `;
        writeFileSync(
            join(mapperDirectory, "package.json"),
            JSON.stringify({
                name: "mapper",
                version: "1.0.0",
                typescript: { contentMapper: { exec: [process.execPath, "--input-type=module", "--eval", mapperScript] } },
            }),
        );
        writeFileSync(
            join(directory, "tsconfig.json"),
            JSON.stringify({
                compilerOptions: { noEmit: true, incremental: true },
                files: ["app.box", "main.ts"],
                contentMappers: [{ package: "mapper", extensions: [".box"] }],
            }),
        );
        writeFileSync(join(directory, "app.box"), "declare const supplementalValue: number;");
        writeFileSync(join(directory, "main.ts"), "const value: string = supplementalValue;");
        await using api = new API({ cwd: directory, runExternalCode: true });
        const expected = [[2322, "Type 'number' is not assignable to type 'string'."]];
        for (let i = 0; i < 2; i++) {
            // @ts-ignore -- Internal API exercised by source tests.
            await using orchestrator = await api.createBuildOrchestrator(["tsconfig.json"], {});
            const response = await orchestrator.build();
            assert.deepEqual(response.diagnostics?.map((diagnostic: { code: number; text: string; }) => [diagnostic.code, diagnostic.text]), expected);
            assert.ok(existsSync(join(directory, "tsconfig.tsbuildinfo")));
        }
    });

    test("returns build response information after clean", async () => {
        const { api: disposableApi } = spawnAPIWithFS({ ...files });
        await using api = disposableApi;
        const options = await api.parseCommandLine([]);
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/c/tsconfig.json"],
            { cwd: "/", ...options },
        );

        assert.equal((await orchestrator.build()).status, 0);

        const cleanResp1 = await orchestrator.clean("/a/tsconfig.json");
        assert.equal(cleanResp1.status, 0);
        assert.deepEqual(cleanResp1.diagnostics, /*expected*/ undefined);
        cleanResp1.filesDeleted!.sort();
        assert.deepEqual(cleanResp1.filesDeleted, [
            "/a/dist/index.d.ts",
            "/a/dist/index.js",
            "/a/tsconfig.tsbuildinfo",
        ]);
        assert.equal(cleanResp1.statistics.Projects, 1);
        assert.equal(cleanResp1.statistics.ProjectsBuilt, 0);
        const buildResp1 = await orchestrator.build("/a/tsconfig.json");
        assert.equal(buildResp1.status, 0);
        assert.deepEqual(buildResp1.diagnostics, /*expected*/ undefined);
        assert.equal(buildResp1.statistics.Projects, 1);
        assert.equal(buildResp1.statistics.ProjectsBuilt, 1);

        const cleanRefResp = await orchestrator.cleanReferences("/c/tsconfig.json");
        assert.equal(cleanRefResp.status, 0);
        assert.deepEqual(cleanRefResp.diagnostics, /*expected*/ undefined);
        cleanRefResp.filesDeleted!.sort();
        assert.deepEqual(cleanRefResp.filesDeleted, [
            "/a/dist/index.d.ts",
            "/a/dist/index.js",
            "/a/tsconfig.tsbuildinfo",
            "/b/dist/index.d.ts",
            "/b/dist/index.js",
            "/b/tsconfig.tsbuildinfo",
        ]);
        assert.equal(cleanRefResp.statistics.Projects, 2);
        assert.equal(cleanRefResp.statistics.ProjectsBuilt, 0);
        const buildRefsResp = await orchestrator.buildReferences("/c/tsconfig.json");
        assert.equal(buildRefsResp.status, 0);
        assert.deepEqual(buildRefsResp.diagnostics, /*expected*/ undefined);

        const cleanResp2 = await orchestrator.clean();
        assert.equal(cleanResp2.status, 0);
        assert.deepEqual(cleanResp2.diagnostics, /*expected*/ undefined);
        cleanResp2.filesDeleted!.sort();
        assert.deepEqual(cleanResp2.filesDeleted, [
            "/a/dist/index.d.ts",
            "/a/dist/index.js",
            "/a/tsconfig.tsbuildinfo",
            "/b/dist/index.d.ts",
            "/b/dist/index.js",
            "/b/tsconfig.tsbuildinfo",
            "/c/dist/index.d.ts",
            "/c/dist/index.js",
            "/c/tsconfig.tsbuildinfo",
        ]);
        assert.equal(cleanResp2.statistics.Projects, 3);
        assert.equal(cleanResp2.statistics.ProjectsBuilt, 0);
        const buildResp2 = await orchestrator.build();
        assert.equal(buildResp2.status, 0);
        assert.deepEqual(buildResp2.diagnostics, /*expected*/ undefined);
        assert.equal(buildResp2.statistics.Projects, 3);
        assert.equal(buildResp2.statistics.ProjectsBuilt, 3);
    });

    test("returns deleted files from a clean response", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({
            ...files,
            "/a/dist/index.d.ts": `export declare const a = 1;`,
            "/a/dist/index.js": `export const a = 1;`,
        });
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/a/tsconfig.json"],
            { cwd: "/" },
        );

        const response = await orchestrator.clean();
        assert.equal(response.status, 0);
        assert.deepEqual(response.diagnostics, /*expected*/ undefined);
        response.filesDeleted!.sort();
        assert.deepEqual(response.filesDeleted, [
            "/a/dist/index.d.ts",
            "/a/dist/index.js",
        ]);
        assert.equal(response.statistics.Projects, 1);
        assert.equal(response.statistics.ProjectsBuilt, 0);
        assert.equal(fs.readFile(toRootedFilePath("/a/dist/index.d.ts", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("rebuilds projects after multiple file system changes", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/a/tsconfig.json", "/b/tsconfig.json"],
            { cwd: "/" },
        );

        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 1/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);

        fs.writeFile(toRootedFilePath("/a/src/index.ts", /*currentDirectory*/ undefined), `export const a = 10;`);
        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 10/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);

        fs.writeFile(toRootedFilePath("/b/src/index.ts", /*currentDirectory*/ undefined), `export const b = 20;`);
        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 10/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 20/);

        fs.writeFile(toRootedFilePath("/a/src/index.ts", /*currentDirectory*/ undefined), `export const a = 100;`);
        fs.writeFile(toRootedFilePath("/b/src/index.ts", /*currentDirectory*/ undefined), `export const b = 200;`);
        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 100/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 200/);
    });

    test("clean removes build outputs", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/c/tsconfig.json"],
            { cwd: "/" },
        );

        assert.equal((await orchestrator.build()).status, 0);
        assert.ok(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)));
        assert.ok(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)));
        assert.ok(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)));
        assert.equal((await orchestrator.clean()).status, 0);
        assert.equal(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("builds and cleans selected projects after file system changes", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/c/tsconfig.json"],
            { cwd: "/" },
        );

        assert.equal((await orchestrator.build("/a/tsconfig.json")).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 1/);
        assert.equal(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);

        fs.writeFile(toRootedFilePath("/a/src/index.ts", /*currentDirectory*/ undefined), `export const a = 10;`);
        assert.equal((await orchestrator.build("/b/tsconfig.json")).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 1/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);
        assert.equal(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);

        fs.writeFile(toRootedFilePath("/b/src/index.ts", /*currentDirectory*/ undefined), `export const b = 20;`);
        assert.equal((await orchestrator.clean("/a/tsconfig.json")).status, 0);
        assert.equal(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);
        assert.equal(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);

        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 10/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);
        assert.match(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), /export const c = 3/);

        assert.equal((await orchestrator.clean("/b/tsconfig.json")).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 10/);
        assert.equal(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.match(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), /export const c = 3/);

        fs.writeFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined), `export const b = 2`);
        assert.equal((await orchestrator.clean("/b/tsconfig.json")).status, 0);
        assert.equal(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("builds only references of a selected project", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({
            ...files,
        });
        await using api = disposableApi;
        await api.parseCommandLine([]);
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/c/tsconfig.json"],
            { cwd: "/" },
        );

        assert.equal((await orchestrator.buildReferences("/c/tsconfig.json")).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), /export const a = 1/);
        assert.match(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), /export const b = 2/);
        assert.equal(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("cleans only references of a selected project", async () => {
        const { api: disposableApi, fs } = spawnAPIWithFS({
            ...files,
        });
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/c/tsconfig.json"],
            { cwd: "/" },
        );

        assert.equal((await orchestrator.build()).status, 0);
        assert.ok(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)));
        assert.ok(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)));
        assert.ok(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)));

        assert.equal((await orchestrator.cleanReferences("/c/tsconfig.json")).status, 0);
        assert.equal(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.ok(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)));

        assert.equal((await orchestrator.build()).status, 0);
        assert.ok(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)));
        assert.ok(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)));
        assert.equal((await orchestrator.cleanReferences()).status, 0);
        assert.equal(fs.readFile(toRootedFilePath("/a/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/b/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.ok(fs.readFile(toRootedFilePath("/c/dist/index.js", /*currentDirectory*/ undefined)));
    });

    test("handles invalidated projects and cleans the last built configuration", async () => {
        const writes: string[] = [];
        const { api: disposableApi, fs } = spawnAPIWithFS(
            {
                ...files,
                "/c/src/index.ts": `import { a } from "../../a/src/index"; export const c = a;`,
                "/d/tsconfig.json": JSON.stringify({
                    compilerOptions: { composite: true, outDir: "dist", rootDir: "src" },
                    files: ["src/index.ts"],
                }),
                "/d/src/index.ts": `export const d = 4;`,
            },
            path => writes.push(path),
        );
        await using api = disposableApi;
        // @ts-ignore -- Internal API exercised by source tests.
        const orchestrator = await api.createBuildOrchestrator(
            ["/c/tsconfig.json", "/d/tsconfig.json"],
            { cwd: "/" },
        );

        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/d/dist/index.js", /*currentDirectory*/ undefined)), /export const d = 4/);

        fs.writeFile(
            toRootedFilePath("/d/tsconfig.json", /*currentDirectory*/ undefined),
            JSON.stringify({
                compilerOptions: { composite: true, outDir: "lib", rootDir: "src" },
                files: ["src/index.ts"],
            }),
        );
        fs.writeFile(toRootedFilePath("/d/lib/index.js", /*currentDirectory*/ undefined), `export const d = 40;`);

        assert.equal((await orchestrator.clean("/d/tsconfig.json")).status, 0);
        assert.equal(fs.readFile(toRootedFilePath("/d/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.ok(fs.readFile(toRootedFilePath("/d/lib/index.js", /*currentDirectory*/ undefined)));

        assert.equal((await orchestrator.build()).status, 0);
        assert.match(fs.readFile(toRootedFilePath("/d/lib/index.js", /*currentDirectory*/ undefined)), /export const d = 4/);
        assert.equal(fs.readFile(toRootedFilePath("/d/dist/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });
});

describe("Checker - getImmediateAliasedSymbol", { concurrency }, () => {
    for (const declaration of [`import * as X from "./mod";`, `export * as X from "./mod";`]) {
        for (const moduleContent of [`export default class User {}`, `export class User {}`]) {
            test(`preserves module symbol identity for ${declaration} with ${moduleContent}`, async () => {
                await using api = spawnAPI({
                    "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
                    "/src/mod.ts": moduleContent,
                    "/src/main.ts": declaration,
                });

                const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
                const checker = snapshot.getConfiguredProject("/tsconfig.json")!.checker;
                const moduleSymbol = await checker.getSymbolOfSourceFile("/src/mod.ts");
                assert.ok(moduleSymbol);
                const aliasSymbol = await checker.getSymbolAtPosition("/src/main.ts", declaration.indexOf("X"));
                assert.ok(aliasSymbol);
                assert.equal(await checker.getImmediateAliasedSymbol(aliasSymbol) === moduleSymbol, true);
                assert.equal(await checker.getImmediateAliasedSymbol(aliasSymbol) === moduleSymbol, true);
            });
        }
    }

    test("preserves the export assignment alias of a namespace import", async () => {
        const declaration = `import * as X from "./mod";`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/user.ts": `export class User {}`,
            "/src/mod.ts": `import { User } from "./user"; export = User;`,
            "/src/main.ts": declaration,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const checker = snapshot.getConfiguredProject("/tsconfig.json")!.checker;
        const moduleSymbol = await checker.getSymbolOfSourceFile("/src/mod.ts");
        assert.ok(moduleSymbol);
        const exportAssignment = (await moduleSymbol.getExports()).get(InternalSymbolName.ExportEquals);
        assert.ok(exportAssignment);
        const aliasSymbol = await checker.getSymbolAtPosition("/src/main.ts", declaration.indexOf("X"));
        assert.ok(aliasSymbol);
        assert.equal(await checker.getImmediateAliasedSymbol(aliasSymbol) === exportAssignment, true);
        const resolved = await checker.getAliasedSymbol(aliasSymbol);
        assert.ok(resolved);
        assert.equal(resolved.name, "User");
        assert.ok(resolved.flags & SymbolFlags.Class);
    });

    test("resolves one level of alias indirection", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/foo.ts": `export const foo = 42;`,
            "/src/main.ts": `import { foo } from "./foo";\nexport const usage = foo;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = `import { foo } from "./foo";`.indexOf("foo }");
        const aliasSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(aliasSymbol);
        const aliased = await project.checker.getImmediateAliasedSymbol(aliasSymbol);
        assert.ok(aliased, "Should resolve the immediate aliased symbol");
        assert.equal(aliased.name, "foo");
    });
});

describe("Checker - getTargetSymbol", { concurrency }, () => {
    test("gets the target symbol of instantiated symbol", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
class Base<T> {
    private value!: T;
}
class Alpha extends Base<string> {}
class Bravo extends Base<string> {}

declare function test<T>(): void;
test<Alpha>();
test<Bravo>();
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const nodes: Node[] = [];
        sourceFile.forEachChild(node => {
            if (isExpressionStatement(node) && isCallExpression(node.expression) && node.expression.typeArguments) {
                nodes.push(node.expression.typeArguments[0]);
            }
        });
        const aType = await project.checker.getTypeAtLocation(nodes[0]);
        const bType = await project.checker.getTypeAtLocation(nodes[1]);
        const aProperty = (await project.checker.getPropertiesOfType(aType))[0];
        const bProperty = (await project.checker.getPropertiesOfType(bType))[0];
        assert.ok(aProperty);
        assert.ok(bProperty);
        assert.equal(aProperty === bProperty, false);
        assert.equal(await project.checker.getTargetSymbol(aProperty) === await project.checker.getTargetSymbol(bProperty), true);
    });
});

describe("Snapshot", { concurrency }, () => {
    test("createSnapshot returns snapshot with projects", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        assert.ok(snapshot);
        assert.ok(snapshot.id);
        assert.ok(snapshot.getProjects().length > 0);
        assert.ok(snapshot.getConfiguredProject("/tsconfig.json"));
    });

    test("project exposes parsedCommandLine", async () => {
        await using api = spawnAPI({
            ...defaultFiles,
            "/tsconfig.json": JSON.stringify({ compileOnSave: true }),
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        assert.deepEqual([...project.parsedCommandLine.fileNames].sort(), ["/src/foo.ts", "/src/index.ts"]);
        assert.deepEqual(project.parsedCommandLine.options, { configFilePath: "/tsconfig.json" });
        assert.equal(project.parsedCommandLine.compileOnSave, true);
    });

    test("getSymbolAtPosition", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/index.ts", 9);
        assert.ok(symbol);
        assert.equal(symbol.name, "foo");
        assert.ok(symbol.flags & SymbolFlags.Alias);
    });

    test("getSymbolAtLocation", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const node = cast(
            cast(sourceFile.statements[0], isImportDeclaration).importClause?.namedBindings,
            isNamedImports,
        ).elements[0].name;
        assert.ok(node);
        const symbol = await project.checker.getSymbolAtLocation(node);
        assert.ok(symbol);
        assert.equal(symbol.name, "foo");
        assert.ok(symbol.flags & SymbolFlags.Alias);
    });

    test("getSymbolOfSourceFile", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const moduleSymbol = await project.checker.getSymbolOfSourceFile("/src/foo.ts");
        assert.ok(moduleSymbol);
        const exports = await moduleSymbol.getExports();
        assert.ok(exports.has(escapeLeadingUnderscores("foo")));
    });

    test("getSymbolOfSourceFile returns undefined for a non-module file", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/script.ts": `const x = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolOfSourceFile("/src/script.ts");
        assert.equal(symbol, undefined);
    });

    test("getSymbolOfSourceFile batched", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbols = await project.checker.getSymbolOfSourceFile(["/src/index.ts", "/src/foo.ts"]);
        assert.equal(symbols.length, 2);
        assert.ok(symbols[0]);
        assert.ok(symbols[1]);
        assert.strictEqual(symbols[1], await project.checker.getSymbolOfSourceFile("/src/foo.ts"));
    });

    test("getTypeOfSymbol", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/index.ts", 9);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.NumberLiteral);
    });

    test("getNonMissingTypeOfSymbol", async () => {
        await using api = spawnAPI({
            "/tsconfig-one.json": JSON.stringify({
                compilerOptions: {
                    exactOptionalPropertyTypes: true,
                    strict: true,
                },
            }),
            "/tsconfig-two.json": JSON.stringify({
                compilerOptions: {
                    exactOptionalPropertyTypes: false,
                    strict: true,
                },
            }),
            "/src/index.ts": "const x: Partial<{ a: string }> = {};",
        });

        // when `"exactOptionalPropertyTypes": true`
        const snapshot1 = await api.createSnapshot({ openProjects: ["/tsconfig-one.json"] });
        const project1 = snapshot1.getConfiguredProject("/tsconfig-one.json")!;
        const type1 = await project1.checker.getTypeAtPosition("/src/index.ts", 7);
        assert.ok(type1);
        const symbol1 = await project1.checker.getPropertyOfType(type1, "a");
        assert.ok(symbol1);
        const propertyType1 = await project1.checker.getTypeOfSymbol(symbol1);
        assert.ok(propertyType1);
        // getTypeOfSymbol returns 'string | undefined'
        assert.ok(propertyType1.isUnionType());
        const propertyType2 = await project1.checker.getNonMissingTypeOfSymbol(symbol1);
        assert.ok(propertyType2);
        // getNonMissingTypeOfSymbol returns 'string'
        assert.ok(!propertyType2.isUnionType());
        assert.ok(propertyType2.flags & TypeFlags.String);

        // when `"exactOptionalPropertyTypes": false`
        const snapshot2 = await api.createSnapshot({ openProjects: ["/tsconfig-two.json"] });
        const project2 = snapshot2.getConfiguredProject("/tsconfig-two.json")!;
        const type2 = await project2.checker.getTypeAtPosition("/src/index.ts", 7);
        assert.ok(type2);
        const symbol2 = await project2.checker.getPropertyOfType(type2, "a");
        assert.ok(symbol2);
        const propertyType3 = await project2.checker.getTypeOfSymbol(symbol2);
        assert.ok(propertyType3);
        // getTypeOfSymbol returns 'string | undefined'
        assert.ok(propertyType3.isUnionType());
        const propertyType4 = await project2.checker.getNonMissingTypeOfSymbol(symbol2);
        assert.ok(propertyType4);
        // getNonMissingTypeOfSymbol returns 'string | undefined'
        assert.ok(propertyType4.isUnionType());
    });
});

describe("LanguageService - imports", { concurrency }, () => {
    test("getImportEditsForSymbols adds a named import", async () => {
        const source = `const value = foo;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
            "/src/foo.ts": `export const foo = 1;\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/foo.ts", "export const ".length);
        assert.ok(symbol);

        const edits = await project.languageService.getImportEditsForSymbols("/src/index.ts", [await symbol.getExportSymbol()]);

        assert.equal(applyTextEdits(source, edits), `import { foo } from "./foo";\n\nconst value = foo;\n`);
    });

    test("getImportAdderEdits coalesces multiple importSymbol actions", async () => {
        const source = `const value = foo + bar;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
            "/src/foo.ts": `export const foo = 1;\nexport const bar = 2;\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const foo = await project.checker.getSymbolAtPosition("/src/foo.ts", "export const ".length);
        const bar = await project.checker.getSymbolAtPosition("/src/foo.ts", "export const foo = 1;\nexport const ".length);
        assert.ok(foo);
        assert.ok(bar);

        const edits = await project.languageService.getImportAdderEdits("/src/index.ts", [
            { kind: "importSymbol", symbol: await foo.getExportSymbol() },
            { kind: "importSymbol", symbol: await bar.getExportSymbol() },
        ]);

        assert.equal(applyTextEdits(source, edits), `import { bar, foo } from "./foo";\n\nconst value = foo + bar;\n`);
    });

    test("getImportAdderEdits roots relative files at the project directory", async () => {
        const source = `const value = foo;\n`;
        const api = spawnAPI({
            "/outside/tsconfig.json": "{}",
            "/outside/src/index.ts": source,
            "/outside/src/foo.ts": `export const foo = 1;\n`,
        });
        try {
            const snapshot = await api.createSnapshot({ openProjects: ["/outside/tsconfig.json"] });
            const project = snapshot.getConfiguredProject("/outside/tsconfig.json")!;
            const foo = await project.checker.getSymbolAtPosition("/outside/src/foo.ts", "export const ".length);
            assert.ok(foo);

            const edits = await project.languageService.getImportAdderEdits("src/index.ts", [
                { kind: "importSymbol", symbol: await foo.getExportSymbol() },
            ]);

            assert.equal(applyTextEdits(source, edits), `import { foo } from "./foo";\n\nconst value = foo;\n`);
        }
        finally {
            await api.close();
        }
    });

    test("getImportAdderEdits adds to an existing import", async () => {
        const source = `import { foo } from "./foo";\nconst value = foo + bar;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
            "/src/foo.ts": `export const foo = 1;\nexport const bar = 2;\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const bar = await project.checker.getSymbolAtPosition("/src/foo.ts", "export const foo = 1;\nexport const ".length);
        assert.ok(bar);

        const edits = await project.languageService.getImportAdderEdits("/src/index.ts", [
            { kind: "importSymbol", symbol: await bar.getExportSymbol() },
        ]);

        assert.equal(applyTextEdits(source, edits), `import { bar, foo } from "./foo";\nconst value = foo + bar;\n`);
    });

    test("getImportAdderEdits returns no edits for non-exported symbols", async () => {
        const source = `const value = local;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
            "/src/foo.ts": `const local = 1;\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/foo.ts", "const ".length);
        assert.ok(symbol);

        const edits = await project.languageService.getImportAdderEdits("/src/index.ts", [
            { kind: "importSymbol", symbol },
        ]);

        assert.deepEqual(edits, []);
    });

    test("getImportAdderEdits rejects invalid actions", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/foo.ts", 13);
        assert.ok(symbol);

        await assert.rejects( // @sync: assert.throws(
            () => project.languageService.getImportAdderEdits("/src/index.ts", [{ kind: "unknown", symbol: symbol.id } as unknown as ImportAdderAction]),
            /Debug Failure\. Illegal value: "unknown"/,
        );
        await assert.rejects( // @sync: assert.throws(
            () =>
                project.languageService.getImportAdderEdits("/src/index.ts", [{
                    kind: "importSymbol",
                    // @ts-ignore -- Internal symbol identity is exercised by source tests.
                    symbol: { ...symbol, reference: { ...symbol.reference, id: 999_999_999 } },
                } as unknown as ImportAdderAction]),
            /symbol handle \d+ not found/,
        );
    });
});

describe("LanguageService - getCompletionsAtPosition", { concurrency }, () => {
    test("returns member completions after a dot", async () => {
        const src = `\nconst obj = { name: "hello", age: 42 };\nobj.\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        // Position right after "obj." — member completion trigger
        const pos = src.indexOf("obj.") + "obj.".length;
        const completions = await project.languageService.getCompletionsAtPosition("/src/main.ts", pos, { triggerCharacter: "." });
        assert.ok(completions, "Expected completions to be returned");
        assert.ok(completions.entries.length > 0, "Expected at least one completion entry");
        assert.ok(completions.entries.some(e => e.name === "name"), "Expected 'name' property in completions");
        assert.ok(completions.entries.some(e => e.name === "age"), "Expected 'age' property in completions");
        assert.ok(completions.entries.every(e => e.symbol === undefined), "Expected no symbol information");
    });

    test("completion entries include sortText", async () => {
        const src = `\nconst obj = { value: 1 };\nobj.\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("obj.") + "obj.".length;
        const completions = await project.languageService.getCompletionsAtPosition("/src/main.ts", pos, { triggerCharacter: "." });
        assert.ok(completions);
        assert.ok(completions.entries.length > 0);
        assert.ok(completions.entries.some(e => e.sortText !== undefined), "Expected sortText on all entries");
    });

    test("returns undefined for a non-existent file", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": `export {};`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const completions = await project.languageService.getCompletionsAtPosition("/src/does-not-exist.ts", 0);
        assert.equal(completions, undefined, "Expected undefined for non-existent file");
    });

    test("includeSymbol: true populates symbol on property completions", async () => {
        const src = `\nconst obj = { name: "hello", age: 42 };\nobj.\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("obj.") + "obj.".length;
        const completions = await project.languageService.getCompletionsAtPosition("/src/main.ts", pos, { triggerCharacter: ".", includeSymbol: true });
        assert.ok(completions, "Expected completions");
        const nameEntry = completions.entries.find(e => e.name === "name");
        assert.ok(nameEntry, "Expected 'name' entry");
        assert.ok(nameEntry.symbol, "Expected symbol to be set on 'name' entry when includeSymbol: true");
        assert.equal(nameEntry.symbol.name, "name", "Symbol name should match completion name");
    });

    test("auto-import completions with symbols require a prepared snapshot", async () => {
        const src = "someV";
        await using api = spawnAPI({
            "/tsconfig.json": `{ "compilerOptions": { "module": "esnext", "target": "esnext" }, "include": ["src"] }`,
            "/src/export.ts": "export const someValue = 1;",
            "/src/main.ts": src,
        });

        const unprepared = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            userPreferences: { includeCompletionsForModuleExports: true } satisfies UserPreferences,
        });
        const unpreparedProject = unprepared.getConfiguredProject("/tsconfig.json")!;
        // @sync-skip-block-start
        await assert.rejects(
            unpreparedProject.languageService.getCompletionsAtPosition("/src/main.ts", src.length, { includeSymbol: true }),
            /snapshot is not prepared for auto-imports/,
        );
        // @sync-skip-block-end
        // @sync-only-start
        // assert.throws(() => unpreparedProject.languageService.getCompletionsAtPosition("/src/main.ts", src.length, { includeSymbol: true }), /snapshot is not prepared for auto-imports/);
        // @sync-only-end

        const prepared = await unprepared.update({ prepareAutoImports: "/src/main.ts" });
        const preparedProject = prepared.getConfiguredProject("/tsconfig.json")!;
        const completions = await preparedProject.languageService.getCompletionsAtPosition("/src/main.ts", src.length, { includeSymbol: true });
        assert.ok(completions?.entries.some(entry => entry.name === "someValue"));
    });

    test("snapshot preferences disable auto-import completions", async () => {
        const src = "someV";
        await using api = spawnAPI({
            "/tsconfig.json": `{ "compilerOptions": { "module": "esnext", "target": "esnext" }, "include": ["src"] }`,
            "/src/export.ts": "export const someValue = 1;",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            userPreferences: { includeCompletionsForModuleExports: false } satisfies UserPreferences,
        });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const completions = await project.languageService.getCompletionsAtPosition("/src/main.ts", src.length, {
            includeSymbol: true,
        });
        assert.ok(completions);
        assert.ok(!completions.entries.some(entry => entry.name === "someValue"));
        const prepared = await snapshot.update({
            userPreferences: { includeCompletionsForModuleExports: true },
            prepareAutoImports: "/src/main.ts",
        });
        const preparedProject = prepared.getConfiguredProject("/tsconfig.json")!;
        const enabled = await preparedProject.languageService.getCompletionsAtPosition("/src/main.ts", src.length, { includeSymbol: true });
        assert.ok(enabled?.entries.some(entry => entry.name === "someValue"));
    });
});

describe("LanguageService - getReferencedSymbolsForNode", { concurrency }, () => {
    test("getReferencedSymbolsForNode", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `function greet(name: string) { return name; }\ngreet("world");`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const funcDecl = cast(sourceFile.statements[0], isFunctionDeclaration);
        const funcName = funcDecl.name!;
        const refs = await project.languageService.getReferencedSymbolsForNode(funcName, funcName.pos);
        assert.ok(refs.length > 0);
        // Each entry should have a definition and references
        const entry = refs[0];
        assert.ok(entry.definition);
        assert.ok(entry.references.length > 0);
    });
});

describe("LanguageService - getSignatureUsage", { concurrency }, () => {
    test("getSignatureUsage", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `function greet(name: string) { return name; }\ngreet("world");`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const funcDecl = cast(sourceFile.statements[0], isFunctionDeclaration);
        const usages = await project.languageService.getSignatureUsage(funcDecl);
        assert.ok(usages.length > 0);
        // The call site should have a call expression
        const usage = usages.find(u => u.call !== undefined);
        assert.ok(usage, "Expected at least one usage with a call expression");
    });
});

describe("Checker - getApparentType", { concurrency }, () => {
    test("returns the apparent type of a literal type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const x = "hello" as const;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = `export const x = "hello" as const;`.indexOf("x =");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(type.isLiteralType(), true);
        assert.equal(type.isStringLiteralType(), true);
        assert.equal(type.isIntrinsicType(), false);
        const apparent = await project.checker.getApparentType(type);
        assert.ok(apparent);
        assert.ok(apparent.id > 0);
    });
});

describe("Checker - getReducedType", { concurrency }, () => {
    test("returns the reduced type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
declare const TaggedError: <Tag extends string>(
    tag: Tag,
) => new <A extends Record<string, any> = {}>(
    args: { readonly [P in keyof A]: A[P] },
) => { readonly _tag: Tag } & Readonly<A>;

class RateLimitError extends TaggedError("RateLimitError")<{
    readonly retryAfter: number;
}> {}

class QuotaExceededError extends TaggedError("QuotaExceededError")<{
    readonly limit: number;
}> {}

export type Result = RateLimitError | (RateLimitError & QuotaExceededError);`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const typeAlias = sourceFile.statements.find(isTypeAliasDeclaration);
        assert.ok(typeAlias);
        const type = await project.checker.getTypeAtLocation(typeAlias);
        assert.equal(type.isUnionType(), true);
        assert.equal(type.isObjectType(), false);
        const reducedType = await project.checker.getReducedType(type);
        assert.equal(reducedType.isUnionType(), false);
        assert.equal(reducedType.isObjectType(), true);
    });
});

describe("Checker - getMemberInModuleExports", { concurrency }, () => {
    test("returns a named export when present", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const direct = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const moduleSymbol = await project.checker.getSymbolAtLocation(sourceFile);
        assert.ok(moduleSymbol);
        const found = await project.checker.getMemberInModuleExports(moduleSymbol, "direct");
        assert.ok(found);
        assert.equal(found.name, "direct");
        const missing = await project.checker.getMemberInModuleExports(moduleSymbol, "missing");
        assert.equal(missing, undefined);
    });
});

describe("SourceFile", { concurrency }, () => {
    test("relative and absolute identifiers share the project source file cache", async () => {
        await using api = spawnAPI({
            "/outside/tsconfig.json": "{}",
            "/outside/src/index.ts": "export const value = 1;",
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/outside/tsconfig.json"] });
        const program = snapshot.getConfiguredProject("/outside/tsconfig.json")!.program;
        const absolute = await program.getSourceFile("/outside/src/index.ts");
        const relative = await program.getSourceFile("src/index.ts");

        assert.ok(absolute);
        assert.strictEqual(relative, absolute);
    });

    test("getSourceFile rejects invalid document identifiers", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
        const document = { fileName: "/src/index.ts" } as unknown as DocumentIdentifier;

        await assert.rejects( // @sync: assert.throws(
            () => program.getSourceFile(document),
            {
                name: "TypeError",
                message: "Expected a string or { uri } for the document, received an object with keys: fileName",
            },
        );
    });

    test("Program accessors distinguish root files from source files", async () => {
        await using api = spawnAPI({
            "/src/main.ts": `import { value } from "./dependency"; export const result = value;`,
            "/src/dependency.ts": `export const value = 1;`,
        });
        await using program = await api.createProgram(["/src/main.ts"], { noLib: true });
        assert.ok(!Reflect.has(program, "getTypeChecker"));
        assert.ok(!Reflect.has(program, "getResolvedProjectReferences"));
        assert.ok(!Reflect.has(program, "getSourceFiles"));
        assert.deepEqual(await program.getRootFileNames(), ["/src/main.ts"]);
        assert.deepEqual(await program.getSourceFileNames(), ["/src/dependency.ts", "/src/main.ts"]);
        assert.equal(await program.getProjectReferences(), undefined);
    });

    test("Program statistics reflect checker work without forcing diagnostics", async () => {
        await using api = spawnAPI(
            {
                "/src/main.ts": `type Box<T> = { value: T };
export const box: Box<string> = { value: "hello" };
export const other: { value: string } = box;`,
            },
            { collectTiming: true },
        );
        const snapshot = await api.createSnapshot({
            createPrograms: [{ rootFiles: ["/src/main.ts"], compilerOptions: { noLib: true } }],
        });
        const project = snapshot.getProjects()[0];
        const program = project.program;
        await api.resetTimingInfo();
        const statistics = await program.getStatistics();
        assert.deepEqual(await program.getStatistics(), statistics);
        assert.equal((await api.getTimingInfo()).totals.requestCount, 2);
        assert.ok(statistics.identifierCount > 0);
        assert.ok(statistics.nodeCount > statistics.identifierCount);
        assert.ok(statistics.symbolCount > 0);
        assert.ok(statistics.typeCount > 0);
        assert.equal(statistics.instantiationCount, 0);
        assert.deepEqual(statistics.relationCacheSizes, { assignable: 0, identity: 0, subtype: 0, strictSubtype: 0 });

        const file = (await program.getSourceFile("/src/main.ts"))!;
        const checker = project.checker;
        const declaration = cast(file.statements[1], isVariableStatement).declarationList.declarations[0];
        const type = await checker.getTypeAtLocation(declaration.name);
        await type.getProperties();
        const other = cast(file.statements[2], isVariableStatement).declarationList.declarations[0];
        await checker.isTypeAssignableTo(type, await checker.getTypeAtLocation(other.name));
        const updated = await program.getStatistics();
        assert.ok(updated.instantiationCount > statistics.instantiationCount);
        assert.ok(updated.typeCount > statistics.typeCount);
        assert.ok(updated.symbolCount >= statistics.symbolCount);
        assert.ok(updated.relationCacheSizes.assignable > statistics.relationCacheSizes.assignable);
        assert.equal(updated.identifierCount, statistics.identifierCount);
        assert.equal(updated.nodeCount, statistics.nodeCount);
    });

    test("Program accessors handle empty programs and missing root files", async () => {
        await using api = spawnAPI({});
        await using empty = await api.createProgram([], { noLib: true });
        assert.deepEqual(await empty.getRootFileNames(), []);
        assert.deepEqual(await empty.getSourceFileNames(), []);
        const statistics = await empty.getStatistics();
        assert.equal(statistics.nodeCount, 0);
        assert.equal(statistics.identifierCount, 0);
        assert.equal(await empty.getProjectReferences(), undefined);
        assert.deepEqual(await empty.getProgramDiagnostics(), []);

        await using noReferences = await api.createProgram([], { noLib: true }, { projectReferences: [] });
        assert.deepEqual(await noReferences.getProjectReferences(), []);

        await using missing = await api.createProgram(["/missing.ts"], { noLib: true });
        assert.deepEqual(await missing.getRootFileNames(), ["/missing.ts"]);
        assert.deepEqual(await missing.getSourceFileNames(), []);
        assert.ok((await missing.getProgramDiagnostics()).some(diagnostic => diagnostic.code === 6053));
    });

    test("Program project references are available for configured and synthetic programs", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ files: [], references: [{ path: "./a" }, { path: "./missing" }, { path: "./b" }, { path: "./a" }] }),
            "/a/tsconfig.json": JSON.stringify({ compilerOptions: { composite: true }, files: ["index.ts"], references: [{ path: "../b" }] }),
            "/a/index.ts": "export const a = 1;",
            "/b/tsconfig.json": JSON.stringify({ compilerOptions: { composite: true }, files: ["index.ts"], references: [{ path: "../a", circular: true }, { path: "../missing" }] }),
            "/b/index.ts": "export const b = 1;",
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
        const references = await program.getProjectReferences();
        assert.equal(references?.length, 4);

        await using synthetic = await api.createProgram([], { noLib: true }, { projectReferences: [{ path: "/a/tsconfig.json" }, { path: "/missing/tsconfig.json" }] });
        assert.equal((await synthetic.getProjectReferences())!.length, 2);
    });

    test("Project does not expose membership and file-list methods", async () => {
        await using api = spawnAPI();
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        for (const method of ["containsFile", "getFileNames", "getRootFiles", "hasRoots", "isRoot", "hasConfigFile", "getSourceFile"]) {
            assert.ok(!Reflect.has(project, method), `Project should not expose ${method}`);
        }
    });

    test("getSourceFile includes supplemental files without physical files", {
        skip: process.env.TS_API_TEST_WASM ? "WASM cannot spawn external content mapper processes" : false,
    }, async t => {
        const directory = mkdtempSync(join(tmpdir(), "ts-project-membership-"));
        t.after(() => rmSync(directory, { recursive: true, force: true }));
        const mapperDirectory = join(directory, "node_modules", "mapper");
        mkdirSync(mapperDirectory, { recursive: true });
        const mapperScript = `
            import { createMessageConnection } from ${JSON.stringify(new URL("../../vendor/vscode-jsonrpc/lib/node/main.js", import.meta.url).href)};
            const connection = createMessageConnection(process.stdin, process.stdout);
            connection.onRequest("initialize", () => ({ positionEncoding: "utf-8", diagnosticSource: "mapper" }));
            connection.onRequest("openProject", () => ({}));
            connection.onRequest("closeProject", () => null);
            connection.onRequest("transform", ({ content }) => ({
                text: "export {};",
                extension: ".ts",
                supplemental: [{ text: content, extension: ".ts" }],
            }));
            connection.listen();
        `;
        writeFileSync(
            join(mapperDirectory, "package.json"),
            JSON.stringify({
                name: "mapper",
                version: "1.0.0",
                typescript: { contentMapper: { exec: [process.execPath, "--input-type=module", "--eval", mapperScript] } },
            }),
        );
        const configFileName = toRootedFilePath(join(directory, "tsconfig.json"), /*currentDirectory*/ undefined);
        writeFileSync(
            configFileName,
            JSON.stringify({
                compilerOptions: { noLib: true },
                files: ["app.box", "main.ts", "missing.ts"],
                contentMappers: [{ package: "mapper", extensions: [".box"] }],
            }),
        );
        writeFileSync(join(directory, "app.box"), "declare const supplementalValue: number;");
        writeFileSync(join(directory, "main.ts"), "const value: number = supplementalValue;");
        await using api = new API({ cwd: directory, runExternalCode: true });
        const snapshot = await api.createSnapshot({ openProjects: [configFileName] });
        const program = snapshot.getConfiguredProject(configFileName)!.program;
        const supplementalFileName = toRootedFilePath(join(directory, "app.box.0.ts"), /*currentDirectory*/ undefined);
        assert.equal(existsSync(supplementalFileName), false);
        assert.ok(await program.getSourceFile(supplementalFileName));
    });

    test("getSourceFileNames returns all program files, not just root files", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: {
                    moduleResolution: "node10",
                    noLib: true,
                },
            }),
            "/src/index.ts": `import { foo } from "./foo";\nimport { bar } from "my-lib";\nexport const result = foo + bar;`,
            "/src/foo.ts": `export const foo = 42;`,
            "/node_modules/my-lib/package.json": JSON.stringify({ name: "my-lib", types: "./index.d.ts" }),
            "/node_modules/my-lib/index.d.ts": `export declare const bar: number;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const fileNames = await project.program.getSourceFileNames();
        assert.deepEqual(fileNames, [
            "/src/foo.ts",
            "/node_modules/my-lib/index.d.ts",
            "/src/index.ts",
        ]);
    });

    test("source file metadata identifies external library and default library files", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: {
                    moduleResolution: "node10",
                },
            }),
            "/src/index.ts": `import { bar } from "my-lib";\nexport const result = bar;`,
            "/node_modules/my-lib/package.json": JSON.stringify({ name: "my-lib", types: "./index.d.ts" }),
            "/node_modules/my-lib/index.d.ts": `export declare const bar: number;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const program = project.program;

        const index = await program.getSourceFile("/src/index.ts");
        assert.ok(index);
        assert.equal(await program.isSourceFileFromExternalLibrary(index), false);
        assert.equal(await program.isSourceFileDefaultLibrary(index), false);

        const lib = await program.getSourceFile("/node_modules/my-lib/index.d.ts");
        assert.ok(lib);
        assert.equal(await program.isSourceFileFromExternalLibrary(lib), true);
        assert.equal(await program.isSourceFileDefaultLibrary(lib), false);

        const fileNames = await program.getSourceFileNames();
        const defaultLibName = fileNames.find(name => name.endsWith("lib.d.ts") || name.includes("/lib."));
        assert.ok(defaultLibName, "expected a default library file in the program");
        const defaultLib = await program.getSourceFile(defaultLibName);
        assert.ok(defaultLib);
        assert.equal(await program.isSourceFileDefaultLibrary(defaultLib), true);
    });

    test("source file metadata reports implied node format", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: {
                    module: "nodenext",
                    moduleResolution: "nodenext",
                },
            }),
            "/src/index.ts": `export const x = 1;`,
            "/src/esm.mts": `export const e = 1;`,
            "/src/cjs.cts": `export const c = 1;`,
            "/esm/package.json": JSON.stringify({ type: "module" }),
            "/esm/index.ts": `export const m = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;

        const mts = await program.getSourceFile("/src/esm.mts");
        assert.ok(mts);
        assert.equal((await program.getSourceFileMetadata({ uri: "file:///src/esm.mts" }))?.impliedNodeFormat, ModuleKind.ESNext);
        assert.equal((await program.getSourceFileMetadataByPath(mts.path))?.impliedNodeFormat, ModuleKind.ESNext);

        const cts = await program.getSourceFile("/src/cjs.cts");
        assert.ok(cts);
        assert.equal((await program.getSourceFileMetadata(cts.fileName))?.impliedNodeFormat, ModuleKind.CommonJS);

        // A plain .ts file with no nearby `"type": "module"` is CommonJS.
        const index = await program.getSourceFile("/src/index.ts");
        assert.ok(index);
        assert.equal((await program.getSourceFileMetadata(index.fileName))?.impliedNodeFormat, ModuleKind.CommonJS);

        // A plain .ts file under a `"type": "module"` package is ESM.
        const esmIndex = await program.getSourceFile("/esm/index.ts");
        assert.ok(esmIndex);
        assert.equal((await program.getSourceFileMetadata(esmIndex.fileName))?.impliedNodeFormat, ModuleKind.ESNext);
    });

    test("file properties", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");

        assert.ok(sourceFile);
        assert.equal(sourceFile.text, defaultFiles["/src/index.ts"]);
        assert.equal(sourceFile.fileName, "/src/index.ts");
    });

    test("extended data", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");

        assert.ok(sourceFile);
        let nodeCount = 1;
        sourceFile.forEachChild(function visit(node) {
            if (isTemplateHead(node)) {
                assert.equal(node.text, "head ");
                assert.equal(node.rawText, "head ");
                assert.equal(node.templateFlags, 0);
            }
            else if (isTemplateMiddle(node)) {
                assert.equal(node.text, "middle");
                assert.equal(node.rawText, "middle");
                assert.equal(node.templateFlags, 0);
            }
            else if (isTemplateTail(node)) {
                assert.equal(node.text, " tail");
                assert.equal(node.rawText, " tail");
                assert.equal(node.templateFlags, 0);
            }
            nodeCount++;
            node.forEachChild(visit);
        });
        assert.equal(nodeCount, 8);
    });

    test("forEachChild with visitList does not visit array children twice", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ files: ["/input.ts"] }),
            "/input.ts": `let arrow = () => {}`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/input.ts");

        assert.ok(sourceFile);

        const visited: { kind: SyntaxKind; pos: number; end: number; }[] = [];
        (function walk(node: Node): void {
            visited.push({ kind: node.kind, pos: node.pos, end: node.end });
            node.forEachChild(walk, (nodes: NodeArray<Node>) => {
                for (const node of nodes) {
                    walk(node);
                }
                return undefined;
            });
        })(sourceFile);

        // Each node should be visited exactly once, even when a visitList callback
        // is supplied. Previously array children were visited twice.
        const seen = new Set<string>();
        for (const { kind, pos, end } of visited) {
            const key = `${kind}.${pos}.${end}`;
            assert.ok(!seen.has(key), `Node ${key} was visited more than once`);
            seen.add(key);
        }
    });
});

describe("NodeArray", { concurrency }, () => {
    test("hasTrailingComma", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `declare function foo(...args: any): void;\nfoo("a", "b",);\nfoo("a", "b");`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const statements = sourceFile.statements.filter(isExpressionStatement);
        assert.ok(isCallExpression(statements[0].expression));
        assert.equal(statements[0].expression.arguments.hasTrailingComma, true);
        assert.ok(isCallExpression(statements[1].expression));
        assert.equal(statements[1].expression.arguments.hasTrailingComma, false);
    });
});

describe("API objects", { concurrency }, () => {
    test("unicode escapes", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/1.ts": `"😃"`,
            "/src/2.ts": `"\\ud83d\\ude03"`,
            "/src/3.ts": `"\\ud800a\\udc00"`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const expectedTexts = new Map([
            ["/src/1.ts", "😃"],
            ["/src/2.ts", "😃"],
            ["/src/3.ts", "\ud800a\udc00"],
        ]);

        for (const file of expectedTexts.keys()) {
            const sourceFile = await project.program.getSourceFile(file);
            assert.ok(sourceFile);

            sourceFile.forEachChild(function visit(node) {
                if (isStringLiteral(node)) {
                    assert.equal(node.text, expectedTexts.get(file));
                }
                node.forEachChild(visit);
            });
        }
    });

    test("template unicode escapes", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            // eslint-disable-next-line no-template-curly-in-string -- This string is TypeScript source.
            "/src/index.ts": "`\\ud800${0}\\udc00`",
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        let sawHead = false;
        let sawTail = false;
        sourceFile.forEachChild(function visit(node) {
            if (isTemplateHead(node)) {
                assert.equal(node.text, "\ud800");
                sawHead = true;
            }
            else if (isTemplateTail(node)) {
                assert.equal(node.text, "\udc00");
                sawTail = true;
            }
            node.forEachChild(visit);
        });
        assert.ok(sawHead);
        assert.ok(sawTail);
    });

    test("Object equality", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        // Same symbol returned from same snapshot's checker
        assert.strictEqual(
            await project.checker.getSymbolAtPosition("/src/index.ts", 9),
            await project.checker.getSymbolAtPosition("/src/index.ts", 10),
        );
    });

    test("Snapshot dispose", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/index.ts", 9);
        assert.ok(symbol);

        // Snapshot dispose should release server-side resources
        assert.ok(snapshot.isDisposed() === false);
        await snapshot.dispose();
        assert.ok(snapshot.isDisposed() === true);

        // After dispose, snapshot methods should throw
        assert.throws(() => {
            snapshot.getConfiguredProject("/tsconfig.json");
        }, {
            name: "Error",
            message: "Snapshot is disposed",
        });
    });
});

describe("Multiple snapshots", { concurrency }, () => {
    test("two snapshots work independently", async () => {
        await using api = spawnAPI();

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const snap2 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });

        // Both can fetch source files
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        assert.ok(sf1);
        assert.ok(sf2);

        // Disposing one doesn't break the other
        await snap1.dispose();
        assert.ok(snap1.isDisposed());
        assert.ok(!snap2.isDisposed());

        // snap2 still works after snap1 is disposed
        const symbol = await snap2.getConfiguredProject("/tsconfig.json")!.checker.getSymbolAtPosition("/src/index.ts", 9);
        assert.ok(symbol);
        assert.equal(symbol.name, "foo");
    });

    test("each snapshot has its own server-side lifecycle", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS();
        await using api = disposableAPI;

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });

        // Verify initial state
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf1);
        assert.equal(sf1.text, `export const foo = 42;`);

        // Mutate the file and create a new snapshot with the change
        fs.writeFile(toRootedFilePath("/src/foo.ts", /*currentDirectory*/ undefined), `export const foo = "changed";`);
        const snap2 = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileNotifications: { changed: ["/src/foo.ts"] },
        });

        // snap2 should reflect the updated content
        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf2);
        assert.equal(sf2.text, `export const foo = "changed";`);

        // snap1's source file should still have the original content
        assert.equal(sf1.text, `export const foo = 42;`);

        await snap1.dispose();

        // snap2 still works independently after snap1 is disposed
        const symbol = await snap2.getConfiguredProject("/tsconfig.json")!.checker.getSymbolAtPosition("/src/index.ts", 9);
        assert.ok(symbol);

        await snap2.dispose();

        // Both are disposed, new snapshot works fine with latest content
        const snap3 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sf3 = await snap3.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf3);
        assert.equal(sf3.text, `export const foo = "changed";`);
    });

    test("adding a new file is reflected in the next snapshot", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS();
        await using api = disposableAPI;

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });

        // Add a brand new file
        fs.writeFile(toRootedFilePath("/src/bar.ts", /*currentDirectory*/ undefined), `export const bar = true;`);
        const snap2 = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileNotifications: { created: ["/src/bar.ts"] },
        });

        const sf = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/bar.ts");
        assert.ok(sf);
        assert.equal(sf.text, `export const bar = true;`);

        // Original snapshot shouldn't have the new file
        const sfOld = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/bar.ts");
        assert.equal(sfOld, undefined);
    });

    test("multiple sequential edits produce correct snapshots", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS();
        await using api = disposableAPI;

        await api.createSnapshot({ openProjects: ["/tsconfig.json"] });

        const versions = [
            `export const foo = 1;`,
            `export const foo = 2;`,
            `export const foo = 3;`,
        ];

        for (const version of versions) {
            fs.writeFile(toRootedFilePath("/src/foo.ts", /*currentDirectory*/ undefined), version);
            const snap = await api.createSnapshot({
                openProjects: ["/tsconfig.json"],
                fileNotifications: { changed: ["/src/foo.ts"] },
            });
            const sf = await snap.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
            assert.ok(sf);
            assert.equal(sf.text, version);
        }
    });

    test("snapshot.update derives from its receiver and reconstructs unchanged projects", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/first/tsconfig.json": `{}`,
            "/first/index.ts": `export const first = 1;`,
            "/second/tsconfig.json": `{}`,
            "/second/index.ts": `export const second = 1;`,
        });
        await using api = disposableAPI;

        const base = await api.createSnapshot({
            openProjects: ["/first/tsconfig.json", "/second/tsconfig.json"],
        });
        const baseFirst = await base.getConfiguredProject("/first/tsconfig.json")!.program.getSourceFile("/first/index.ts");
        const baseSecondProject = base.getConfiguredProject("/second/tsconfig.json")!;

        fs.writeFile(toRootedFilePath("/first/index.ts", /*currentDirectory*/ undefined), `export const first = 2;`);
        const updated = await base.update({
            fileNotifications: { changed: ["/first/index.ts"] },
            ensurePrograms: [base.getConfiguredProject("/first/tsconfig.json")!.id],
        });

        assert.equal(updated.getProjects().length, 2);
        assert.notStrictEqual(updated.getConfiguredProject("/second/tsconfig.json"), baseSecondProject);
        assert.equal((await updated.getConfiguredProject("/first/tsconfig.json")!.program.getSourceFile("/first/index.ts"))!.text, `export const first = 2;`);
        assert.equal(baseFirst!.text, `export const first = 1;`);
    });

    test("snapshot.update preserves stable project ordering", async () => {
        await using api = spawnAPI({
            "/a/tsconfig.json": `{}`,
            "/a/index.ts": `export const a = 1;`,
            "/z/tsconfig.json": `{}`,
            "/z/index.ts": `export const z = 1;`,
        });
        const base = await api.createSnapshot({ openProjects: ["/z/tsconfig.json"] });
        const updated = await base.update({ openProjects: ["/a/tsconfig.json"] });

        assert.deepEqual(updated.getProjects().map(project => project.id), ["/a/tsconfig.json", "/z/tsconfig.json"]);
    });

    test("snapshot.update ensures all dirty programs", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/configured/tsconfig.json": `{}`,
            "/configured/index.ts": `export const configured = 1;`,
            "/inferred.ts": `export const inferred = 1;`,
            "/synthetic.ts": `export const synthetic = 1;`,
        });
        await using api = disposableAPI;

        const created = await api.createSnapshot({
            openProjects: ["/configured/tsconfig.json"],
            openFiles: ["/inferred.ts", "/configured/index.ts"],
            createPrograms: [{
                rootFiles: ["/synthetic.ts"],
                compilerOptions: { noLib: true },
            }],
        });
        assert.equal(created.getProjects().length, 3);
        const configuredProjectId: ConfiguredProjectId = created.getConfiguredProject("/configured/tsconfig.json")!.id;
        void configuredProjectId;
        assert.strictEqual(created.operation.openedFiles[0].project, created.getProject(created.operation.openedFiles[0].project.id));
        assert.strictEqual(created.operation.openedFiles[1].project, created.getConfiguredProject("/configured/tsconfig.json"));
        for (const project of created.getProjects()) {
            assert.equal(project.dirty, false, `${project.id} should be ensured when opened or created`);
        }

        fs.writeFile(toRootedFilePath("/configured/index.ts", /*currentDirectory*/ undefined), `export const configured = 2;`);
        fs.writeFile(toRootedFilePath("/inferred.ts", /*currentDirectory*/ undefined), `export const inferred = 2;`);
        fs.writeFile(toRootedFilePath("/synthetic.ts", /*currentDirectory*/ undefined), `export const synthetic = 2;`);
        const dirty = await created.update({
            fileNotifications: { changed: ["/configured/index.ts", "/inferred.ts", "/synthetic.ts"] },
        });
        assert.deepEqual(dirty.getProjects().map(project => project.dirty), [true, true, true]);

        const ensured = await dirty.update({ ensurePrograms: true });
        assert.deepEqual(ensured.getProjects().map(project => project.dirty), [false, false, false]);

        const withOperationResults = await ensured.update({
            openFiles: ["/inferred.ts"],
            createPrograms: [{
                rootFiles: ["/synthetic.ts"],
                compilerOptions: { noLib: true },
            }],
        });
        const openedProject: Project = withOperationResults.operation.openedFiles[0].project;
        const createdProgram: Program<SyntheticProjectId> = withOperationResults.operation.createdPrograms[0];
        const openedFilesTuple: readonly [{ readonly project: Project; }] = withOperationResults.operation.openedFiles;
        const createdProgramsTuple: readonly [Program<SyntheticProjectId>] = withOperationResults.operation.createdPrograms;
        void openedFilesTuple;
        void createdProgramsTuple;
        assert.strictEqual(withOperationResults.getProject(openedProject.id), openedProject);
        assert.strictEqual(withOperationResults.getProgram(createdProgram.id), createdProgram);
    });
});

describe("Source file caching", { concurrency }, () => {
    test("same file from same snapshot returns cached object", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sf1 = await project.program.getSourceFile("/src/index.ts");
        const sf2 = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sf1);
        assert.strictEqual(sf1, sf2, "Same source file should be returned from cache");
    });

    test("same file from two snapshots (same content) returns cached object", async () => {
        await using api = spawnAPI();

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const snap2 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        // Fetch from snap1 first (populates cache), then snap2 (cache hit via hash)
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        assert.ok(sf1);
        assert.ok(sf2);
        // Same content hash → cache hit → same object
        assert.strictEqual(sf1, sf2, "Same file with same content should share cached object");
    });

    test("modified file returns a different source file object", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS();
        await using api = disposableAPI;

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf1);
        assert.equal(sf1.text, `export const foo = 42;`);

        // Mutate the file in the VFS
        fs.writeFile(toRootedFilePath("/src/foo.ts", /*currentDirectory*/ undefined), `export const foo = 100;`);

        // Notify the server about the change
        const snap2 = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileNotifications: { changed: ["/src/foo.ts"] },
        });
        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf2);
        assert.equal(sf2.text, `export const foo = 100;`);

        // Different content → different object
        assert.notStrictEqual(sf1, sf2, "Modified file should return a new source file object");
    });

    test("unmodified file retains cached object across file change notification", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS();
        await using api = disposableAPI;

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        assert.ok(sf1);

        // Mutate a different file
        fs.writeFile(toRootedFilePath("/src/foo.ts", /*currentDirectory*/ undefined), `export const foo = 999;`);

        // Notify the server about the change to foo.ts only
        const snap2 = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileNotifications: { changed: ["/src/foo.ts"] },
        });
        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        assert.ok(sf2);

        // index.ts wasn't changed — should still get cached object
        assert.strictEqual(sf1, sf2, "Unchanged file should return cached object across snapshots");
    });

    test("disposing the source snapshot releases its cache entries", async () => {
        await using api = spawnAPI();

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        // Fetch from snap1 to populate cache
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        assert.ok(sf1);

        const snap2 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });

        await snap1.dispose();

        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts");
        assert.ok(sf2);
        assert.notStrictEqual(sf1, sf2, "independent snapshots do not implicitly retain each other's cache entries");
    });

    test("invalidateAll causes all files to be re-fetched", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS();
        await using api = disposableAPI;

        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sf1 = await snap1.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf1);
        assert.equal(sf1.text, `export const foo = 42;`);

        // Mutate the file
        fs.writeFile(toRootedFilePath("/src/foo.ts", /*currentDirectory*/ undefined), `export const foo = "hello";`);

        // Use invalidateAll to force re-fetch
        const snap2 = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileNotifications: { invalidateAll: true },
        });
        const sf2 = await snap2.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/foo.ts");
        assert.ok(sf2);
        assert.equal(sf2.text, `export const foo = "hello";`);
        assert.notStrictEqual(sf1, sf2, "invalidateAll should produce new source file objects");
    });

    test("node handles from a cached source file should be valid in a new snapshot", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `function foo(x: number) {}\nfoo(42);`,
            "/src/other.ts": `export const x = 1;`,
        });
        await using api = disposableAPI;

        // Snapshot 1: get a node and verify getContextualType works
        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const proj1 = snap1.getConfiguredProject("/tsconfig.json")!;

        const sf1 = await proj1.program.getSourceFile("/src/main.ts");
        assert.ok(sf1);

        let numLiteral: Expression | undefined;
        sf1.forEachChild(function visit(node) {
            if (isCallExpression(node)) numLiteral = node.arguments[0];
            node.forEachChild(visit);
        });
        assert.ok(numLiteral, "should find the 42 argument");

        const type1 = await proj1.checker.getContextualType(numLiteral);
        assert.ok(type1);
        assert.ok(type1.flags & TypeFlags.Number);

        // Snapshot 2: change a different file
        fs.writeFile(toRootedFilePath("/src/other.ts", /*currentDirectory*/ undefined), `export const x = 2;`);
        const snap2 = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileNotifications: { changed: ["/src/other.ts"] },
        });
        const proj2 = snap2.getConfiguredProject("/tsconfig.json")!;

        // Active snapshots may share a content-addressed source file.
        const sf2 = await proj2.program.getSourceFile("/src/main.ts");
        assert.ok(sf2);
        assert.strictEqual(sf1, sf2);

        let numLiteral2: Expression | undefined;
        sf2.forEachChild(function visit(node) {
            if (isCallExpression(node)) numLiteral2 = node.arguments[0];
            node.forEachChild(visit);
        });
        assert.ok(numLiteral2, "should find the 42 argument");
        assert.strictEqual(numLiteral, numLiteral2);

        // A type from new snapshot should be resolved
        const type2 = await proj2.checker.getContextualType(numLiteral2);
        assert.ok(type2);
        assert.ok(type2.flags & TypeFlags.Number);
    });
});

describe("Snapshot disposal", { concurrency }, () => {
    test("dispose is idempotent", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const firstDispose = snapshot.dispose();
        const secondDispose = snapshot.dispose();
        assert.strictEqual(firstDispose, secondDispose);
        await firstDispose; // @sync: snapshot.dispose();
        assert.ok(snapshot.isDisposed());
        // Second dispose should not throw
        await snapshot.dispose();
        assert.ok(snapshot.isDisposed());
    });

    test("api.close waits for disposal started by await using", async () => {
        const api = spawnAPI();
        let snapshot: Snapshot;
        {
            await using disposableSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
            snapshot = disposableSnapshot;
        }
        assert.ok(snapshot.isDisposed());
        await api.close();
        await snapshot.dispose();
    });

    test("api.close disposes all active snapshots", async () => {
        const api = spawnAPI();
        const snap1 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const snap2 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        assert.ok(!snap1.isDisposed());
        assert.ok(!snap2.isDisposed());
        await api.close();
        assert.ok(snap1.isDisposed());
        assert.ok(snap2.isDisposed());
    });

    // @sync-skip-block-start
    test("api.close waits for source file disposal already in progress", async () => {
        const api = spawnAPI();
        const retained = await api.createSourceFile("/retained.ts", "export {};");
        const client = (api as unknown as {
            client: { apiRequest(method: string, params: unknown): Promise<unknown>; };
        }).client;
        const apiRequest = client.apiRequest.bind(client);
        let releaseStarted!: () => void;
        let finishRelease!: () => void;
        const started = new Promise<void>(resolve => releaseStarted = resolve);
        const finish = new Promise<void>(resolve => finishRelease = resolve);
        client.apiRequest = async (method, params) => {
            if (method === "releaseSourceFile") {
                releaseStarted();
                await finish;
            }
            return apiRequest(method, params);
        };

        const disposePromise = retained.dispose();
        await started;
        let closed = false;
        const closePromise = api.close().then(() => closed = true);
        await Promise.resolve();
        assert.equal(closed, false);
        finishRelease();
        await disposePromise;
        await closePromise;
        assert.equal(closed, true);
    });
    // @sync-skip-block-end
});

describe("Source file cache keying across projects", { concurrency }, () => {
    // Three projects share the same file (/src/shared.ts).
    // The file sits inside a package.json scope with "type": "module".
    //
    // Project A: moduleResolution: bundler  (auto detection, bundler doesn't
    //   trigger isFileForcedToBeModuleByFormat → file parsed as script)
    // Project B: moduleResolution: bundler, moduleDetection: force
    //   (force → file parsed as module)
    // Project C: moduleResolution: nodenext
    //   (nodenext + type:module → impliedNodeFormat ESNext →
    //    isFileForcedToBeModuleByFormat → file parsed as module)
    //
    // Expected: exactly two distinct source file objects are stored:
    //   - A gets one (script parse)
    //   - B and C share another (module parse)
    const multiProjectFiles: Record<string, string> = {
        "/package.json": JSON.stringify({ type: "module" }),
        "/src/shared.ts": `export const x = 1;`,
        // Project A – bundler, auto detection (default)
        "/projectA/tsconfig.json": JSON.stringify({
            compilerOptions: {
                moduleResolution: "bundler",
                module: "esnext",
                strict: true,
            },
            files: ["../src/shared.ts"],
        }),
        // Project B – bundler, force module detection
        "/projectB/tsconfig.json": JSON.stringify({
            compilerOptions: {
                moduleResolution: "bundler",
                module: "esnext",
                moduleDetection: "force",
                strict: true,
            },
            files: ["../src/shared.ts"],
        }),
        // Project C – nodenext (type:module → module)
        "/projectC/tsconfig.json": JSON.stringify({
            compilerOptions: {
                moduleResolution: "nodenext",
                module: "nodenext",
                strict: true,
            },
            files: ["../src/shared.ts"],
        }),
    };

    test("different parse modes produce separate cached objects; same parse modes share", async () => {
        await using api = spawnAPI(multiProjectFiles);

        const snapshot = await api.createSnapshot({
            openProjects: ["/projectA/tsconfig.json", "/projectB/tsconfig.json", "/projectC/tsconfig.json"],
        });

        const projectA = snapshot.getConfiguredProject("/projectA/tsconfig.json")!;
        const projectB = snapshot.getConfiguredProject("/projectB/tsconfig.json")!;
        const projectC = snapshot.getConfiguredProject("/projectC/tsconfig.json")!;
        assert.ok(projectA, "projectA should exist");
        assert.ok(projectB, "projectB should exist");
        assert.ok(projectC, "projectC should exist");

        // Fetch the shared file from each project
        const sfA = await projectA.program.getSourceFile("/src/shared.ts");
        const sfB = await projectB.program.getSourceFile("/src/shared.ts");
        const sfC = await projectC.program.getSourceFile("/src/shared.ts");
        assert.ok(sfA, "sfA should exist");
        assert.ok(sfB, "sfB should exist");
        assert.ok(sfC, "sfC should exist");

        // A should differ from B and C (script vs module parse)
        assert.notStrictEqual(sfA, sfB, "projectA (script) and projectB (module) should have different cached source files");
        assert.notStrictEqual(sfA, sfC, "projectA (script) and projectC (module) should have different cached source files");

        // B and C should share the same cached object (both module parse, same content hash)
        assert.strictEqual(sfB, sfC, "projectB and projectC (both module parse) should share the same cached source file");
    });
});

describe("Checker - symbol identity across projects", { concurrency }, () => {
    const sharedSymbolFiles = {
        "/projectA/tsconfig.json": JSON.stringify({ files: ["../src/shared.ts"] }),
        "/projectB/tsconfig.json": JSON.stringify({ files: ["../src/shared.ts"] }),
        "/src/shared.ts": `export const sharedVar = 42;`,
    };

    test("getSymbolAtPosition returns same Symbol instance across projects", async () => {
        await using api = spawnAPI(sharedSymbolFiles);

        const snapshot = await api.createSnapshot({
            openProjects: ["/projectA/tsconfig.json", "/projectB/tsconfig.json"],
        });

        const projectA = snapshot.getConfiguredProject("/projectA/tsconfig.json")!;
        const projectB = snapshot.getConfiguredProject("/projectB/tsconfig.json")!;
        assert.ok(projectA, "projectA should exist");
        assert.ok(projectB, "projectB should exist");

        const src = sharedSymbolFiles["/src/shared.ts"];
        const varPos = src.indexOf("sharedVar");

        const symbolA = await projectA.checker.getSymbolAtPosition("/src/shared.ts", varPos);
        const symbolB = await projectB.checker.getSymbolAtPosition("/src/shared.ts", varPos);

        assert.ok(symbolA, "symbolA should exist");
        assert.ok(symbolB, "symbolB should exist");
        assert.equal(symbolA.name, "sharedVar");
        assert.equal(symbolB.name, "sharedVar");

        assert.strictEqual(symbolA, symbolB, "Same source symbol queried from two projects should be the same object");
    });

    test("overlapping synthetic programs share Symbol instances", async () => {
        await using api = spawnAPI({
            "/src/shared.ts": `export const sharedVar = 42;`,
        });
        const snapshot = await api.createSnapshot({
            createPrograms: [
                { rootFiles: ["/src/shared.ts"], compilerOptions: { noLib: true } },
                { rootFiles: ["/src/shared.ts"], compilerOptions: { noLib: true } },
            ],
        });
        const [programA, programB] = snapshot.operation.createdPrograms;
        const position = `export const sharedVar = 42;`.indexOf("sharedVar");

        const symbolA = await programA.getProject().checker.getSymbolAtPosition("/src/shared.ts", position);
        const symbolB = await programB.getProject().checker.getSymbolAtPosition("/src/shared.ts", position);

        assert.ok(symbolA);
        assert.strictEqual(symbolA, symbolB);
    });
});

describe("Checker - types and signatures", { concurrency }, () => {
    const checkerFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/main.ts": `
export const x = 42;
export function add(a: number, b: number, ...rest: number[]): number { return a + b; }
export class MyClass {
    value: string = "";
    getValue(): string { return this.value; }
}
`,
    };

    test("getTypeAtPosition", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const xPos = src.indexOf("x = 42");
        const type = await project.checker.getTypeAtPosition("/src/main.ts", xPos);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.NumberLiteral);
    });

    test("getTypeAtPosition batched", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const xPos = src.indexOf("x = 42");
        const addPos = src.indexOf("add(");
        const types = await project.checker.getTypeAtPosition("/src/main.ts", [xPos, addPos]);
        assert.equal(types.length, 2);
        assert.ok(types[0]);
        assert.ok(types[1]);
    });

    test("getTypeAtLocation", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const firstVarDecl = sourceFile.statements[2]; // "export const x"
        assert.ok(firstVarDecl);
        const type = await project.checker.getTypeAtLocation(firstVarDecl);
        assert.ok(type);
    });

    test("getTypeAtLocation returns property type for parenthesized and chained access (issue #3938)", async () => {
        const files = {
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
interface A {
    a: number;
    b: { c: number };
}
const obj: A = { a: 1, b: { c: 2 } };
const a1 = obj.a;
const a2 = (obj).a;
const c = obj.b.c;
`,
        };

        await using api = spawnAPI(files);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        const targetNodes = new Map<string, Node>();
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.PropertyAccessExpression) {
                const text = sourceFile.text.slice(node.pos, node.end).trim();
                if (text === "obj.a" || text === "(obj).a" || text === "obj.b.c") {
                    targetNodes.set(text, node);
                }
            }
            node.forEachChild(visit);
        });

        assert.equal(targetNodes.size, 3, "Should find all target property access expressions");
        for (const expr of ["obj.a", "(obj).a", "obj.b.c"] as const) {
            const node = targetNodes.get(expr);
            assert.ok(node, `Should find expression '${expr}'`);
            const type = await project.checker.getTypeAtLocation(node);
            assert.ok(type, `Should get a type for '${expr}'`);
            assert.ok(type.flags & TypeFlags.Number, `Expected '${expr}' to have number type flags, got ${type.flags}`);
        }
    });

    test("getTypeAtLocation returns call result type for private method call (issue #4041)", async () => {
        const files = {
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true, target: "esnext" } }),
            "/src/main.ts": `
type Result = { readonly value: string };

export class Cache {
    run(): Result {
        return this.#buildCapabilities();
    }

    #buildCapabilities(): Result {
        return { value: "ok" };
    }
}
`,
        };

        await using api = spawnAPI(files);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        let callNode: import("@typescript/typescript/ast").CallExpression | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isCallExpression(node)) {
                const text = sourceFile.text.slice(node.pos, node.end).trim();
                if (text === "this.#buildCapabilities()") {
                    callNode = node;
                }
            }
            node.forEachChild(visit);
        });

        assert.ok(callNode, "Should find private method call expression");
        const callType = await project.checker.getTypeAtLocation(callNode);
        const calleeType = await project.checker.getTypeAtLocation(callNode.expression);
        assert.ok(callType, "Should get type for call expression");
        assert.ok(calleeType, "Should get type for callee expression");

        const callSignatures = await project.checker.getSignaturesOfType(calleeType, SignatureKind.Call);
        assert.ok(callSignatures.length > 0, "Callee should be callable");
        const returnType = await project.checker.getReturnTypeOfSignature(callSignatures[0]);
        assert.ok(returnType, "Should get return type for private method call");
        const callExprSignatures = await project.checker.getSignaturesOfType(callType, SignatureKind.Call);

        assert.ok(callType.flags & TypeFlags.Object, `Expected call expression type to be object-like, got ${callType.flags}`);
        assert.ok(returnType.flags & TypeFlags.Object, `Expected return type to be object-like, got ${returnType.flags}`);
        assert.equal(callType.flags, returnType.flags, "Call expression type should have same flags as method return type");
        assert.equal(callExprSignatures.length, 0, "Call expression result type should not itself be callable");
    });

    test("getSignaturesOfType - call signatures", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const addPos = src.indexOf("add(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", addPos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const callSigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(callSigs.length > 0);
        const sig = callSigs[0];
        const typeCallSigs = await type.getCallSignatures();
        assert.deepEqual(typeCallSigs, callSigs);
        assert.ok((await sig.getReturnType()).flags & TypeFlags.Number);
        assert.ok((await sig.getTypeParameterAtPosition(0)).flags & TypeFlags.Number);
        assert.ok(sig.id);
        assert.ok(sig.parameters.length >= 2);
        assert.ok(sig.hasRestParameter);
        assert.ok(!sig.isConstruct);
        assert.ok(!sig.isAbstract);
    });

    test("getApparentProperties includes CallableFunction members", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("add("));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        const propertyNames = (await type.getApparentProperties()).map(property => property.name);
        assert.ok(propertyNames.includes("apply"));
        assert.ok(propertyNames.includes("call"));
        assert.ok(propertyNames.includes("bind"));
    });

    test("checker and object methods share cached results", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: createVirtualFileSystem(checkerFiles),
            collectTiming: true,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("add("));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        let signature: Signature | undefined;

        async function assertOneRequest(callback: () => Promise<void>) {
            await api.resetTimingInfo();
            await callback();
            assert.equal((await api.getTimingInfo()).totals.requestCount, 1);
        }

        await assertOneRequest(async () => {
            const properties = await type.getProperties();
            assert.strictEqual(await project.checker.getPropertiesOfType(type), properties);
        });
        await assertOneRequest(async () => {
            const signatures = await type.getCallSignatures();
            assert.strictEqual(await project.checker.getSignaturesOfType(type, SignatureKind.Call), signatures);
            signature = signatures[0];
        });
        await assertOneRequest(async () => {
            const nonNullable = await project.checker.getNonNullableType(type);
            assert.strictEqual(await type.getNonNullableType(), nonNullable);
        });
        await assertOneRequest(async () => {
            const apparentType = await type.getApparentType();
            assert.strictEqual(await project.checker.getApparentType(type), apparentType);
        });
        await assertOneRequest(async () => {
            const indexInfos = await type.getIndexInfos();
            assert.strictEqual(await project.checker.getIndexInfosOfType(type), indexInfos);
        });
        await assertOneRequest(async () => {
            assert.ok(signature);
            const returnType = await project.checker.getReturnTypeOfSignature(signature);
            assert.strictEqual(await signature.getReturnType(), returnType);
        });
    });

    test("getSignaturesOfType - construct signatures", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const classPos = src.indexOf("MyClass");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", classPos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const constructSigs = await project.checker.getSignaturesOfType(type, SignatureKind.Construct);
        assert.ok(constructSigs.length > 0);
        const sig = constructSigs[0];
        assert.ok(sig.isConstruct);
    });

    test("Signature declaration can be resolved", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const addPos = src.indexOf("add(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", addPos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const callSigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(callSigs.length > 0);
        const sig = callSigs[0];
        assert.ok(sig.declaration);
        assert.ok(isSignatureDeclaration.Handle(sig.declaration));
        const node = await sig.declaration.resolve(project);
        assert.ok(node);
        assert.ok(node.parameters);
        assert.ok(isSignatureDeclaration(node));
        // The handle remembers its canonical project, so resolve() works without an argument.
        const nodeFromCanonical = await sig.declaration.resolve();
        assert.ok(nodeFromCanonical);
        assert.ok(nodeFromCanonical.parameters);
        assert.ok(isSignatureDeclaration(nodeFromCanonical));
        assert.strictEqual(nodeFromCanonical.kind, node.kind);

        const methodPos = src.indexOf("getValue");
        const methodSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", methodPos);
        assert.ok(methodSymbol);
        assert.ok(methodSymbol.valueDeclaration);
        const methodNode = await methodSymbol.valueDeclaration.resolve(project);
        assert.ok(methodNode);
        assert.strictEqual(methodNode.parent.kind, SyntaxKind.ClassDeclaration);
        assert.strictEqual(methodNode.parent.parent.kind, SyntaxKind.SourceFile);
        // A symbol's declaration handles default to the symbol's canonical project.
        const methodNodeFromCanonical = await methodSymbol.valueDeclaration.resolve();
        assert.ok(methodNodeFromCanonical);
        assert.strictEqual(methodNodeFromCanonical.kind, methodNode.kind);
    });

    test("getSignaturesOfType - signature type parameters", async () => {
        const mainFile = `
            interface Operator<T, R> {
            }
            export declare class Observable<T> {
                lift<R>(operator: Operator<T, R>): Observable<R>;
            }
            `;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": mainFile,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const liftPos = mainFile.indexOf("lift");
        const type = await project.checker.getTypeAtPosition("/src/main.ts", liftPos);
        assert.ok(type);
        const callSigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(callSigs.length === 1, "should have exactly one call signature, found: " + callSigs.length);
        const sig = callSigs[0];
        assert.ok(sig.typeParameters?.length === 1, "should have exactly one type parameter, found: " + sig.typeParameters?.length);
        const typeParams = await sig.getTypeParameters();
        const typeParam = typeParams[0];
        assert.ok(typeParam, "should have type parameter");
        const name = (await typeParam.getSymbol())?.name;
        assert.ok(name === "R", "should be named R, instead: " + name);
        assert.ok(typeParam.flags & TypeFlags.TypeParameter, "should be a type parameter, instead flags: " + typeParam.flags);
    });

    test("Signature.getParameters() returns parameter symbols with correct names", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("add("));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const params = await sigs[0].getParameters();
        assert.equal(params.length, 3);
        assert.equal(params[0].name, "a");
        assert.equal(params[1].name, "b");
        assert.equal(params[2].name, "rest");
        assert.ok(params[0].flags & SymbolFlags.FunctionScopedVariable, `expected FunctionScopedVariable on 'a', got ${params[0].flags}`);
    });

    test("Signature.getThisParameter() returns undefined when no explicit this parameter", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("add("));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const thisParam = await sigs[0].getThisParameter();
        assert.strictEqual(thisParam, /*expected*/ undefined, "add() has no explicit this parameter");
    });

    test("Signature.getThisParameter() returns symbol for explicit this parameter", async () => {
        const src = `export function foo(this: { n: number }, x: string): void {}`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("foo("));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const thisParam = await sigs[0].getThisParameter();
        assert.ok(thisParam, "foo has an explicit this parameter");
        assert.equal(thisParam.name, "this");
        assert.ok(thisParam.flags & SymbolFlags.FunctionScopedVariable, `expected FunctionScopedVariable, got ${thisParam.flags}`);
    });

    test("Signature.getTarget() returns undefined for a non-instantiated signature", async () => {
        await using api = spawnAPI(checkerFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = checkerFiles["/src/main.ts"];
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("add("));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const target = await sigs[0].getTarget();
        assert.strictEqual(target, /*expected*/ undefined, "add() is not an instantiated signature");
    });

    test("Signature.getTarget() returns the generic source signature for an instantiated call", async () => {
        const src = `
            function identity<T>(x: T): T { return x; }
            identity<string>("hello");
        `;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        let callNode: Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isCallExpression(node)) callNode = node;
            node.forEachChild(visit);
        });
        assert.ok(callNode, "should find a call expression");
        const sig = await project.checker.getResolvedSignature(callNode);
        assert.ok(sig, "should resolve a signature for the call");
        assert.ok(sig.target !== undefined, "instantiated call should have a target ID");
        const target = await sig.getTarget();
        assert.ok(target, "getTarget() should return the generic signature");
        assert.ok(target.typeParameters && target.typeParameters.length > 0, "target should have type parameters");
    });
});

describe("Symbol - parent, members, exports", { concurrency }, () => {
    const symbolFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/mod.ts": `
export class Animal {
    name: string = "";
    speak(): void {}
}
export const value = 1;
`,
    };

    test("getMembers returns class members", async () => {
        await using api = spawnAPI(symbolFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = symbolFiles["/src/mod.ts"];
        const animalPos = src.indexOf("Animal");
        const symbol = await project.checker.getSymbolAtPosition("/src/mod.ts", animalPos);
        assert.ok(symbol);
        const members = await symbol.getMembers();
        assert.ok(members.size > 0);
        const memberNames = [...members.values()].map(m => m.name);
        assert.ok(memberNames.includes("name"), "should have 'name' member");
        assert.ok(memberNames.includes("speak"), "should have 'speak' member");
    });

    test("getExports returns module exports via sourceFile symbol", async () => {
        await using api = spawnAPI(symbolFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/mod.ts");
        assert.ok(sourceFile);
        const moduleSymbol = await project.checker.getSymbolAtLocation(sourceFile);
        assert.ok(moduleSymbol);
        const exports = await moduleSymbol.getExports();
        assert.ok(exports.size > 0);
        const exportNames = [...exports.values()].map(e => e.name);
        assert.ok(exportNames.includes("Animal"), "should export Animal");
        assert.ok(exportNames.includes("value"), "should export value");
    });

    test("getParent returns containing symbol", async () => {
        await using api = spawnAPI(symbolFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = symbolFiles["/src/mod.ts"];
        const namePos = src.indexOf("name:");
        const nameSymbol = await project.checker.getSymbolAtPosition("/src/mod.ts", namePos);
        assert.ok(nameSymbol);
        assert.equal(nameSymbol.name, "name");
        const parent = await nameSymbol.getParent();
        assert.ok(parent);
        assert.equal(parent.name, "Animal");
    });

    test("checkFlags is typed as CheckFlags", async () => {
        await using api = spawnAPI(symbolFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/mod.ts", symbolFiles["/src/mod.ts"].indexOf("Animal"));
        assert.ok(symbol);
        const checkFlags: CheckFlags = symbol.checkFlags;
        assert.equal(checkFlags & CheckFlags.Readonly, 0);
    });

    test("binder symbols are shared by file before the AST is fetched", async () => {
        await using api = spawnAPI(symbolFiles, { collectTiming: true });
        const firstSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const firstProject = firstSnapshot.getConfiguredProject("/tsconfig.json")!;
        const secondSnapshot = await firstSnapshot.update({});
        const secondProject = secondSnapshot.getConfiguredProject("/tsconfig.json")!;
        const position = symbolFiles["/src/mod.ts"].indexOf("Animal");

        await api.resetTimingInfo();
        const first = await firstProject.checker.getSymbolAtPosition("/src/mod.ts", position);
        const second = await secondProject.checker.getSymbolAtPosition("/src/mod.ts", position);
        assert.ok(first);
        assert.strictEqual(second, first);
        assert.equal((await api.getTimingInfo()).totals.sourceFilesFetched, 0);

        const declaration = await first.declarations[0].resolve(secondProject);
        assert.ok(declaration);
        assert.equal(declaration.getSourceFile().fileName, "/src/mod.ts");
        assert.equal((await api.getTimingInfo()).totals.sourceFilesFetched, 1);
        assert.equal((await getSymbol(cast(declaration, isClassDeclaration)))?.name, "Animal");
    });

    test("file-owned symbol properties do not require a snapshot or project", async () => {
        await using api = spawnAPI(symbolFiles);
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/mod.ts");
        assert.ok(sourceFile);
        await using _retained = await api.retainSourceFile(sourceFile);
        const animal = await project.checker.getSymbolAtPosition("/src/mod.ts", symbolFiles["/src/mod.ts"].indexOf("Animal"));
        assert.ok(animal);
        const storage = animal["storage"];
        // eslint-disable-next-line local/no-in-operator -- Narrow the ownership union.
        assert.ok("owner" in storage);
        assert.strictEqual(storage.owner.api, api);
        assert.deepEqual(Object.keys(storage.owner).sort(), ["api", "record"]);

        await snapshot.dispose();
        const members = await animal.getMembers();
        assert.deepEqual([...members.values()].map(symbol => symbol.name), ["name", "speak"]);
        assert.strictEqual(await members.get("name" as __String)?.getParent(), animal);
    });

    test("checker-created merged symbols remain snapshot-owned", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, files: ["/src/a.ts", "/src/b.ts"] }),
            "/src/a.ts": `namespace Merged { export const a = 1; }`,
            "/src/b.ts": `namespace Merged { export const b = 1; }`,
        });
        const firstSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const firstProject = firstSnapshot.getConfiguredProject("/tsconfig.json")!;
        const secondSnapshot = await firstSnapshot.update({});
        const secondProject = secondSnapshot.getConfiguredProject("/tsconfig.json")!;

        const first = await firstProject.checker.getSymbolAtPosition("/src/a.ts", 10);
        const second = await secondProject.checker.getSymbolAtPosition("/src/a.ts", 10);
        assert.ok(first);
        assert.ok(second);
        assert.notStrictEqual(second, first);
    });

    test("checker symbol methods merge declarations and parents in their project", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ files: ["/src/a.ts", "/src/b.ts"] }),
            "/single/tsconfig.json": JSON.stringify({ files: ["/src/a.ts"] }),
            "/src/a.ts": "namespace Merged { export const a = 1; }",
            "/src/b.ts": "namespace Merged { export const b = 1; }",
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json", "/single/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const singleProject = snapshot.getConfiguredProject("/single/tsconfig.json")!;
        const fileA = await project.program.getSourceFile("/src/a.ts");
        const fileB = await project.program.getSourceFile("/src/b.ts");
        assert.ok(fileA && fileB);
        const declarationA = cast(fileA.statements[0], isModuleDeclaration);
        const declarationB = cast(fileB.statements[0], isModuleDeclaration);
        const rawA = await getSymbol(declarationA);
        const rawB = await getSymbol(declarationB);
        assert.notStrictEqual(rawA, rawB);

        const merged = await project.checker.getSymbolOfDeclaration(declarationA);
        assert.strictEqual(await project.checker.getSymbolOfDeclaration(declarationB), merged);
        assert.strictEqual(await project.checker.getSymbolOfNode(declarationA), merged);
        assert.strictEqual(await project.checker.getMergedSymbol(rawA), merged);
        assert.strictEqual(await project.checker.getMergedSymbol(rawB), merged);
        assert.strictEqual(await project.checker.getMergedSymbol(merged), merged);
        assert.strictEqual(await singleProject.checker.getMergedSymbol(rawA), rawA);
        assert.strictEqual(await singleProject.checker.getSymbolOfDeclaration(declarationA), rawA);
        assert.equal(await project.checker.getSymbolOfNode(declarationA.name), undefined);
        assert.equal(await project.checker.getSymbolOfNode(fileA), undefined);
        assert.equal(await project.checker.getParentOfSymbol(merged), undefined);

        const member = (await rawA.getExports()).get("a" as __String);
        assert.ok(member);
        assert.strictEqual(await member.getParent(), rawA);
        assert.strictEqual(await project.checker.getParentOfSymbol(member), merged);
        assert.strictEqual(await singleProject.checker.getParentOfSymbol(member), rawA);
    });

    test("checker symbol methods late-bind computed members", async () => {
        await using api = spawnAPI({
            "/src/computed.ts": "declare const key: unique symbol;\nclass Container { [key] = 1; ordinary = 2; }\nimport {} from './missing';",
        });
        const snapshot = await api.createSnapshot({ openFiles: ["/src/computed.ts"] });
        const project = snapshot.getProjects()[0];
        const file = await project.program.getSourceFile("/src/computed.ts");
        assert.ok(file);
        const declaration = cast(file.statements[1], isClassDeclaration);
        const memberDeclaration = cast(declaration.members[0], isPropertyDeclaration);
        const raw = await getSymbol(memberDeclaration);
        const lateBound = await project.checker.getSymbolOfDeclaration(memberDeclaration);
        assert.notStrictEqual(lateBound, raw);
        assert.strictEqual(await project.checker.getSymbolOfNode(memberDeclaration), lateBound);
        const container = await project.checker.getSymbolOfDeclaration(declaration);
        assert.strictEqual(await project.checker.getParentOfSymbol(lateBound), container);
        const type = await project.checker.getDeclaredTypeOfSymbol(container);
        const property = (await type.getProperties()).find(symbol => symbol.escapedName === lateBound.escapedName);
        assert.ok(property);
        assert.strictEqual(await project.checker.getTargetSymbol(property), lateBound);
        const ordinary = cast(declaration.members[1], isPropertyDeclaration);
        assert.strictEqual(await project.checker.getSymbolOfDeclaration(ordinary), await getSymbol(ordinary));
        assert.equal(await project.checker.getSymbolOfNode(file.statements[2]), undefined);
    });

    test("snapshot-owned symbols resolve cached file-owned parents", async () => {
        const source = `interface Box<T> { value: T; }\ndeclare const box: Box<string>;\nbox;`;
        await using api = spawnAPI({ "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, files: ["/src/box.ts"] }), "/src/box.ts": source }, { collectTiming: true });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const box = await project.checker.getSymbolAtPosition("/src/box.ts", source.indexOf("Box"));
        assert.ok(box);
        const boxType = await project.checker.getTypeAtPosition("/src/box.ts", source.lastIndexOf("box"));
        assert.ok(boxType);
        const [value] = await boxType.getProperties();
        assert.ok(value);
        assert.ok(value.checkFlags & CheckFlags.Instantiated);

        await api.resetTimingInfo();
        assert.strictEqual(await value.getParent(), box);
        assert.equal((await api.getTimingInfo()).totals.requestCount, 0);
    });

    test("node handles are lazily interned within a snapshot", async () => {
        const source = `interface Box<T> { value: T; method(value: T): T; extra: T; }
declare const first: Box<string>;
declare const second: Box<number>;
first;
second;`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ files: ["/index.ts"] }),
            "/other/tsconfig.json": JSON.stringify({ files: ["/index.ts"] }),
            "/index.ts": source,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json", "/other/tsconfig.json"] });
        const registry = (snapshot as unknown as {
            snapshotRegistry: { nodeHandles: Map<string, unknown>; };
        }).snapshotRegistry;
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const otherProject = snapshot.getConfiguredProject("/other/tsconfig.json")!;
        const firstType = await project.checker.getTypeAtPosition("/index.ts", source.lastIndexOf("first"));
        const secondType = await otherProject.checker.getTypeAtPosition("/index.ts", source.lastIndexOf("second"));
        assert.ok(firstType && secondType);
        const [firstValue, firstMethod, firstExtra] = await firstType.getProperties();
        const [secondValue, secondMethod] = await secondType.getProperties();
        assert.ok(firstValue.checkFlags & CheckFlags.Instantiated);
        assert.ok(secondValue.checkFlags & CheckFlags.Instantiated);
        assert.equal(registry.nodeHandles.size, 0);

        const handle = firstValue.declarations[0];
        assert.ok(handle);
        assert.strictEqual(handle, firstValue.valueDeclaration);
        assert.strictEqual(handle, secondValue.declarations[0]);
        assert.strictEqual(handle, secondValue.valueDeclaration);
        assert.strictEqual(await handle.resolve(), await handle.resolve(otherProject));

        const firstMethodType = await project.checker.getTypeOfSymbol(firstMethod);
        const secondMethodType = await otherProject.checker.getTypeOfSymbol(secondMethod);
        const [firstSignature] = await firstMethodType.getCallSignatures();
        const [secondSignature] = await secondMethodType.getCallSignatures();
        assert.ok(firstSignature.declaration);
        assert.strictEqual(firstSignature.declaration, secondSignature.declaration);
        assert.strictEqual(firstSignature.declaration, firstMethod.declarations[0]);
        assert.strictEqual(firstSignature.declaration, secondMethod.declarations[0]);

        const updated = await snapshot.update({});
        const updatedProject = updated.getConfiguredProject("/tsconfig.json")!;
        const updatedType = await updatedProject.checker.getTypeAtPosition("/index.ts", source.lastIndexOf("first"));
        assert.ok(updatedType);
        const [updatedValue] = await updatedType.getProperties();
        const updatedHandle = updatedValue.declarations[0];
        assert.notStrictEqual(updatedHandle, handle);
        assert.equal(updatedHandle.sourceFileId, handle.sourceFileId);
        await snapshot.dispose();
        assert.equal(registry.nodeHandles.size, 0);
        assert.ok(firstExtra.valueDeclaration);
        assert.equal(registry.nodeHandles.size, 0);
        assert.ok(await updatedHandle.resolve());
        await updated.dispose();
    });

    test("compact symbol references retain reused file-owned symbols", async () => {
        const source = `interface Box<T> { value: T; }\ndeclare const box: Box<string>;\nbox;`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, files: ["/src/box.ts"] }),
            "/src/box.ts": source,
        });
        const firstSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const firstProject = firstSnapshot.getConfiguredProject("/tsconfig.json")!;
        // Create the second snapshot before the first symbol response populates
        // the client cache. This ensures its registry has no direct retain on
        // the record that will be discovered through the compact reference.
        const secondSnapshot = await firstSnapshot.update({});
        const secondProject = secondSnapshot.getConfiguredProject("/tsconfig.json")!;

        const box = await firstProject.checker.getSymbolAtPosition("/src/box.ts", source.indexOf("Box"));
        assert.ok(box);
        const boxType = await secondProject.checker.getTypeAtPosition("/src/box.ts", source.lastIndexOf("box"));
        assert.ok(boxType);
        const [value] = await boxType.getProperties();
        assert.ok(value);
        assert.ok(value.checkFlags & CheckFlags.Instantiated);

        // The instantiated property belongs to the second snapshot, but its
        // compact parent reference finds `box` in the record retained only by
        // the first snapshot. Resolving the reference borrows the wrapper into
        // the second registry and must retain its record for that registry's
        // lifetime.
        const boxFromSecondSnapshot = await value.getParent();
        assert.strictEqual(boxFromSecondSnapshot, box);
        await firstSnapshot.dispose();

        // If the compact lookup did not establish ownership, disposing the
        // first snapshot evicts the record. The next lookup then interns a new
        // wrapper for the same binder symbol instead of returning the wrapper
        // already obtained through the still-live second snapshot.
        const parentAfterDisposal = await value.getParent();
        await secondSnapshot.dispose();
        assert.strictEqual(parentAfterDisposal, boxFromSecondSnapshot);
        await assert.rejects(value.getParent(), /Project object registry is disposed/); // @sync: assert.throws(() => value.getParent(), /Project object registry is disposed/);
    });

    test("file-owned declarations resolve without the snapshot that observed them", async () => {
        await using api = spawnAPI(symbolFiles);
        const firstSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const firstProject = firstSnapshot.getConfiguredProject("/tsconfig.json")!;
        // Keeps the server AST alive after the observing snapshot is disposed.
        await using _secondSnapshot = await firstSnapshot.update({});
        const animal = await firstProject.checker.getSymbolAtPosition("/src/mod.ts", symbolFiles["/src/mod.ts"].indexOf("Animal"));
        assert.ok(animal);
        await firstSnapshot.dispose();

        const declaration = await animal.declarations[0].resolve();
        assert.ok(declaration && isClassDeclaration(declaration));
        assert.equal(declaration.name?.text, "Animal");
    });

    test("file-owned symbols are accepted by later checkers while their file is unchanged", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({ ...symbolFiles, "/src/other.ts": `export const other = 1;` });
        await using api = disposableAPI;
        const firstSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const animal = await firstSnapshot.getConfiguredProject("/tsconfig.json")!.checker.getSymbolAtPosition("/src/mod.ts", symbolFiles["/src/mod.ts"].indexOf("Animal"));
        assert.ok(animal);

        fs.writeFile(toRootedFilePath("/src/other.ts", /*currentDirectory*/ undefined), `export const other = 2;`);
        const secondSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"], fileNotifications: { changed: ["/src/other.ts"] } });
        const type = await secondSnapshot.getConfiguredProject("/tsconfig.json")!.checker.getTypeOfSymbol(animal);
        assert.ok(type);
        assert.strictEqual(await type.getSymbol(), animal);
    });

    test("file-owned symbols are rejected by checkers whose program has a different version of their file", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS(symbolFiles);
        await using api = disposableAPI;
        const firstSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const animal = await firstSnapshot.getConfiguredProject("/tsconfig.json")!.checker.getSymbolAtPosition("/src/mod.ts", symbolFiles["/src/mod.ts"].indexOf("Animal"));
        assert.ok(animal);

        fs.writeFile(toRootedFilePath("/src/mod.ts", /*currentDirectory*/ undefined), `${symbolFiles["/src/mod.ts"]}\nexport const added = 2;`);
        const secondSnapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"], fileNotifications: { changed: ["/src/mod.ts"] } });
        const secondProject = secondSnapshot.getConfiguredProject("/tsconfig.json")!;
        await assert.rejects(secondProject.checker.getTypeOfSymbol(animal), /source file is not part of the requested program/); // @sync: assert.throws(() => secondProject.checker.getTypeOfSymbol(animal), /source file is not part of the requested program/);
    });
});

describe("Type - getSymbol", { concurrency }, () => {
    test("getSymbol returns the symbol of a type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/types.ts": `
export class Foo {
    x: number = 0;
}
export const instance: Foo = new Foo();
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport class Foo {\n    x: number = 0;\n}\nexport const instance: Foo = new Foo();\n`;
        const instancePos = src.indexOf("instance");
        const symbol = await project.checker.getSymbolAtPosition("/src/types.ts", instancePos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const typeSymbol = await type.getSymbol();
        assert.ok(typeSymbol);
        assert.equal(typeSymbol.name, "Foo");
        const fooSymbol = await project.checker.getSymbolAtPosition("/src/types.ts", src.indexOf("Foo"));
        assert.strictEqual(typeSymbol, fooSymbol);
    });
});

describe("Type - sub-property fetchers", { concurrency }, () => {
    const typeFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true, target: "esnext" } }),
        "/src/types.ts": `
export const arr: Array<number> = [1, 2, 3];
export const union: string | number = "hello";
export const intersection: { a: number } & { b: string } = { a: 1, b: "hi" };
export type KeyOf<T> = keyof T;
export type Lookup<T, K extends keyof T> = T[K];
export type Cond<T> = T extends string ? "yes" : "no";
export type Mapped<T> = { [K in keyof T as \`get\${Capitalize<string & K>}\`]: T[K] };
export type MappedUnion<T> = Mapped<T> | string;
export const tpl: \`hello \${string}\` = "hello world";
export type Upper = Uppercase<"hello">;
export const tuple: readonly [number, string?, ...boolean[]] = [1];
`,
    };

    async function getTypeAtName(api: API, name: string) {
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = typeFiles["/src/types.ts"];
        const pos = src.indexOf(name);
        assert.ok(pos >= 0, `Could not find "${name}" in source`);
        const symbol = await project.checker.getSymbolAtPosition("/src/types.ts", pos);
        assert.ok(symbol, `No symbol found at "${name}"`);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type, `No type found for symbol "${name}"`);
        return { type, project, snapshot, api };
    }

    test("TypeReference.getTarget() returns the generic target", async () => {
        const { type, api: disposableAPI } = await getTypeAtName(spawnAPI(typeFiles), "arr:");
        await using _api = disposableAPI;

        assert.ok(type.flags & TypeFlags.Object);
        const ref = type as TypeReference;
        assert.ok(ref.objectFlags & ObjectFlags.Reference);
        assert.equal(type.isObjectType(), true);
        assert.equal(type.isTypeReference(), true);
        assert.equal(type.isLiteralType(), false);
        const target = await ref.getTarget();
        assert.ok(target);
        assert.ok(target.flags & TypeFlags.Object);
        const typeParameters = await target.getTypeParameters();
        assert.ok(typeParameters);
        assert.equal(typeParameters.length, 1);
        const properties = await type.getProperties();
        assert.ok(properties.some(property => property.name === "length"));
        assert.equal((await type.getProperty("length"))?.name, "length");
        assert.ok((await type.getApparentProperties()).length >= properties.length);
        assert.strictEqual(await type.getNonNullableType(), type);
    });

    test("UnionOrIntersectionType.getTypes() returns union members", async () => {
        const { type, api: disposableAPI } = await getTypeAtName(spawnAPI(typeFiles), "union:");
        await using _api = disposableAPI;

        assert.ok(type.flags & TypeFlags.Union);
        const union = type as UnionOrIntersectionType;
        const types = await union.getTypes();
        assert.ok(types.length >= 2);
        assert.strictEqual(await union.getTypes(), types);
        assert.equal(type.isUnionType(), true);
        assert.equal(type.isIntersectionType(), false);
    });

    test("UnionType.getOrigin() preserves named unions without fabricating origins", async () => {
        const source = `
export type Size = "small" | "medium" | "large";
export declare const orNull: Size | null;
export declare const plain: string | number;
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/index.ts": source,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sizeSymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("Size"));
        assert.ok(sizeSymbol);
        const size = await project.checker.getDeclaredTypeOfSymbol(sizeSymbol);
        const symbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("orNull"));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type.isUnionType());
        const members = await type.getTypes();
        assert.equal(members.length, 4);
        assert.ok(members.every(member => member.isStringLiteralType() || member.flags === TypeFlags.Null));

        const origin = await type.getOrigin();
        assert.ok(origin?.isUnionType());
        assert.notStrictEqual(origin, type);
        assert.strictEqual(await type.getOrigin(), origin);
        const originalMembers = await origin.getTypes();
        assert.equal(originalMembers.length, 2);
        assert.ok(originalMembers.includes(size));
        assert.ok(originalMembers.some(member => member.flags === TypeFlags.Null));
        assert.strictEqual(await size.getAliasSymbol(), sizeSymbol);
        assert.ok(size.isUnionType());
        assert.equal(await size.getOrigin(), undefined);
        assert.equal(await origin.getOrigin(), undefined);

        const plainSymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("plain"));
        assert.ok(plainSymbol);
        const plain = await project.checker.getTypeOfSymbol(plainSymbol);
        assert.ok(plain.isUnionType());
        assert.equal(await plain.getOrigin(), undefined);
    });

    test("UniqueESSymbolType exposes escaped names and supports narrowing guards", async () => {
        const source = `
export declare const __key: unique symbol;
export declare const other: unique symbol;
export interface Keyed { [__key]: number; [other]: string; }
export declare const either: typeof __key | typeof other;
declare class Holder { static readonly [__key]: unique symbol; }
export declare const nested: typeof Holder[typeof __key];
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true, target: "esnext" } }),
            "/index.ts": source,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const keySymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("__key"));
        const otherSymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("other"));
        const keyedSymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("Keyed"));
        const eitherSymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("either"));
        assert.ok(keySymbol && otherSymbol && keyedSymbol && eitherSymbol);
        const key = await project.checker.getTypeOfSymbol(keySymbol);
        const other = await project.checker.getTypeOfSymbol(otherSymbol);
        assert.ok(key.isUniqueESSymbolType());
        assert.ok(isUniqueESSymbolType(other));
        const narrowedKey: UniqueESSymbolType = key;
        const narrowedOther: UniqueESSymbolType = other;
        const escapedName: __String = narrowedKey.escapedName;
        assert.match(escapedName, /^__@__key@\d+$/);
        assert.match(narrowedOther.escapedName, /^__@other@\d+$/);
        assert.notEqual(escapedName, narrowedOther.escapedName);
        assert.strictEqual(await key.getSymbol(), keySymbol);
        assert.equal(key.isLiteralType(), false);
        const keyed = await project.checker.getDeclaredTypeOfSymbol(keyedSymbol);
        const properties = await keyed.getProperties();
        assert.deepEqual(properties.map(property => property.escapedName).sort(), [escapedName, other.escapedName].sort());

        const nestedSymbol = await project.checker.getSymbolAtPosition("/index.ts", source.indexOf("nested"));
        assert.ok(nestedSymbol);
        const nested = await project.checker.getTypeOfSymbol(nestedSymbol);
        assert.ok(nested.isUniqueESSymbolType());
        assert.match(nested.escapedName, /^__@__@__key@\d+@\d+$/);
        assert.ok(nested.escapedName.includes(escapedName));

        const negatives = [
            await project.checker.getESSymbolType(),
            await project.checker.getStringLiteralType("key"),
            keyed,
            await project.checker.getTypeOfSymbol(eitherSymbol),
        ];
        for (const type of negatives) {
            assert.equal(type.isUniqueESSymbolType(), false);
            assert.equal(isUniqueESSymbolType(type), false);
        }
    });

    test("UnionOrIntersectionType.getTypes() returns intersection members", async () => {
        const { type, api: disposableAPI } = await getTypeAtName(spawnAPI(typeFiles), "intersection:");
        await using _api = disposableAPI;

        assert.ok(type.flags & TypeFlags.Intersection);
        const inter = type as UnionOrIntersectionType;
        const types = await inter.getTypes();
        assert.ok(types.length >= 2);
    });

    test("UnionOrIntersectionType.getTypes() on a wrongly-cast type returns undefined without hitting the server", async () => {
        const src = `export const s: string = ""; export const u: string | number = "";`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        // `string` is neither a union/intersection nor a template literal type,
        // so it has no constituent types. The client guards on the type's flags
        // and returns undefined without ever sending a request the server cannot satisfy.
        const sSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("s:"));
        assert.ok(sSymbol);
        const sType = await project.checker.getTypeOfSymbol(sSymbol);
        assert.ok(sType);
        assert.equal(await (sType as unknown as UnionOrIntersectionType).getTypes(), undefined);

        // A real union still returns its constituents.
        const uSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("u:"));
        assert.ok(uSymbol);
        const uType = await project.checker.getTypeOfSymbol(uSymbol);
        assert.ok(uType);
        assert.equal((await (uType as UnionOrIntersectionType).getTypes()).length, 2);
    });

    test("IndexType.getTarget() returns the target type", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.resolveName("KeyOf", SymbolFlags.TypeAlias, { document: "/src/types.ts", position: 0 });
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        // KeyOf<T> = keyof T — this is an IndexType
        assert.ok(type.flags & TypeFlags.Index, `Expected IndexType, got flags ${type.flags}`);
        const indexType = type as IndexType;
        const target = await indexType.getTarget();
        assert.ok(target);
    });

    test("IndexedAccessType.getObjectType() and getIndexType()", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.resolveName("Lookup", SymbolFlags.TypeAlias, { document: "/src/types.ts", position: 0 });
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.IndexedAccess, `Expected IndexedAccessType, got flags ${type.flags}`);
        const ia = type as IndexedAccessType;
        assert.equal(type.isIndexedAccessType(), true);
        const objectType = await ia.getObjectType();
        assert.ok(objectType);
        const indexType = await ia.getIndexType();
        assert.ok(indexType);
    });

    test("ConditionalType.getCheckType() and getExtendsType()", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.resolveName("Cond", SymbolFlags.TypeAlias, { document: "/src/types.ts", position: 0 });
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Conditional, `Expected ConditionalType, got flags ${type.flags}`);
        const cond = type as ConditionalType;
        assert.equal(type.isConditionalType(), true);
        const checkType = await cond.getCheckType();
        assert.ok(checkType);
        const extendsType = await cond.getExtendsType();
        assert.ok(extendsType);
    });

    test("ConditionalType.getRoot() exposes the original definition", async context => {
        const source = `
            type Unwrap<T> = T extends { value: infer U } ? U : never;
            type Deferred<X> = Unwrap<X>;
        `;
        await using api = spawnAPI({ ...typeFiles, "/src/types.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = (await snapshot.getConfiguredProject("/tsconfig.json"))!;
        const checker = project.checker;
        const type = await checker.getTypeAtPosition("/src/types.ts", source.indexOf("Unwrap"));
        assert.ok(type?.isConditionalType());
        const root = await type.getRoot();
        assert.equal((await root.node.resolve())?.kind, SyntaxKind.ConditionalType);
        assert.equal(root.isDistributive, true);
        assert.equal(root.checkType, await type.getCheckType());
        assert.equal(root.extendsType, await type.getExtendsType());
        assert.equal(root.inferTypeParameters.length, 1);
        assert.ok(root.inferTypeParameters[0].isTypeParameter());
        assert.equal(root.outerTypeParameters.length, 1);
        assert.ok(root.outerTypeParameters[0].isTypeParameter());
        assert.ok(root.alias);
        assert.equal(root.alias.symbol, await type.getAliasSymbol());
        assert.equal(root.alias.typeArguments[0], (await type.getAliasTypeArguments())[0]);

        const deferred = await checker.getTypeAtPosition("/src/types.ts", source.indexOf("Deferred"));
        assert.ok(deferred?.isConditionalType());
        assert.notEqual(deferred, type);
        // @ts-ignore -- Internal client requests are exercised by source tests.
        const client = api.client;
        const request = context.mock.method(client, "apiRequest");
        assert.equal(await deferred.getRoot(), root);
        assert.equal(request.mock.callCount(), 0);
    });

    test("ConditionalType.getTrueType() and getFalseType()", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.resolveName("Cond", SymbolFlags.TypeAlias, { document: "/src/types.ts", position: 0 });
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Conditional, `Expected ConditionalType, got flags ${type.flags}`);

        const trueType = await (type as ConditionalType).getTrueType();
        assert.ok(trueType, "should return the true-branch type");
        assert.ok(trueType.flags & TypeFlags.StringLiteral, `Expected StringLiteral for true branch, got flags ${trueType.flags}`);
        assert.equal((trueType as LiteralType).value, "yes");

        const falseType = await (type as ConditionalType).getFalseType();
        assert.ok(falseType, "should return the false-branch type");
        assert.ok(falseType.flags & TypeFlags.StringLiteral, `Expected StringLiteral for false branch, got flags ${falseType.flags}`);
        assert.equal((falseType as LiteralType).value, "no");
    });

    test("MappedType exposes its component types", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.resolveName("Mapped", SymbolFlags.TypeAlias, { document: "/src/types.ts", position: 0 });
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(type.isMappedType(), true);
        const mapped = type as MappedType;
        assert.ok((await mapped.getTypeParameter()).flags & TypeFlags.TypeParameter);
        assert.ok(await mapped.getConstraintType());
        assert.ok(await mapped.getNameType());
        assert.ok(await mapped.getTemplateType());
    });

    test("MappedType returned as a union constituent exposes its component types", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.resolveName("MappedUnion", SymbolFlags.TypeAlias, { document: "/src/types.ts", position: 0 });
        assert.ok(symbol);
        const union = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(union);
        const mapped = (await (union as UnionOrIntersectionType).getTypes()).find(type => type.isMappedType());
        assert.ok(mapped);
        assert.ok((await mapped.getTypeParameter()).flags & TypeFlags.TypeParameter);
        assert.ok(await mapped.getConstraintType());
        assert.ok(await mapped.getNameType());
        assert.ok(await mapped.getTemplateType());
    });

    test("TemplateLiteralType.texts and getTypes()", async () => {
        const { type, api: disposableAPI } = await getTypeAtName(spawnAPI(typeFiles), "tpl:");
        await using _api = disposableAPI;

        assert.ok(type.flags & TypeFlags.TemplateLiteral, `Expected TemplateLiteralType, got flags ${type.flags}`);
        const tpl = type as TemplateLiteralType;
        assert.ok(tpl.texts);
        assert.ok(tpl.texts.length >= 2);
        assert.equal(tpl.texts[0], "hello ");
        const types = await tpl.getTypes();
        assert.ok(types.length >= 1);
    });

    test("StringMappingType.getTarget() returns the mapped type", async () => {
        await using api = spawnAPI(typeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = typeFiles["/src/types.ts"];
        const pos = src.indexOf("Upper");
        const symbol = await project.checker.getSymbolAtPosition("/src/types.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        // Uppercase<"hello"> may resolve to a StringMappingType or a string literal
        if (type.flags & TypeFlags.StringMapping) {
            const sm = type as StringMappingType;
            const target = await sm.getTarget();
            assert.ok(target);
        }
        // If it resolved to "HELLO" literal, that's fine too — it means eager evaluation
    });

    test("tuple metadata is owned by tuple targets", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
declare function empty(value: readonly []): void;
declare function nonempty(value: readonly [number]): void;
declare function array(value: readonly number[]): void;
empty([]);
nonempty([1]);
array([]);
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        const arrayLiterals: Node[] = [];
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.ArrayLiteralExpression) {
                arrayLiterals.push(node);
            }
            node.forEachChild(visit);
        });
        assert.equal(arrayLiterals.length, 3);

        for (const [index, expectedFixedLength] of [0, 1].entries()) {
            const type = await project.checker.getTypeAtLocation(arrayLiterals[index]);
            assert.equal(await project.checker.isTupleType(type), true);
            assert.equal(await project.checker.isTupleTypeTarget(type), false);
            assert.equal(type.isTupleType(), true);
            assert.equal(type.isTupleTypeTarget(), false);
            assert.ok(type.isTupleType());
            assert.equal((type as { fixedLength?: unknown; }).fixedLength, undefined);

            const target = await type.getTarget();
            assert.ok(target.objectFlags & ObjectFlags.Tuple);
            assert.equal(await project.checker.isTupleType(target), true);
            assert.equal(await project.checker.isTupleTypeTarget(target), true);
            assert.equal(target.isTupleType(), true);
            assert.equal(target.isTupleTypeTarget(), true);
            assert.ok(target.isTupleTypeTarget());
            assert.equal(target.fixedLength, expectedFixedLength);
            assert.equal(target.elementFlags.length, expectedFixedLength);
            assert.equal(target.readonly, false);
        }

        const arrayType = await project.checker.getTypeAtLocation(arrayLiterals[2]);
        assert.equal(await project.checker.isTupleType(arrayType), false);
        assert.equal(await project.checker.isTupleTypeTarget(arrayType), false);
        assert.equal(arrayType.isTupleType(), false);
        assert.equal(arrayType.isTupleTypeTarget(), false);
    });

    test("tuple targets expose labeled element declarations", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export function gh1449<T extends [foo: any, bar?: any]>(a: T): T {
    return a;
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const functionDeclaration = sourceFile.statements.find(isFunctionDeclaration);
        assert.ok(functionDeclaration);
        const constraint = functionDeclaration.typeParameters?.[0].constraint;
        assert.ok(constraint);

        const type = await project.checker.getTypeFromTypeNode(constraint);
        assert.ok(type.isTupleType());
        const target = await type.getTarget();
        const declarations = target.labeledElementDeclarations;
        assert.ok(declarations);
        assert.equal(declarations.length, 2);

        const names: string[] = [];
        for (const handle of declarations) {
            assert.ok(handle);
            assert.equal(handle.kind, SyntaxKind.NamedTupleMember);
            const declaration = await handle.resolve();
            assert.ok(declaration);
            assert.ok(isIdentifier(declaration.name));
            names.push(declaration.name.text);
        }
        assert.deepEqual(names, ["foo", "bar"]);
    });
});

describe("Checker - intrinsic type getters", { concurrency }, () => {
    const intrinsicFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/main.ts": `export const x = 1;`,
    };

    test("getAnyType returns a type with Any flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getAnyType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Any);
    });

    test("getStringType returns a type with String flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getStringType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.String);
    });

    test("getNumberType returns a type with Number flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getNumberType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Number);
    });

    test("getBooleanType returns a type with Boolean flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getBooleanType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Boolean);
    });

    test("getVoidType returns a type with Void flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getVoidType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Void);
    });

    test("getUndefinedType returns a type with Undefined flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getUndefinedType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Undefined);
    });

    test("getNullType returns a type with Null flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getNullType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Null);
    });

    test("getNeverType returns a type with Never flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getNeverType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Never);
    });

    test("getUnknownType returns a type with Unknown flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getUnknownType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Unknown);
    });

    test("getBigIntType returns a type with BigInt flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getBigIntType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.BigInt);
    });

    test("getESSymbolType returns a type with ESSymbol flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getESSymbolType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.ESSymbol);
    });

    test("getNonPrimitiveType returns a type with NonPrimitive flag", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getNonPrimitiveType();
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.NonPrimitive);
    });
});

describe("Checker - literal and nullable type getters", { concurrency }, () => {
    const intrinsicFiles = {
        "/tsconfig.json": "{}",
        "/src/main.ts": `export const x = 1;`,
    };

    test("getStringLiteralType returns a StringLiteral type with the given value", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getStringLiteralType("hello");
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.StringLiteral);
        assert.equal((type as LiteralType).value, "hello");

        // The checker caches literal types, so asking for the same value twice should
        // yield the same underlying type.
        const type2 = await project.checker.getStringLiteralType("hello");
        assert.equal(type2.id, type.id);
    });

    test("getNumberLiteralType returns a NumberLiteral type with the given value", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getNumberLiteralType(42);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.NumberLiteral);
        assert.equal((type as NumberLiteralType).value, 42);

        const negType = await project.checker.getNumberLiteralType(-1.5);
        assert.ok(negType.flags & TypeFlags.NumberLiteral);
        assert.equal((negType as NumberLiteralType).value, -1.5);

        // NaN/Infinity/-Infinity can't survive a plain JSON round-trip (they
        // serialize to null), so the API must encode/decode them explicitly.
        const nanType = await project.checker.getNumberLiteralType(NaN);
        assert.ok(nanType.flags & TypeFlags.NumberLiteral);
        assert.ok(Number.isNaN((nanType as NumberLiteralType).value));

        const posInfType = await project.checker.getNumberLiteralType(Infinity);
        assert.ok(posInfType.flags & TypeFlags.NumberLiteral);
        assert.equal((posInfType as NumberLiteralType).value, Infinity);

        const negInfType = await project.checker.getNumberLiteralType(-Infinity);
        assert.ok(negInfType.flags & TypeFlags.NumberLiteral);
        assert.equal((negInfType as NumberLiteralType).value, -Infinity);
    });

    test("getBigIntLiteralType returns a BigIntLiteral type with the given value (positive, negative, zero)", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const posType = await project.checker.getBigIntLiteralType(123n);
        assert.ok(posType.flags & TypeFlags.BigIntLiteral);
        assert.equal((posType as BigIntLiteralType).value, 123n);

        const negType = await project.checker.getBigIntLiteralType(-123n);
        assert.ok(negType.flags & TypeFlags.BigIntLiteral);
        assert.equal((negType as BigIntLiteralType).value, -123n);

        const zeroType = await project.checker.getBigIntLiteralType(0n);
        assert.ok(zeroType.flags & TypeFlags.BigIntLiteral);
        assert.equal((zeroType as BigIntLiteralType).value, 0n);
    });

    test("getNullableType adds Undefined and/or Null to a type", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const stringType = await project.checker.getStringType();

        const withUndefined = await project.checker.getNullableType(stringType, TypeFlags.Undefined);
        assert.ok(withUndefined.flags & TypeFlags.Union, `Expected union, got flags ${withUndefined.flags}`);

        const withNull = await project.checker.getNullableType(stringType, TypeFlags.Null);
        assert.ok(withNull.flags & TypeFlags.Union, `Expected union, got flags ${withNull.flags}`);

        const withBoth = await project.checker.getNullableType(stringType, TypeFlags.Undefined | TypeFlags.Null);
        assert.ok(withBoth.flags & TypeFlags.Union, `Expected union, got flags ${withBoth.flags}`);

        // Adding no flags should just return the original type unchanged.
        const withNeither = await project.checker.getNullableType(stringType, 0);
        assert.equal(withNeither.id, stringType.id);
    });

    test("getFalseType returns the false type", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const falseType = await project.checker.getFalseType();
        assert.ok(falseType.flags & TypeFlags.BooleanLiteral);
        assert.equal((falseType as LiteralType).value, false);
    });

    test("getTrueType returns the true type", async () => {
        await using api = spawnAPI(intrinsicFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const trueType = await project.checker.getTrueType();
        assert.ok(trueType.flags & TypeFlags.BooleanLiteral);
        assert.equal((trueType as LiteralType).value, true);
    });
});

describe("Checker - multi-project type ID uniqueness", { concurrency }, () => {
    test("intrinsic types from 3 projects in the same snapshot have non-colliding IDs", async () => {
        await using api = spawnAPI({
            "/proj1/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/proj1/src/index.ts": `export const x = 1;`,
            "/proj2/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/proj2/src/index.ts": `export const y = "hello";`,
            "/proj3/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/proj3/src/index.ts": `export const z = true;`,
        });

        const snapshot = await api.createSnapshot({
            openProjects: ["/proj1/tsconfig.json", "/proj2/tsconfig.json", "/proj3/tsconfig.json"],
        });

        const proj1 = snapshot.getConfiguredProject("/proj1/tsconfig.json")!;
        const proj2 = snapshot.getConfiguredProject("/proj2/tsconfig.json")!;
        const proj3 = snapshot.getConfiguredProject("/proj3/tsconfig.json")!;
        assert.ok(proj1, "proj1 should be in final snapshot");
        assert.ok(proj2, "proj2 should be in final snapshot");
        assert.ok(proj3, "proj3 should be in final snapshot");

        // Fetch several intrinsic types from each checker.
        // If type IDs collide across checkers, registerType panics → API error.
        const num1 = await proj1.checker.getNumberType();
        const str1 = await proj1.checker.getStringType();
        const bool1 = await proj1.checker.getBooleanType();
        const any1 = await proj1.checker.getAnyType();
        const num2 = await proj2.checker.getNumberType();
        const str2 = await proj2.checker.getStringType();
        const bool2 = await proj2.checker.getBooleanType();
        const any2 = await proj2.checker.getAnyType();
        const num3 = await proj3.checker.getNumberType();
        const str3 = await proj3.checker.getStringType();
        const bool3 = await proj3.checker.getBooleanType();
        const any3 = await proj3.checker.getAnyType();

        assert.ok(num1.flags & TypeFlags.Number, "proj1 number type");
        assert.ok(str1.flags & TypeFlags.String, "proj1 string type");
        assert.ok(bool1.flags & TypeFlags.Boolean, "proj1 boolean type");
        assert.ok(any1.flags & TypeFlags.Any, "proj1 any type");

        assert.ok(num2.flags & TypeFlags.Number, "proj2 number type");
        assert.ok(str2.flags & TypeFlags.String, "proj2 string type");
        assert.ok(bool2.flags & TypeFlags.Boolean, "proj2 boolean type");
        assert.ok(any2.flags & TypeFlags.Any, "proj2 any type");

        assert.ok(num3.flags & TypeFlags.Number, "proj3 number type");
        assert.ok(str3.flags & TypeFlags.String, "proj3 string type");
        assert.ok(bool3.flags & TypeFlags.Boolean, "proj3 boolean type");
        assert.ok(any3.flags & TypeFlags.Any, "proj3 any type");
    });

    test("symbol and signature handles from 3 projects in the same snapshot have non-colliding IDs", async () => {
        await using api = spawnAPI({
            "/proj1/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/proj1/src/index.ts": `export function add(a: number, b: number): number { return a + b; }`,
            "/proj2/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/proj2/src/index.ts": `export function greet(name: string): string { return "hello " + name; }`,
            "/proj3/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/proj3/src/index.ts": `export function toggle(b: boolean): boolean { return !b; }`,
        });

        const snapshot = await api.createSnapshot({
            openProjects: ["/proj1/tsconfig.json", "/proj2/tsconfig.json", "/proj3/tsconfig.json"],
        });

        const proj1 = snapshot.getConfiguredProject("/proj1/tsconfig.json")!;
        const proj2 = snapshot.getConfiguredProject("/proj2/tsconfig.json")!;
        const proj3 = snapshot.getConfiguredProject("/proj3/tsconfig.json")!;

        // Get a symbol from each project (exercises symbol registry)
        const src1 = `export function add(a: number, b: number): number { return a + b; }`;
        const src2 = `export function greet(name: string): string { return "hello " + name; }`;
        const src3 = `export function toggle(b: boolean): boolean { return !b; }`;

        const sym1 = await proj1.checker.getSymbolAtPosition("/proj1/src/index.ts", src1.indexOf("add"));
        const sym2 = await proj2.checker.getSymbolAtPosition("/proj2/src/index.ts", src2.indexOf("greet"));
        const sym3 = await proj3.checker.getSymbolAtPosition("/proj3/src/index.ts", src3.indexOf("toggle"));
        assert.ok(sym1, "proj1 symbol");
        assert.ok(sym2, "proj2 symbol");
        assert.ok(sym3, "proj3 symbol");
        assert.equal(sym1.name, "add", "proj1 symbol name");
        assert.equal(sym2.name, "greet", "proj2 symbol name");
        assert.equal(sym3.name, "toggle", "proj3 symbol name");

        // Get type of each symbol, then signatures (exercises type + signature registries)
        const type1 = await proj1.checker.getTypeOfSymbol(sym1);
        const type2 = await proj2.checker.getTypeOfSymbol(sym2);
        const type3 = await proj3.checker.getTypeOfSymbol(sym3);
        assert.ok(type1, "proj1 function type");
        assert.ok(type2, "proj2 function type");
        assert.ok(type3, "proj3 function type");

        const sigs1 = await proj1.checker.getSignaturesOfType(type1, SignatureKind.Call);
        const sigs2 = await proj2.checker.getSignaturesOfType(type2, SignatureKind.Call);
        const sigs3 = await proj3.checker.getSignaturesOfType(type3, SignatureKind.Call);
        assert.equal(sigs1.length, 1, "proj1 has 1 call signature");
        assert.equal(sigs2.length, 1, "proj2 has 1 call signature");
        assert.equal(sigs3.length, 1, "proj3 has 1 call signature");
        assert.equal(sigs1[0].parameters.length, 2, "proj1 add() has 2 params");
        assert.equal(sigs2[0].parameters.length, 1, "proj2 greet() has 1 param");
        assert.equal(sigs3[0].parameters.length, 1, "proj3 toggle() has 1 param");
    });
});

describe("Checker - getBaseTypeOfLiteralType", { concurrency }, () => {
    test("number literal widens to number", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const x = 42;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const x = 42;`;
        const pos = src.indexOf("x =");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const literalType = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(literalType);
        assert.ok(literalType.flags & TypeFlags.NumberLiteral);
        const baseType = await project.checker.getBaseTypeOfLiteralType(literalType);
        assert.ok(baseType);
        assert.ok(baseType.flags & TypeFlags.Number);
    });

    test("string literal widens to string", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const s = "hello";`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const s = "hello";`;
        const pos = src.indexOf("s ");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const literalType = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(literalType);
        assert.ok(literalType.flags & TypeFlags.StringLiteral);
        const baseType = await project.checker.getBaseTypeOfLiteralType(literalType);
        assert.ok(baseType);
        assert.ok(baseType.flags & TypeFlags.String);
    });
});

describe("Checker - getContextualType", { concurrency }, () => {
    test("contextual type from function parameter", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
function foo(x: number) {}
foo(42);
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        // Find the argument "42" in foo(42)
        // statement[1] = foo(42); which is an ExpressionStatement -> CallExpression
        const callStmt = sourceFile.statements[1];
        assert.ok(callStmt);
        let numLiteral: import("@typescript/typescript/ast").Expression | undefined;
        callStmt.forEachChild(function visit(node) {
            if (isCallExpression(node)) {
                // First argument
                numLiteral = node.arguments[0];
            }
            node.forEachChild(visit);
        });
        assert.ok(numLiteral);
        const contextualType = await project.checker.getContextualType(numLiteral);
        assert.ok(contextualType);
        assert.ok(contextualType.flags & TypeFlags.Number);
    });
});

describe("Checker - getTypeOfSymbolAtLocation", { concurrency }, () => {
    test("narrowed type via typeof check", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export function check(x: string | number) {
    if (typeof x === "string") {
        return x;
    }
    return x;
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport function check(x: string | number) {\n    if (typeof x === "string") {\n        return x;\n    }\n    return x;\n}\n`;

        // Get the symbol for parameter "x"
        const paramPos = src.indexOf("x:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", paramPos);
        assert.ok(symbol);
        assert.equal(symbol.name, "x");

        // Get the type of "x" at the wider function scope — should be string | number
        const wideType = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(wideType);
        assert.ok(wideType.flags & TypeFlags.Union, `Expected union type, got flags ${wideType.flags}`);

        // Get the narrowed return x inside the if block
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        // statement[0] is the function declaration
        const funcDecl = sourceFile.statements[0];
        assert.ok(funcDecl);
        // Walk to find the first "return x" — inside the if, x should be narrowed to string
        let firstReturnX: import("@typescript/typescript/ast").Node | undefined;
        funcDecl.forEachChild(function visit(node) {
            if (isReturnStatement(node) && !firstReturnX) {
                // The expression of the return statement is the identifier "x"
                if (node.expression) {
                    firstReturnX = node.expression;
                }
            }
            node.forEachChild(visit);
        });
        assert.ok(firstReturnX);
        const narrowedType = await project.checker.getTypeOfSymbolAtLocation(symbol, firstReturnX);
        assert.ok(narrowedType);
        // Inside the if (typeof x === "string") branch, x should be narrowed to string
        assert.ok(narrowedType.flags & TypeFlags.String, `Expected string type, got flags ${narrowedType.flags}`);
    });
});

describe("Checker - getShorthandAssignmentValueSymbol", { concurrency }, () => {
    test("shorthand property symbol resolves to variable", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
const name = "Alice";
export const obj = { name };
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        // Find the shorthand property assignment { name }
        // statement[1] = export const obj = { name };
        let shorthandNode: import("@typescript/typescript/ast").Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isShorthandPropertyAssignment(node)) {
                shorthandNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(shorthandNode, "Should find a shorthand property assignment");
        const valueSymbol = await project.checker.getShorthandAssignmentValueSymbol(shorthandNode);
        assert.ok(valueSymbol);
        assert.equal(valueSymbol.name, "name");
    });
});

describe("Checker - getJsxIntrinsicTagNamesAt", { concurrency }, () => {
    test("returns the properties of the JSX.IntrinsicElements interface", async () => {
        const src = `export const el = <div />;\n`;
        const jsxTypes = `
declare namespace JSX {
    interface IntrinsicElements {
        div: {};
        span: {};
    }
    interface Element {}
}
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { jsx: "react" } }),
            "/src/jsx.d.ts": jsxTypes,
            "/src/main.tsx": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.tsx");
        assert.ok(sourceFile);

        let jsxNode: import("@typescript/typescript/ast").Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isJsxSelfClosingElement(node)) {
                jsxNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(jsxNode, "Should find a JSX self-closing element");

        const tagNames = await project.checker.getJsxIntrinsicTagNamesAt(jsxNode);
        const names = tagNames.map(s => s.name);
        assert.ok(names.includes("div"), `Expected intrinsic tag names to include "div", got: ${names}`);
        assert.ok(names.includes("span"), `Expected intrinsic tag names to include "span", got: ${names}`);
    });
});

describe("Checker - getPrivateIdentifierPropertyOfType", { concurrency }, () => {
    test("resolves a private field lexically in scope at a location", async () => {
        const src = `
export class Cache {
    #bar = 1;
    getBar(): number {
        return this.#bar;
    }
}
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true, target: "esnext" } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        let privateAccessNode: import("@typescript/typescript/ast").PropertyAccessExpression | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isPropertyAccessExpression(node) && isPrivateIdentifier(node.name)) {
                privateAccessNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(privateAccessNode, "Should find `this.#bar`");

        const thisType = await project.checker.getTypeAtLocation(privateAccessNode.expression);
        assert.ok(thisType);

        const name = privateAccessNode.name.text;
        assert.equal(name, "#bar");

        const prop = await project.checker.getPrivateIdentifierPropertyOfType(thisType, name, privateAccessNode.name);
        assert.ok(prop, "Should resolve the private field");
        // Private member symbol names are internally encoded (e.g. "__#1@#bar") to disambiguate
        // same-named private members across different classes; they still end with the original text.
        assert.ok(prop.name.endsWith("#bar"), `Expected symbol name to end with "#bar", got: ${prop.name}`);
    });

    test("returns undefined when the private identifier is not in scope", async () => {
        const src = `
export class Cache {
    #bar = 1;
}
export class Other {
    #baz = 2;
    getBaz(): number {
        return this.#baz;
    }
}
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true, target: "esnext" } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        let cacheClass: import("@typescript/typescript/ast").ClassDeclaration | undefined;
        let privateAccessNode: import("@typescript/typescript/ast").PropertyAccessExpression | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isClassDeclaration(node) && node.name?.text === "Cache") {
                cacheClass = node;
            }
            if (isPropertyAccessExpression(node) && isPrivateIdentifier(node.name)) {
                privateAccessNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(cacheClass, "Should find class Cache");
        assert.ok(privateAccessNode, "Should find `this.#baz`");

        const cacheSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", cacheClass.name!.pos + 1);
        assert.ok(cacheSymbol);
        const cacheType = await project.checker.getDeclaredTypeOfSymbol(cacheSymbol);
        assert.ok(cacheType);

        // "#baz" is lexically scoped to class Other, not Cache, so looking it up at Cache's
        // location (the class declaration itself) should fail to resolve.
        const prop = await project.checker.getPrivateIdentifierPropertyOfType(cacheType, "#baz", cacheClass);
        assert.equal(prop, undefined);
    });
});

describe("readFile callback semantics", { concurrency }, () => {
    test("callback configurations require every operation at runtime", () => {
        assert.throws(
            () => new API({ fs: { readFile: serverFS.useOS } as FileSystemCallbacks }),
            /Invalid filesystem callback 'fileExists'/,
        );
    });

    test("invalid callback results do not fall through to the server OS", async () => {
        const fs: FileSystemCallbacks = {
            ...createVirtualFileSystem({
                "/tsconfig.json": "{}",
            }),
            // eslint-disable-next-line no-restricted-syntax -- A null result must not mean a missing file.
            readFile: (() => null) as unknown as FileSystemCallbacks["readFile"],
        };
        await using api = new API({ cwd: "/", fs });
        await assert.rejects( // @sync: assert.throws(
            () => api.readConfigFile("/tsconfig.json"),
            /Invalid result from filesystem callback 'readFile'/,
        );
    });

    test("realpath callback string results are resolved and normalized by the server", async () => {
        const fs = createVirtualFileSystem({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: { module: "nodenext", moduleResolution: "nodenext" },
                files: ["index.ts"],
            }),
            "/index.ts": `import "pkg";`,
            "/node_modules/pkg/package.json": JSON.stringify({ name: "pkg", version: "1.0.0", types: "index.d.ts" }),
            "/node_modules/pkg/index.d.ts": `export {};`,
        });
        for (
            const realpath of [
                (path: string) => path.replaceAll("/", "\\"),
                (path: string) => path.slice(path.lastIndexOf("/") + 1),
                (path: string) => "../" + path.split("/").slice(-2).join("/"),
            ]
        ) {
            const callbacks: FileSystemCallbacks = { ...fs, realpath };
            await using api = new API({ cwd: "/", fs: callbacks });

            await using snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
            assert.ok(
                (await snapshot.getConfiguredProject("/tsconfig.json")!.program.getSourceFileNames())
                    .includes(toRootedFilePath("/node_modules/pkg/index.d.ts", /*currentDirectory*/ undefined)),
            );
        }
    });

    // @sync-skip-block-start
    test("callback configuration and implementations are read together when connecting", async () => {
        const fs: FileSystemCallbacks = {
            directoryExists: serverFS.useOS,
            fileExists: serverFS.useOS,
            getAccessibleEntries: serverFS.useOS,
            readFile: serverFS.useOS,
            realpath: serverFS.identity,
            stat: serverFS.fakeStat,
            writeFile: serverFS.useOS,
            removeFile: serverFS.useOS,
        };
        await using api = new API({ fs });
        let calls = 0;
        fs.readFile = () => {
            calls++;
            return undefined;
        };

        await api.readConfigFile(fileURLToPath(new URL("../../package.json", import.meta.url).toString()));
        assert.ok(calls > 0);
    });
    // @sync-skip-block-end

    test("readFile: string returns content, undefined blocks fallback, useOS falls through to the server OS", async () => {
        const virtualFiles: Record<string, string> = {
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x: number = 1;`,
        };
        const vfs = createVirtualFileSystem(virtualFiles);
        const blockedPath = "/src/blocked.ts";

        const fs: FileSystemCallbacks = {
            ...vfs,
            readFile: fileName => {
                if (fileName === blockedPath) {
                    return undefined;
                }
                // Try the VFS first; if it has the file, return its content (string).
                // Otherwise use the OS filesystem on the server.
                return vfs.readFile(fileName);
            },
        };

        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        // 1. String content: virtual file is found
        const sf = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sf, "Virtual file should be found");
        assert.equal(sf.text, virtualFiles["/src/index.ts"]);

        // 2. useOS fallback: lib files from the server OS should be present.
        //    If readFile returned undefined rather than useOS for unknowns, lib files would be missing
        //    and `number` would not resolve — this was the original async bug.
        //    Verify by checking that `number` resolves to a proper type (not error).
        const pos = virtualFiles["/src/index.ts"].indexOf("x:");
        const type = await project.checker.getTypeAtPosition("/src/index.ts", pos);
        assert.ok(type, "Type should resolve");
        assert.ok(type.flags & TypeFlags.Number, `Expected number type, got flags ${type.flags}`);

        // 3. undefined blocks fallback: blocked file should not be found
        const blockedSf = await project.program.getSourceFile(blockedPath);
        assert.equal(blockedSf, undefined, "Blocked file should not be found");
    });

    test("configured case sensitivity is used by the server and client", async () => {
        const files = {
            "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, files: ["/src/index.ts"] }),
            "/src/index.ts": `export const value = 1;`,
        };
        {
            await using api = new API({
                cwd: "/",
                fs: createVirtualFileSystem(files),
                useCaseSensitiveFileNames: false,
            });
            const program = (await api.createSnapshot({ openProjects: ["/tsconfig.json"] })).getConfiguredProject("/tsconfig.json")!.program;
            assert.ok(await program.getSourceFile("/SRC/INDEX.TS"));
        }
        {
            await using api = new API({
                cwd: "/",
                fs: createVirtualFileSystem(files),
                useCaseSensitiveFileNames: true,
            });
            const program = (await api.createSnapshot({ openProjects: ["/tsconfig.json"] })).getConfiguredProject("/tsconfig.json")!.program;
            assert.equal(await program.getSourceFile("/SRC/INDEX.TS"), undefined);
        }
    });
});

describe("updateSnapshot file systems", { concurrency }, () => {
    test("request filesystem factories normalize files and preserve explicit listings", () => {
        const memory = createFileSystem([
            ["/src/index.ts", "posix"],
            ["C:\\repo\\src\\index.ts", "windows"],
            ["file:///literal%20path.ts", "literal file-name string"],
            [{ uri: "file:///encoded/path%20with%20spaces.ts" }, "file URI"],
            [{ uri: "file:///C%3A/repo/encoded%23name.ts" }, "Windows file URI"],
            [{ uri: "file://server/share/encoded%20name.ts" }, "UNC file URI"],
            [{ uri: "file:///encoded/unicode%E2%80%93name.ts" }, "Unicode file URI"],
            [{ uri: "file:///encoded/literal+plus.ts" }, "plus file URI"],
            [{ uri: "file:///encoded/once%2520encoded.ts" }, "double-encoded file URI"],
            ["vscode-remote://ssh-remote+host/workspace/src/index.ts", "remote"],
            ["vscode-notebook-cell://authority/workspace/notebook.ipynb/cell.ts", "notebook"],
        ]);
        assert.deepEqual(memory, {
            kind: "full",
            files: {
                "/src/index.ts": "posix",
                "C:/repo/src/index.ts": "windows",
                "file:///literal%20path.ts": "literal file-name string",
                "/encoded/path with spaces.ts": "file URI",
                "C:/repo/encoded#name.ts": "Windows file URI",
                "//server/share/encoded name.ts": "UNC file URI",
                "/encoded/unicode–name.ts": "Unicode file URI",
                "/encoded/literal+plus.ts": "plus file URI",
                "/encoded/once%20encoded.ts": "double-encoded file URI",
                "vscode-remote://ssh-remote+host/workspace/src/index.ts": "remote",
                "vscode-notebook-cell://authority/workspace/notebook.ipynb/cell.ts": "notebook",
            },
            directories: undefined,
            symlinks: undefined,
            removedPaths: undefined,
        });

        const directories = { "/explicit": { files: ["provided.ts"], directories: [] } };
        const cache = createFileSystemLayer([["/ignored/derived.ts", "cache"]], {
            directories,
            removedPaths: ["/removed.ts", "/removed"],
        });
        assert.equal(cache.kind, "layer");
        assert.deepEqual(cache.directories, directories);
        assert.deepEqual(cache.removedPaths, ["/removed.ts", "/removed"]);

        assert.throws(
            () =>
                createFileSystem([
                    ["/duplicate.ts", "path"],
                    [{ uri: "file:///duplicate.ts" }, "URI"],
                ]),
            /Duplicate request filesystem path: \/duplicate\.ts/,
        );

        const prototypeFileSystem = createFileSystem([["__proto__", "prototype"]]);
        assert.equal(prototypeFileSystem.files["__proto__"], "prototype");
        assert.ok(Object.hasOwn(prototypeFileSystem.files, "__proto__"));

        assert.throws(
            () =>
                createFileSystem([
                    ["/normalized/duplicate.ts", "forward slash"],
                    ["\\normalized\\duplicate.ts", "backslash"],
                ]),
            /Duplicate request filesystem path: \/normalized\/duplicate\.ts/,
        );
    });

    test("full file system is total and does not invoke host callbacks", async () => {
        const callbackCalls: string[] = [];
        const host = createVirtualFileSystem({
            "/host.ts": `export const source = "host";`,
        });
        const fs: FileSystemCallbacks = {
            readFile: path => {
                callbackCalls.push(`readFile:${path}`);
                return host.readFile(path);
            },
            fileExists: path => {
                callbackCalls.push(`fileExists:${path}`);
                return host.fileExists(path);
            },
            directoryExists: path => {
                callbackCalls.push(`directoryExists:${path}`);
                return host.directoryExists(path);
            },
            getAccessibleEntries: path => {
                callbackCalls.push(`getAccessibleEntries:${path}`);
                return host.getAccessibleEntries(path);
            },
            realpath: path => {
                callbackCalls.push(`realpath:${path}`);
                return path;
            },
            stat: path => {
                callbackCalls.push(`stat:${path}`);
                if (host.directoryExists(rootedDirectoryPathFromPath(path))) return { mode: 0o040555, size: 0, mtime: new Date(0) };
                if (host.fileExists(rootedFilePathFromPath(path))) return { mode: 0o100444, size: 0, mtime: new Date(0) };
                return undefined;
            },
            writeFile: (path, content) => {
                callbackCalls.push(`writeFile:${path}`);
                host.writeFile(path, content);
            },
            removeFile: path => {
                callbackCalls.push(`removeFile:${path}`);
                host.removeFile(path);
            },
        };
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: {
                kind: "full",
                files: {
                    "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, include: ["src/**/*.ts"] }),
                    "/src/index.ts": `export const source = "memory";`,
                },
                directories: {
                    "/": { files: ["tsconfig.json"], directories: ["src"] },
                    "/src": { files: ["index.ts"], directories: [] },
                },
            },
        });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.equal(sourceFile?.text, `export const source = "memory";`);
        assert.equal(await project.program.getSourceFile("/host.ts"), undefined);
        assert.deepEqual(callbackCalls, []);
    });

    test("full file system with lib resolves the default library", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
        });
        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystemWithLib(Object.entries({
                "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, files: ["src/main.ts"] }),
                "/src/main.ts": `export const values: Array<number> = [];`,
            })),
        });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
        assert.deepEqual(await program.getGlobalDiagnostics(), []);
        const sourceFileNames = await program.getSourceFileNames();
        const defaultLibraryName = sourceFileNames.find(fileName => fileName.includes("/lib.") && fileName.endsWith(".d.ts"));
        assert.ok(defaultLibraryName, JSON.stringify(sourceFileNames));
        const defaultLibrary = await program.getSourceFile(defaultLibraryName);
        assert.ok(defaultLibrary);
        assert.equal(await program.isSourceFileDefaultLibrary(defaultLibrary), true);
    });

    test("full file system accepts and caches paths decoded from VS Code document URIs", async () => {
        const fileDocument = { uri: "file:///workspace/file%20name.ts" };
        const remoteDocument = { uri: "vscode-remote://ssh-remote+host/workspace/src/remote%20name.ts" };
        const notebookDocument = { uri: "vscode-notebook-cell:/workspace/notebook.ipynb/cell%20name.ts" };
        const untitledDocument = { uri: "untitled:Untitled-1" };
        const files: [DocumentIdentifier, string][] = [
            [fileDocument, `export const file = true;`],
            [remoteDocument, `export const remote = true;`],
            [notebookDocument, `export const cell = true;`],
            [untitledDocument, `export const untitled = true;`],
        ];
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            collectTiming: true,
        });
        await using snapshot = await api.createSnapshot({
            openFiles: files.map(([document]) => document),
            fileSystem: createFileSystem(files),
        });
        for (const [document, text] of files) {
            const project = await snapshot.getDefaultProjectForFile(document);
            assert.ok(project);
            await api.resetTimingInfo();
            const sourceFile = await project.program.getSourceFile(document);
            assert.ok(sourceFile);
            assert.equal(sourceFile.text, text);
            assert.equal((await api.getTimingInfo()).totals.requestCount, 1);

            assert.strictEqual(await project.program.getSourceFile(document), sourceFile);
            assert.strictEqual(await project.program.getSourceFile(sourceFile.fileName), sourceFile);
            assert.strictEqual(await project.program.getSourceFile(sourceFile.path), sourceFile);
            assert.equal((await api.getTimingInfo()).totals.requestCount, 1, sourceFile.fileName);
        }
    });

    test("file system layer bypasses callbacks on hits and falls back on misses", async () => {
        const readFileCalls: string[] = [];
        const directoryCalls: string[] = [];
        const host = createVirtualFileSystem({
            "/src/fallback.ts": `export const fallback = true;`,
        });
        const fs: FileSystemCallbacks = {
            ...host,
            readFile: path => {
                readFileCalls.push(path);
                return host.readFile(path);
            },
            getAccessibleEntries: path => {
                directoryCalls.push(path);
                return host.getAccessibleEntries(path);
            },
        };
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: {
                kind: "layer",
                files: {
                    "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, include: ["src/**/*.ts"] }),
                    "/src/index.ts": `export const cached = true;`,
                },
                directories: {
                    "/": { files: ["tsconfig.json"], directories: ["src"] },
                    "/src": { files: ["fallback.ts", "index.ts"], directories: [] },
                },
            },
        });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        assert.equal((await project.program.getSourceFile("/src/index.ts"))?.text, `export const cached = true;`);
        assert.equal((await project.program.getSourceFile("/src/fallback.ts"))?.text, `export const fallback = true;`);

        assert.ok(!readFileCalls.includes("/tsconfig.json"));
        assert.ok(!readFileCalls.includes("/src/index.ts"));
        assert.ok(readFileCalls.includes("/src/fallback.ts"));
        assert.ok(!directoryCalls.includes("/"));
        assert.ok(!directoryCalls.includes("/src"));
    });

    test("file system layer factory preserves host directory entries", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: createVirtualFileSystem({
                "/src/from-host.ts": `export const host = true;`,
            }),
        });

        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystemLayer([
                ["/tsconfig.json", JSON.stringify({ compilerOptions: { noLib: true }, include: ["src/**/*.ts"] })],
                ["/src/from-cache.ts", `export const cache = true;`],
            ]),
        });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
        assert.deepEqual(
            [...await program.getSourceFileNames()].sort(),
            ["/src/from-cache.ts", "/src/from-host.ts"],
        );
    });

    test("full file system resolves packages through internal monorepo symlinks", async () => {
        const callbackCalls: string[] = [];
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: {
                directoryExists: serverFS.useOS,
                fileExists: serverFS.useOS,
                getAccessibleEntries: serverFS.useOS,
                readFile: path => {
                    callbackCalls.push(path);
                    return serverFS.useOS;
                },
                realpath: serverFS.useOS,
                stat: serverFS.useOS,
                writeFile: serverFS.useOS,
                removeFile: serverFS.useOS,
            },
        });

        await using snapshot = await api.createSnapshot({
            openProjects: ["/project/tsconfig.json"],
            fileSystem: {
                kind: "full",
                files: {
                    "/project/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true, moduleResolution: "node" }, files: ["index.ts"] }),
                    "/project/index.ts": `import { value } from "pkg"; export { value };`,
                    "/packages/pkg/index.d.ts": `export declare const value: number;`,
                },
                symlinks: {
                    "/project/node_modules/pkg": { target: "/packages/pkg" },
                },
            },
        });
        const project = snapshot.getConfiguredProject("/project/tsconfig.json")!;
        assert.equal(
            (await project.program.getSourceFile("/packages/pkg/index.d.ts"))?.text,
            `export declare const value: number;`,
        );
        assert.deepEqual(callbackCalls, []);
    });

    test("full file system resolves relative symlink targets", async () => {
        const callbackCalls: string[] = [];
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: {
                directoryExists: serverFS.useOS,
                fileExists: serverFS.useOS,
                getAccessibleEntries: serverFS.useOS,
                readFile: path => {
                    callbackCalls.push(path);
                    return serverFS.useOS;
                },
                realpath: serverFS.useOS,
                stat: serverFS.useOS,
                writeFile: serverFS.useOS,
                removeFile: serverFS.useOS,
            },
        });

        await using snapshot = await api.createSnapshot({
            openProjects: ["/project/tsconfig.json"],
            fileSystem: {
                kind: "full",
                files: {
                    "/project/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, files: ["index.ts"] }),
                    "/project/index.ts": `export { value } from "./pkg";`,
                    "/packages/pkg/index.d.ts": `export declare const value: number;`,
                },
                symlinks: {
                    "/project/pkg": { target: "../packages/pkg" },
                },
            },
        });
        const project = snapshot.getConfiguredProject("/project/tsconfig.json")!;
        assert.equal(
            (await project.program.getSourceFile("/project/pkg/index.d.ts"))?.text,
            `export declare const value: number;`,
        );
        assert.deepEqual(callbackCalls, []);
    });

    test("createFileSystemFromSnapshot supports creating snapshots with additional layer and full filesystems", async () => {
        await using api = spawnAPI({});
        await using source = await api.createSnapshot({
            fileSystem: createFileSystemLayer([
                ["/source.ts", "source"],
                ["/removed/nested.ts", "removed"],
            ]),
        });
        const descriptor = createFileSystemFromSnapshot(source);
        assert.equal(descriptor.kind, "snapshot");
        assert.equal(descriptor.snapshot, source.id);
        assert.deepEqual(descriptor.files, {});
        await using cloned = await api.createSnapshot({
            fileSystem: descriptor,
            createPrograms: [{ rootFiles: ["/source.ts"], compilerOptions: { noLib: true } }],
        });
        assert.notEqual(cloned.id, source.id);
        assert.equal((await cloned.operation.createdPrograms[0].getSourceFile("/source.ts"))?.text, "source");
        assert.throws(() => createFileSystemFromSnapshot(source, descriptor), /layer or full/);
        for (const full of [false, true]) {
            const extra = (full ? createFileSystem : createFileSystemLayer)([
                ["/extra.ts", "extra"],
            ], {
                directories: { "/listed": { files: ["entry.ts"], directories: [] } },
                symlinks: { "/alias.ts": { target: "/extra.ts" } },
                removedPaths: ["/removed"],
            });
            const fileSystem = createFileSystemFromSnapshot(source, extra);
            assert.strictEqual(fileSystem.fileSystem, extra);
            await using snapshot = await api.createSnapshot({
                fileSystem,
                createPrograms: [{ rootFiles: ["/extra.ts", "/alias.ts", "/source.ts", "/removed/nested.ts"], compilerOptions: { noLib: true } }],
            });
            const program = snapshot.operation.createdPrograms[0];
            assert.equal((await program.getSourceFile("/extra.ts"))?.text, "extra");
            assert.equal((await program.getSourceFile("/alias.ts"))?.text, "extra");
            assert.equal((await program.getSourceFile("/source.ts"))?.text, full ? undefined : "source");
            assert.equal(await program.getSourceFile("/removed/nested.ts"), undefined);
        }
    });

    for (const snapshotFileSystem of [false, true]) {
        test(`Snapshot.update layers filesystem edits and removals with ${snapshotFileSystem ? "a snapshot" : "a layer"} filesystem`, async () => {
            const update = (base: Snapshot, changes: CreateSnapshotParams) =>
                base.update(
                    snapshotFileSystem
                        ? { ...changes, fileSystem: createFileSystemFromSnapshot(base, changes.fileSystem) }
                        : changes,
                );
            await using api = new API({
                cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            });
            await using snapshot = await api.createSnapshot({
                openProjects: ["/tsconfig.json"],
                fileSystem: createFileSystem(Object.entries({
                    "/tsconfig.json": JSON.stringify({
                        compilerOptions: { noLib: true },
                        include: ["src/**/*.ts"],
                    }),
                    "/src/keep.ts": `export const keep = true;`,
                    "/src/change.ts": `export const version = "old";`,
                    "/src/remove.ts": `export const remove = true;`,
                    "/src/removed/gone.ts": `export const gone = true;`,
                })),
            });

            await using updated = await update(snapshot, {
                ensurePrograms: true,
                fileSystem: createFileSystemLayer(
                    Object.entries({
                        "/src/change.ts": `export const version = "new";`,
                        "/src/added.ts": `export const added = true;`,
                    }),
                    {
                        removedPaths: ["/src/remove.ts", "/src/removed"],
                    },
                ),
            });
            const project = updated.getConfiguredProject("/tsconfig.json")!;
            assert.equal((await project.program.getSourceFile("/src/keep.ts"))?.text, `export const keep = true;`);
            assert.equal((await project.program.getSourceFile("/src/change.ts"))?.text, `export const version = "new";`);
            assert.equal((await project.program.getSourceFile("/src/added.ts"))?.text, `export const added = true;`);
            assert.equal(await project.program.getSourceFile("/src/remove.ts"), undefined);
            assert.equal(await project.program.getSourceFile("/src/removed/gone.ts"), undefined);
            await using fork = await update(snapshot, { ensurePrograms: true });
            assert.equal((await fork.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/change.ts"))?.text, `export const version = "old";`);

            await using updatedAgain = await update(updated, {
                ensurePrograms: true,
                fileSystem: createFileSystemLayer(
                    Object.entries({
                        "/src/added.ts": `export const added = "updated again";`,
                    }),
                    {
                        removedPaths: ["/src/change.ts"],
                    },
                ),
            });
            const updatedAgainProject = updatedAgain.getConfiguredProject("/tsconfig.json")!;
            assert.equal((await updatedAgainProject.program.getSourceFile("/src/keep.ts"))?.text, `export const keep = true;`);
            assert.equal((await updatedAgainProject.program.getSourceFile("/src/added.ts"))?.text, `export const added = "updated again";`);
            assert.equal(await updatedAgainProject.program.getSourceFile("/src/change.ts"), undefined);
        });
    }

    test("Snapshot.update with a snapshot filesystem compares against the target's cached contents", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({ "/index.ts": "export const value = 1;" });
        await using api = disposableAPI;
        await using target = await api.createSnapshot({
            createPrograms: [{ rootFiles: ["/index.ts"], compilerOptions: { noLib: true } }],
        });
        const programId = target.operation.createdPrograms[0].id;
        const originalFile = await target.getProgram(programId)!.getSourceFile("/index.ts");
        assert.equal(originalFile!.text, "export const value = 1;");
        fs.writeFile(toRootedFilePath("/index.ts", /*currentDirectory*/ undefined), "export const value = 2;");
        await using source = await api.createSnapshot({
            fileSystem: createFileSystemLayer([["/index.ts", "export const value = 2;"]]),
        });
        await using rebased = await target.update({ fileSystem: createFileSystemFromSnapshot(source), ensurePrograms: true });
        assert.equal((await rebased.getProgram(programId)!.getSourceFile("/index.ts"))!.text, "export const value = 2;");
        assert.strictEqual(await target.getProgram(programId)!.getSourceFile("/index.ts"), originalFile);
    });

    for (const fullReplacement of [false, true]) {
        test(`Snapshot.update with a snapshot filesystem removes cached files with ${fullReplacement ? "a full replacement" : "matching tombstones"}`, async () => {
            await using api = spawnAPI({});
            const files = {
                "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, files: ["index.ts", "removed/keep.ts"] }),
                "/index.ts": "export {};",
            };
            await using target = await api.createSnapshot({
                openProjects: ["/tsconfig.json"],
                fileSystem: {
                    kind: "full",
                    files: { ...files, "/removed/keep.ts": "export const keep = true;" },
                    directories: { "/": { files: ["index.ts", "tsconfig.json"], directories: [] } },
                    removedPaths: ["/removed"],
                },
            });
            const originalFile = await target.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/removed/keep.ts");
            assert.ok(originalFile);
            await using self = await target.update({ fileSystem: createFileSystemFromSnapshot(target), ensurePrograms: true });
            assert.strictEqual(await self.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/removed/keep.ts"), originalFile);
            await using source = await api.createSnapshot({
                fileSystem: fullReplacement
                    ? createFileSystem(Object.entries(files))
                    : createFileSystemLayer([], { removedPaths: ["/removed"] }),
            });
            await using rebased = await target.update({ fileSystem: createFileSystemFromSnapshot(source), ensurePrograms: true });
            assert.equal(await rebased.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/removed/keep.ts"), undefined);
            assert.strictEqual(await target.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/removed/keep.ts"), originalFile);
        });
    }

    test("Snapshot.update with a snapshot filesystem preserves explicit full invalidation", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({ "/index.ts": "export const value = 1;" });
        await using api = disposableAPI;
        await using original = await api.createSnapshot({
            createPrograms: [{ rootFiles: ["/index.ts"], compilerOptions: { noLib: true } }],
        });
        const programId = original.operation.createdPrograms[0].id;
        await using target = await original.update({});
        fs.writeFile(toRootedFilePath("/index.ts", /*currentDirectory*/ undefined), "export const value = 2;");
        const changes = { fileNotifications: { invalidateAll: true }, ensurePrograms: true } as const;
        await using updated = await original.update(changes);
        assert.equal((await updated.getProgram(programId)!.getSourceFile("/index.ts"))!.text, "export const value = 2;");
        for (const base of [original, target]) {
            await using rebased = await base.update({ ...changes, fileSystem: createFileSystemFromSnapshot(original) });
            assert.equal((await rebased.getProgram(programId)!.getSourceFile("/index.ts"))!.text, "export const value = 2;");
        }
        assert.equal((await original.getProgram(programId)!.getSourceFile("/index.ts"))!.text, "export const value = 1;");
    });

    test("Snapshot.update with a snapshot filesystem refreshes dependency auto-imports", async () => {
        const fileName = "/home/project/index.ts";
        const dependency = "/home/project/node_modules/my-pkg/index.d.ts";
        await using api = spawnAPI({
            "/home/project/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true } }),
            [fileName]: "package",
            "/home/project/package.json": JSON.stringify({ dependencies: { "my-pkg": "1.0.0" } }),
            "/home/project/node_modules/my-pkg/package.json": JSON.stringify({ name: "my-pkg", version: "1.0.0", types: "index.d.ts" }),
            [dependency]: "export declare const packageOld: number;",
        });
        await using target = await api.createSnapshot({
            openProjects: ["/home/project/tsconfig.json"],
            prepareAutoImports: fileName,
        });
        const completionNames = async (snapshot: Snapshot) => (await snapshot.getConfiguredProject("/home/project/tsconfig.json")!.languageService.getCompletionsAtPosition(fileName, 7, { includeSymbol: true }))!.entries.map(entry => entry.name);
        assert.ok((await completionNames(target)).includes("packageOld"));
        await using source = await target.update({
            prepareAutoImports: fileName,
            fileSystem: createFileSystemLayer([[dependency, "export declare const packageNew: number;"]]),
        });
        assert.ok((await completionNames(source)).includes("packageNew"));
        for (const base of [target, source]) {
            await using rebased = await base.update({ fileSystem: createFileSystemFromSnapshot(source), prepareAutoImports: fileName });
            const names = await completionNames(rebased);
            assert.ok(names.includes("packageNew"));
            assert.ok(!names.includes("packageOld"));
        }
    });

    test("Snapshot.update applies snapshot filesystems over the target snapshot", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, include: ["src/**/*.ts"] }),
            "/src/index.ts": "export const value = 1;",
            "/other/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, files: ["index.ts"] }),
            "/other/index.ts": "export const other = true;",
        });
        await using api = disposableAPI;
        await using original = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        await using extras = await original.update({
            ensurePrograms: true,
            fileSystem: createFileSystemLayer([
                ["/src/extra.ts", "export const extra = true;"],
            ], { removedPaths: ["/src/removed"] }),
        });
        await using moreExtras = await extras.update({
            fileSystem: createFileSystemLayer([["/src/second.ts", "export const second = true;"]]),
        });
        fs.writeFile(toRootedFilePath("/src/index.ts", /*currentDirectory*/ undefined), "export const value = 2;");
        await using newOriginal = await original.update({
            openProjects: ["/other/tsconfig.json"],
            ensurePrograms: true,
            fileNotifications: { changed: ["/src/index.ts"] },
            fileSystem: createFileSystemLayer([
                ["/src/extra.ts", "export const extra = false;"],
                ["/src/target.ts", "export const target = true;"],
                ["/src/removed/nested.ts", "export const removed = true;"],
            ]),
        });
        await using rebased = await newOriginal.update({
            prepareAutoImports: "/src/index.ts",
            openFiles: ["/src/index.ts"],
            createPrograms: [{ rootFiles: ["/src/extra.ts"], compilerOptions: { noLib: true } }],
            fileSystem: createFileSystemFromSnapshot(moreExtras, createFileSystemLayer([["/src/second.ts", "export const second = false;"]])),
        });
        assert.notEqual(rebased.id, moreExtras.id);
        assert.notEqual(rebased.id, newOriginal.id);
        assert.ok(rebased.getConfiguredProject("/other/tsconfig.json"));
        assert.strictEqual(rebased.operation.openedFiles[0].project, rebased.getConfiguredProject("/tsconfig.json"));
        assert.equal((await rebased.operation.createdPrograms[0].getSourceFile("/src/extra.ts"))!.text, "export const extra = true;");
        const program = rebased.getConfiguredProject("/tsconfig.json")!.program;
        assert.equal((await program.getSourceFile("/src/index.ts"))!.text, "export const value = 2;");
        assert.equal((await program.getSourceFile("/src/extra.ts"))!.text, "export const extra = true;");
        assert.equal((await program.getSourceFile("/src/second.ts"))!.text, "export const second = false;");
        assert.equal((await program.getSourceFile("/src/target.ts"))!.text, "export const target = true;");
        assert.equal(await program.getSourceFile("/src/removed/nested.ts"), undefined);
        assert.equal((await extras.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/index.ts"))!.text, "export const value = 1;");
        assert.equal((await newOriginal.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/extra.ts"))!.text, "export const extra = false;");
        await extras.dispose();
        await moreExtras.dispose();
        await newOriginal.dispose();
        assert.equal((await program.getSourceFile("/src/extra.ts"))!.text, "export const extra = true;");
        await using rebasedAgain = await original.update({ fileSystem: createFileSystemFromSnapshot(rebased), ensurePrograms: true });
        assert.equal((await rebasedAgain.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/target.ts"))!.text, "export const target = true;");
        assert.throws(() => createFileSystemFromSnapshot(moreExtras), /disposed/);
        assert.throws(() => newOriginal.update({ fileSystem: createFileSystemFromSnapshot(rebased) }), /disposed/);
        // @sync: assert.throws(() => original.update({ fileSystem: { kind: "snapshot", snapshot: moreExtras.id, files: {} } }), /inactive snapshot/);
        await assert.rejects(original.update({ fileSystem: { kind: "snapshot", snapshot: moreExtras.id, files: {} } }), /inactive snapshot/); // @sync-skip
    });

    test("eager snapshot disposal does not retain filesystem history", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
        });
        let snapshot: Snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystem([
                ["/tsconfig.json", JSON.stringify({ compilerOptions: { noLib: true }, files: ["pkg/index.ts"] })],
                ["/pkg/index.ts", ""],
            ]),
        });
        try {
            let content = "";
            for (const character of "export const x = 1") {
                const oldSnapshot: Snapshot = snapshot;
                content += character;
                snapshot = await oldSnapshot.update({
                    ensurePrograms: true,
                    fileSystem: createFileSystemLayer([["/pkg/index.ts", content]]),
                });
                await oldSnapshot.dispose();
                assert.equal(oldSnapshot.isDisposed(), true);
            }

            const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
            assert.equal((await program.getSourceFile("/pkg/index.ts"))?.text, "export const x = 1");
        }
        finally {
            await snapshot.dispose();
        }
    });

    test("Snapshot.update treats a full filesystem as a total replacement", async () => {
        const host = createVirtualFileSystem({
            "/host.ts": `export const source = "host";`,
        });
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: host,
        });
        await using snapshot = await api.createSnapshot();
        await using replaced = await snapshot.update({
            ensurePrograms: true,
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystem([
                ["/tsconfig.json", JSON.stringify({ compilerOptions: { noLib: true }, files: ["memory.ts", "host.ts"] })],
                ["/memory.ts", `export const source = "memory";`],
            ]),
        });
        const program = replaced.getConfiguredProject("/tsconfig.json")!.program;
        assert.equal((await program.getSourceFile("/memory.ts"))?.text, `export const source = "memory";`);
        assert.equal(await program.getSourceFile("/host.ts"), undefined);
    });

    test("Snapshot.update applies target changes through inherited symlinks", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
        });
        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystem(
                Object.entries({
                    "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true }, files: ["src/main.ts"] }),
                    "/src/main.ts": `import "./link/change"; import "./link/added"; import "./link/remove";`,
                    "/target/change.ts": `export const version = "old";`,
                    "/target/remove.ts": `export const removed = true;`,
                }),
                {
                    symlinks: {
                        "/src/link": { target: "/target" },
                    },
                },
            ),
        });

        await using updated = await snapshot.update({
            ensurePrograms: true,
            fileSystem: createFileSystemLayer(
                Object.entries({
                    "/target/change.ts": `export const version = "new";`,
                    "/target/added.ts": `export const added = true;`,
                }),
                {
                    removedPaths: ["/target/remove.ts"],
                },
            ),
        });
        const program = updated.getConfiguredProject("/tsconfig.json")!.program;
        assert.equal((await program.getSourceFile("/src/link/change.ts"))?.text, `export const version = "new";`);
        assert.equal((await program.getSourceFile("/src/link/added.ts"))?.text, `export const added = true;`);
        assert.equal(await program.getSourceFile("/src/link/remove.ts"), undefined);
    });

    test("full filesystem emit returns outputs without mutating the host", async () => {
        const hostWrites: string[] = [];
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: {
                directoryExists: serverFS.useOS,
                fileExists: serverFS.useOS,
                getAccessibleEntries: serverFS.useOS,
                readFile: serverFS.useOS,
                realpath: serverFS.useOS,
                stat: serverFS.useOS,
                writeFile: path => {
                    hostWrites.push(path);
                },
                removeFile: serverFS.useOS,
            },
        });
        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystem(Object.entries({
                "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true, outDir: "/out", rootDir: "/src" }, files: ["src/main.ts"] }),
                "/src/main.ts": `export const value: number = 1;`,
            })),
        });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
        const result = await program.emit();
        assert.deepEqual(result.emittedFiles, ["/out/main.js"]);
        assert.deepEqual(result.fileSystem, {
            kind: "layer",
            files: {
                "/out/main.js": `export const value = 1;\n`,
            },
        });
        assert.deepEqual(hostWrites, []);

        await using updated = await snapshot.update({ fileSystem: result.fileSystem!, openFiles: ["/out/main.js"] });
        const outputProject = await updated.getDefaultProjectForFile("/out/main.js");
        assert.equal((await updated.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/main.ts"))?.text, `export const value: number = 1;`);
        assert.equal((await outputProject?.program.getSourceFile("/out/main.js"))?.text, `export const value = 1;\n`);
    });

    test("filesystem layer emit writes through to the host", async () => {
        const host = createVirtualFileSystem({});
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: host,
        });
        await using snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            fileSystem: createFileSystemLayer(Object.entries({
                "/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true, outDir: "/out", rootDir: "/src" }, files: ["src/main.ts"] }),
                "/src/main.ts": `export const value: number = 1;`,
            })),
        });
        const program = snapshot.getConfiguredProject("/tsconfig.json")!.program;
        const result = await program.emit();
        assert.equal(result.fileSystem, undefined);
        assert.equal(host.readFile(toRootedFilePath("/out/main.js", /*currentDirectory*/ undefined)), `export const value = 1;\n`);
    });

    test("full file system can link node_modules from the host", async () => {
        const readFileCalls: string[] = [];
        const directoryExistsCalls: string[] = [];
        const fileExistsCalls: string[] = [];
        const host = createVirtualFileSystem({
            "/host/node_modules/pkg/index.d.ts": `export declare const value: string;`,
        });
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: {
                ...host,
                directoryExists: path => {
                    directoryExistsCalls.push(path);
                    return host.directoryExists(path);
                },
                fileExists: path => {
                    const exists = host.fileExists(path);
                    fileExistsCalls.push(`${path}:${exists}`);
                    return exists;
                },
                readFile: path => {
                    readFileCalls.push(path);
                    return host.readFile(path);
                },
            },
        });

        await using snapshot = await api.createSnapshot({
            openProjects: ["/project/tsconfig.json"],
            fileSystem: {
                kind: "full",
                files: {
                    "/project/tsconfig.json": JSON.stringify({ compilerOptions: { noLib: true, moduleResolution: "node" }, files: ["index.ts"] }),
                    "/project/index.ts": `import { value } from "pkg"; export { value };`,
                },
                symlinks: {
                    "/project/node_modules": { target: "/host/node_modules", host: true },
                },
            },
        });
        const project = snapshot.getConfiguredProject("/project/tsconfig.json")!;
        const sourceFileNames = await project.program.getSourceFileNames();
        assert.ok(
            sourceFileNames.includes("/host/node_modules/pkg/index.d.ts" as RootedFilePath),
            JSON.stringify({ sourceFileNames, readFileCalls, directoryExistsCalls, fileExistsCalls }),
        );
        assert.equal(
            (await project.program.getSourceFile("/host/node_modules/pkg/index.d.ts"))?.text,
            `export declare const value: string;`,
        );
        assert.ok(readFileCalls.includes("/host/node_modules/pkg/index.d.ts"));
        assert.ok(!readFileCalls.some(path => path.startsWith("/project/node_modules")));
    });

    test("Snapshot.update host symlinks bypass an inherited full filesystem", async () => {
        const host = createVirtualFileSystem({
            "/host/node_modules/pkg/index.d.ts": `export declare const value: string;`,
        });
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: host,
        });
        await using snapshot = await api.createSnapshot({
            openProjects: ["/project/tsconfig.json"],
            fileSystem: createFileSystem([
                ["/project/tsconfig.json", JSON.stringify({ compilerOptions: { noLib: true, moduleResolution: "node" }, files: ["index.ts"] })],
                ["/project/index.ts", `import { value } from "pkg"; export { value };`],
            ]),
        });
        await using updated = await snapshot.update({
            ensurePrograms: true,
            fileSystem: createFileSystemLayer([], {
                symlinks: {
                    "/project/node_modules": { target: "/host/node_modules", host: true },
                },
            }),
        });
        const project = updated.getConfiguredProject("/project/tsconfig.json")!;
        assert.equal(
            (await project.program.getSourceFile("/host/node_modules/pkg/index.d.ts"))?.text,
            `export declare const value: string;`,
        );
    });

    // TODO: Add request filesystem coverage for `tsc -b` and `tsc -b --clean`
    // once build and clean are exposed through the client API. In particular,
    // verify that clean removes synthetic outputs and that build-mode re-timestamping
    // of emitted-but-unchanged files works for full filesystems, which currently
    // do not model modification times.
});

describe("Checker - isArrayType / isTupleType", { concurrency }, () => {
    test("number[] is array, not tuple", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const xs: number[] = [];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const xs: number[] = [];`;
        const pos = src.indexOf("xs");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(await project.checker.isArrayType(type), true);
        assert.equal(await project.checker.isTupleType(type), false);
    });

    test("readonly number[] is array", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const xs: readonly number[] = [];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const xs: readonly number[] = [];`;
        const pos = src.indexOf("xs");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(await project.checker.isArrayType(type), true);
        assert.equal(await project.checker.isTupleType(type), false);
    });

    test("Array<number> is array, not tuple", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const xs: Array<number> = [];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const xs: Array<number> = [];`;
        const pos = src.indexOf("xs");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(await project.checker.isArrayType(type), true);
        assert.equal(await project.checker.isTupleType(type), false);
    });

    test("[number, string] is tuple, not array", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const tup: [number, string] = [1, "a"];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const tup: [number, string] = [1, "a"];`;
        const pos = src.indexOf("tup");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(await project.checker.isArrayType(type), false);
        assert.equal(await project.checker.isTupleType(type), true);
    });

    test("readonly [number, string] is tuple, not array", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const tup: readonly [number, string] = [1, "a"];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const tup: readonly [number, string] = [1, "a"];`;
        const pos = src.indexOf("tup");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(await project.checker.isArrayType(type), false);
        assert.equal(await project.checker.isTupleType(type), true);
    });

    test("string is neither array nor tuple", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const str: string = "";`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const str: string = "";`;
        const pos = src.indexOf("str");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.equal(await project.checker.isArrayType(type), false);
        assert.equal(await project.checker.isTupleType(type), false);
    });
});

describe("Checker - isReadonlySymbol", { concurrency }, () => {
    test("properties with a 'readonly' modifier", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface User {
    readonly name: string;
    age: number;
}

export type ReadonlyUser = Readonly<User>;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const user = sourceFile.statements.find(isInterfaceDeclaration);
        assert.ok(user);
        const userProperties = await project.checker.getPropertiesOfType(
            await project.checker.getTypeAtLocation(user),
        );
        assert.equal(await project.checker.isReadonlySymbol(userProperties[0]), true);
        assert.equal(await project.checker.isReadonlySymbol(userProperties[1]), false);
        const readonlyUser = sourceFile.statements.find(isTypeAliasDeclaration);
        assert.ok(readonlyUser);
        const readonlyUserProperties = await project.checker.getPropertiesOfType(
            await project.checker.getTypeAtLocation(readonlyUser),
        );
        assert.equal(await project.checker.isReadonlySymbol(readonlyUserProperties[0]), true);
        assert.equal(await project.checker.isReadonlySymbol(readonlyUserProperties[1]), true);
    });

    test("variables declared with 'const'", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const a = 1; export let b = 2;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const { checker } = snapshot.getConfiguredProject("/tsconfig.json")!;
        const a = await checker.getSymbolAtPosition("/src/main.ts", "export const ".length);
        const b = await checker.getSymbolAtPosition("/src/main.ts", "export const a = 1; export let ".length);
        assert.ok(a);
        assert.ok(b);
        assert.equal(await checker.isReadonlySymbol(a), true);
        assert.equal(await checker.isReadonlySymbol(b), false);
    });

    test("get accessors without matching set accessors", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
class Alpha {
    private _value!: number;
    get value(): number {
        return this._value;
    }
}
class Bravo {
    private _value!: number;
    get value(): number {
        return this._value;
    }
    set value(newValue: number) {
        this._value = newValue;
    }
}
export type A = InstanceType<typeof Alpha>;
export type B = InstanceType<typeof Bravo>;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const typeAliases = sourceFile.statements.filter(isTypeAliasDeclaration);
        assert.equal(typeAliases.length, 2);
        const aProperties = await project.checker.getPropertiesOfType(
            await project.checker.getTypeAtLocation(typeAliases[0]),
        );
        assert.equal(await project.checker.isReadonlySymbol(aProperties[1]), true);
        const bProperties = await project.checker.getPropertiesOfType(
            await project.checker.getTypeAtLocation(typeAliases[1]),
        );
        assert.equal(await project.checker.isReadonlySymbol(bProperties[1]), false);
    });
});

describe("Checker - isImplementationOfOverload", { concurrency }, () => {
    test("returns true only for the implementation signature of overloaded functions", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
function f(x: number): number;
function f(x: string): string;
function f(x: number | string): number | string {
    return x;
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const functions = sourceFile.statements.filter(isFunctionDeclaration);
        assert.equal(functions.length, 3);
        assert.equal(await project.checker.isImplementationOfOverload(functions[0]), false);
        assert.equal(await project.checker.isImplementationOfOverload(functions[1]), false);
        assert.equal(await project.checker.isImplementationOfOverload(functions[2]), true);
    });

    test("returns false for a non-overloaded function", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `function f(x: number): number { return x; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const f = sourceFile.statements.find(isFunctionDeclaration);
        assert.ok(f);
        assert.equal(await project.checker.isImplementationOfOverload(f), false);
    });
});

describe("Checker - getReturnTypeOfSignature", { concurrency }, () => {
    test("returns the return type of a function signature", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function add(a: number, b: number): number { return a + b; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function add(a: number, b: number): number { return a + b; }`;
        const pos = src.indexOf("add(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const returnType = await project.checker.getReturnTypeOfSignature(sigs[0]);
        assert.ok(returnType);
        assert.ok(returnType.flags & TypeFlags.Number, `Expected number, got flags ${returnType.flags}`);
    });
});

describe("Checker - getRestTypeOfSignature", { concurrency }, () => {
    test("returns the rest type of a signature with rest parameter", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function sum(...nums: number[]): number { return nums.reduce((a, b) => a + b, 0); }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function sum(...nums: number[]): number { return nums.reduce((a, b) => a + b, 0); }`;
        const pos = src.indexOf("sum(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const restType = await project.checker.getRestTypeOfSignature(sigs[0]);
        assert.ok(restType);
        assert.ok(restType.flags & TypeFlags.Number, `Expected number type, got flags ${restType.flags}`);
    });
});

describe("Checker - getTypePredicateOfSignature", { concurrency }, () => {
    test("returns type predicate for 'x is T' guard", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function isString(x: unknown): x is string { return typeof x === "string"; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function isString(x: unknown): x is string { return typeof x === "string"; }`;
        const pos = src.indexOf("isString(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const predicate = await project.checker.getTypePredicateOfSignature(sigs[0]);
        assert.ok(predicate);
        assert.equal(predicate.kind, TypePredicateKind.Identifier);
        assert.equal(predicate.parameterName, "x");
        assert.equal(predicate.parameterIndex, 0);
        assert.ok(predicate.type);
        assert.ok(predicate.type.flags & TypeFlags.String);
    });

    test("returns type predicate for 'this is T' guard", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export class Animal {
    isdog(): this is Dog { return this instanceof Dog; }
}
export class Dog extends Animal {
    bark() {}
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport class Animal {\n    isdog(): this is Dog { return this instanceof Dog; }\n}\nexport class Dog extends Animal {\n    bark() {}\n}\n`;
        const pos = src.indexOf("isdog(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const predicate = await project.checker.getTypePredicateOfSignature(sigs[0]);
        assert.ok(predicate);
        assert.equal(predicate.kind, TypePredicateKind.This);
    });

    test("returns type predicate for 'asserts x is T'", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function assertIsString(x: unknown): asserts x is string { if (typeof x !== "string") throw new Error(); }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function assertIsString(x: unknown): asserts x is string { if (typeof x !== "string") throw new Error(); }`;
        const pos = src.indexOf("assertIsString(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const predicate = await project.checker.getTypePredicateOfSignature(sigs[0]);
        assert.ok(predicate);
        assert.equal(predicate.kind, TypePredicateKind.AssertsIdentifier);
        assert.equal(predicate.parameterName, "x");
        assert.equal(predicate.parameterIndex, 0);
        assert.ok(predicate.type);
        assert.ok(predicate.type.flags & TypeFlags.String);
    });

    test("returns undefined for signature without type predicate", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function add(a: number, b: number): number { return a + b; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function add(a: number, b: number): number { return a + b; }`;
        const pos = src.indexOf("add(");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const predicate = await project.checker.getTypePredicateOfSignature(sigs[0]);
        assert.equal(predicate, undefined);
    });
});

describe("Checker - getBaseTypes", { concurrency }, () => {
    test("returns base types of a class", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export class Base {
    x: number = 0;
}
export class Derived extends Base {
    y: string = "";
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport class Base {\n    x: number = 0;\n}\nexport class Derived extends Base {\n    y: string = "";\n}\n`;
        const pos = src.indexOf("Derived");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        const baseTypes = await project.checker.getBaseTypes(type as InterfaceType);
        assert.ok(baseTypes.length > 0, "Should have at least one base type");
        const baseSymbol = await baseTypes[0].getSymbol();
        assert.ok(baseSymbol);
        assert.equal(baseSymbol.name, "Base");
    });

    test("returns base types of an interface", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface Animal {
    name: string;
}
export interface Dog extends Animal {
    bark(): void;
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport interface Animal {\n    name: string;\n}\nexport interface Dog extends Animal {\n    bark(): void;\n}\n`;
        const pos = src.indexOf("Dog");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getDeclaredTypeOfSymbol(symbol);
        assert.ok(type);
        const baseTypes = await project.checker.getBaseTypes(type as InterfaceType);
        assert.ok(baseTypes.length > 0, "Should have at least one base type");
        const baseSymbol = await baseTypes[0].getSymbol();
        assert.ok(baseSymbol);
        assert.equal(baseSymbol.name, "Animal");
    });

    test("does not panic for a type alias to a generic interface instantiation", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface Box<T> {
    value: T;
}
export type BoxOfString = Box<string>;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const typeAlias = sourceFile.statements.find(isTypeAliasDeclaration);
        assert.ok(typeAlias);
        const type = await project.checker.getTypeAtLocation(typeAlias);
        assert.ok(type);
        // A generic interface instantiation produces a type reference, not an
        // interface type, so it has no base types and yields [].
        const baseTypes = await project.checker.getBaseTypes(type as InterfaceType);
        assert.deepEqual(baseTypes, []);
    });
});

describe("Type - getBaseTypes", { concurrency }, () => {
    test("returns base types for a class type and undefined for a non-class/interface", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export class Base {
    x: number = 0;
}
export class Derived extends Base {
    y: string = "";
}
export const n: number = 0;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport class Base {\n    x: number = 0;\n}\nexport class Derived extends Base {\n    y: string = "";\n}\nexport const n: number = 0;\n`;

        const derivedSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("Derived"));
        assert.ok(derivedSymbol);
        const derivedType = await project.checker.getDeclaredTypeOfSymbol(derivedSymbol);
        assert.ok(derivedType.isClassOrInterface(), "Derived should be a class/interface type");
        const baseTypes = await derivedType.getBaseTypes();
        assert.ok(baseTypes && baseTypes.length > 0, "class type should have base types");
        const baseSymbol = await baseTypes[0].getSymbol();
        assert.equal(baseSymbol?.name, "Base");

        // A primitive type is not a class/interface, so getBaseTypes() is undefined.
        const numberSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("n:"));
        assert.ok(numberSymbol);
        const numberType = await project.checker.getTypeOfSymbol(numberSymbol);
        assert.ok(numberType);
        assert.equal(numberType.isClassOrInterface(), false);
        assert.equal(await numberType.getBaseTypes(), undefined);
    });
});

describe("Type - isErrorType", { concurrency }, () => {
    test("identifies the error type from an unresolvable annotation", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
declare const good: string;
declare const bad: ThisTypeDoesNotExist;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\ndeclare const good: string;\ndeclare const bad: ThisTypeDoesNotExist;\n`;

        const badSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("bad"));
        assert.ok(badSymbol);
        const badType = await project.checker.getTypeOfSymbol(badSymbol);
        assert.ok(badType);
        assert.ok(badType.isErrorType(), "unresolved annotation should yield the error type");
        assert.ok(isErrorType(badType));

        const goodSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("good"));
        assert.ok(goodSymbol);
        const goodType = await project.checker.getTypeOfSymbol(goodSymbol);
        assert.ok(goodType);
        assert.equal(goodType.isErrorType(), false, "string type is not the error type");
        assert.equal(isErrorType(goodType), false);
    });
});

describe("Checker - well-known symbols", { concurrency }, () => {
    test("isUnknownSymbol identifies the aliased unknown symbol", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export const value = 1;
export type Alias = typeof value;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport const value = 1;\nexport type Alias = typeof value;\n`;

        // A real symbol is not the unknown/undefined symbol.
        const valueSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("value"));
        assert.ok(valueSymbol);
        assert.equal(await project.checker.isUnknownSymbol(valueSymbol), false);
        assert.equal(await project.checker.isUndefinedSymbol(valueSymbol), false);
    });
});

describe("Checker - well-known signatures", { concurrency }, () => {
    test("isUnknownSignature identifies an unresolvable call", async () => {
        const src = `
const ok = (x: number) => x;
ok(1);
const notCallable = 1;
notCallable();
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const calls: Node[] = [];
        sourceFile.forEachChild(function visit(node) {
            if (isCallExpression(node)) calls.push(node);
            node.forEachChild(visit);
        });
        assert.equal(calls.length, 2, "should find two call expressions");

        // The valid call resolves to a real signature, not the unknown signature.
        const okSig = await project.checker.getResolvedSignature(calls[0]);
        assert.equal(await project.checker.isUnknownSignature(okSig), false);

        // The call to a non-callable value yields the unknown signature.
        const badSig = await project.checker.getResolvedSignature(calls[1]);
        assert.equal(await project.checker.isUnknownSignature(badSig), true);
    });
});

describe("Symbol - escaped names and tables", { concurrency }, () => {
    test("private member display names do not expose unique symbol table keys", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": "export class A { #value = 1; #method() {} } export class B { #value = 2; }",
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const source = await project.program.getSourceFile("/src/main.ts");
        assert.ok(source);
        const symbols = [];
        for (const declaration of source.statements.filter(isClassDeclaration)) {
            for (const member of declaration.members) {
                if (!(isPropertyDeclaration(member) || isMethodDeclaration(member)) || !isPrivateIdentifier(member.name)) continue;
                const symbol = await project.checker.getSymbolAtLocation(member.name);
                assert.ok(symbol);
                assert.strictEqual(symbolName(symbol), member.name.text);
                assert.strictEqual(symbol.name, member.name.text);
                assert.notStrictEqual(symbol.escapedName, symbol.name);
                symbols.push(symbol);
            }
        }
        assert.strictEqual(symbols.length, 3);
        assert.notStrictEqual(symbols[0].escapedName, symbols[2].escapedName);
        assert.strictEqual(symbols[0].name, symbols[2].name);
    });

    test("getExports/getMembers return a cached Map keyed by escaped name", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export class Animal {
    name: string = "";
    speak(): void {}
}
export const value = 1;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const moduleSymbol = await project.checker.getSymbolAtLocation(sourceFile);
        assert.ok(moduleSymbol);

        const exports = await moduleSymbol.getExports();
        assert.ok(exports.has(escapeLeadingUnderscores("Animal")));
        assert.ok(exports.get(escapeLeadingUnderscores("value")));
        // Calling again returns the same cached Map instance.
        assert.strictEqual(await moduleSymbol.getExports(), exports);

        const animal = exports.get(escapeLeadingUnderscores("Animal"))!;
        const members = await animal.getMembers();
        assert.ok(members.get(escapeLeadingUnderscores("name")));
        assert.ok(members.get(escapeLeadingUnderscores("speak")));
        assert.strictEqual(await animal.getMembers(), members);
    });

    test("anonymous type symbol has a __-escaped name, never the \\xFE sentinel", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export const obj: { a: number } = { a: 1 };
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport const obj: { a: number } = { a: 1 };\n`;
        const objSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("obj"));
        assert.ok(objSymbol);
        const objType = await project.checker.getTypeOfSymbol(objSymbol);
        assert.ok(objType);
        const typeSymbol = await objType.getSymbol();
        assert.ok(typeSymbol);
        // The anonymous type literal symbol is internally named; over the wire
        // it must be the "__type" escaped form, not the raw "\xFE" sentinel.
        assert.equal(typeSymbol.escapedName, InternalSymbolName.Type);
        assert.ok(!typeSymbol.escapedName.includes("\xFE"));
    });

    test("distinguishes a pattern ambient module name from a matching user-provided export name", async () => {
        const maliciousName = '"*.css"__pattern@1234';
        const types = `
declare module "*.css" with { type: "css" } {
    const className: string;
    export default className;
}
`;
        const source = `
const x = "";
export { x as '${maliciousName}' };
`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true, module: "preserve" } }),
            "/src/types.d.ts": types,
            "/src/main.ts": source,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const typesFile = await project.program.getSourceFile("/src/types.d.ts");
        assert.ok(typesFile);
        const moduleDeclaration = typesFile.statements.find(isModuleDeclaration);
        assert.ok(moduleDeclaration);
        const ambientModule = await project.checker.getSymbolAtLocation(moduleDeclaration.name);
        assert.ok(ambientModule);
        assert.match(ambientModule.name, /^__"\*\.css"pattern@\d+$/);
        assert.equal(ambientModule.escapedName, ambientModule.name);
        assert.equal(tryGetAmbientModuleNameFromSymbolName(ambientModule.escapedName), "*.css");

        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const sourceFileSymbol = await project.checker.getSymbolAtLocation(sourceFile);
        assert.ok(sourceFileSymbol);
        const maliciousExport = (await sourceFileSymbol.getExports()).get(escapeLeadingUnderscores(maliciousName));
        assert.ok(maliciousExport);
        assert.equal(maliciousExport.name, maliciousName);
        assert.equal(maliciousExport.escapedName, maliciousName);
        assert.equal(tryGetAmbientModuleNameFromSymbolName(maliciousExport.escapedName), undefined);
    });
});

describe("ast - symbolName", { concurrency }, () => {
    test("decodes private keys without changing escaped user names or internal names", () => {
        for (
            const [escapedName, expected] of [
                ["__#1@#value", "#value"],
                ["__#42@#method", "#method"],
                [escapeLeadingUnderscores("__#1@#value"), "__#1@#value"],
                [escapeLeadingUnderscores("__value"), "__value"],
                [InternalSymbolName.Type, "__type"],
                ["value", "value"],
            ]
        ) {
            assert.strictEqual(symbolName({ escapedName: escapedName as __String }), expected);
        }
    });
});

describe("ast - escapeLeadingUnderscores", { concurrency }, () => {
    test("round-trips display and escaped names", () => {
        assert.equal(escapeLeadingUnderscores("foo"), "foo");
        assert.equal(escapeLeadingUnderscores("_foo"), "_foo");
        assert.equal(escapeLeadingUnderscores("__foo"), "___foo");
        assert.equal(unescapeLeadingUnderscores("foo" as __String), "foo");
        assert.equal(unescapeLeadingUnderscores("__type" as __String), "__type");
        assert.equal(unescapeLeadingUnderscores("___foo" as __String), "__foo");
    });
});

describe("ast - tryGetAmbientModuleNameFromSymbolName", { concurrency }, () => {
    test("gets ambient module names from escaped symbol names", () => {
        assert.equal(tryGetAmbientModuleNameFromSymbolName('"pkg"' as __String), "pkg");
        assert.equal(tryGetAmbientModuleNameFromSymbolName('__"*.css"pattern@1234' as __String), "*.css");
        assert.equal(tryGetAmbientModuleNameFromSymbolName('"*.css"__pattern@1234' as __String), undefined);
        assert.equal(tryGetAmbientModuleNameFromSymbolName('___"*.css"pattern@1234' as __String), undefined);
        assert.equal(tryGetAmbientModuleNameFromSymbolName("value" as __String), undefined);
    });
});

describe("ast - getJSDocTags", { concurrency }, () => {
    test("returns a node's own tags, and inherited @param / @template tags", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
/**
 * Adds two numbers.
 * @param a the first number
 * @param b the second number
 * @returns the sum
 */
export function add(a: number, b: number): number {
    return a + b;
}

/**
 * @template T the element type
 * @param x a value
 */
export function identity<T>(x: T): T {
    return x;
}

/** @deprecated use add */
export const total = add(1, 2);
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const functions = [...sourceFile.statements].filter(isFunctionDeclaration);
        const add = functions[0];
        const identity = functions[1];
        assert.ok(add);
        assert.ok(identity);

        // A function reports its own JSDoc tags.
        assert.deepEqual(getJSDocTags(add).map(t => t.tagName.text), ["param", "param", "returns"]);

        // A parameter inherits the matching @param tag from its containing
        // signature.
        const paramA = add.parameters[0];
        const paramATags = getJSDocTags(paramA);
        assert.deepEqual(paramATags.map(t => t.tagName.text), ["param"]);
        const paramATag = paramATags[0];
        assert.ok(isJSDocParameterTag(paramATag));
        assert.ok(isIdentifier(paramATag.name));
        assert.equal(paramATag.name.text, "a");

        const paramB = add.parameters[1];
        const paramBTags = getJSDocTags(paramB);
        assert.deepEqual(paramBTags.map(t => t.tagName.text), ["param"]);
        const paramBTag = paramBTags[0];
        assert.ok(isJSDocParameterTag(paramBTag));
        assert.ok(isIdentifier(paramBTag.name));
        assert.equal(paramBTag.name.text, "b");

        // A type parameter inherits the matching @template tag.
        const typeParam = identity.typeParameters![0];
        assert.deepEqual(getJSDocTags(typeParam).map(t => t.tagName.text), ["template"]);

        // The value parameter of `identity` inherits its @param tag.
        const identityParam = identity.parameters[0];
        assert.deepEqual(getJSDocTags(identityParam).map(t => t.tagName.text), ["param"]);

        // A variable declaration walks up its comment-location chain
        // (declaration -> declaration list -> statement) to the JSDoc on the
        // containing variable statement.
        const variable = sourceFile.statements.find(isVariableStatement);
        assert.ok(variable);
        const declaration = variable.declarationList.declarations[0];
        assert.deepEqual(getJSDocTags(declaration).map(t => t.tagName.text), ["deprecated"]);
    });

    test("a function-expression parameter inherits @param tags from the variable statement", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true, checkJs: true } }),
            "/src/main.js": `
/**
 * @param {string} name a name
 * @returns {number} the length
 */
var measure = function (name) {
    return name.length;
};
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.js");
        assert.ok(sourceFile);
        const variable = sourceFile.statements.find(isVariableStatement);
        assert.ok(variable);
        const declaration = variable.declarationList.declarations[0];
        const funcExpr = declaration.initializer;
        assert.ok(funcExpr);

        // The variable statement carries the @param and @returns tags.
        assert.deepEqual(getJSDocTags(declaration).map(t => t.tagName.text), ["param", "returns"]);

        // The function expression's parameter walks declaration -> list ->
        // statement and inherits the matching @param tag.
        const param = (funcExpr as unknown as { parameters: NodeArray<Node>; }).parameters[0];
        const paramTags = getJSDocTags(param);
        assert.deepEqual(paramTags.map(t => t.tagName.text), ["param"]);
        const paramTag = paramTags[0];
        assert.ok(isJSDocParameterTag(paramTag));
        assert.ok(isIdentifier(paramTag.name));
        assert.equal(paramTag.name.text, "name");
    });

    test("a @type cast tag is owned by its parenthesized expression, not the declaration", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true, checkJs: true } }),
            "/src/main.js": `
/** @type {string} */
const value = "hello";

const cast = /** @type {number} */ (someValue);
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.js");
        assert.ok(sourceFile);
        const statements = [...sourceFile.statements].filter(isVariableStatement);

        // A @type tag directly on a declaration is reported for that declaration.
        const valueDecl = statements[0].declarationList.declarations[0];
        assert.deepEqual(getJSDocTags(valueDecl).map(t => t.tagName.text), ["type"]);

        // A @type cast tag attached to a parenthesized expression is owned by
        // that expression and is not reported for the enclosing declaration.
        const castDecl = statements[1].declarationList.declarations[0];
        assert.deepEqual(getJSDocTags(castDecl).map(t => t.tagName.text), []);
    });

    test("@param and @property tag children are visited in source order", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile(
            "/test.ts",
            `
/**
 * @param {string} a
 * @param b {number} b comment
 */
function f(a, b) {}

/**
 * @typedef {object} T
 * @property {string} c
 * @property d {number}
 */
const v = 0;
`,
        );
        const { sourceFile } = lease;
        const fn = sourceFile.statements.find(isFunctionDeclaration);
        assert.ok(fn);
        const variable = sourceFile.statements.find(isVariableStatement);
        assert.ok(variable);
        const typedef = getJSDocTags(variable)[0];
        assert.ok(typedef && isJSDocTypedefTag(typedef));
        const typeLiteral = typedef.typeExpression;
        assert.ok(typeLiteral && isJSDocTypeLiteral(typeLiteral));
        const tags: Node[] = [...getJSDocTags(fn)];
        typeLiteral.forEachChild(tag => void tags.push(tag));

        const childKinds = (node: Node) => {
            const kinds: SyntaxKind[] = [];
            node.forEachChild(child => void kinds.push(child.kind));
            return kinds;
        };
        const { Identifier, JSDocTypeExpression, JSDocText } = SyntaxKind;
        assert.deepEqual(tags.map(childKinds), [
            [Identifier, JSDocTypeExpression, Identifier],
            [Identifier, Identifier, JSDocTypeExpression, JSDocText],
            [Identifier, JSDocTypeExpression, Identifier],
            [Identifier, Identifier, JSDocTypeExpression],
        ]);
        assert.deepEqual(
            tags.map(tag => {
                assert.ok(isJSDocParameterTag(tag) || isJSDocPropertyTag(tag));
                assert.ok(isIdentifier(tag.name));
                return [tag.isNameFirst, tag.name.text, tag.typeExpression?.kind];
            }),
            [
                [false, "a", SyntaxKind.JSDocTypeExpression],
                [true, "b", SyntaxKind.JSDocTypeExpression],
                [false, "c", SyntaxKind.JSDocTypeExpression],
                [true, "d", SyntaxKind.JSDocTypeExpression],
            ],
        );
    });
});

describe("ast - getJSDocCommentsAndTags", { concurrency }, () => {
    test("returns the whole JSDoc comment when the host node owns all of its tags", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
/**
 * The answer to everything.
 * @deprecated use theAnswer instead
 */
export const answer = 42;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const answer = [...sourceFile.statements].filter(isVariableStatement)[0].declarationList.declarations[0];
        assert.ok(answer);

        // Every tag on `answer`'s JSDoc comment is owned by `answer`, so the whole
        // comment is returned as a single entry rather than its individual tags.
        const commentsAndTags = getJSDocCommentsAndTags(answer);
        assert.equal(commentsAndTags.length, 1);
        assert.ok(isJSDoc(commentsAndTags[0]));

        // Flattening still yields the same tags as getJSDocTags.
        assert.deepEqual(getJSDocTags(answer).map(t => t.tagName.text), ["deprecated"]);
    });

    test("returns the whole JSDoc comment when it has a description but no tags", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
/**
 * The answer to everything.
 */
export const answer = 42;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const answer = [...sourceFile.statements].filter(isVariableStatement)[0].declarationList.declarations[0];
        assert.ok(answer);

        // With no tags to discard, the JSDoc node (and its description) is
        // still returned rather than an empty tag list.
        const commentsAndTags = getJSDocCommentsAndTags(answer);
        assert.equal(commentsAndTags.length, 1);
        assert.ok(isJSDoc(commentsAndTags[0]));
        assert.equal(getTextOfJSDocComment(commentsAndTags[0].comment), "The answer to everything.");

        assert.deepEqual(getJSDocTags(answer), []);
    });

    test("returns individual tags when the host node does not own all of them", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true, checkJs: true } }),
            "/src/main.js": `
/** @type {string} */
const value = "hello";

const cast = /** @type {number} */ (someValue);
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.js");
        assert.ok(sourceFile);
        const statements = [...sourceFile.statements].filter(isVariableStatement);

        // The @type cast tag is not owned by `castDecl`, so no tags qualify and
        // the JSDoc comment is not returned at all.
        const castDecl = statements[1].declarationList.declarations[0];
        assert.deepEqual(getJSDocCommentsAndTags(castDecl), []);
    });

    test("returns an individual JSDocTag for a parameter matched by name", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true, checkJs: true } }),
            "/src/main.js": `
/**
 * @param {string} name the name to measure
 * @returns {number} the length
 */
var measure = function (name) {
    return name.length;
};
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.js");
        assert.ok(sourceFile);
        const variable = sourceFile.statements.find(isVariableStatement);
        assert.ok(variable);
        const funcExpr = variable.declarationList.declarations[0].initializer;
        assert.ok(funcExpr);
        const param = (funcExpr as unknown as { parameters: NodeArray<Node>; }).parameters[0];

        // A Parameter host node returns its matching @param tag directly as a
        // JSDocTag, not wrapped in the enclosing JSDoc comment.
        const commentsAndTags = getJSDocCommentsAndTags(param);
        assert.equal(commentsAndTags.length, 1);
        const [tag] = commentsAndTags;
        assert.ok(isJSDocParameterTag(tag));
        assert.ok(isIdentifier(tag.name));
        assert.equal(tag.name.text, "name");
    });

    test("returns the whole JSDoc comment when the host node owns multiple tags", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
/**
 * Adds two numbers.
 * @param a the first number
 * @param b the second number
 * @returns the sum
 */
export function add(a: number, b: number): number {
    return a + b;
}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const add = [...sourceFile.statements].find(isFunctionDeclaration);
        assert.ok(add);

        // All three tags on `add`'s JSDoc comment are owned by `add`, so the
        // whole comment is returned as a single entry rather than three tags.
        const commentsAndTags = getJSDocCommentsAndTags(add);
        assert.equal(commentsAndTags.length, 1);
        assert.ok(isJSDoc(commentsAndTags[0]));

        // Flattening still yields all three tags, in order, via getJSDocTags.
        assert.deepEqual(getJSDocTags(add).map(t => t.tagName.text), ["param", "param", "returns"]);
    });
});

describe("Checker - getPropertiesOfType", { concurrency }, () => {
    test("returns properties of an object type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface Person {
    name: string;
    age: number;
    greet(): void;
}
export declare const p: Person;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport interface Person {\n    name: string;\n    age: number;\n    greet(): void;\n}\nexport declare const p: Person;\n`;
        const pos = src.indexOf("p: Person");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const props = await project.checker.getPropertiesOfType(type);
        assert.ok(props.length >= 3, `Expected at least 3 properties, got ${props.length}`);
        const names = props.map(p => p.name);
        assert.ok(names.includes("name"), "should have 'name' property");
        assert.ok(names.includes("age"), "should have 'age' property");
        assert.ok(names.includes("greet"), "should have 'greet' property");
    });
});

describe("Checker - getIndexInfosOfType", { concurrency }, () => {
    test("returns index signatures of an indexed type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface StringMap {
    [key: string]: number;
}
export declare const m: StringMap;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport interface StringMap {\n    [key: string]: number;\n}\nexport declare const m: StringMap;\n`;
        const pos = src.indexOf("m: StringMap");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const indexInfos = await project.checker.getIndexInfosOfType(type);
        assert.ok(indexInfos.length > 0, "Should have at least one index info");
        const info = indexInfos[0];
        assert.ok(info.keyType);
        assert.ok(info.keyType.flags & TypeFlags.String, `Expected string key type, got flags ${info.keyType.flags}`);
        assert.ok(info.valueType);
        assert.ok(info.valueType.flags & TypeFlags.Number, `Expected number value type, got flags ${info.valueType.flags}`);
        assert.equal(info.isReadonly, false);
    });

    test("readonly index signature reports isReadonly true", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface ReadonlyMap {
    readonly [key: string]: number;
}
export declare const m: ReadonlyMap;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport interface ReadonlyMap {\n    readonly [key: string]: number;\n}\nexport declare const m: ReadonlyMap;\n`;
        const pos = src.indexOf("m: ReadonlyMap");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const indexInfos = await project.checker.getIndexInfosOfType(type);
        assert.ok(indexInfos.length > 0);
        assert.equal(indexInfos[0].isReadonly, true);
    });
});

describe("Checker - TypeScript API parity", { concurrency }, () => {
    const files = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/main.ts": `
export interface Box<T> {
    value: T;
    chain(): this;
    [key: string]: T | ((...args: never[]) => unknown);
    [index: number]: T;
}

/** Returns the input value.
 * @deprecated Use identity instead.
 */
export function legacy<T>(value: T): Promise<T> {
    return Promise.resolve(value);
}

declare function consume(value: string | number): void;
consume(1);

export type Exported = number;
`,
    };

    test("exposes interface this types and checker operations", async () => {
        await using api = spawnAPI(files);
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        const boxSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", sourceFile.text.indexOf("Box<T>"));
        assert.ok(boxSymbol);
        const boxType = await project.checker.getDeclaredTypeOfSymbol(boxSymbol) as InterfaceType;
        assert.ok(boxType.isClassOrInterface());
        const thisType = await boxType.getThisType();
        assert.ok(thisType);
        assert.equal(thisType.isThisType, true);
        assert.equal(await project.checker.typeToString(thisType), "this");

        const stringInfo = await project.checker.getIndexInfoOfType(boxType, IndexKind.String);
        assert.ok(stringInfo);
        assert.ok(stringInfo.keyType.flags & TypeFlags.String);
        const numberInfo = await project.checker.getIndexInfoOfType(boxType, IndexKind.Number);
        assert.ok(numberInfo);
        assert.ok(numberInfo.keyType.flags & TypeFlags.Number);
        assert.strictEqual(await project.checker.getIndexTypeOfType(boxType, IndexKind.String), stringInfo.valueType);
        assert.strictEqual(await project.checker.getIndexTypeOfType(boxType, IndexKind.Number), numberInfo.valueType);
        const valueType = await project.checker.getTypeOfPropertyOfType(boxType, "value");
        assert.ok(valueType);
        assert.equal(await project.checker.typeToString(valueType), "T");
        assert.equal(await project.checker.getTypeOfPropertyOfType(boxType, "missing"), undefined);

        const legacySymbol = await project.checker.getSymbolAtPosition("/src/main.ts", sourceFile.text.indexOf("legacy<T>"));
        assert.ok(legacySymbol);
        const legacyType = await project.checker.getTypeOfSymbol(legacySymbol);
        const signature = (await project.checker.getSignaturesOfType(legacyType, SignatureKind.Call))[0];
        assert.ok(signature);
        const awaitedType = await project.checker.getAwaitedType(await signature.getReturnType());
        assert.ok(awaitedType);
        assert.equal(await project.checker.typeToString(awaitedType), "Awaited<T>");

        const exportedSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", sourceFile.text.indexOf("Exported ="));
        assert.ok(exportedSymbol);
        const localSymbol = (await project.checker.getSymbolsInScope(sourceFile, SymbolFlags.TypeAlias)).find(symbol => symbol.name === "Exported");
        assert.ok(localSymbol);
        assert.notEqual(localSymbol.id, exportedSymbol.id);
        assert.strictEqual(await project.checker.getExportSymbolOfSymbol(localSymbol), exportedSymbol);

        let call: import("@typescript/typescript/ast").CallExpression | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isCallExpression(node) && sourceFile.text.slice(node.expression.pos, node.expression.end).trim() === "consume") {
                call = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(call);
        const contextualType = await project.checker.getContextualTypeForArgumentAtIndex(call, 0);
        assert.ok(contextualType);
        assert.equal(await project.checker.typeToString(contextualType), "string | number");
    });

    test("uses Strada-compatible JsxEmit values", () => {
        assert.equal(JsxEmit.React, 2);
        assert.equal(JsxEmit.ReactNative, 3);
    });
});

describe("Checker - getConstraintOfTypeParameter", { concurrency }, () => {
    test("returns constraint of a type parameter", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function identity<T extends string>(x: T): T { return x; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function identity<T extends string>(x: T): T { return x; }`;
        const pos = src.indexOf("identity<");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        assert.ok(sigs[0].typeParameters && sigs[0].typeParameters.length > 0, "Should have type parameters");
        const typeParams = await sigs[0].getTypeParameters();
        const constraint = await project.checker.getConstraintOfTypeParameter(typeParams[0]);
        assert.ok(constraint);
        assert.ok(constraint.flags & TypeFlags.String, `Expected string constraint, got flags ${constraint.flags}`);
    });
});

describe("Checker - TypeParameter getters", { concurrency }, () => {
    test("getConstraint() and getDefault() return the constraint and default types", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function f<T extends string = "hello">(x: T): T { return x; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function f<T extends string = "hello">(x: T): T { return x; }`;
        const pos = src.indexOf("f<");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const typeParams = await sigs[0].getTypeParameters();
        assert.ok(typeParams.length > 0, "Should have type parameters");
        const typeParam = typeParams[0];

        const constraint = await typeParam.getConstraint();
        assert.ok(constraint);
        assert.ok(constraint.flags & TypeFlags.String, `Expected string constraint, got flags ${constraint.flags}`);

        const defaultType = await typeParam.getDefault();
        assert.ok(defaultType);
        assert.ok(defaultType.flags & TypeFlags.StringLiteral, `Expected string literal default, got flags ${defaultType.flags}`);
    });

    test("getConstraint() and getDefault() return undefined when there is none", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function f<T>(x: T): T { return x; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function f<T>(x: T): T { return x; }`;
        const pos = src.indexOf("f<");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const typeParams = await sigs[0].getTypeParameters();
        assert.ok(typeParams.length > 0, "Should have type parameters");
        const typeParam = typeParams[0];

        assert.equal(await typeParam.getConstraint(), undefined);
        assert.equal(await typeParam.getDefault(), undefined);
    });
});

describe("Checker - getTypeArguments", { concurrency }, () => {
    test("returns type arguments of a generic instantiation", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const arr: Array<number> = [1, 2, 3];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export const arr: Array<number> = [1, 2, 3];`;
        const pos = src.indexOf("arr:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const typeArgs = await project.checker.getTypeArguments(type as TypeReference);
        assert.ok(typeArgs.length > 0, "Should have type arguments");
        assert.ok(typeArgs[0].flags & TypeFlags.Number, `Expected number type argument, got flags ${typeArgs[0].flags}`);
    });

    test("a wrongly-typed call throws on the client without taking down the server", async () => {
        const src = `export const s: string = ""; export const arr: Array<number> = [1];`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        // `string` is not a type reference. When getTypeArguments is reached
        // with one, the server panics, but the per-request panic recovery
        // converts that into an error response rather than crashing the process.
        const sSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("s:"));
        assert.ok(sSymbol);
        const sType = await project.checker.getTypeOfSymbol(sSymbol);
        assert.ok(sType);
        await assert.rejects(() => project.checker.getTypeArguments(sType as unknown as TypeReference)); // @sync: assert.throws(() => project.checker.getTypeArguments(sType as unknown as TypeReference));

        // The server survived: a subsequent valid request still succeeds.
        const arrSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("arr:"));
        assert.ok(arrSymbol);
        const arrType = await project.checker.getTypeOfSymbol(arrSymbol);
        assert.ok(arrType);
        const typeArgs = await project.checker.getTypeArguments(arrType as TypeReference);
        assert.ok(typeArgs.length > 0, "Server should still serve valid requests");
    });
});

describe("Checker - getBaseConstraintOfType", { concurrency }, () => {
    test("returns the base constraint of a type parameter", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function identity<T extends string>(x: T): T { return x; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `export function identity<T extends string>(x: T): T { return x; }`;
        const pos = src.indexOf("identity<");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const sigs = await project.checker.getSignaturesOfType(type, SignatureKind.Call);
        assert.ok(sigs.length > 0);
        const typeParams = await sigs[0].getTypeParameters();
        const constraint = await project.checker.getBaseConstraintOfType(typeParams[0]);
        assert.ok(constraint, "Should resolve a base constraint");
        assert.ok(constraint.flags & TypeFlags.String, `Expected string constraint, got flags ${constraint.flags}`);
    });

    test("returns undefined for a non-instantiable type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const x: number = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = `export const x: number = 1;`.indexOf("x:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const constraint = await project.checker.getBaseConstraintOfType(type);
        assert.equal(constraint, undefined);
    });
});

describe("Checker - getPropertyOfType", { concurrency }, () => {
    test("returns a named property symbol of a type", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
export interface Person {
    name: string;
    age: number;
}
export declare const p: Person;
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = `\nexport interface Person {\n    name: string;\n    age: number;\n}\nexport declare const p: Person;\n`;
        const pos = src.indexOf("p: Person");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const nameProp = await project.checker.getPropertyOfType(type, "name");
        assert.ok(nameProp, "Should find 'name' property");
        assert.equal(nameProp.name, "name");
        const missing = await project.checker.getPropertyOfType(type, "doesNotExist");
        assert.equal(missing, undefined);
    });
});

describe("Checker - getConstantValue", { concurrency }, () => {
    test("returns numeric value of an enum member", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export enum E { A = 1, B = 2 }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        let memberB: Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.EnumMember) {
                const text = sourceFile.text.slice(node.pos, node.end).trim();
                if (text.startsWith("B")) memberB = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(memberB, "Should find enum member B");
        const value = await project.checker.getConstantValue(memberB);
        assert.equal(value, 2);
    });

    test("returns infinite numeric enum values without changing equivalent strings", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export enum E {
                Positive = 1e999,
                Negative = -1e999,
                PositiveNaN = NaN,
                NegativeNaN = -NaN,
                PositiveString = "+Infinity",
                NegativeString = "-Infinity",
                NaNString = "NaN",
            }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const members: Node[] = [];
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.EnumMember) members.push(node);
            node.forEachChild(visit);
        });
        assert.equal(members.length, 7);

        assert.equal(await project.checker.getConstantValue(members[0]), Infinity);
        assert.equal(await project.checker.getConstantValue(members[1]), -Infinity);
        assert.equal(await project.checker.getConstantValue(members[2]), NaN);
        assert.equal(await project.checker.getConstantValue(members[3]), NaN);
        assert.equal(await project.checker.getConstantValue(members[4]), "+Infinity");
        assert.equal(await project.checker.getConstantValue(members[5]), "-Infinity");
        assert.equal(await project.checker.getConstantValue(members[6]), "NaN");
    });

    test("returns string value of a string-initialized enum member", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export enum Color { Red = "red" }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        let member: Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.EnumMember) member = node;
            node.forEachChild(visit);
        });
        assert.ok(member);
        const value = await project.checker.getConstantValue(member);
        assert.equal(value, "red");
    });
});

describe("Checker - getSignatureFromDeclaration", { concurrency }, () => {
    test("returns the signature of a function declaration", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function add(a: number, b: number): number { return a + b; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        let funcDecl: Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isFunctionDeclaration(node)) funcDecl = node;
            node.forEachChild(visit);
        });
        assert.ok(funcDecl, "Should find the function declaration");
        const sig = await project.checker.getSignatureFromDeclaration(funcDecl);
        assert.ok(sig, "Should resolve a signature");
        assert.equal(sig.parameters.length, 2);
        const returnType = await project.checker.getReturnTypeOfSignature(sig);
        assert.ok(returnType);
        assert.ok(returnType.flags & TypeFlags.Number);
    });
});

describe("Checker - getExportSpecifierLocalTargetSymbol", { concurrency }, () => {
    test("resolves the local target of an export specifier", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
const value = 42;
export { value as renamed };
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        let exportSpecifier: Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.ExportSpecifier) exportSpecifier = node;
            node.forEachChild(visit);
        });
        assert.ok(exportSpecifier, "Should find the export specifier");
        const target = await project.checker.getExportSpecifierLocalTargetSymbol(exportSpecifier);
        assert.ok(target, "Should resolve a local target symbol");
        assert.equal(target.name, "value");
    });
});

describe("Checker - getAliasedSymbol", { concurrency }, () => {
    test("resolves an import alias to its target symbol", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/foo.ts": `export const foo = 42;`,
            "/src/main.ts": `import { foo } from "./foo";\nexport const usage = foo;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = `import { foo } from "./foo";`.indexOf("foo }");
        const aliasSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(aliasSymbol);
        assert.ok(aliasSymbol.flags & SymbolFlags.Alias, "Import binding should be an alias");
        const aliased = await project.checker.getAliasedSymbol(aliasSymbol);
        assert.ok(aliased, "Should resolve the aliased symbol");
        assert.equal(aliased.name, "foo");
        assert.ok(!(aliased.flags & SymbolFlags.Alias), "Target should not be an alias");
    });
});

describe("Checker - getSymbolFlags", { concurrency }, () => {
    test("includes alias target flags unless type-only meanings are excluded", async () => {
        const main = `import { Foo as ValueAlias, type Foo as TypeAlias } from "./foo";`;
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/foo.ts": `export class Foo {}`,
            "/src/main.ts": main,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const { checker } = snapshot.getConfiguredProject("/tsconfig.json")!;
        const valueAlias = await checker.getSymbolAtPosition("/src/main.ts", main.indexOf("ValueAlias"));
        const typeAlias = await checker.getSymbolAtPosition("/src/main.ts", main.indexOf("TypeAlias"));
        assert.ok(valueAlias);
        assert.ok(typeAlias);
        assert.equal(await checker.getSymbolFlags(valueAlias, /*excludeTypeOnlyMeanings*/ true), SymbolFlags.Alias | SymbolFlags.Class);
        assert.equal(await checker.getSymbolFlags(typeAlias), SymbolFlags.Alias | SymbolFlags.Class);
        assert.equal(await checker.getSymbolFlags(typeAlias, /*excludeTypeOnlyMeanings*/ false), SymbolFlags.Alias | SymbolFlags.Class);
        assert.equal(await checker.getSymbolFlags(typeAlias, /*excludeTypeOnlyMeanings*/ true), SymbolFlags.Alias);
    });
});

describe("Checker - getFullyQualifiedName", { concurrency }, () => {
    test("returns module-qualified names for exported symbols and dotted names for members", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `
export namespace Outer {
    export class Inner {}
}
export class Standalone {}
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const moduleSymbol = await project.checker.getSymbolAtLocation(sourceFile);
        assert.ok(moduleSymbol);
        const exports = await project.checker.getExportsOfModule(moduleSymbol);
        const standalone = exports.find(e => e.name === "Standalone");
        assert.ok(standalone);
        assert.equal(await project.checker.getFullyQualifiedName(standalone), `"/src/index".Standalone`);
        const outer = exports.find(e => e.name === "Outer");
        assert.ok(outer);
        const inner = (await outer.getExports()).get("Inner" as __String);
        assert.ok(inner);
        assert.equal(await project.checker.getFullyQualifiedName(inner), `"/src/index".Outer.Inner`);
    });
});

describe("Checker - getExportsOfModule", { concurrency }, () => {
    test("returns all exports including re-exports via 'export *'", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/inner.ts": `export const innerValue = 1;`,
            "/src/index.ts": `
export const direct = 1;
export * from "./inner";
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);
        const moduleSymbol = await project.checker.getSymbolAtLocation(sourceFile);
        assert.ok(moduleSymbol, "Source file should have a module symbol");
        const exports = await project.checker.getExportsOfModule(moduleSymbol);
        const names = exports.map(e => e.name);
        assert.ok(names.includes("direct"), "should include directly-declared export");
        assert.ok(names.includes("innerValue"), "should include 'export *' re-export");
    });
});

describe("Checker - getAmbientModules", { concurrency }, () => {
    test("returns declared ambient modules", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            // New ambient external modules can only be declared in a script file (not a module) or a `.d.ts` file.
            "/src/ambient.d.ts": `
declare module "foo" {
    export const value: number;
}
declare module "bar" {
    export const value: string;
}
`,
            "/src/main.ts": `export {};`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const ambientModules = await project.checker.getAmbientModules();
        const names = ambientModules.map(m => m.name);
        assert.ok(names.includes(`"foo"`), `Should include "foo", found: ${names.join(", ")}`);
        assert.ok(names.includes(`"bar"`), `Should include "bar", found: ${names.join(", ")}`);
    });

    test("returns an empty array when there are no ambient modules", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const a = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const ambientModules = await project.checker.getAmbientModules();
        assert.deepEqual(ambientModules, []);
    });
});

describe("Checker - getSymbolsInScope", { concurrency }, () => {
    const scopeFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/main.ts": `
const outerValue = 1;
interface OuterType { x: number; }
function f() {
    const innerValue = 2;
    return innerValue;
}
`,
    };

    test("returns symbols visible at a position", async () => {
        await using api = spawnAPI(scopeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = scopeFiles["/src/main.ts"].indexOf("return innerValue");
        const symbols = await project.checker.getSymbolsInScope(
            { document: "/src/main.ts", position: pos },
            SymbolFlags.Value,
        );
        const names = symbols.map(s => s.name);
        assert.ok(names.includes("innerValue"), "should include local variable");
        assert.ok(names.includes("outerValue"), "should include outer variable");
        assert.ok(names.includes("f"), "should include enclosing function");
        assert.ok(!names.includes("OuterType"), "should not include type-only meanings");
    });

    test("returns type symbols when asked for type meaning at a node", async () => {
        await using api = spawnAPI(scopeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const symbols = await project.checker.getSymbolsInScope(sourceFile, SymbolFlags.Type);
        const names = symbols.map(s => s.name);
        assert.ok(names.includes("OuterType"), "should include interface declared in file");
        assert.ok(names.includes("Array"), "should include global type symbols");
    });

    // Regression test: `<<` binds tighter than `-` in Go but looser in JS, so SymbolFlagsAll's
    // `(1<<30) - 1` needs those parens or the generated enum silently becomes `1 << 29`.
    test("SymbolFlags.All includes both value and type meanings", async () => {
        await using api = spawnAPI(scopeFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = scopeFiles["/src/main.ts"].indexOf("return innerValue");
        const symbols = await project.checker.getSymbolsInScope(
            { document: "/src/main.ts", position: pos },
            SymbolFlags.All,
        );
        const names = symbols.map(s => s.name);
        assert.ok(names.includes("innerValue"), "should include local value symbol");
        assert.ok(names.includes("OuterType"), "should include type symbol declared in file");
    });
});

describe("Symbol - getDocumentationComment and getJsDocTags", { concurrency }, () => {
    const docFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/main.ts": `
/**
 * Adds two numbers together.
 * @param a the first number
 * @returns the sum
 */
export function add(a: number, b: number): number { return a + b; }
`,
    };

    test("getDocumentationComment returns the leading comment text", async () => {
        await using api = spawnAPI(docFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = docFiles["/src/main.ts"].indexOf("add(a");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const doc = await symbol.getDocumentationComment(project.checker);
        assert.ok(doc.includes("Adds two numbers together"), `Expected documentation, got: ${doc}`);
        assert.ok(!doc.includes("@param"), "Documentation comment should not include tags");
    });

    test("getJsDocTags returns structured tag name/text pairs", async () => {
        await using api = spawnAPI(docFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = docFiles["/src/main.ts"].indexOf("add(a");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const tags = await symbol.getJsDocTags(project.checker);
        const param = tags.find(t => t.name === "param");
        assert.ok(param, `Expected a @param tag, got: ${JSON.stringify(tags)}`);
        assert.equal(param.text, "a the first number");
        const returns = tags.find(t => t.name === "returns");
        assert.ok(returns, `Expected a @returns tag, got: ${JSON.stringify(tags)}`);
        assert.equal(returns.text, "the sum");
    });
});

describe("TypeParameter - isThisType", { concurrency }, () => {
    test("isThisType is true for the polymorphic 'this' type in a class method", async () => {
        const src = `\nexport class Builder {\n    setName(name: string): this { return this; }\n}\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        // ": this {" — offset 2 past ': ' lands on 't' in the return-type 'this'
        const pos = src.indexOf(": this {") + 2;
        const type = await project.checker.getTypeAtPosition("/src/main.ts", pos);
        assert.ok(type, "Expected a type at the 'this' position");
        assert.ok(type.flags & TypeFlags.TypeParameter, "Expected TypeParameter");
        const typeParam = type as TypeParameter;
        assert.equal(typeParam.isThisType, true);
    });

    test("isThisType is absent for a regular generic type parameter", async () => {
        const src = `\nexport function identity<T>(x: T): T { return x; }\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        // Point to 'T' in the type parameter declaration '<T>' — getTypeAtPosition
        // on a type annotation reference doesn't resolve to TypeParameter, but
        // the declaration position does.
        const pos = src.indexOf("<T>") + 1;
        const type = await project.checker.getTypeAtPosition("/src/main.ts", pos);
        assert.ok(type, "Expected a type at the 'T' position");
        assert.ok(type.flags & TypeFlags.TypeParameter, "Expected TypeParameter");
        const typeParam = type as TypeParameter;
        assert.ok(!typeParam.isThisType, "Expected isThisType to be absent/false for a regular type parameter");
    });
});

describe("Type - getAliasTypeArguments", { concurrency }, () => {
    test("returns the type arguments of a single-param generic type alias", async () => {
        const src = `\ntype Box<T> = { value: T };\nexport const x: Box<string> = { value: "hi" };\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("x:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const aliasArgs = await type.getAliasTypeArguments();
        assert.equal(aliasArgs.length, 1, "Expected 1 alias type argument");
        assert.ok(aliasArgs[0].flags & TypeFlags.String, `Expected string, got flags ${aliasArgs[0].flags}`);
    });

    test("returns multiple type arguments for a multi-param generic type alias", async () => {
        const src = `\ntype Pair<A, B> = [A, B];\nexport const p: Pair<string, number> = ["hello", 42];\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("p:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const aliasArgs = await type.getAliasTypeArguments();
        assert.equal(aliasArgs.length, 2, "Expected 2 alias type arguments");
        assert.ok(aliasArgs[0].flags & TypeFlags.String, `Expected first arg to be string, got flags ${aliasArgs[0].flags}`);
        assert.ok(aliasArgs[1].flags & TypeFlags.Number, `Expected second arg to be number, got flags ${aliasArgs[1].flags}`);
    });

    test("returns empty array for a non-alias generic type", async () => {
        const src = `\nexport const arr: Array<string> = ["hello"];\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("arr:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const aliasArgs = await type.getAliasTypeArguments();
        assert.equal(aliasArgs.length, 0, "Expected no alias type arguments for a direct generic reference");
    });
});

describe("Type - getAliasSymbol", { concurrency }, () => {
    test("returns the symbol for a non-generic type alias", async () => {
        // Object-type aliases preserve aliasSymbol; primitive aliases (type Foo = string) do not.
        const src = `\ntype Point = { x: number; y: number };\nexport const p: Point = { x: 1, y: 2 };\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("p:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const aliasSymbol = await type.getAliasSymbol();
        assert.ok(aliasSymbol, "Expected alias symbol to exist");
        assert.equal(aliasSymbol.name, "Point");
    });

    test("returns the symbol for a generic type alias", async () => {
        const src = `\ntype Container<T> = { item: T };\nexport const c: Container<number> = { item: 42 };\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("c:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const aliasSymbol = await type.getAliasSymbol();
        assert.ok(aliasSymbol, "Expected alias symbol for generic alias");
        assert.equal(aliasSymbol.name, "Container");
    });

    test("returns undefined for a non-alias type", async () => {
        const src = `\nexport const str: string = "test";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("str:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const aliasSymbol = await type.getAliasSymbol();
        assert.equal(aliasSymbol, undefined, "Expected no alias symbol for primitive type");
    });
});

describe("IntrinsicType - intrinsicName", { concurrency }, () => {
    test("intrinsicName matches the primitive type name", async () => {
        const src = `\nexport const x: string = "hello";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const stringType = await project.checker.getStringType();
        assert.equal((stringType as IntrinsicType).intrinsicName, "string");
        const anyType = await project.checker.getAnyType();
        assert.equal((anyType as IntrinsicType).intrinsicName, "any");
        const neverType = await project.checker.getNeverType();
        assert.equal((neverType as IntrinsicType).intrinsicName, "never");
        const pos = src.indexOf("x:");
        const sym = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(sym);
        const litType = await project.checker.getTypeOfSymbol(sym);
        assert.ok(litType);
        assert.ok(litType.flags & TypeFlags.Intrinsic);
        assert.equal((litType as IntrinsicType).intrinsicName, "string");
    });
});

describe("FreshableType - getFreshType and getRegularType", { concurrency }, () => {
    test("LiteralType.value is empty string for the empty-string literal type", async () => {
        const src = `\nexport const empty: "" = "";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("empty:"));
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.StringLiteral, "Expected StringLiteral");
        const literal = type as LiteralType;
        assert.equal(literal.value, "", "value should be empty string, not undefined");
    });

    test("LiteralType.value is accessible via the FreshableType hierarchy", async () => {
        const src = `\nexport const greeting: "hello" = "hello";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("greeting:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.StringLiteral, "Expected StringLiteral");
        const literal = type as LiteralType;
        assert.equal(literal.value, "hello");
    });

    test("BigIntLiteralType.value is a bigint (positive and negative)", async () => {
        const src = `\nexport const pos = 123n;\nexport const neg = -123n;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const posSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("pos ="));
        assert.ok(posSymbol);
        const posType = await project.checker.getTypeOfSymbol(posSymbol);
        assert.ok(posType);
        assert.ok(posType.flags & TypeFlags.BigIntLiteral, "Expected BigIntLiteral");
        const posLiteral = posType as BigIntLiteralType;
        assert.equal(typeof posLiteral.value, "bigint");
        assert.equal(posLiteral.value, 123n);

        const negSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("neg ="));
        assert.ok(negSymbol);
        const negType = await project.checker.getTypeOfSymbol(negSymbol);
        assert.ok(negType);
        assert.ok(negType.flags & TypeFlags.BigIntLiteral, "Expected BigIntLiteral");
        const negLiteral = negType as BigIntLiteralType;
        assert.equal(typeof negLiteral.value, "bigint");
        assert.equal(negLiteral.value, -123n);
    });

    test("NumberLiteralType.value is infinity (positive and negative)", async () => {
        const src = `\nexport const pos = 1e999;\nexport const neg = -1e999;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const posSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("pos ="));
        assert.ok(posSymbol);
        const posType = await project.checker.getTypeOfSymbol(posSymbol);
        assert.ok(posType);
        assert.ok(posType.flags & TypeFlags.NumberLiteral, "Expected NumberLiteral");
        const posLiteral = posType as NumberLiteralType;
        assert.equal(typeof posLiteral.value, "number");
        assert.equal(posLiteral.value, Infinity);

        const negSymbol = await project.checker.getSymbolAtPosition("/src/main.ts", src.indexOf("neg ="));
        assert.ok(negSymbol);
        const negType = await project.checker.getTypeOfSymbol(negSymbol);
        assert.ok(negType);
        assert.ok(negType.flags & TypeFlags.NumberLiteral, "Expected NumberLiteral");
        const negLiteral = negType as NumberLiteralType;
        assert.equal(typeof negLiteral.value, "number");
        assert.equal(negLiteral.value, -Infinity);
    });

    test("getFreshType() returns a fresh twin with matching value", async () => {
        const src = `\nexport const greeting: "hello" = "hello";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("greeting:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Freshable, "Type should be a freshable type");
        const fresh = await (type as FreshableType).getFreshType();
        assert.ok(fresh, "Expected getFreshType() to return non-undefined for a literal type");
        assert.ok(fresh.flags & TypeFlags.StringLiteral, "Fresh type should be a StringLiteral");
        assert.equal((fresh as LiteralType).value, "hello", "Fresh type should carry the same value");
        assert.notEqual(fresh.id, type.id, "Fresh type should not be the original type");
        const freshFresh = await fresh.getFreshType();
        assert.ok(freshFresh, "Expected getFreshType() to return non-undefined for a fresh type");
        assert.equal(freshFresh.id, fresh.id, "Fresh type of a fresh type should be the fresh type");
    });

    test("getRegularType() on a fresh literal returns the regular twin", async () => {
        // The initial type response from getTypeOfSymbol does not always include the
        // regularType handle, so getRegularType() is tested via the fresh twin which
        // always includes its regularType in its own response.
        const src = `\nexport const greeting: "hello" = "hello";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("greeting:");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Freshable, "Type should be a freshable type");
        const fresh = await (type as FreshableType).getFreshType();
        assert.ok(fresh, "Need fresh type for this test");
        assert.ok(fresh.flags & TypeFlags.Freshable, "Fresh type should be a freshable type");
        const regular = await fresh.getRegularType();
        assert.ok(regular, "Expected getRegularType() on the fresh twin to return non-undefined");
        assert.ok(regular.flags & TypeFlags.StringLiteral, "Regular type should be a StringLiteral");
        assert.equal((regular as LiteralType).value, "hello", "Regular type should carry the same value");
        assert.equal(regular.id, type.id, "Regular type should be the original type");
    });

    test("getFreshType() and getRegularType() work for computed enum types (TypeFlags.Enum)", async () => {
        // getTypeOfSymbol on an ambient enum member returns the FRESH computed enum type.
        // For fresh types: getFreshType() returns self, getRegularType() returns the regular twin.
        const src = `\ndeclare enum Status { Pending }\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("Pending");
        const symbol = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(symbol);
        const type = await project.checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        assert.ok(type.flags & TypeFlags.Enum, `Expected TypeFlags.Enum, got ${type.flags}`);
        assert.ok(type.flags & TypeFlags.Freshable, "Enum type should be freshable");
        // The returned type IS the fresh type: getFreshType() returns itself
        const fresh = await (type as FreshableType).getFreshType();
        assert.ok(fresh, "Expected getFreshType() to return non-undefined");
        assert.equal(fresh.id, type.id, "getFreshType() on a fresh enum type returns itself");
        // getRegularType() returns the regular twin (a different type)
        const regular = await (type as FreshableType).getRegularType();
        assert.ok(regular, "Expected getRegularType() to return non-undefined");
        assert.ok(regular.flags & TypeFlags.Enum, "Regular enum type should also have TypeFlags.Enum");
        assert.notEqual(regular.id, type.id, "Regular type should be distinct from the fresh type");
        // Round-trip: regular → getFreshType() → back to the original fresh type
        const backToFresh = await regular.getFreshType();
        assert.ok(backToFresh);
        assert.equal(backToFresh.id, type.id, "Round-trip through regular/fresh returns the original type");
    });
});

describe("Checker - isContextSensitive", { concurrency }, () => {
    test("arrow function with no type annotation is context sensitive", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export const fn = (x) => x;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        // Find the arrow function node
        let arrowFn: import("@typescript/typescript/ast").Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.ArrowFunction) {
                arrowFn = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(arrowFn, "Should find an arrow function");
        const result = await project.checker.isContextSensitive(arrowFn);
        assert.equal(result, true);
    });
});

describe("Checker - getPropertySymbolOfDestructuringAssignment", { concurrency }, () => {
    test("returns the property symbol for an identifier in a destructuring assignment", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `
interface Point { x: number; y: number; }
declare const point: Point;
let x: number;
({ x } = point);
`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        // Find the identifier "x" within the destructuring assignment's left-hand pattern.
        let destructuredX: Identifier | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isShorthandPropertyAssignment(node) && isIdentifier(node.name) && node.name.text === "x") {
                destructuredX = node.name;
            }
            node.forEachChild(visit);
        });
        assert.ok(destructuredX, "Should find the destructured identifier");
        const propertySymbol = await project.checker.getPropertySymbolOfDestructuringAssignment(destructuredX);
        assert.ok(propertySymbol);
        assert.equal(propertySymbol.name, "x");
    });

    test("returns undefined for an identifier that is not part of a destructuring assignment", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `declare const point: { x: number };\npoint;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        let pointUsage: Identifier | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isExpressionStatement(node) && isIdentifier(node.expression) && node.expression.text === "point") {
                pointUsage = node.expression;
            }
            node.forEachChild(visit);
        });
        assert.ok(pointUsage, "Should find the standalone identifier");
        const propertySymbol = await project.checker.getPropertySymbolOfDestructuringAssignment(pointUsage);
        assert.equal(propertySymbol, undefined);
    });
});

describe("Checker - isTypeAssignableTo", { concurrency }, () => {
    test("returns true when source is assignable to target", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": `export {};`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const stringType = await project.checker.getStringType();
        const anyType = await project.checker.getAnyType();
        const neverType = await project.checker.getNeverType();
        assert.ok(await project.checker.isTypeAssignableTo(stringType, stringType), "string assignable to string");
        assert.ok(await project.checker.isTypeAssignableTo(stringType, anyType), "string assignable to any");
        assert.ok(await project.checker.isTypeAssignableTo(neverType, stringType), "never assignable to string (bottom type)");
    });

    test("returns false when source is not assignable to target", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": `export {};`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const stringType = await project.checker.getStringType();
        const numberType = await project.checker.getNumberType();
        assert.ok(!await project.checker.isTypeAssignableTo(numberType, stringType), "number not assignable to string");
        assert.ok(!await project.checker.isTypeAssignableTo(stringType, numberType), "string not assignable to number");
    });

    test("a string literal type is assignable to string but not number", async () => {
        const src = `\nexport const x: "hello" = "hello";\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/main.ts": src,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const pos = src.indexOf("x:");
        const sym = await project.checker.getSymbolAtPosition("/src/main.ts", pos);
        assert.ok(sym);
        const litType = await project.checker.getTypeOfSymbol(sym);
        assert.ok(litType);
        assert.ok(litType.flags & TypeFlags.StringLiteral);
        const stringType = await project.checker.getStringType();
        const numberType = await project.checker.getNumberType();
        assert.ok(await project.checker.isTypeAssignableTo(litType, stringType));
        assert.ok(!await project.checker.isTypeAssignableTo(litType, numberType));
    });
});

describe("Printer", { concurrency }, () => {
    const emitterFiles = {
        "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
        "/src/main.ts": `
export const x = 42;
export function greet(name: string): string { return name; }
export type Pair = [string, number];
export const obj = { m: 1, s: "hi", b: true };
`,
    };

    test("printNode with factory-created keyword type", async () => {
        await using api = spawnAPI(emitterFiles);

        const node = createKeywordTypeNode(SyntaxKind.StringKeyword);
        const text = await api.printer.printNode(node);
        assert.strictEqual(text, "string");
    });

    test("synthesized nodes do not acquire source comments", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "/** leading comment */\nfoo();\n/* @__PURE__ */ baz();\n");
        const { sourceFile } = lease;
        const added = createExpressionStatement(
            createCallExpression(createIdentifier("bar"), /*questionDotToken*/ undefined, /*typeArguments*/ undefined, [createStringLiteral("x", TokenFlags.None)], NodeFlags.None),
        );
        const updated = updateSourceFile(sourceFile, [added, ...sourceFile.statements], sourceFile.endOfFileToken);
        const expected = 'bar("x");\n/** leading comment */\nfoo();\n/* @__PURE__ */ baz();\n';

        assert.strictEqual(await api.printer.printNode(updated), expected);
        assert.strictEqual(await api.printer.printFile(updated), expected);
    });

    test("updateSourceFile preserves the shebang", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "#!/usr/bin/env node\nfoo();\nbar();\n");
        const { sourceFile } = lease;
        const updated = updateSourceFile(sourceFile, [sourceFile.statements[1]], sourceFile.endOfFileToken);
        const expected = "#!/usr/bin/env node\nbar();\n";

        assert.strictEqual(await api.printer.printNode(updated), expected);
        assert.strictEqual(await api.printer.printFile(updated), expected);
    });

    test("updated nodes keep their source comments exactly once", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "// leading\nfoo(1); // trailing\n/** doc */\nbaz();\n");
        const { sourceFile } = lease;
        function rename(node: Node): Node {
            if (node.kind === SyntaxKind.Identifier && (node as Identifier).text === "foo") return createIdentifier("bar");
            return visitEachChild(node, rename);
        }
        const updated = visitEachChild(sourceFile, rename);
        assert.notStrictEqual(updated.statements[0], sourceFile.statements[0]);

        assert.strictEqual(await api.printer.printFile(updated), "// leading\nbar(1); // trailing\n/** doc */\nbaz();\n");

        const emitContext = api.printer.createEmitContext();
        emitContext.setEmitFlags(updated.statements[0], EmitFlags.NoComments);
        assert.strictEqual(await api.printer.printFile(updated, { emitContext }), "bar(1);\n/** doc */\nbaz();\n");
    });

    test("getSynthesizedDeepClone keeps source comments exactly once", async () => {
        await using api = spawnAPI();
        const text = "#!/usr/bin/env node\n// leading\nfoo(/* arg */ 1); // trailing\n/** doc */\nfunction f() {\n    // inner\n    return 1;\n}\n";
        await using lease = await api.createSourceFile("/test.ts", text);
        const { sourceFile } = lease;

        assert.strictEqual(await api.printer.printFile(getSynthesizedDeepClone(sourceFile)), await api.printer.printFile(sourceFile));
    });

    test("suppressLeadingAndTrailingComments keeps inner comments of a cloned node", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "// leading\nfoo(/* arg */ 1); // trailing\nbar();\n");
        const { sourceFile } = lease;
        const printWithClone = async (clone: Statement, emitContext?: EmitContext) => api.printer.printFile(updateSourceFile(sourceFile, [sourceFile.statements[1], clone], sourceFile.endOfFileToken), { emitContext });

        assert.strictEqual(await printWithClone(getSynthesizedDeepClone(sourceFile.statements[0])), "bar();\n// leading\nfoo(/* arg */ 1); // trailing\n");

        const emitContext = api.printer.createEmitContext();
        const clone = emitContext.suppressLeadingAndTrailingComments(getSynthesizedDeepClone(sourceFile.statements[0]));
        assert.strictEqual(clone.pos, sourceFile.statements[0].pos);
        assert.strictEqual(clone.end, sourceFile.statements[0].end);
        assert.strictEqual(await printWithClone(clone, emitContext), "bar();\nfoo(/* arg */ 1);\n");
    });

    test("suppressLeadingAndTrailingComments keeps comments inside delimiters", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "// leading\nfoo(1 /* keep */); // trailing\n{\n    // keep\n    foo();\n} // trailing\nbar();\n");
        const { sourceFile } = lease;
        const emitContext = api.printer.createEmitContext();
        const clones = sourceFile.statements.slice(0, 2).map(s => emitContext.suppressLeadingAndTrailingComments(getSynthesizedDeepClone(s)));
        const updated = updateSourceFile(sourceFile, [sourceFile.statements[2], ...clones], sourceFile.endOfFileToken);
        assert.strictEqual(await api.printer.printFile(updated, { emitContext }), "bar();\nfoo(1 /* keep */);\n{\n    // keep\n    foo();\n}\n");
    });

    test("suppressLeadingAndTrailingComments keeps comments before a function body's closing brace", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "function f() {\n    foo();\n    // keep\n} // trailing\nbar();\n");
        const { sourceFile } = lease;
        const emitContext = api.printer.createEmitContext();
        const clone = emitContext.suppressLeadingAndTrailingComments(getSynthesizedDeepClone(sourceFile.statements[0]));
        const updated = updateSourceFile(sourceFile, [sourceFile.statements[1], clone], sourceFile.endOfFileToken);
        assert.strictEqual(await api.printer.printFile(updated, { emitContext }), "bar();\nfunction f() {\n    foo();\n    // keep\n}\n");
    });

    test("suppressLeadingAndTrailingComments reaches parsed children of created nodes", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "// leading\nfoo() /* trailing */;\nbar();\n");
        const { sourceFile } = lease;
        const statement = sourceFile.statements[0];
        assert(isExpressionStatement(statement));
        const emitContext = api.printer.createEmitContext();
        const created = emitContext.suppressLeadingAndTrailingComments(createExpressionStatement(statement.expression));
        const updated = updateSourceFile(sourceFile, [sourceFile.statements[1], created], sourceFile.endOfFileToken);
        assert.strictEqual(await api.printer.printFile(updated, { emitContext }), "bar();\nfoo();\n");
    });

    test("deep clones keep comments next to tokens", async () => {
        await using api = spawnAPI();
        const text = "function f() { return /* keep */ 1; }\n{ /* keep */ }\n";
        await using lease = await api.createSourceFile("/test.ts", text);
        const { sourceFile } = lease;
        const updated = updateSourceFile(sourceFile, getSynthesizedDeepClones(sourceFile.statements), sourceFile.endOfFileToken);
        assert.strictEqual(await api.printer.printFile(updated), text);
    });

    test("printing clones of a released source file", async () => {
        await using api = spawnAPI();
        const lease = await api.createSourceFile("/test.ts", "function f() { return /* keep */ 1; }\n");
        const { sourceFile } = lease;
        const updated = updateSourceFile(sourceFile, getSynthesizedDeepClones(sourceFile.statements), sourceFile.endOfFileToken);
        await lease.dispose();
        assert.match(await api.printer.printFile(updated), /^function f\(\) \{ return (\/\* keep \*\/ )?1; \}\n$/);
    });

    test("updated mixed ?? and || operands are parenthesized", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "a || b || c;\n");
        const { sourceFile } = lease;
        const statement = sourceFile.statements[0];
        assert(isExpressionStatement(statement) && isBinaryExpression(statement.expression));
        const outer = statement.expression;
        const inner = outer.left;
        assert(isBinaryExpression(inner));
        const newInner = updateBinaryExpression(inner, /*modifiers*/ undefined, inner.left, /*type*/ undefined, createToken(SyntaxKind.QuestionQuestionToken), inner.right);
        const newOuter = updateBinaryExpression(outer, /*modifiers*/ undefined, newInner, /*type*/ undefined, outer.operatorToken, outer.right);
        const updated = updateSourceFile(sourceFile, [updateExpressionStatement(statement, newOuter)], sourceFile.endOfFileToken);
        assert.strictEqual(newInner.pos, inner.pos);
        assert.strictEqual(await api.printer.printFile(updated), "(a ?? b) || c;\n");
    });

    test("updated nodes keep a trailing array hole", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "[1];\n[2,,];\n");
        const { sourceFile } = lease;
        const [first, second] = sourceFile.statements;
        assert(isExpressionStatement(first) && isArrayLiteralExpression(first.expression));
        assert(isExpressionStatement(second) && isArrayLiteralExpression(second.expression));
        const updated = updateSourceFile(sourceFile, [updateExpressionStatement(first, updateArrayLiteralExpression(first.expression, second.expression.elements))], sourceFile.endOfFileToken);
        assert.strictEqual((await api.printer.printFile(updated)).replace(/\s/g, ""), "[2,,];");
    });

    test("printing keeps comments in files with non-ASCII text", async () => {
        await using api = spawnAPI();
        await using lease = await api.createSourceFile("/test.ts", "// é\nfoo(); // trailing\n");
        const { sourceFile } = lease;
        assert.strictEqual(await api.printer.printFile(sourceFile), "// é\nfoo(); // trailing\n");
        const updated = updateSourceFile(sourceFile, [getSynthesizedDeepClone(sourceFile.statements[0])], sourceFile.endOfFileToken);
        assert.strictEqual(await api.printer.printFile(updated), "// é\nfoo(); // trailing\n");
    });

    test("printFile", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sourceFile = await snapshot.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/main.ts");
        assert(sourceFile);
        const text = await api.printer.printFile(sourceFile);
        assert.strictEqual(
            text,
            `export const x = 42;
export function greet(name: string): string { return name; }
export type Pair = [
    string,
    number
];
export const obj = { m: 1, s: "hi", b: true };
`,
        );
    });

    test("printFile preserves JSON source file semantics", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: { resolveJsonModule: true },
                files: ["/src/data.json"],
            }),
            "/src/data.json": `{"x": 1}`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sourceFile = await snapshot.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/data.json");
        assert(sourceFile);
        assert.strictEqual(await api.printer.printFile(sourceFile), `{ "x": 1 }\n`);
    });

    test("printNode with factory-created union type", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        snapshot.getConfiguredProject("/tsconfig.json");
        const node = createUnionTypeNode([
            createKeywordTypeNode(SyntaxKind.StringKeyword),
            createKeywordTypeNode(SyntaxKind.NumberKeyword),
        ]);
        const text = await api.printer.printNode(node);
        assert.strictEqual(text, "string | number");
    });

    test("printNode with factory-created function type", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        snapshot.getConfiguredProject("/tsconfig.json");
        const param = createParameterDeclaration(
            /*modifiers*/ undefined,
            /*dotDotDotToken*/ undefined,
            createIdentifier("x"),
            /*questionToken*/ undefined,
            createKeywordTypeNode(SyntaxKind.StringKeyword),
            /*initializer*/ undefined,
        );
        const node = createFunctionTypeNode(
            /*typeParameters*/ undefined,
            [param],
            createKeywordTypeNode(SyntaxKind.NumberKeyword),
        );
        const text = await api.printer.printNode(node);
        assert.strictEqual(text, "(x: string) => number");
    });

    test("printNode with factory-created type reference", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        snapshot.getConfiguredProject("/tsconfig.json");
        const node = createTypeReferenceNode(createIdentifier("Array"), [
            createKeywordTypeNode(SyntaxKind.StringKeyword),
        ]);
        const text = await api.printer.printNode(node);
        assert.strictEqual(text, "Array<string>");
    });

    test("printNode with factory-created array type", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        snapshot.getConfiguredProject("/tsconfig.json");
        const node = createArrayTypeNode(createKeywordTypeNode(SyntaxKind.NumberKeyword));
        const text = await api.printer.printNode(node);
        assert.strictEqual(text, "number[]");
    });

    test("typeToTypeNode + printNode round-trip", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const { checker } = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = emitterFiles["/src/main.ts"];

        const greetPos = src.indexOf("greet(");
        const symbol = await checker.getSymbolAtPosition("/src/main.ts", greetPos);
        assert.ok(symbol);
        const type = await checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const typeNode = await checker.typeToTypeNode(type);
        assert.ok(typeNode);
        const text = await api.printer.printNode(typeNode);
        assert.ok(text);
        assert.strictEqual(text, "(name: string) => string");
    });

    test("typeToTypeNode returns undefined when the type cannot be named", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/main.ts": "export const x = new (class { a = 1; })();\n",
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const { checker } = project;
        const symbol = await checker.getSymbolAtPosition("/main.ts", 13);
        assert.strictEqual(symbol?.name, "x");
        const type = await checker.getTypeOfSymbol(symbol);
        assert.strictEqual(await checker.typeToTypeNode(type, await project.program.getSourceFile("/main.ts")), /*expected*/ undefined);
    });

    test("visitEachChild on typeToTypeNode result with keyword types", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const { checker } = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = emitterFiles["/src/main.ts"];
        const objPos = src.indexOf("obj");
        const symbol = await checker.getSymbolAtPosition("/src/main.ts", objPos);
        assert.ok(symbol, "should find symbol for obj");
        const type = await checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const typeNode = await checker.typeToTypeNode(type);
        assert.ok(typeNode, "typeToTypeNode should return a type node");

        // Recursively visit to reach PropertySignature.type where isTypeNode is checked.
        const visited = (function visit(node: Node): Node {
            return visitEachChild(node, visit);
        })(typeNode);
        assert.ok(visited, "visitEachChild should not throw");

        const kinds = [
            SyntaxKind.NumberKeyword,
            SyntaxKind.StringKeyword,
            SyntaxKind.BooleanKeyword,
            SyntaxKind.AnyKeyword,
            SyntaxKind.VoidKeyword,
            SyntaxKind.UndefinedKeyword,
            SyntaxKind.NeverKeyword,
            SyntaxKind.UnknownKeyword,
            SyntaxKind.BigIntKeyword,
            SyntaxKind.ObjectKeyword,
            SyntaxKind.SymbolKeyword,
            SyntaxKind.IntrinsicKeyword,
            SyntaxKind.JSDocAllType,
            SyntaxKind.JSDocNullableType,
            SyntaxKind.JSDocNonNullableType,
            SyntaxKind.JSDocOptionalType,
            SyntaxKind.JSDocVariadicType,
            SyntaxKind.JSDocTypeExpression,
            SyntaxKind.JSDocTypeLiteral,
            SyntaxKind.JSDocSignature,
        ];
        for (const kind of kinds) {
            assert.ok(isTypeNode({ kind } as any), `isTypeNode should accept ${SyntaxKind[kind]}`);
        }
    });

    test("symbolToString with enclosing declaration, meaning, and flags", async () => {
        const source = `namespace N { export class Box<T> { value!: T; } } let box: N.Box<string>;`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/main.ts": source,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const symbol = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf("Box"));
        assert.ok(symbol);
        const file = await project.program.getSourceFile("/main.ts");
        assert.ok(file);
        assert.equal(await project.checker.symbolToString(symbol), "Box");
        assert.equal(await project.checker.symbolToString(symbol, file, SymbolFlags.Type, SymbolFormatFlags.None), "N.Box");
        const member = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf("value"));
        assert.ok(member);
        assert.equal(await project.checker.symbolToString(member, file, SymbolFlags.Value, SymbolFormatFlags.WriteTypeParametersOrArguments | SymbolFormatFlags.AllowAnyNodeKind), "N.Box<T>.value");
        assert.equal(
            await project.checker.symbolToString(symbol, file, SymbolFlags.Type, SymbolFormatFlags.DoNotIncludeSymbolChain),
            "Box",
        );
    });

    test("signatureToString formats call and construct signatures", async () => {
        const source = `declare const fn: (x: string) => string[]; declare const ctor: new (x: number) => object;`;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/main.ts");
        assert.ok(file);
        const type = await project.checker.getTypeAtPosition("/main.ts", source.indexOf("fn:"));
        assert.ok(type);
        const [signature] = await type.getCallSignatures();
        assert.ok(signature);
        assert.equal(await project.checker.signatureToString(signature), "(x: string): string[]");
        assert.equal(
            await project.checker.signatureToString(signature, file, TypeFormatFlags.WriteArrowStyleSignature),
            "(x: string) => string[]",
        );
        const ctor = await project.checker.getTypeAtPosition("/main.ts", source.indexOf("ctor:"));
        assert.ok(ctor);
        const [construct] = await ctor.getConstructSignatures();
        assert.ok(construct);
        assert.equal(await project.checker.signatureToString(construct), "new (x: number): object");
    });

    test("symbolToEntityName returns a qualified, printable name", async () => {
        const source = `namespace N { export interface Item {} } let item: N.Item;`;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/main.ts");
        assert.ok(file);
        const symbol = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf("Item"));
        assert.ok(symbol);
        const name = await project.checker.symbolToEntityName(symbol, SymbolFlags.Type, file);
        assert.ok(name);
        assert.equal(name.kind, SyntaxKind.QualifiedName);
        assert.equal(await api.printer.printNode(name), "N.Item");
        const unqualified = await project.checker.symbolToEntityName(symbol, SymbolFlags.Type);
        assert.ok(unqualified);
        assert.equal(await api.printer.printNode(unqualified), "Item");
    });

    test("symbolToExpression returns a property access for a qualified value", async () => {
        const source = `namespace N { export const value = 1; }`;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/main.ts");
        assert.ok(file);
        const symbol = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf("value"));
        assert.ok(symbol);
        const expression = await project.checker.symbolToExpression(symbol, SymbolFlags.Value, file);
        assert.ok(expression);
        assert.equal(expression.kind, SyntaxKind.PropertyAccessExpression);
        assert.equal(await api.printer.printNode(expression), "N.value");
    });

    test("symbolToParameterDeclaration preserves optional and rest parameters", async () => {
        const source = `declare function fn(first?: string, ...rest: number[]): void;`;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/main.ts");
        assert.ok(file);
        for (const [name, expected] of [["first", "first?: string"], ["rest", "...rest: number[]"]]) {
            const symbol = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf(name));
            assert.ok(symbol);
            const parameter = await project.checker.symbolToParameterDeclaration(symbol, file);
            assert.ok(parameter);
            assert.equal(parameter.kind, SyntaxKind.Parameter);
            assert.equal(await api.printer.printNode(parameter), expected);
        }
    });

    test("symbolToTypeParameterDeclarations preserves constraints and defaults", async () => {
        const source = `
            interface Box<T extends string = "default", U = T> {}
            type Alias<T extends string = "default", U = T> = { value: T; other: U };
            interface Plain {}
            type PlainAlias = string;
        `;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        for (const name of ["Box", "Alias"]) {
            const symbol = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf(name));
            assert.ok(symbol);
            const declarations = await project.checker.symbolToTypeParameterDeclarations(symbol);
            assert.ok(declarations, name);
            assert.equal(declarations.length, 2);
            assert.equal(await api.printer.printNode(declarations[0]), `T extends string = "default"`);
            assert.equal(await api.printer.printNode(declarations[1]), "U = T");
        }
        for (const name of ["Plain", "PlainAlias"]) {
            const plain = await project.checker.getSymbolAtPosition("/main.ts", source.indexOf(name));
            assert.ok(plain);
            assert.equal(await project.checker.symbolToTypeParameterDeclarations(plain), undefined);
        }
    });

    test("typeParameterToDeclaration preserves constraints and defaults", async () => {
        const source = `interface Box<T extends string = "default"> { value: T; }`;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getTypeAtPosition("/main.ts", source.indexOf("Box"));
        assert.ok(type?.isClassOrInterface());
        const [parameter] = await type.getTypeParameters();
        assert.ok(parameter);
        const declaration = await project.checker.typeParameterToDeclaration(parameter);
        assert.ok(declaration);
        assert.equal(declaration.kind, SyntaxKind.TypeParameter);
        assert.equal(await api.printer.printNode(declaration), `T extends string = "default"`);
    });

    test("indexInfoToIndexSignatureDeclaration preserves the parameter name and readonly modifier", async () => {
        const source = `interface Map { readonly [key: string]: number[]; }`;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const type = await project.checker.getTypeAtPosition("/main.ts", source.indexOf("Map"));
        assert.ok(type);
        const [info] = await type.getIndexInfos();
        assert.ok(info);
        const declaration = await project.checker.indexInfoToIndexSignatureDeclaration(info);
        assert.ok(declaration);
        assert.equal(declaration.kind, SyntaxKind.IndexSignature);
        assert.equal(await api.printer.printNode(declaration), "readonly [key: string]: number[];");
        const synthesized = await project.checker.indexInfoToIndexSignatureDeclaration(
            {
                keyType: info.keyType,
                valueType: info.valueType,
                isReadonly: false,
            },
            /*enclosingDeclaration*/ undefined,
            NodeBuilderFlags.WriteArrayAsGenericType,
        );
        assert.ok(synthesized);
        assert.equal(await api.printer.printNode(synthesized), "[x: string]: Array<number>;");
    });

    test("typePredicateToString formats ordinary and assertion predicates", async () => {
        const source = `
            declare function strings(x: unknown): x is string[];
            declare function assertValue(x: unknown): asserts x;
            declare function assertStrings(x: unknown): asserts x is string[];
            interface Guard { check(): this is Guard; assert(): asserts this; }
        `;
        await using api = spawnAPI({ "/tsconfig.json": "{}", "/main.ts": source });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const file = await project.program.getSourceFile("/main.ts");
        assert.ok(file);
        for (
            const [name, expected] of [
                ["strings(", "x is string[]"],
                ["assertValue(", "asserts x"],
                ["assertStrings(", "asserts x is string[]"],
                ["check(", "this is Guard"],
                ["assert(", "asserts this"],
            ]
        ) {
            const type = await project.checker.getTypeAtPosition("/main.ts", source.indexOf(name));
            assert.ok(type);
            const [signature] = await type.getCallSignatures();
            assert.ok(signature);
            const predicate = await project.checker.getTypePredicateOfSignature(signature);
            assert.ok(predicate);
            assert.equal(await project.checker.typePredicateToString(predicate), expected);
            if (name === "strings(") {
                assert.equal(
                    await project.checker.typePredicateToString(predicate, file, TypeFormatFlags.WriteArrayAsGenericType),
                    "x is Array<string>",
                );
            }
        }
    });

    test("typeToString", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const { checker } = snapshot.getConfiguredProject("/tsconfig.json")!;
        const src = emitterFiles["/src/main.ts"];

        const greetPos = src.indexOf("greet(");
        const symbol = await checker.getSymbolAtPosition("/src/main.ts", greetPos);
        assert.ok(symbol);
        const type = await checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const text = await checker.typeToString(type);
        assert.strictEqual(text, "(name: string) => string");
    });

    test("typeToString with TypeFormatFlags", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `export function greet(name: string): string[] { return [name]; }`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const { checker } = snapshot.getConfiguredProject("/tsconfig.json")!;
        const greetPos = "export function greet".indexOf("greet");
        const symbol = await checker.getSymbolAtPosition("/src/main.ts", greetPos);
        assert.ok(symbol);
        const type = await checker.getTypeOfSymbol(symbol);
        assert.ok(type);
        const text = await checker.typeToString(type, /*enclosingDeclaration*/ undefined, TypeFormatFlags.WriteArrayAsGenericType);
        assert.strictEqual(text, "(name: string) => Array<string>");
    });

    test("printNode with terminateUnterminatedLiterals option", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `const foo = /asdfasf;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);

        // Find the regex literal node
        let regexNode: import("@typescript/typescript/ast").Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (node.kind === SyntaxKind.RegularExpressionLiteral) {
                regexNode = node;
                return;
            }
            node.forEachChild(visit);
        });
        assert.ok(regexNode, "Should find a regex literal");

        // Without the option, regex is printed as-is
        const textWithout = await api.printer.printNode(regexNode);
        assert.strictEqual(textWithout, "/asdfasf");

        // With the option, the closing slash is added
        const textWith = await api.printer.printNode(regexNode, { terminateUnterminatedLiterals: true });
        assert.strictEqual(textWith, "/asdfasf/");
    });

    test("printNode with emitContext synthetic comments on the root node and on nested members", async () => {
        await using api = spawnAPI(emitterFiles);

        const emitContext = api.printer.createEmitContext();
        const stringProp = createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("a"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.StringKeyword), /*initializer*/ undefined);
        const numberProp = createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("b"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.NumberKeyword), /*initializer*/ undefined);
        const typeLiteral = createTypeLiteralNode([stringProp, numberProp]);

        emitContext.addSyntheticLeadingComment(typeLiteral, SyntaxKind.SingleLineCommentTrivia, " top", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);
        emitContext.addSyntheticLeadingComment(stringProp, SyntaxKind.SingleLineCommentTrivia, " nested a", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);
        emitContext.addSyntheticLeadingComment(stringProp, SyntaxKind.SingleLineCommentTrivia, " nested a again", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);
        emitContext.addSyntheticTrailingComment(numberProp, SyntaxKind.MultiLineCommentTrivia, " nested b ", /*hasTrailingNewLine*/ false, /*hasLeadingNewLine*/ false);

        assert.deepStrictEqual(
            emitContext.getSyntheticLeadingComments(stringProp)?.map(c => c.text),
            [" nested a", " nested a again"],
        );
        assert.deepStrictEqual(emitContext.getSyntheticTrailingComments(numberProp)?.map(c => c.text), [" nested b "]);

        assert.deepStrictEqual(emitContext.getSyntheticLeadingComments(numberProp), /*expected*/ undefined);
        assert.deepStrictEqual(emitContext.getSyntheticTrailingComments(stringProp), /*expected*/ undefined);
        assert.strictEqual(emitContext.getSyntheticLeadingComments(createIdentifier("untouched")), /*expected*/ undefined);
        assert.strictEqual(emitContext.getEmitFlags(typeLiteral), 0);

        const text = await api.printer.printNode(typeLiteral, { emitContext });
        assert.strictEqual(
            text,
            `// top
{
    // nested a
    // nested a again
    a: string;
    b: number; /* nested b */
}`,
        );
    });

    test("printNode with emitContext bulk-set synthetic leading and trailing comments", async () => {
        await using api = spawnAPI(emitterFiles);

        const emitContext = api.printer.createEmitContext();
        const stringProp = createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("a"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.StringKeyword), /*initializer*/ undefined);
        const typeLiteral = createTypeLiteralNode([stringProp]);

        emitContext.addSyntheticLeadingComment(stringProp, SyntaxKind.SingleLineCommentTrivia, " will be replaced", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);
        emitContext.setSyntheticLeadingComments(stringProp, [
            { kind: SyntaxKind.SingleLineCommentTrivia, text: " bulk leading 1", hasTrailingNewLine: true, hasLeadingNewLine: false },
            { kind: SyntaxKind.SingleLineCommentTrivia, text: " bulk leading 2", hasTrailingNewLine: true, hasLeadingNewLine: false },
        ]);
        emitContext.setSyntheticTrailingComments(stringProp, [
            { kind: SyntaxKind.SingleLineCommentTrivia, text: " bulk trailing", hasTrailingNewLine: false, hasLeadingNewLine: false },
        ]);

        assert.deepStrictEqual(
            emitContext.getSyntheticLeadingComments(stringProp)?.map(c => c.text),
            [" bulk leading 1", " bulk leading 2"],
        );
        assert.deepStrictEqual(emitContext.getSyntheticTrailingComments(stringProp)?.map(c => c.text), [" bulk trailing"]);

        const text = await api.printer.printNode(typeLiteral, { emitContext });
        assert.strictEqual(
            text,
            `{
    // bulk leading 1
    // bulk leading 2
    a: string; // bulk trailing
}`,
        );
    });

    test("printNode with emitContext comment emit flags only suppress source comments", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `/* source leading */ leading;\ntrailing; /* source trailing */\n`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sourceFile = await snapshot.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        const [leading, trailing] = sourceFile.statements;

        // Source comments are only emitted when printing the whole source file, so print that
        // and attach the emit context state to the statement of interest.
        const print = async (statement: typeof leading, flags: EmitFlags, side: "leading" | "trailing") => {
            const emitContext = api.printer.createEmitContext();
            emitContext.setEmitFlags(statement, flags);
            if (side === "leading") {
                emitContext.addSyntheticLeadingComment(statement, SyntaxKind.MultiLineCommentTrivia, " synthesized ", /*hasTrailingNewLine*/ false, /*hasLeadingNewLine*/ false);
            }
            else {
                emitContext.addSyntheticTrailingComment(statement, SyntaxKind.MultiLineCommentTrivia, " synthesized ", /*hasTrailingNewLine*/ false, /*hasLeadingNewLine*/ false);
            }
            return (await api.printer.printNode(sourceFile, { emitContext })).trimEnd();
        };

        assert.strictEqual(await print(leading, EmitFlags.None, "leading"), "/* source leading */ /* synthesized */ leading;\ntrailing; /* source trailing */");
        assert.strictEqual(await print(leading, EmitFlags.NoLeadingComments, "leading"), "/* synthesized */ leading;\ntrailing; /* source trailing */");
        assert.strictEqual(await print(leading, EmitFlags.NoComments, "leading"), "/* synthesized */ leading;\ntrailing; /* source trailing */");

        assert.strictEqual(await print(trailing, EmitFlags.None, "trailing"), "/* source leading */ leading;\ntrailing; /* synthesized */ /* source trailing */");
        assert.strictEqual(await print(trailing, EmitFlags.NoTrailingComments, "trailing"), "/* source leading */ leading;\ntrailing; /* synthesized */");
        assert.strictEqual(await print(trailing, EmitFlags.NoComments, "trailing"), "/* source leading */ leading;\ntrailing; /* synthesized */");
    });

    test("printNode parenthesizes an operand whose synthesized leading comment introduces a newline even with NoLeadingComments", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/main.ts": `function f() {\n    /* source */ return a.b;\n}\n`,
        });
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sourceFile = await snapshot.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/main.ts");
        assert.ok(sourceFile);
        // `return` cannot be followed by a line break, so an operand whose leading comment
        // starts a new line has to be parenthesized.
        const declaration = sourceFile.statements[0] as import("@typescript/typescript/ast").FunctionDeclaration;
        const returnStatement = declaration.body!.statements[0] as import("@typescript/typescript/ast").ReturnStatement;
        const operand = (returnStatement.expression as import("@typescript/typescript/ast").PropertyAccessExpression).expression;

        const emitContext = api.printer.createEmitContext();
        emitContext.setEmitFlags(operand, EmitFlags.NoLeadingComments);
        emitContext.addSyntheticLeadingComment(operand, SyntaxKind.SingleLineCommentTrivia, " synthesized", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);
        assert.strictEqual((await api.printer.printNode(sourceFile, { emitContext })).trimEnd(), "function f() {\n    /* source */ return (\n    // synthesized\n    a).b;\n}");
    });

    test("printNode honors newline flags on synthetic trailing comments", async () => {
        await using api = spawnAPI(emitterFiles);

        for (const kind of [SyntaxKind.MultiLineCommentTrivia, SyntaxKind.SingleLineCommentTrivia] as const) {
            for (const hasLeadingNewLine of [false, true]) {
                for (const hasTrailingNewLine of [false, true]) {
                    const node = createNumericLiteral("1", 0);
                    const emitContext = api.printer.createEmitContext();
                    emitContext.addSyntheticTrailingComment(node, kind, " comment", hasTrailingNewLine, hasLeadingNewLine);

                    const before = hasLeadingNewLine ? "\n" : " ";
                    const comment = kind === SyntaxKind.MultiLineCommentTrivia ? "/* comment*/" : "// comment";
                    const after = hasTrailingNewLine || kind === SyntaxKind.SingleLineCommentTrivia ? "\n" : "";
                    assert.strictEqual(await api.printer.printNode(node, { emitContext }), `1${before}${comment}${after}`);
                }
            }
        }
    });

    test("printNode with emitContext SingleLine flag collapses a multi-member type literal", async () => {
        await using api = spawnAPI(emitterFiles);

        const typeLiteral = createTypeLiteralNode([
            createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("a"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.StringKeyword), /*initializer*/ undefined),
            createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("b"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.NumberKeyword), /*initializer*/ undefined),
        ]);

        assert.strictEqual(await api.printer.printNode(typeLiteral), "{\n    a: string;\n    b: number;\n}");
        const emitContext = api.printer.createEmitContext();
        emitContext.setEmitFlags(typeLiteral, EmitFlags.SingleLine);
        assert.strictEqual(emitContext.getEmitFlags(typeLiteral), EmitFlags.SingleLine);

        assert.strictEqual(await api.printer.printNode(typeLiteral, { emitContext }), "{ a: string; b: number; }");

        emitContext.setEmitFlags(typeLiteral, EmitFlags.MultiLine);
        assert.strictEqual(emitContext.getEmitFlags(typeLiteral), EmitFlags.MultiLine);
        assert.strictEqual(await api.printer.printNode(typeLiteral, { emitContext }), "{\n    a: string;\n    b: number;\n}");
    });

    test("printNode with emitContext MultiLine flag expands a single-line object literal", async () => {
        await using api = spawnAPI(emitterFiles);

        const multiLineObject = createObjectLiteralExpression([
            createPropertyAssignment(/*modifiers*/ undefined, createIdentifier("a"), /*postfixToken*/ undefined, /*type*/ undefined, createNumericLiteral("1", 0)),
        ]);
        assert.strictEqual(await api.printer.printNode(multiLineObject), "{ a: 1 }");

        const emitContext = api.printer.createEmitContext();
        emitContext.setEmitFlags(multiLineObject, EmitFlags.MultiLine);
        assert.strictEqual(emitContext.getEmitFlags(multiLineObject), EmitFlags.MultiLine);

        const text = await api.printer.printNode(multiLineObject, { emitContext });
        assert.strictEqual(text, "{\n    a: 1\n}");
    });

    test("EmitFlags includes None and the composed flags", async () => {
        await using api = spawnAPI(emitterFiles);

        assert.strictEqual(EmitFlags.None, 0);
        assert.strictEqual(EmitFlags.NoComments, EmitFlags.NoLeadingComments | EmitFlags.NoTrailingComments);
        assert.strictEqual(EmitFlags.NoSourceMap, EmitFlags.NoLeadingSourceMap | EmitFlags.NoTrailingSourceMap);
        assert.strictEqual(EmitFlags.NoTokenSourceMaps, EmitFlags.NoTokenLeadingSourceMaps | EmitFlags.NoTokenTrailingSourceMaps);

        const typeLiteral = createTypeLiteralNode([
            createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("a"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.StringKeyword), /*initializer*/ undefined),
            createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("b"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.NumberKeyword), /*initializer*/ undefined),
        ]);
        const emitContext = api.printer.createEmitContext();
        assert.strictEqual(emitContext.getEmitFlags(typeLiteral), EmitFlags.None);

        emitContext.setEmitFlags(typeLiteral, EmitFlags.SingleLine);
        assert.strictEqual(await api.printer.printNode(typeLiteral, { emitContext }), "{ a: string; b: number; }");

        emitContext.setEmitFlags(typeLiteral, EmitFlags.None);
        assert.strictEqual(emitContext.getEmitFlags(typeLiteral), EmitFlags.None);
        assert.strictEqual(await api.printer.printNode(typeLiteral, { emitContext }), "{\n    a: string;\n    b: number;\n}");
    });

    test("printNode with emitContext only affects the node it was attached to", async () => {
        await using api = spawnAPI(emitterFiles);

        const emitContext = api.printer.createEmitContext();
        const commentedProp = createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("a"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.StringKeyword), /*initializer*/ undefined);
        const typeLiteral = createTypeLiteralNode([
            commentedProp,
            createPropertySignatureDeclaration(/*modifiers*/ undefined, createIdentifier("b"), /*postfixToken*/ undefined, createKeywordTypeNode(SyntaxKind.NumberKeyword), /*initializer*/ undefined),
        ]);
        emitContext.addSyntheticLeadingComment(commentedProp, SyntaxKind.SingleLineCommentTrivia, " only on a", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);

        // Both members are part of the same printed tree. The comment attached to
        // `commentedProp` should not leak onto its sibling.
        const text = await api.printer.printNode(typeLiteral, { emitContext });
        assert.strictEqual(
            text,
            `{
    // only on a
    a: string;
    b: number;
}`,
        );
    });

    test("printFile applies emitContext synthetic leading comment on a top-level statement", async () => {
        await using api = spawnAPI(emitterFiles);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const sourceFile = await snapshot.getConfiguredProject("/tsconfig.json")!.program.getSourceFile("/src/main.ts");
        assert(sourceFile);

        const emitContext = api.printer.createEmitContext();
        emitContext.addSyntheticLeadingComment(sourceFile.statements[0], SyntaxKind.SingleLineCommentTrivia, " printFile honors emitContext", /*hasTrailingNewLine*/ true, /*hasLeadingNewLine*/ false);

        const text = await api.printer.printFile(sourceFile, { emitContext });
        assert.match(text, /printFile honors emitContext/);
    });
});

describe("Program - selected file emit", { concurrency }, () => {
    const files = {
        "/tsconfig.json": JSON.stringify({
            compilerOptions: {
                declarationMap: true,
                emitDeclarationOnly: true,
                noEmit: true,
                noEmitOnError: true,
                sourceMap: true,
            },
        }),
        "/src/a.ts": `export const a: string = 1;`,
        "/src/b.ts": `export const b = 2;`,
    };

    test("getJavaScriptEmit forces JavaScript and source maps", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.getJavaScriptEmit(["/src/a.ts", "/src/b.ts"]);
        assert.equal(result.emitSkipped, false);
        assert.deepEqual([...result.outputFiles.keys()], ["/src/a.js", "/src/a.js.map", "/src/b.js", "/src/b.js.map"]);
        const outputFileName = toRootedFilePath("/src/a.js", /*currentDirectory*/ undefined);
        assert.equal(result.outputFiles.get(outputFileName)?.sourceFileName, "/src/a.ts");
        assert.match(result.outputFiles.get(outputFileName)!.text, /export const a = 1/);
        assert.equal(fs.readFile(toRootedFilePath("/src/a.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("getDeclarationEmit forces declarations and declaration maps", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.getDeclarationEmit(["/src/a.ts", "/src/b.ts"]);
        assert.equal(result.emitSkipped, false);
        assert.deepEqual([...result.outputFiles.keys()], ["/src/a.d.ts", "/src/a.d.ts.map", "/src/b.d.ts", "/src/b.d.ts.map"]);
        assert.equal(result.outputFiles.get(toRootedFilePath("/src/a.d.ts", /*currentDirectory*/ undefined))?.sourceFileName, "/src/a.ts");
        assert.equal(fs.readFile(toRootedFilePath("/src/a.d.ts", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("selected file emit accepts empty arrays", async () => {
        await using api = spawnAPI({ ...files });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        assert.deepEqual((await project.program.getJavaScriptEmit([])).outputFiles, new Map());
        assert.deepEqual((await project.program.getDeclarationEmit([])).outputFiles, new Map());
    });
});

describe("LanguageService - formatNodeForInsertion", { concurrency }, () => {
    test("formats a synthesized statement with correct indentation for insertion inside a function body", async () => {
        const files = {
            "/tsconfig.json": "{}",
            "/src/index.ts": `function greet(name: string) {\n    console.log(name);\n}\n`,
        };
        await using api = spawnAPI(files);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const languageService = snapshot.getConfiguredProject("/tsconfig.json")!.languageService;

        const node = createVariableStatement(
            /*modifiers*/ undefined,
            createVariableDeclarationList(
                [createVariableDeclaration(createIdentifier("x"), /*exclamationToken*/ undefined, /*type*/ undefined, createNumericLiteral("1", 0))],
                NodeFlags.Const,
            ),
        );

        const sourceText = files["/src/index.ts"];
        const insertionPos = sourceText.indexOf("\n    console.log") + 1;

        const formatted = await languageService.formatNodeForInsertion(node, "/src/index.ts", insertionPos);
        assert.ok(formatted.includes("const x = 1;"), `Expected 'const x = 1;' in formatted output, got: ${JSON.stringify(formatted)}`);
        assert.ok(formatted.startsWith("    "), `Expected 4 spaces of indentation, got: ${JSON.stringify(formatted)}`);
    });

    test("formats a node at top-level with no indentation", async () => {
        const files = {
            "/tsconfig.json": "{}",
            "/src/index.ts": `const a = 1;\nconst b = 2;\n`,
        };
        await using api = spawnAPI(files);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const languageService = snapshot.getConfiguredProject("/tsconfig.json")!.languageService;

        const node = createVariableStatement(
            /*modifiers*/ undefined,
            createVariableDeclarationList(
                [createVariableDeclaration(createIdentifier("y"), /*exclamationToken*/ undefined, /*type*/ undefined, createNumericLiteral("42", 0))],
                NodeFlags.Const,
            ),
        );

        const formatted = await languageService.formatNodeForInsertion(node, "/src/index.ts", 0);
        assert.ok(formatted.includes("const y = 42;"), `Expected 'const y = 42;' in formatted output, got: ${JSON.stringify(formatted)}`);
        assert.ok(!formatted.startsWith(" "), `Expected no leading spaces at top level, got: ${JSON.stringify(formatted)}`);
    });

    test("formats a synthesized statement with correct indentation when non-ASCII characters precede the insertion position", async () => {
        // 'é' is 1 UTF-16 code unit but 2 UTF-8 bytes, so UTF-16 and UTF-8 offsets diverge after it.
        // This test verifies the position is correctly converted from UTF-16 to UTF-8 before use.
        const files = {
            "/tsconfig.json": "{}",
            "/src/index.ts": `// \u00e9\nfunction greet(name: string) {\n    console.log(name);\n}\n`,
        };
        await using api = spawnAPI(files);

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const languageService = snapshot.getConfiguredProject("/tsconfig.json")!.languageService;

        const node = createVariableStatement(
            /*modifiers*/ undefined,
            createVariableDeclarationList(
                [createVariableDeclaration(createIdentifier("x"), /*exclamationToken*/ undefined, /*type*/ undefined, createNumericLiteral("1", 0))],
                NodeFlags.Const,
            ),
        );

        // insertionPos is the UTF-16 code-unit offset of the start of the indented line inside the function body.
        const sourceText = files["/src/index.ts"];
        const insertionPos = sourceText.indexOf("\n    console.log") + 1;

        const formatted = await languageService.formatNodeForInsertion(node, "/src/index.ts", insertionPos);
        // The node should be indented to match the function body (4 spaces)
        assert.ok(formatted.includes("const x = 1;"), `Expected 'const x = 1;' in formatted output, got: ${JSON.stringify(formatted)}`);
        assert.ok(formatted.startsWith("    "), `Expected 4 spaces of indentation (UTF-16 offset correctly converted), got: ${JSON.stringify(formatted)}`);
    });
});

describe("modifierFlags", { concurrency }, () => {
    test("export async function has Export | Async flags", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `export async function foo() {}`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        let fnNode: import("@typescript/typescript/ast").FunctionDeclaration | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isFunctionDeclaration(node)) {
                fnNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(fnNode, "Should find a function declaration");
        assert.ok(fnNode.modifierFlags & ModifierFlags.Export, "Should have Export flag");
        assert.ok(fnNode.modifierFlags & ModifierFlags.Async, "Should have Async flag");
        assert.strictEqual(fnNode.modifierFlags, ModifierFlags.Export | ModifierFlags.Async);
    });

    test("node without modifiers has ModifierFlags.None", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `function bar() {}`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        let fnNode: import("@typescript/typescript/ast").FunctionDeclaration | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isFunctionDeclaration(node)) {
                fnNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(fnNode, "Should find a function declaration");
        assert.strictEqual(fnNode.modifierFlags, ModifierFlags.None);
    });
});

describe("Checker - getResolvedSymbol", { concurrency }, () => {
    test("resolves variable reference to its declaration symbol", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `const x = 1;\nconst y = x;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        // Find the 'x' identifier in `const y = x`
        let refNode: import("@typescript/typescript/ast").Identifier | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isIdentifier(node) && node.text === "x") {
                // We want the reference, not the declaration - take the last one
                refNode = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(refNode, "Should find identifier 'x'");

        const symbol = await project.checker.getResolvedSymbol(refNode);
        assert.ok(symbol, "Should resolve symbol for 'x'");
        assert.equal(symbol.name, "x");
    });
});

describe("VariableDeclarationList - BlockScoped flags", { concurrency }, () => {
    test("let declaration has Let flag", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `let x = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        let declList: import("@typescript/typescript/ast").Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isVariableDeclarationList(node)) {
                declList = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(declList, "Should find VariableDeclarationList");
        assert.ok(declList.flags & NodeFlags.Let, "Should have Let flag");
    });

    test("const declaration has Const flag", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `const x = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        let declList: import("@typescript/typescript/ast").Node | undefined;
        sourceFile.forEachChild(function visit(node) {
            if (isVariableDeclarationList(node)) {
                declList = node;
            }
            node.forEachChild(visit);
        });
        assert.ok(declList, "Should find VariableDeclarationList");
        assert.ok(declList.flags & NodeFlags.Const, "Should have Const flag");
    });
});

describe("AST roundtrips", { concurrency }, () => {
    test("TypeOperator operator kind", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `function test(arg: readonly number[]) { }\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert(sourceFile);
        const param = (sourceFile.statements[0] as import("@typescript/typescript/ast").FunctionDeclaration).parameters[0];
        assert(param);
        const type = param.type as import("@typescript/typescript/ast").TypeOperatorNode;
        assert(type);
        assert.equal(type.kind, SyntaxKind.TypeOperator);
        assert.equal(type.operator, SyntaxKind.ReadonlyKeyword);
        const printed = await api.printer.printFile(sourceFile);
        assert.equal(sourceFile.text, printed);
    });

    test("SpreadAssignment roundtrip", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `var thing = { ...other };\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert(sourceFile);
        const stmt = sourceFile.statements[0] as import("@typescript/typescript/ast").VariableStatement;
        const object = stmt.declarationList.declarations[0].initializer as import("@typescript/typescript/ast").ObjectLiteralExpression;
        const assignment = object.properties[0] as import("@typescript/typescript/ast").SpreadAssignment;
        assert(assignment);
        assert.equal(assignment.kind, SyntaxKind.SpreadAssignment);
        const expr = assignment.expression;
        assert(expr);
        assert.equal(expr.kind, SyntaxKind.Identifier);
        const printed = await api.printer.printFile(sourceFile);
        assert.equal(sourceFile.text, printed);
    });

    test("VariableDeclarationList const flag clone", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `const thing = 123;\n`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert(sourceFile);
        {
            const stmt = sourceFile.statements[0] as import("@typescript/typescript/ast").VariableStatement;
            const list = stmt.declarationList;
            assert(list.flags & NodeFlags.Const);
        }
        const cloned = getSynthesizedDeepClone(sourceFile);
        {
            const stmt = cloned.statements[0] as import("@typescript/typescript/ast").VariableStatement;
            const list = stmt.declarationList;
            assert(list.flags & NodeFlags.Const);
        }
        const printed = await api.printer.printFile(cloned);
        assert.equal(sourceFile.text, printed);
    });

    test("JSDoc before ExpressionStatement allowed", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `
/**
 * A doc.
 */
doThing();
        `,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert(sourceFile);
        const printed = await api.printer.printFile(sourceFile);
        assert.equal(sourceFile.text.trim(), printed.trim());
    });

    test("Factory ModifierList auto-conversion", async () => {
        await using api = spawnAPI();

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        snapshot.getConfiguredProject("/tsconfig.json");
        const node = createTypeAliasDeclaration(
            [createToken(SyntaxKind.ExportKeyword)],
            createIdentifier("Test"),
            /*typeParameters*/ undefined,
            createKeywordTypeNode(SyntaxKind.AnyKeyword),
        );

        assert.equal(await api.printer.printNode(node), "export type Test = any;");

        const cloned = getSynthesizedDeepClone(node);
        assert.equal(await api.printer.printNode(cloned), "export type Test = any;");
    });

    test("Parse-clone-emit roundtrip", async () => {
        const tsSource = fileURLToPath(new URL("../../../../tsc/testdata/fixtures", import.meta.url).toString());
        await using api = new API({
            cwd: tsSource,
        });
        const target = {
            cloneCrashed: 0,
            printCrashed: 0,
            clonePrintCrashed: 0,
        };
        const errors = { ...target };

        for (const tsconfig of globSync("**/tsconfig.json", { cwd: tsSource })) {
            const snapshot = await api.createSnapshot({ openProjects: [resolve(tsSource, tsconfig)] });
            const project = snapshot.getConfiguredProject(tsconfig);
            assert(project);
            for (const file of project.parsedCommandLine.fileNames) {
                const source = await project.program.getSourceFile(file);
                assert(source);
                let clone: typeof source;

                try {
                    await api.printer.printNode(source);
                }
                catch {
                    errors.printCrashed++;
                    continue;
                }

                try {
                    clone = getSynthesizedDeepClone(source);
                }
                catch {
                    errors.cloneCrashed++;
                    continue;
                }

                try {
                    await api.printer.printNode(clone);
                }
                catch {
                    errors.clonePrintCrashed++;
                    continue;
                }
            }
        }

        assert.deepEqual(errors, target);
    });
});

describe("Program - diagnostics", { concurrency }, () => {
    test("getSyntacticDiagnostics", async () => {
        const source = `const x: = 1;`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSyntacticDiagnostics("/src/index.ts");
        assert.deepEqual(diags[0].startPosition, { line: 0, character: 9 });
        assert.deepEqual(diags[0].endPosition, { line: 0, character: 10 });
        assert.deepEqual(diags[0].sourceLines, [{ line: 0, text: source }]);
        assert.deepEqual(withoutFormattingContext(diags), [{
            fileName: "/src/index.ts",
            ...rangeOf(source, "="),
            code: 1110,
            category: DiagnosticCategory.Error,
            text: "Type expected.",
        }]);
    });

    test("getSemanticDiagnostics with messageChain and relatedInformation", async () => {
        const source = `interface Props { callback: (x: string) => void }\nconst p: Props = { callback: (x: number) => {} };`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSemanticDiagnostics("/src/index.ts");
        const declRange = rangeOf(source, "callback", 0);
        const assignRange = rangeOf(source, "callback", 1);
        assert.deepEqual(withoutFormattingContext(diags), [{
            fileName: "/src/index.ts",
            ...assignRange,
            code: 2322,
            category: DiagnosticCategory.Error,
            text: "Type '(x: number) => void' is not assignable to type '(x: string) => void'.",
            messageChain: [{
                fileName: "/src/index.ts",
                ...assignRange,
                code: 2328,
                category: DiagnosticCategory.Error,
                text: "Types of parameters 'x' and 'x' are incompatible.",
                messageChain: [{
                    fileName: "/src/index.ts",
                    ...assignRange,
                    code: 2322,
                    category: DiagnosticCategory.Error,
                    text: "Type 'string' is not assignable to type 'number'.",
                }],
            }],
            relatedInformation: [{
                fileName: "/src/index.ts",
                ...declRange,
                code: 6500,
                category: DiagnosticCategory.Message,
                text: "The expected type comes from property 'callback' which is declared here on type 'Props'",
            }],
        }]);
    });

    test("getSuggestionDiagnostics", async () => {
        const source = `export function f() { const x = 1; return x; }\nconst _unused = 1;\n`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSuggestionDiagnostics("/src/index.ts");
        assert.deepEqual(withoutFormattingContext(diags), [{
            fileName: "/src/index.ts",
            ...rangeOf(source, "_unused"),
            code: 6133,
            category: DiagnosticCategory.Suggestion,
            text: "'_unused' is declared but its value is never read.",
            reportsUnnecessary: true,
        }]);
    });

    test("getConfigFileParsingDiagnostics", async () => {
        const config = `{ "compilerOptions": { "target": "invalid" } }`;
        await using api = spawnAPI({
            "/tsconfig.json": config,
            "/src/index.ts": `export const x = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getConfigFileParsingDiagnostics();
        assert.deepEqual(withoutFormattingContext(diags), [{
            fileName: "/tsconfig.json",
            ...rangeOf(config, `"invalid"`),
            code: 6046,
            category: DiagnosticCategory.Error,
            text: "Argument for '--target' option must be: 'es6', 'es2015', 'es2016', 'es2017', 'es2018', 'es2019', 'es2020', 'es2021', 'es2022', 'es2023', 'es2024', 'es2025', 'es2026', 'esnext'.",
        }]);
    });

    test("getConfigFileNames and getConfigSourceFile", async () => {
        const baseConfigText = `{ "compilerOptions": { "strict": true } }`;
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.base.json": baseConfigText,
            "/tsconfig.json": `{ "extends": "./tsconfig.base.json", "files": ["./src/index.ts"] }`,
            "/src/index.ts": `export const x = 1;`,
        });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const names = await project.program.getConfigFileNames();
        assert.deepEqual(names, ["/tsconfig.json", "/tsconfig.base.json"]);

        const rootConfig = await project.program.getConfigSourceFile("/tsconfig.json");
        assert.ok(rootConfig);
        assert.equal(rootConfig.fileName, "/tsconfig.json");
        assert.equal(await project.program.getSourceFile("/tsconfig.json"), undefined);
        const configObject = cast(cast(rootConfig.statements[0], isExpressionStatement).expression, isObjectLiteralExpression);
        const configProperty = cast(configObject.properties[0], isPropertyAssignment);
        await assert.rejects(getSymbol(configProperty), /Cached source file not found/); // @sync: assert.throws(() => getSymbol(configProperty), /Cached source file not found/);
        await assert.rejects(api.getSymbol(configProperty), /Cached source file not found/); // @sync: assert.throws(() => api.getSymbol(configProperty), /Cached source file not found/);

        fs.writeFile(toRootedFilePath("/tsconfig.base.json", /*currentDirectory*/ undefined), `{ "compilerOptions": { "strict": false } }`);
        const extendedConfig = await project.program.getConfigSourceFile("/tsconfig.base.json");
        assert.ok(extendedConfig);
        assert.equal(extendedConfig.fileName, "/tsconfig.base.json");
        assert.equal(extendedConfig.getFullText(), baseConfigText);

        const nonConfig = await project.program.getConfigSourceFile("/src/index.ts");
        assert.equal(nonConfig, undefined);
    });

    test("getDeclarationDiagnostics", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": `{ "compilerOptions": { "declaration": true } }`,
            "/src/index.ts": `export const x: number = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getDeclarationDiagnostics("/src/index.ts");
        assert.deepEqual(diags, []);
    });

    test("getBindDiagnostics", async () => {
        const source = `let x = 1;\nlet x = 2;`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": source,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getBindDiagnostics("/src/index.ts");
        assert.deepEqual(withoutFormattingContext(diags), [
            {
                fileName: "/src/index.ts",
                ...rangeOf(source, "x", 0),
                code: 2451,
                category: DiagnosticCategory.Error,
                text: "Cannot redeclare block-scoped variable 'x'.",
            },
            {
                fileName: "/src/index.ts",
                ...rangeOf(source, "x", 1),
                code: 2451,
                category: DiagnosticCategory.Error,
                text: "Cannot redeclare block-scoped variable 'x'.",
            },
        ]);
    });

    test("getProgramDiagnostics", async () => {
        const config = `{ "compilerOptions": { "moduleResolution": "bundler", "module": "nodenext" } }`;
        await using api = spawnAPI({
            "/tsconfig.json": config,
            "/src/index.ts": `export const x = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getProgramDiagnostics();
        assert.deepEqual(withoutFormattingContext(diags), [
            {
                fileName: "/tsconfig.json",
                ...rangeOf(config, `"bundler"`),
                code: 5095,
                category: DiagnosticCategory.Error,
                text: "Option 'bundler' can only be used when 'module' is set to 'preserve', 'commonjs', or 'es2015' or later.",
            },
            {
                fileName: "/tsconfig.json",
                ...rangeOf(config, `"bundler"`),
                code: 5109,
                category: DiagnosticCategory.Error,
                text: "Option 'moduleResolution' must be set to 'NodeNext' (or left unspecified) when option 'module' is set to 'NodeNext'.",
            },
        ]);
    });

    test("getGlobalDiagnostics", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/index.ts": `export const x = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getGlobalDiagnostics();
        assert.deepEqual(diags, []);
    });

    test("getGlobalDiagnostics returns file-less diagnostics from the checker", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": `{ "compilerOptions": { "noLib": true } }`,
            "/src/index.ts": `export const x = [1, 2, 3];`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getGlobalDiagnostics();
        // With noLib, the checker reports "Cannot find global type" diagnostics that
        // are not associated with any source file.
        assert.ok(diags.length > 0, "expected global diagnostics to be reported");
        for (const diag of diags) {
            assert.equal(diag.fileName, undefined);
            assert.equal(diag.code, 2318);
            assert.equal(diag.category, DiagnosticCategory.Error);
        }
        assert.ok(
            diags.some(d => d.text === "Cannot find global type 'Array'."),
            "expected a global diagnostic for the 'Array' type",
        );
    });

    test("getSyntacticDiagnostics with multiple files", async () => {
        const sourceA = `const a: = 1;`;
        const sourceB = `const b: = 2;`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/a.ts": sourceA,
            "/src/b.ts": sourceB,
            "/src/clean.ts": `const c = 3;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSyntacticDiagnostics(["/src/a.ts", "/src/b.ts"]);
        assert.deepEqual(withoutFormattingContext(diags), [
            {
                fileName: "/src/a.ts",
                ...rangeOf(sourceA, "="),
                code: 1110,
                category: DiagnosticCategory.Error,
                text: "Type expected.",
            },
            {
                fileName: "/src/b.ts",
                ...rangeOf(sourceB, "="),
                code: 1110,
                category: DiagnosticCategory.Error,
                text: "Type expected.",
            },
        ]);
    });

    test("getSemanticDiagnostics with multiple files", async () => {
        const sourceA = `export const a: number = "hello";`;
        const sourceB = `export const b: string = 42;`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/a.ts": sourceA,
            "/src/b.ts": sourceB,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSemanticDiagnostics(["/src/a.ts", "/src/b.ts"]);
        assert.equal(diags.length, 2);
        assert.equal(diags[0].fileName, "/src/a.ts");
        assert.equal(diags[0].code, 2322);
        assert.equal(diags[1].fileName, "/src/b.ts");
        assert.equal(diags[1].code, 2322);
    });

    test("getBindDiagnostics with multiple files", async () => {
        const sourceA = `let x = 1;\nlet x = 2;`;
        const sourceB = `let y = 1;\nlet y = 2;`;
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/a.ts": sourceA,
            "/src/b.ts": sourceB,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getBindDiagnostics(["/src/a.ts", "/src/b.ts"]);
        assert.equal(diags.length, 4);
        assert.equal(diags.filter(d => d.fileName === "/src/a.ts").length, 2);
        assert.equal(diags.filter(d => d.fileName === "/src/b.ts").length, 2);
    });

    test("diagnostics with no files argument returns all", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/a.ts": `const a: = 1;`,
            "/src/b.ts": `const b: = 2;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSyntacticDiagnostics();
        assert.equal(diags.length, 2);
    });

    test("diagnostics with empty files array returns empty", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": "{}",
            "/src/a.ts": `const a: = 1;`,
            "/src/b.ts": `const b: = 2;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const diags = await project.program.getSyntacticDiagnostics([]);
        assert.deepEqual(diags, []);
    });
});

describe("getDefaultProjectForFile", { concurrency }, () => {
    test("snapshot opens reject unreadable virtual files without panicking", async () => {
        const fileName = "/src/App.vue.ts";
        const source = `export const component = 1;`;
        const fs = createVirtualFileSystem({
            "/tsconfig.json": JSON.stringify({ files: ["/src/index.ts"] }),
            "/src/index.ts": `export const x = 1;`,
            "/src/App.vue": source,
        });
        let virtualFileAvailable = false;
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: {
                ...fs,
                readFile: path => virtualFileAvailable && path === fileName ? source : fs.readFile(path),
                fileExists: path => virtualFileAvailable && path === fileName ? true : fs.fileExists(path),
            },
        });
        const snapshot = await api.createSnapshot({
            openProjects: ["/tsconfig.json"],
            openFiles: ["/src/index.ts"],
        });

        const expectedError = /client error: failed to .*snapshot: no project found for opened file: \/src\/App\.vue\.ts/;
        await assert.rejects(snapshot.update({ openFiles: [fileName] }), expectedError); // @sync: assert.throws(() => snapshot.update({ openFiles: [fileName] }), expectedError);
        await assert.rejects(api.createSnapshot({ openFiles: [fileName] }), expectedError); // @sync: assert.throws(() => api.createSnapshot({ openFiles: [fileName] }), expectedError);

        virtualFileAvailable = true;
        const updated = await snapshot.update({ openFiles: [fileName] });
        const project = await updated.getDefaultProjectForFile(fileName);
        assert.ok(project);
        assert.equal(project.configFileName, undefined);
        assert.equal((await project.program.getSourceFile(fileName))?.text, source);
        assert.equal(await snapshot.getDefaultProjectForFile(fileName), undefined);
        assert.ok(await updated.getConfiguredProject("/tsconfig.json"));

        virtualFileAvailable = false;
        const reopen = { openFiles: [fileName], fileNotifications: { deleted: [fileName] } };
        await assert.rejects(updated.update(reopen), expectedError); // @sync: assert.throws(() => updated.update(reopen), expectedError);
        assert.equal((await project.program.getSourceFile(fileName))?.text, source);
    });

    test("finds inferred project for d.ts in node_modules after openFiles", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x = 1;`,
            "/node_modules/my-lib/package.json": JSON.stringify({ name: "my-lib", types: "./index.d.ts" }),
            "/node_modules/my-lib/index.d.ts": `export declare const foo: string;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        // The d.ts is not imported, so it is not in the project's program
        const dtsSf = await project.program.getSourceFile("/node_modules/my-lib/index.d.ts");
        assert.equal(dtsSf, undefined, "d.ts not in import graph should not be found via project.program.getSourceFile");

        // Before opening the file, getDefaultProjectForFile returns undefined (no error)
        const noProject = await snapshot.getDefaultProjectForFile("/node_modules/my-lib/index.d.ts");
        assert.equal(noProject, undefined, "getDefaultProjectForFile returns undefined for unloaded file");

        // Load the file into the inferred project via createSnapshot openFiles
        const snapshot2 = await api.createSnapshot({ openFiles: ["/node_modules/my-lib/index.d.ts"] });
        const defaultProject = await snapshot2.getDefaultProjectForFile("/node_modules/my-lib/index.d.ts");
        assert.ok(defaultProject, "getDefaultProjectForFile should find inferred project after openFiles");

        const fooPos = `export declare const foo: string;`.indexOf("foo");
        const fooType = await defaultProject.checker.getTypeAtPosition("/node_modules/my-lib/index.d.ts", fooPos);
        assert.ok(fooType);
        assert.ok(fooType.flags & TypeFlags.String);
    });

    test("inferred project reflects file changes without a follow-up open/close request", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/loose.ts": `export const foo = 1;`,
        });
        await using api = disposableAPI;

        const snapshot1 = await api.createSnapshot({ openFiles: ["/loose.ts"] });
        const project1 = await snapshot1.getDefaultProjectForFile("/loose.ts");
        assert.ok(project1, "file with no config file in its ancestry should load into the inferred project");
        const sf1 = await project1.program.getSourceFile("/loose.ts");
        assert.ok(sf1);
        assert.equal(sf1.text, `export const foo = 1;`);

        // Mutate the file and notify only via fileChanges — no follow-up openFiles/closeFiles.
        fs.writeFile(toRootedFilePath("/loose.ts", /*currentDirectory*/ undefined), `export const foo = 2;`);
        const snapshot2 = await api.createSnapshot({
            openFiles: ["/loose.ts"],
            fileNotifications: { changed: ["/loose.ts"] },
        });

        const project2 = await snapshot2.getDefaultProjectForFile("/loose.ts");
        assert.ok(project2);
        const sf2 = await project2.program.getSourceFile("/loose.ts");
        assert.ok(sf2);
        assert.equal(
            sf2.text,
            `export const foo = 2;`,
            "inferred project's program should reflect the file change even without a follow-up open/close request",
        );
    });

    test("opens multiple inferred files in one snapshot", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x = 1;`,
            "/node_modules/my-lib/package.json": JSON.stringify({ name: "my-lib", types: "./index.d.ts" }),
            "/node_modules/my-lib/index.d.ts": `export declare const foo: string;`,
            "/node_modules/other-lib/package.json": JSON.stringify({ name: "other-lib", types: "./index.d.ts" }),
            "/node_modules/other-lib/index.d.ts": `export declare const bar: number;`,
        });

        const snapshot = await api.createSnapshot({
            openFiles: ["/node_modules/my-lib/index.d.ts", "/node_modules/other-lib/index.d.ts"],
        });

        const firstProject = await snapshot.getDefaultProjectForFile("/node_modules/my-lib/index.d.ts");
        assert.ok(firstProject, "previously opened file should remain in the inferred project");
        const secondProject = await snapshot.getDefaultProjectForFile("/node_modules/other-lib/index.d.ts");
        assert.ok(secondProject, "newly opened file should be in the inferred project");
    });

    test("opening a file resolves to a configured project via ancestor search", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x = 1;`,
        });

        // Open the file without first opening the project. Like LSP's didOpen, this
        // should search ancestor directories for a tsconfig that contains the file.
        const snapshot = await api.createSnapshot({ openFiles: ["/src/index.ts"] });
        const defaultProject = await snapshot.getDefaultProjectForFile("/src/index.ts");
        assert.ok(defaultProject, "should find a project for the opened file");
        assert.equal(
            defaultProject.configFileName,
            "/tsconfig.json",
            "opened file should resolve to the containing configured project, not the inferred project",
        );
    });

    test("closeProjects releases a project opened via openProjects", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x = 1;`,
        });

        const opened = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        assert.ok(opened.getConfiguredProject("/tsconfig.json"), "project should be open after openProjects");

        const closed = await api.createSnapshot({ closeProjects: ["/tsconfig.json"] });
        assert.equal(
            closed.getConfiguredProject("/tsconfig.json"),
            undefined,
            "project should be unloaded after closeProjects",
        );
    });

    test("closeFiles releases a file opened via openFiles", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x = 1;`,
            "/node_modules/my-lib/package.json": JSON.stringify({ name: "my-lib", types: "./index.d.ts" }),
            "/node_modules/my-lib/index.d.ts": `export declare const foo: string;`,
        });

        await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const opened = await api.createSnapshot({ openFiles: ["/node_modules/my-lib/index.d.ts"] });
        assert.ok(
            await opened.getDefaultProjectForFile("/node_modules/my-lib/index.d.ts"),
            "file should resolve to a project after openFiles",
        );

        const closed = await api.createSnapshot({ closeFiles: ["/node_modules/my-lib/index.d.ts"] });
        assert.equal(
            await closed.getDefaultProjectForFile("/node_modules/my-lib/index.d.ts"),
            undefined,
            "file should no longer resolve to a project after closeFiles",
        );
    });
});

describe("Program - emit", { concurrency }, () => {
    const files = {
        "/tsconfig.json": `{
                "compilerOptions": {
                    "outDir": "dist",
                    "declaration": true,
                }
            }`,
        "/src/index.ts": "export const x: number = 1;",
        "/src/testing.ts": "export const y: string = 'typescript';",
    };

    test("emit all files", async () => {
        const fs = createVirtualFileSystem({ ...files });

        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.emit();
        assert.deepEqual(result, {
            diagnostics: [],
            emitSkipped: false,
            emittedFiles: [
                "/dist/src/index.js",
                "/dist/src/index.d.ts",
                "/dist/src/testing.js",
                "/dist/src/testing.d.ts",
            ],
            fileSystem: undefined,
        });

        const js = fs.readFile?.(toRootedFilePath("/dist/src/index.js", /*currentDirectory*/ undefined));
        const dts = fs.readFile?.(toRootedFilePath("/dist/src/index.d.ts", /*currentDirectory*/ undefined));
        const js2 = fs.readFile?.(toRootedFilePath("/dist/src/testing.js", /*currentDirectory*/ undefined));
        const dts2 = fs.readFile?.(toRootedFilePath("/dist/src/testing.d.ts", /*currentDirectory*/ undefined));
        assert.strictEqual(js, `export const x = 1;\n`);
        assert.strictEqual(dts, `export declare const x: number;\n`);
        assert.strictEqual(js2, `export const y = 'typescript';\n`);
        assert.strictEqual(dts2, `export declare const y: string;\n`);
    });

    test("emit only dts", async () => {
        const fs = createVirtualFileSystem({ ...files });

        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.emit(EmitOnly.OnlyDts);
        assert.deepEqual(result, {
            diagnostics: [],
            emitSkipped: false,
            emittedFiles: [
                "/dist/src/index.d.ts",
                "/dist/src/testing.d.ts",
            ],
            fileSystem: undefined,
        });

        const js = fs.readFile(toRootedFilePath("/dist/src/index.js", /*currentDirectory*/ undefined));
        const dts = fs.readFile(toRootedFilePath("/dist/src/index.d.ts", /*currentDirectory*/ undefined));
        const js2 = fs.readFile(toRootedFilePath("/dist/src/testing.js", /*currentDirectory*/ undefined));
        const dts2 = fs.readFile(toRootedFilePath("/dist/src/testing.d.ts", /*currentDirectory*/ undefined));
        assert.strictEqual(js, serverFS.useOS);
        assert.strictEqual(dts, `export declare const x: number;\n`);
        assert.strictEqual(js2, serverFS.useOS);
        assert.strictEqual(dts2, `export declare const y: string;\n`);
    });

    test("emit only js", async () => {
        const fs = createVirtualFileSystem({ ...files });

        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.emit(EmitOnly.OnlyJs);
        assert.deepEqual(result, {
            diagnostics: [],
            emitSkipped: false,
            emittedFiles: [
                "/dist/src/index.js",
                "/dist/src/testing.js",
            ],
            fileSystem: undefined,
        });

        const js = fs.readFile?.(toRootedFilePath("/dist/src/index.js", /*currentDirectory*/ undefined));
        const dts = fs.readFile?.(toRootedFilePath("/dist/src/index.d.ts", /*currentDirectory*/ undefined));
        const js2 = fs.readFile?.(toRootedFilePath("/dist/src/testing.js", /*currentDirectory*/ undefined));
        const dts2 = fs.readFile?.(toRootedFilePath("/dist/src/testing.d.ts", /*currentDirectory*/ undefined));
        assert.strictEqual(js, `export const x = 1;\n`);
        assert.strictEqual(dts, serverFS.useOS);
        assert.strictEqual(js2, `export const y = 'typescript';\n`);
        assert.strictEqual(dts2, serverFS.useOS);
    });

    test("emitToString emits the whole program and respects emitOnly", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({ ...files });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.emitToString(EmitOnly.OnlyDts);
        assert.deepEqual([...result.outputFiles.keys()], ["/dist/src/index.d.ts", "/dist/src/testing.d.ts"]);
        assert.equal(fs.readFile(toRootedFilePath("/dist/src/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("whole-program emit includes option-controlled maps", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: {
                    declaration: true,
                    declarationMap: true,
                    outDir: "dist",
                    sourceMap: true,
                },
            }),
            "/src/index.ts": "export const value: number = 1;",
        });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        const result = await project.program.emit();
        assert.deepEqual(
            new Set(result.emittedFiles),
            new Set([
                "/dist/src/index.js",
                "/dist/src/index.js.map",
                "/dist/src/index.d.ts",
                "/dist/src/index.d.ts.map",
            ]),
        );
        assert.ok(fs.fileExists?.(toRootedFilePath("/dist/src/index.js.map", /*currentDirectory*/ undefined)));
        assert.ok(fs.fileExists?.(toRootedFilePath("/dist/src/index.d.ts.map", /*currentDirectory*/ undefined)));

        const js = await project.program.emitToString(EmitOnly.OnlyJs);
        assert.deepEqual([...js.outputFiles.keys()], ["/dist/src/index.js", "/dist/src/index.js.map"]);

        const dts = await project.program.emitToString(EmitOnly.OnlyDts);
        assert.deepEqual([...dts.outputFiles.keys()], ["/dist/src/index.d.ts", "/dist/src/index.d.ts.map"]);
    });

    test("noEmitOnError reports diagnostics without writing output", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.json": JSON.stringify({
                compilerOptions: {
                    noEmitOnError: true,
                    outDir: "dist",
                },
            }),
            "/src/bad.ts": "export const bad = ;",
            "/src/good.ts": "export const value = 1;",
        });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.emit();
        assert.equal(result.emitSkipped, true);
        assert.ok(result.diagnostics.some(d => d.code === 1109));
        assert.deepEqual(result.emittedFiles, []);
        assert.equal(fs.readFile(toRootedFilePath("/dist/src/bad.js", /*currentDirectory*/ undefined)), serverFS.useOS);
        assert.equal(fs.readFile(toRootedFilePath("/dist/src/good.js", /*currentDirectory*/ undefined)), serverFS.useOS);

        const stringResult = await project.program.emitToString();
        assert.equal(stringResult.emitSkipped, true);
        assert.ok(stringResult.diagnostics.some(d => d.code === 1109));
        assert.deepEqual(stringResult.outputFiles, new Map());
    });

    test("emit and emitToString respect noEmit", async () => {
        const { api: disposableAPI, fs } = spawnAPIWithFS({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { noEmit: true } }),
            "/src/index.ts": "export const value = 1;",
        });
        await using api = disposableAPI;

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        assert.deepEqual(await project.program.emit(), {
            diagnostics: [],
            emitSkipped: false,
            emittedFiles: [],
            fileSystem: undefined,
        });
        assert.deepEqual(await project.program.emitToString(), {
            diagnostics: [],
            emitSkipped: false,
            outputFiles: new Map(),
        });
        assert.equal(fs.readFile(toRootedFilePath("/src/index.js", /*currentDirectory*/ undefined)), serverFS.useOS);
    });

    test("emit rejects unknown files and invalid emitOnly values", async () => {
        await using api = spawnAPI({ ...files });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        let error: unknown;
        try {
            await project.program.getJavaScriptEmit(["/src/missing.ts"]);
        }
        catch (e) {
            error = e;
        }
        assert.match(String(error), /source file not found/);

        error = undefined;
        try {
            await project.program.emitToString(3 as EmitOnly);
        }
        catch (e) {
            error = e;
        }
        assert.match(String(error), /invalid emitOnly value/);
    });

    // @sync-skip-block-start
    test("emit reports async VFS write failures as diagnostics", async () => {
        const fs = createVirtualFileSystem({ ...files });
        fs.writeFile = () => {
            throw new Error("write failed");
        };
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const result = await project.program.emit();
        assert.deepEqual(result.emittedFiles, []);
        assert.ok(result.diagnostics.some(d => d.text.includes("write failed")));
    });
    // @sync-skip-block-end
});

describe("Timing", { concurrency }, () => {
    test("collects combined client, server, and transport timing info", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: createVirtualFileSystem({ ...defaultFiles }),
            collectTiming: true,
        });

        // Baseline: enabled, but nothing measured yet.
        let info = await api.getTimingInfo();
        assert.equal(info.enabled, true);
        assert.equal(info.totals.requestCount, 0);
        assert.equal(info.recentRequests.length, 0);

        // Exercise a JSON request and a binary source-file request.
        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        // Client-side timing: round-trip latency and byte counts.
        info = await api.getTimingInfo();
        assert.ok(info.totals.requestCount >= 2, "expected at least two measured requests");
        assert.ok(info.totals.bytesSent > 0);
        assert.ok(info.totals.bytesReceived > 0);
        assert.ok(info.totals.roundTripMs >= 0);

        // Server-side timing is folded into the same snapshot.
        assert.ok(info.totals.serverTimeMs >= 0);
        assert.ok(info.totals.transportOverheadMs >= 0);
        assert.equal(
            info.totals.transportOverheadMs,
            Math.max(0, info.totals.roundTripMs - info.totals.serverTimeMs),
        );

        // The ring buffer retains at most the 5 most recent requests.
        assert.ok(info.recentRequests.length > 0);
        assert.ok(info.recentRequests.length <= 5);
        assert.ok(info.recentRequests.length <= info.totals.requestCount);

        for (const r of info.recentRequests) {
            assert.ok(r.roundTripMs >= 0);
            assert.ok(r.bytesSent >= 0);
            assert.ok(r.bytesReceived >= 0);
            assert.ok(typeof r.method === "string" && r.method.length > 0);
            assert.equal(typeof r.timestamp, "number");
            // Transport overhead is present exactly when server time is.
            assert.equal(r.transportOverheadMs === undefined, r.serverTimeMs === undefined);
            if (r.serverTimeMs !== undefined) {
                assert.ok(r.serverTimeMs >= 0);
                assert.equal(r.transportOverheadMs, Math.max(0, r.roundTripMs - r.serverTimeMs));
            }
        }

        // Server processing time is folded in for the recent requests.
        assert.ok(info.recentRequests.every(r => r.serverTimeMs !== undefined), "server time should be reported");

        // Reset clears totals and history on both client and server.
        await api.resetTimingInfo();
        info = await api.getTimingInfo();
        assert.equal(info.enabled, true);
        assert.equal(info.totals.requestCount, 0);
        assert.equal(info.totals.serverTimeMs, 0);
        assert.equal(info.totals.transportOverheadMs, 0);
        assert.equal(info.recentRequests.length, 0);
    });

    test("tracks source-file node materialization", async () => {
        await using api = new API({
            cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
            fs: createVirtualFileSystem({ ...defaultFiles }),
            collectTiming: true,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;
        const sourceFile = await project.program.getSourceFile("/src/index.ts");
        assert.ok(sourceFile);

        // The source file node itself is pre-cached, so before walking the
        // tree no descendant nodes have been materialized.
        let info = await api.getTimingInfo();
        const before = info.totals.nodesMaterialized;
        assert.equal(info.totals.sourceFilesFetched, 1, "one source file was fetched");
        assert.ok(info.totals.nodesFetched > 0, "the fetched file contributes materializable nodes");
        assert.equal(info.totals.nodesMaterialized, 0, "nothing walked yet, so no nodes materialized");

        // Walk the whole tree to force lazy materialization of every node.
        let visited = 0;
        sourceFile.forEachChild(function visit(node) {
            visited++;
            node.forEachChild(visit);
        });
        assert.ok(visited > 0, "expected to visit at least one node");

        info = await api.getTimingInfo();
        assert.ok(
            info.totals.nodesMaterialized > before,
            "walking the tree should materialize nodes",
        );
        assert.ok(
            info.totals.nodesMaterialized >= visited,
            "every visited node should have been materialized",
        );

        // A full walk materializes (nearly) every fetched node, so the share
        // of fetched nodes materialized should be substantial.
        assert.equal(info.totals.sourceFilesFetched, 1);
        assert.ok(
            info.totals.nodesMaterialized > 0
                && info.totals.nodesMaterialized <= info.totals.nodesFetched,
            "materialized nodes should be in (0, nodesFetched]",
        );

        // Reset clears materialization totals along with the rest.
        await api.resetTimingInfo();
        info = await api.getTimingInfo();
        assert.equal(info.totals.nodesMaterialized, 0);
        assert.equal(info.totals.sourceFilesFetched, 0);
        assert.equal(info.totals.nodesFetched, 0);
    });

    test("is disabled by default", async () => {
        await using api = spawnAPI();

        await api.parseConfigFile("/tsconfig.json");
        const info = await api.getTimingInfo();
        assert.equal(info.enabled, false);
        assert.equal(info.totals.requestCount, 0);
        assert.equal(info.totals.nodesMaterialized, 0);
        assert.equal(info.totals.sourceFilesFetched, 0);
        assert.equal(info.totals.nodesFetched, 0);
        assert.equal(info.recentRequests.length, 0);
    });
});

describe("runWithTemporaryFileUpdate", { concurrency }, () => {
    test("temporary file update is visible in the callback and reverted afterward", async () => {
        await using api = spawnAPI({
            "/tsconfig.json": JSON.stringify({ compilerOptions: { strict: true } }),
            "/src/index.ts": `export const x: number = 1;`,
        });

        const snapshot = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project = snapshot.getConfiguredProject("/tsconfig.json")!;

        // The original content type-checks cleanly.
        const baseDiags = await project.program.getSemanticDiagnostics("/src/index.ts");
        assert.equal(baseDiags.length, 0);

        // Keep a newer snapshot active to verify any active snapshot can be the base.
        const latestSnapshot = await api.createSnapshot();
        assert.notEqual(latestSnapshot.id, snapshot.id);

        // Inside the callback, the file has the temporary (erroneous) content.
        let errorCount = -1;
        await api.runWithTemporaryFileUpdate(snapshot, "/src/index.ts", `export const x: string = 1;`, async tempSnapshot => {
            const tempProject = tempSnapshot.getConfiguredProject("/tsconfig.json")!;
            const diags = await tempProject.program.getSemanticDiagnostics("/src/index.ts");
            errorCount = diags.length;
        });
        assert.ok(errorCount > 0, "temporary content should produce a semantic error inside the callback");

        // The original snapshot is unaffected by the temporary update.
        const afterDiags = await project.program.getSemanticDiagnostics("/src/index.ts");
        assert.equal(afterDiags.length, 0);

        // A subsequent independent snapshot can request the project again.
        const snapshot2 = await api.createSnapshot({ openProjects: ["/tsconfig.json"] });
        const project2 = snapshot2.getConfiguredProject("/tsconfig.json")!;
        const diags2 = await project2.program.getSemanticDiagnostics("/src/index.ts");
        assert.equal(diags2.length, 0);
    });

    test("reconstructs projects omitted from the response diff", async () => {
        await using api = spawnAPI({
            "/first/tsconfig.json": `{}`,
            "/first/index.ts": `export const first = 1;`,
            "/second/tsconfig.json": `{}`,
            "/second/index.ts": `export const second = 1;`,
        });

        const snapshot = await api.createSnapshot({
            openProjects: ["/first/tsconfig.json", "/second/tsconfig.json"],
        });
        const originalSecondProject = snapshot.getConfiguredProject("/second/tsconfig.json")!;

        await api.runWithTemporaryFileUpdate(snapshot, "/first/index.ts", `export const first = 2;`, async tempSnapshot => {
            assert.equal(tempSnapshot.getProjects().length, 2);
            assert.ok(tempSnapshot.getConfiguredProject("/first/tsconfig.json"));
            const secondProject = tempSnapshot.getConfiguredProject("/second/tsconfig.json");
            assert.ok(secondProject);
            assert.notStrictEqual(secondProject, originalSecondProject);
            assert.equal((await secondProject.program.getSourceFileNames()).includes("/second/index.ts" as RootedFilePath), true);
        });
    });

    test("updates synthetic programs with temporary contents", async () => {
        await using api = spawnAPI({
            "/src/index.ts": `export const value: number = 1;`,
        });
        const snapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: ["/src/index.ts"],
                compilerOptions: { noLib: true, strict: true },
            }],
        });
        const originalProgram = snapshot.operation.createdPrograms[0];

        await api.runWithTemporaryFileUpdate(snapshot, "/src/index.ts", `export const value: string = 1;`, async temporarySnapshot => {
            const temporaryProgram = temporarySnapshot.getProgram(originalProgram.id);
            assert.ok(temporaryProgram);
            assert.equal((await temporaryProgram.getSemanticDiagnostics("/src/index.ts")).length, 1);
        });

        assert.equal((await originalProgram.getSemanticDiagnostics("/src/index.ts")).length, 0);
    });
});

describe("createPrograms contentMappers", { concurrency }, () => {
    const skipWasm = { skip: process.env.TS_API_TEST_WASM ? "WASM cannot spawn external content mapper processes" : false };

    function writeCompMapperPackage(directory: string): void {
        const mapperDirectory = join(directory, "node_modules", "comp-mapper");
        mkdirSync(mapperDirectory, { recursive: true });
        const mapperScript = `
            import { createMessageConnection } from ${JSON.stringify(new URL("../../vendor/vscode-jsonrpc/lib/node/main.js", import.meta.url).href)};
            const connection = createMessageConnection(process.stdin, process.stdout);
            connection.onRequest("initialize", () => ({ positionEncoding: "utf-8", diagnosticSource: "comp-mapper" }));
            connection.onRequest("openProject", () => ({}));
            connection.onRequest("closeProject", () => null);
            connection.onRequest("transform", ({ content }) => {
                const match = /<script>([\\s\\S]*?)<\\/script>/.exec(content);
                return { text: match ? match[1] : "export {};", extension: ".ts" };
            });
            connection.listen();
        `;
        writeFileSync(
            join(mapperDirectory, "package.json"),
            JSON.stringify({
                name: "comp-mapper",
                version: "1.0.0",
                typescript: {
                    contentMapper: {
                        exec: [process.execPath, "--input-type=module", "--eval", mapperScript],
                        extensions: [".comp"],
                        outputExtensions: { ".comp": ".ts" },
                    },
                },
            }),
        );
    }

    test("matches openProjects, supports parseConfigFile round-trip, and gates on runExternalCode", skipWasm, async t => {
        const directory = mkdtempSync(join(tmpdir(), "ts-create-programs-mapper-"));
        t.after(() => rmSync(directory, { recursive: true, force: true }));
        writeCompMapperPackage(directory);
        mkdirSync(join(directory, "src"), { recursive: true });
        const configFile = toRootedFilePath(join(directory, "tsconfig.json"), /*currentDirectory*/ undefined);
        const widgetFile = toRootedFilePath(join(directory, "src", "widget.comp"), /*currentDirectory*/ undefined);
        const mainFile = toRootedFilePath(join(directory, "src", "main.ts"), /*currentDirectory*/ undefined);
        writeFileSync(
            configFile,
            JSON.stringify({
                compilerOptions: { noLib: true, module: "preserve", moduleResolution: "bundler" },
                include: ["src"],
                contentMappers: [{ package: "comp-mapper", extensions: [".comp"] }],
            }),
        );
        writeFileSync(widgetFile, `<script>export const count: number = 42;</script><template>{{ count }}</template>`);
        writeFileSync(mainFile, `import { count } from "./widget.comp"; export const doubled: number = count * 2;`);

        await using api = new API({ cwd: directory, runExternalCode: true });
        const parsed = await api.parseConfigFile(configFile);
        assert.ok(parsed.contentMappers);
        assert.equal(parsed.contentMappers.directory, toRootedFilePath(directory, /*currentDirectory*/ undefined));
        assert.deepEqual(parsed.contentMappers.entries, [{
            package: "comp-mapper",
            extensions: [".comp"],
            outputExtensions: { ".comp": ".ts" },
        }]);

        const configured = await api.createSnapshot({ openProjects: [configFile] });
        const configuredProgram = configured.getConfiguredProject(configFile)!.program;
        const configuredFiles = [...await configuredProgram.getSourceFileNames()].sort();
        const configuredErrors = await configuredProgram.getSemanticDiagnostics();
        assert.deepEqual(configuredFiles, [mainFile, widgetFile].sort());
        assert.equal(configuredErrors.length, 0);

        const synthetic = await api.createSnapshot({
            createPrograms: [{
                rootFiles: parsed.fileNames,
                compilerOptions: parsed.options,
                options: { contentMappers: parsed.contentMappers },
            }],
        });
        const syntheticProgram = synthetic.operation.createdPrograms[0];
        assert.deepEqual([...await syntheticProgram.getSourceFileNames()].sort(), configuredFiles);
        assert.equal((await syntheticProgram.getSemanticDiagnostics()).length, 0);

        // Relative directory is normalized against API cwd.
        const relativeSynthetic = await api.createSnapshot({
            createPrograms: [{
                rootFiles: [mainFile],
                compilerOptions: parsed.options,
                options: { contentMappers: { directory: ".", entries: [{ package: "comp-mapper", extensions: [".comp"] }] } },
            }],
        });
        const relativeProgram = relativeSynthetic.operation.createdPrograms[0];
        assert.deepEqual([...await relativeProgram.getSourceFileNames()].sort(), configuredFiles);
        assert.equal((await relativeProgram.getSemanticDiagnostics()).length, 0);

        // Without runExternalCode, execution is gated and reports TS18068.
        await using gatedApi = new API({ cwd: directory });
        const gated = await gatedApi.createSnapshot({
            createPrograms: [{
                rootFiles: parsed.fileNames,
                compilerOptions: parsed.options,
                options: { contentMappers: parsed.contentMappers },
            }],
        });
        const gatedDiags = await gated.operation.createdPrograms[0].getProgramDiagnostics();
        assert.equal(gatedDiags.some(d => d.code === 18068), true);
    });

    test("combines contentMappers with static and callback moduleResolver", skipWasm, async t => {
        const directory = mkdtempSync(join(tmpdir(), "ts-create-programs-mapper-resolver-"));
        t.after(() => rmSync(directory, { recursive: true, force: true }));
        writeCompMapperPackage(directory);
        mkdirSync(join(directory, "src"), { recursive: true });
        mkdirSync(join(directory, "packages", "ui"), { recursive: true });
        const mainFile = toRootedFilePath(join(directory, "src", "main.ts"), /*currentDirectory*/ undefined);
        const widgetFile = toRootedFilePath(join(directory, "packages", "ui", "widget.comp"), /*currentDirectory*/ undefined);
        writeFileSync(widgetFile, `<script>export const label: string = "ok";</script>`);
        writeFileSync(mainFile, `import { label } from "@ws/ui/widget"; export const out: string = label;`);

        await using api = new API({ cwd: directory, runExternalCode: true });
        const compilerOptions = { noLib: true, module: 200, moduleResolution: 100 };
        const contentMappers = {
            directory,
            entries: [{ package: "comp-mapper", extensions: [".comp"] }],
        };

        const staticResolver = await api.createModuleResolver(compilerOptions, {
            moduleResolutions: {
                fallback: "resolve",
                entries: [{ moduleName: "@ws/ui/widget", result: { resolvedFileName: widgetFile } }],
            },
        });
        const staticSnapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: [mainFile],
                compilerOptions,
                options: { moduleResolver: staticResolver, contentMappers },
            }],
        });
        const staticProgram = staticSnapshot.operation.createdPrograms[0];
        assert.deepEqual([...await staticProgram.getSourceFileNames()].sort(), [mainFile, widgetFile].sort());
        assert.equal((await staticProgram.getSemanticDiagnostics()).length, 0);

        const callbackResolver = await api.createModuleResolver(compilerOptions, {
            resolveModuleName: (moduleName: string) => (
                moduleName === "@ws/ui/widget" ? { resolvedFileName: widgetFile } : undefined
            ),
        });
        const callbackSnapshot = await api.createSnapshot({
            createPrograms: [{
                rootFiles: [mainFile],
                compilerOptions,
                options: { moduleResolver: callbackResolver, contentMappers },
            }],
        });
        const callbackProgram = callbackSnapshot.operation.createdPrograms[0];
        assert.deepEqual([...await callbackProgram.getSourceFileNames()].sort(), [mainFile, widgetFile].sort());
        assert.equal((await callbackProgram.getSemanticDiagnostics()).length, 0);
    });

    test("reconfigurePrograms adds and removes contentMappers and parseConfigFile preserves extends", skipWasm, async t => {
        const directory = mkdtempSync(join(tmpdir(), "ts-create-programs-mapper-reconfig-"));
        t.after(() => rmSync(directory, { recursive: true, force: true }));
        writeCompMapperPackage(join(directory, "base"));
        mkdirSync(join(directory, "app", "src"), { recursive: true });
        const baseConfig = toRootedFilePath(join(directory, "base", "tsconfig.base.json"), /*currentDirectory*/ undefined);
        const appConfig = toRootedFilePath(join(directory, "app", "tsconfig.json"), /*currentDirectory*/ undefined);
        const widgetFile = toRootedFilePath(join(directory, "app", "src", "widget.comp"), /*currentDirectory*/ undefined);
        const mainFile = toRootedFilePath(join(directory, "app", "src", "main.ts"), /*currentDirectory*/ undefined);
        writeFileSync(
            baseConfig,
            JSON.stringify({
                compilerOptions: { noLib: true, module: "preserve", moduleResolution: "bundler" },
                // eslint-disable-next-line no-template-curly-in-string
                contentMappers: [{ package: "comp-mapper", extensions: [".comp"], include: ["${configDir}/src/**/*.comp"] }],
            }),
        );
        writeFileSync(
            appConfig,
            JSON.stringify({
                extends: "../base/tsconfig.base.json",
                include: ["src"],
            }),
        );
        writeFileSync(widgetFile, `<script>export const count: number = 7;</script>`);
        writeFileSync(mainFile, `import { count } from "./widget.comp"; export const out: number = count;`);

        await using api = new API({ cwd: directory, runExternalCode: true });
        const parsed = await api.parseConfigFile(appConfig);
        assert.ok(parsed.contentMappers);
        assert.equal(parsed.contentMappers.directory, toRootedFilePath(join(directory, "base"), /*currentDirectory*/ undefined));

        const initial = await api.createSnapshot({
            createPrograms: [{
                rootFiles: [mainFile],
                compilerOptions: parsed.options,
            }],
        });
        const programId = initial.operation.createdPrograms[0].id;
        assert.deepEqual((await initial.operation.createdPrograms[0].getSemanticDiagnostics()).map(d => d.code), [2307]);

        const added = await initial.update({
            reconfigurePrograms: [{
                id: programId,
                rootFiles: [mainFile],
                compilerOptions: parsed.options,
                options: { contentMappers: parsed.contentMappers },
            }],
        });
        const addedDiags = await added.getProgram(programId)!.getSemanticDiagnostics();
        assert.deepEqual(addedDiags.map(d => `${d.code}: ${d.text}`), []);

        const removed = await added.update({
            reconfigurePrograms: [{
                id: programId,
                rootFiles: [mainFile],
                compilerOptions: parsed.options,
            }],
        });
        assert.deepEqual((await removed.getProgram(programId)!.getSemanticDiagnostics()).map(d => d.code), [2307]);
    });
});

function spawnAPIWithFS(
    files: Record<string, string> = { ...defaultFiles },
    onWrite?: (path: string) => void,
): { api: API; fs: ReturnType<typeof createVirtualFileSystem>; } {
    const fs = createVirtualFileSystem(files);
    if (onWrite) {
        const writeFile = fs.writeFile;
        fs.writeFile = (path, content) => {
            onWrite(path);
            writeFile(path, content);
        };
    }
    const api = new API({
        cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
        fs,
    });
    return { api, fs };
}

/** Returns `{ pos, end }` for the nth (0-based, default 0) occurrence of `searchString` in `source`. */
function rangeOf(source: string, searchString: string, occurrence: number = 0): { pos: number; end: number; } {
    let index = -1;
    for (let i = 0; i <= occurrence; i++) {
        index = source.indexOf(searchString, index + 1);
        if (index === -1) {
            throw new Error(`Occurrence ${occurrence} of "${searchString}" not found in source`);
        }
    }
    return { pos: index, end: index + searchString.length };
}

function withoutFormattingContext<T>(value: T): T {
    const formattingKeys = new Set(["startPosition", "endPosition", "sourceLines"]);
    return JSON.parse(JSON.stringify(value, (key, item) => formattingKeys.has(key) ? undefined : item)) as T;
}

function applyTextEdits(source: string, edits: readonly TextEdit[]): string {
    const sorted = [...edits].sort((a, b) => b.pos - a.pos);
    let result = source;
    for (const edit of sorted) {
        result = result.slice(0, edit.pos) + edit.newText + result.slice(edit.end);
    }
    return result;
}
