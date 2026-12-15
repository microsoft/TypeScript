//
// !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
// !!! THIS FILE IS AUTO-GENERATED - DO NOT EDIT !!!
// !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
//
// Source: src/api/async/api.ts
// Regenerate: npm run generate (from packages/typescript)
//
import type {
    APIRequest as ProtocolRequest,
    APIResponse as ProtocolResponse,
} from "../proto.ts";
import {
    all,
    apiRequest,
    type APIRequestGenerator,
    cacheGeneratorMethod,
} from "./generatorSupport.ts";

import { CheckFlags } from "../../../enums/checkFlags.js";
import { CompletionItemKind } from "../../../enums/completionItemKind.js";
import { DiagnosticCategory } from "../../../enums/diagnosticCategory.js";
import { ElementFlags } from "../../../enums/elementFlags.js";
import { EmitFlags } from "../../../enums/emitFlags.js";
import { EmitOnly } from "../../../enums/emitOnly.js";
import { IndexKind } from "../../../enums/indexKind.js";
import { JsxEmit } from "../../../enums/jsxEmit.js";
import { ModuleKind } from "../../../enums/moduleKind.js";
import { ModuleResolutionKind } from "../../../enums/moduleResolutionKind.js";
import { NewLineKind } from "../../../enums/newLineKind.js";
import { NodeBuilderFlags } from "../../../enums/nodeBuilderFlags.js";
import { ObjectFlags } from "../../../enums/objectFlags.js";
import { ScriptKind } from "../../../enums/scriptKind.js";
import { SignatureFlags } from "../../../enums/signatureFlags.js";
import { SignatureKind } from "../../../enums/signatureKind.js";
import { SymbolFlags } from "../../../enums/symbolFlags.js";
import { SymbolFormatFlags } from "../../../enums/symbolFormatFlags.js";
import { SymbolOwnerKind } from "../../../enums/symbolOwnerKind.js";
import { TypeFlags } from "../../../enums/typeFlags.js";
import { TypeFormatFlags } from "../../../enums/typeFormatFlags.js";
import { TypePredicateKind } from "../../../enums/typePredicateKind.js";
import {
    type __String,
    type ArrayLiteralExpression,
    type CallLikeExpression,
    type ConditionalTypeNode,
    type Declaration,
    type EntityName,
    type Expression,
    type FileReference,
    type Identifier,
    type ImportTypeNode,
    type IndexSignatureDeclaration,
    ModifierFlags,
    type NamedTupleMember,
    type Node,
    type ObjectLiteralExpression,
    type ParameterDeclaration,
    type PathKey,
    type PropertyAccessExpression,
    type QualifiedName,
    type RootedDirectoryPath,
    type RootedFilePath,
    type SourceFile,
    type StringLiteralLikeNode,
    symbolName,
    type SyntaxKind,
    type TypeNode,
    type TypeParameterDeclaration,
} from "../../ast/index.ts";
import { assertNever } from "../../internal/utils.ts";
import {
    encodeNode,
    sourceFileResponseToUint8Array,
    uint8ArrayToBase64,
} from "../node/encoder.ts";
import {
    decodeNode,
    getNodeId,
    getNodeRequestHandle,
    parseNodeHandleFromCompiler,
    readSourceFileLease,
    RemoteNode,
    RemoteSourceFile,
    sourceFileDescriptor,
} from "../node/node.ts";
import { Wtf8Decoder } from "../node/wtf8.ts";
import type {
    LSPConnectionOptions,
    SyncAPIOptions as APIOptions,
} from "../options.ts";
import {
    canonicalize,
    CaseSensitivity,
    pathKey,
    toRootedDirectoryPath,
    toRootedPath,
} from "../path.ts";
import { prepareCompilerOptions } from "../prepareCompilerOptions.generated.ts";
import {
    createEmitContext,
    type EmitContext,
    encodePrintNode,
    type PrintNodeOptions,
} from "../printer.ts";
import type {
    BuildResponse,
    CleanBuildResponse,
    CompactSymbolReference,
    CompilerOptions,
    CompletionPreferences,
    ConditionalTypeRootResponse,
    ConfiguredProjectId,
    CreateBuildOrchestratorResponse,
    CreateProgramOptions as ProtocolCreateProgramOptions,
    CreateSnapshotParams as ProtocolCreateSnapshotParams,
    CreateSnapshotProgramParams as ProtocolCreateSnapshotProgramParams,
    CreateSnapshotResponse,
    CreateSourceFileOptions,
    Diagnostic,
    DocumentIdentifier,
    DocumentPosition,
    EmitOutputResponse as ProtocolEmitOutputResponse,
    FileNotifications,
    FormatCodeSettings,
    ImportAdderAction,
    InferredProjectId,
    IntrinsicTypeMethod,
    LanguageServerSnapshotChanges as ProtocolLanguageServerSnapshotChanges,
    ModuleResolutionEntry,
    ModuleResolutionSpec,
    PackageId,
    ParsedCommandLine,
    ProgramStatisticsResponse,
    ProjectId,
    ProjectReference,
    ProjectResponse,
    ProtocolSymbolResponse,
    RawCompilerOptions,
    ReadConfigFileResponse,
    ReconfigureSnapshotProgramParams as ProtocolReconfigureSnapshotProgramParams,
    RelationCacheSizes,
    ResolutionMode,
    ResolvedModule,
    ResolvedTypeReferenceDirective,
    ResolveModuleNameResult,
    ResolveTypeReferenceDirectiveResult,
    SignaturePropertyMethod,
    SignatureResponse,
    SourceFileMetadata,
    StaticModuleResolution,
    SymbolPropertyMethod,
    SymbolReference,
    SymbolResponse,
    SymbolsPropertyMethod,
    SyntheticProjectId,
    TextEdit,
    TypeAcquisition,
    TypePropertyMethod,
    TypeResponse,
    TypesPropertyMethod,
    UserPreferences,
} from "../proto.ts";
import {
    resolveFileName,
    validateSymbolResponse,
} from "../proto.ts";
import {
    type CachedSourceFile,
    SourceFileCache,
} from "../sourceFileCache.ts";
import type {
    RequestTiming,
    TimingAccumulators,
    TimingInfo,
} from "../timing.ts";
import {
    Client,
    type ClientSocketOptions,
    type ClientSpawnOptions,
} from "./client.ts";
import type {
    AssertsIdentifierTypePredicate,
    AssertsThisTypePredicate,
    BigIntLiteralType,
    BooleanLiteralType,
    CompletionEntry,
    CompletionInfo,
    CompletionOptions,
    ConditionalType,
    ConditionalTypeRoot,
    EmitOutput,
    EmitOutputFile,
    EmitResult,
    FormatDiagnosticsHost,
    FreshableType,
    GenericType,
    GetImportEditsForSymbolsOptions,
    IdentifierTypePredicate,
    ImportAdderAction as APIImportAdderAction,
    IndexedAccessType,
    IndexInfo,
    IndexType,
    InterfaceType,
    IntersectionType,
    IntrinsicType,
    JSDocTagInfo,
    LiteralType,
    MappedType,
    NumberLiteralType,
    ObjectType,
    StringLiteralType,
    StringMappingType,
    StructuredType,
    SubstitutionType,
    TemplateLiteralType,
    ThisTypePredicate,
    TupleType,
    TupleTypeReference,
    Type,
    TypeAlias,
    TypeParameter,
    TypePredicate,
    TypePredicateBase,
    TypeReference,
    UnionOrIntersectionType,
    UnionType,
    UniqueESSymbolType,
} from "./types.ts";

export type { RootedDirectoryPath, RootedFilePath, RootedPath } from "../../ast/index.ts";
export { ModuleDetectionKind, NewLineKind, type PluginImport, ScriptTarget } from "../compilerOptions.generated.ts";
export { flattenDiagnosticMessage, formatDiagnostics, formatDiagnosticsWithColorAndContext } from "../diagnosticFormatter.ts";
export { sortAndDeduplicateDiagnostics } from "../diagnosticUtils.ts";
export type { ClientTransportOptions, TransportOptionsBase } from "../options.ts";
export { documentURIToFileName, fileNameToDocumentURI } from "../path.ts";
export type { EmitContext, PrintNodeOptions, SynthesizedComment } from "../printer.ts";
export type { CompletionEntryLabelDetails, ImportSymbolAction } from "./types.ts";
export { CheckFlags, CompletionItemKind, DiagnosticCategory, ElementFlags, EmitFlags, EmitOnly, IndexKind, JsxEmit, ModifierFlags, ModuleKind, ModuleResolutionKind, NodeBuilderFlags, ObjectFlags, ScriptKind, SignatureFlags, SignatureKind, SymbolFlags, SymbolFormatFlags, SymbolOwnerKind, TypeFlags, TypeFormatFlags, TypePredicateKind };
export type {
    APIImportAdderAction as ImportAdderAction,
    APIOptions,
    AssertsIdentifierTypePredicate,
    AssertsThisTypePredicate,
    BigIntLiteralType,
    BooleanLiteralType,
    ClientSocketOptions,
    ClientSpawnOptions,
    CompilerOptions,
    CompletionEntry,
    CompletionInfo,
    CompletionOptions,
    CompletionPreferences,
    ConditionalType,
    ConditionalTypeRoot,
    ConfiguredProjectId,
    CreateSourceFileOptions,
    Diagnostic,
    DocumentIdentifier,
    DocumentPosition,
    EmitOutput,
    EmitOutputFile,
    EmitResult,
    FileNotifications,
    FormatCodeSettings,
    FormatDiagnosticsHost,
    FreshableType,
    GenericType,
    GetImportEditsForSymbolsOptions,
    IdentifierTypePredicate,
    IndexedAccessType,
    IndexInfo,
    IndexType,
    InferredProjectId,
    InterfaceType,
    IntersectionType,
    IntrinsicType,
    JSDocTagInfo,
    LiteralType,
    LSPConnectionOptions,
    MappedType,
    ModuleResolutionEntry,
    ModuleResolutionSpec,
    NumberLiteralType,
    ObjectType,
    PackageId,
    ParsedCommandLine,
    ProgramStatisticsResponse,
    ProjectId,
    ProjectReference,
    RawCompilerOptions,
    ReadConfigFileResponse,
    RelationCacheSizes,
    RequestTiming,
    ResolutionMode,
    ResolvedModule,
    ResolvedTypeReferenceDirective,
    ResolveModuleNameResult,
    ResolveTypeReferenceDirectiveResult,
    SourceFileMetadata,
    StaticModuleResolution,
    StringLiteralType,
    StringMappingType,
    StructuredType,
    SubstitutionType,
    SyntheticProjectId,
    TemplateLiteralType,
    TextEdit,
    ThisTypePredicate,
    TimingAccumulators,
    TimingInfo,
    TupleType,
    TupleTypeReference,
    Type,
    TypeAcquisition,
    TypeAlias,
    TypeParameter,
    TypePredicate,
    TypePredicateBase,
    TypeReference,
    UnionOrIntersectionType,
    UnionType,
    UniqueESSymbolType,
    UserPreferences,
};

export interface ModuleResolverOptions {
    moduleResolutions?: ModuleResolutionSpec | undefined;
    resolveModuleName?: ResolveModuleNameCallback | undefined;
}

export interface ResolveModuleNameCallbackOptions {
    snapshot: Snapshot | InProgressSnapshot | undefined;
}

declare const inProgressSnapshotBrand: unique symbol;
export type InProgressSnapshot = number & { readonly [inProgressSnapshotBrand]: never; };

export type ResolveModuleNameCallback = (moduleName: string, containingDirectory: string, resolutionMode: ResolutionMode | undefined, options: ResolveModuleNameCallbackOptions) => StaticModuleResolution | undefined;

export type CreateProgramOptions = Omit<ProtocolCreateProgramOptions, "moduleResolver" | "projectReferences"> & {
    moduleResolver?: ModuleResolver | undefined;
    projectReferences?: readonly (Omit<ProjectReference, "path"> & { path: string; })[] | undefined;
};
export type CreateSnapshotProgramParams = Omit<ProtocolCreateSnapshotProgramParams, "options"> & { options?: CreateProgramOptions | undefined; };
export type ReconfigureSnapshotProgramParams = Omit<ProtocolReconfigureSnapshotProgramParams, "options"> & { options?: CreateProgramOptions | undefined; };
export type CreateSnapshotParams = Omit<ProtocolCreateSnapshotParams, "createPrograms" | "reconfigurePrograms"> & {
    createPrograms?: readonly CreateSnapshotProgramParams[] | undefined;
    reconfigurePrograms?: readonly ReconfigureSnapshotProgramParams[] | undefined;
};
export type LanguageServerSnapshotChanges = Omit<ProtocolLanguageServerSnapshotChanges, "createPrograms" | "reconfigurePrograms"> & {
    createPrograms?: readonly CreateSnapshotProgramParams[] | undefined;
    reconfigurePrograms?: readonly ReconfigureSnapshotProgramParams[] | undefined;
};

let nextModuleResolutionCallbackId = 0;
function registerModuleResolutionCallback(client: Client, callback: ResolveModuleNameCallback, getSnapshot: (id: number) => Snapshot | undefined): { name: string; dispose: () => void; } {
    const name = `resolveModuleName/${++nextModuleResolutionCallbackId}`;
    const dispose = client.registerCallback(name, params => {
        const { moduleName, containingDirectory, resolutionMode, snapshot: snapshotId, inProgressSnapshot } = params as {
            moduleName: string;
            containingDirectory: string;
            resolutionMode?: ResolutionMode;
            snapshot?: number;
            inProgressSnapshot?: number;
        };
        let snapshot: Snapshot | InProgressSnapshot | undefined = snapshotId === undefined ? undefined : getSnapshot(snapshotId);
        if (snapshotId !== undefined && snapshot === undefined) {
            throw new Error(`Snapshot ${snapshotId} is inactive`);
        }
        if (inProgressSnapshot !== undefined) {
            snapshot = -inProgressSnapshot as InProgressSnapshot;
        }
        return callback(
            moduleName,
            containingDirectory,
            resolutionMode,
            { snapshot },
        );
    });
    return { name, dispose };
}

export interface TranspileOptions {
    compilerOptions?: RawCompilerOptions | undefined;
    fileName?: string | undefined;
    reportDiagnostics?: boolean | undefined;
}

export interface TranspileOutput {
    outputText: string;
    diagnostics?: readonly Diagnostic[] | undefined;
    sourceMapText?: string | undefined;
}

export { all, type AllAPIRequest, type AllAPIRequestGenerator, type AnyAPIRequestGenerator, type APIRequestGenerator, type APIRequestGeneratorYield, defer, type DeferredAPIRequest, type DeferredAPIRequestGenerator, type ExecutedGeneratorsResults, type GeneratorReturn } from "./generatorSupport.ts";
import {
    type AnyAPIRequestGenerator,
    type ExecutedGeneratorsResults,
    executeRequestGenerators,
} from "./generatorSupport.ts";

export class API<FromLSP extends boolean = false> implements FormatDiagnosticsHost {
    /** @internal */
    readonly client: Client;
    /** @internal */
    readonly sourceFileCache: SourceFileCache<Symbol>;
    private toPath: ((fileName: string, basePath?: string) => PathKey) | undefined;
    private readonly decoder = new Wtf8Decoder();
    private currentDirectory: RootedDirectoryPath | undefined;
    private caseSensitivity: CaseSensitivity | undefined;
    private initialized: boolean = false;
    private initializing: void | undefined;
    private activeSnapshots: Map<number, Snapshot> = new Map();
    private activeBuildOrchestrators: Set<BuildOrchestrator> = new Set();
    private activeSourceFileLeases: Map<number, RetainedSourceFile> = new Map();
    readonly printer: Printer;
    readonly debug: DebugHandlers;

    constructor(options: APIOptions | LSPConnectionOptions = {}) {
        this.client = new Client(options);
        this.sourceFileCache = new SourceFileCache<Symbol>();
        this.printer = Printer.create(this.client);
        this.debug = DebugHandlers.create(this.client, this.ensureInitialized);
    }

    /**
     * Looks up a remote node's binder symbol. Throws for synthesized or configuration ASTs.
     */
    get getSymbol(): {
        (node: Declaration): Symbol;
        (node: Node): Symbol | undefined;
        gen(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
        gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getSymbol(node: Declaration): Symbol;
        function getSymbol(node: Node): Symbol | undefined;
        function getSymbol(node: Node): Symbol | undefined {
            const file = getRemoteSourceFile(node);
            if (!file) throw new Error(`Source file not found for declaration`);
            const record = file.symbolCache as CachedSourceFile<Symbol> | undefined;
            if (!record) throw new Error(`Cached source file not found for declaration`);
            const index = parseNodeHandleFromCompiler(getNodeId(node)).index;
            if (record.symbolsByDeclarationNodeIndex.has(index)) return record.symbolsByDeclarationNodeIndex.get(index);
            return owner.fetchDeclarationSymbol(record, index);
        }
        function gen(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
        function gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        function* gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
            const file = getRemoteSourceFile(node);
            if (!file) throw new Error(`Source file not found for declaration`);
            const record = file.symbolCache as CachedSourceFile<Symbol> | undefined;
            if (!record) throw new Error(`Cached source file not found for declaration`);
            const index = parseNodeHandleFromCompiler(getNodeId(node)).index;
            if (record.symbolsByDeclarationNodeIndex.has(index)) return record.symbolsByDeclarationNodeIndex.get(index);
            return yield* owner.fetchDeclarationSymbol.gen(record, index);
        }
        return cacheGeneratorMethod(owner, "getSymbol", getSymbol, gen);
    }

    private get fetchDeclarationSymbol(): {
        (record: CachedSourceFile<Symbol>, index: number): Symbol | undefined;
        gen(record: CachedSourceFile<Symbol>, index: number): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchDeclarationSymbol",
            function (record: CachedSourceFile<Symbol>, index: number): Symbol | undefined {
                const data = owner.client.apiRequest("getSymbolOfDeclaration", {
                    file: record.descriptor,
                    index,
                });
                if (!data) {
                    record.symbolsByDeclarationNodeIndex.set(index, undefined);
                    return undefined;
                }
                validateSymbolResponse(data);
                const reference = data.reference;
                if (reference.kind !== SymbolOwnerKind.File) {
                    throw new Error(`Symbol ${reference.id} is not file-owned`);
                }
                const fileOwner: SourceFileOwner = { record, api: owner };
                const symbol = owner.sourceFileCache.getOrCreateSymbol(
                    record,
                    reference.file,
                    reference.id,
                    () => Symbol.create(data, { kind: SymbolOwnerKind.File, owner: fileOwner }),
                );
                record.symbolsByDeclarationNodeIndex.set(index, symbol);
                return symbol;
            },
            function* (record: CachedSourceFile<Symbol>, index: number): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSymbolOfDeclaration", {
                    file: record.descriptor,
                    index,
                });
                if (!data) {
                    record.symbolsByDeclarationNodeIndex.set(index, undefined);
                    return undefined;
                }
                validateSymbolResponse(data);
                const reference = data.reference;
                if (reference.kind !== SymbolOwnerKind.File) {
                    throw new Error(`Symbol ${reference.id} is not file-owned`);
                }
                const fileOwner: SourceFileOwner = { record, api: owner };
                const symbol = owner.sourceFileCache.getOrCreateSymbol(
                    record,
                    reference.file,
                    reference.id,
                    () => Symbol.create(data, { kind: SymbolOwnerKind.File, owner: fileOwner }),
                );
                record.symbolsByDeclarationNodeIndex.set(index, symbol);
                return symbol;
            },
        );
    }

    /**
     * Create an API instance from an existing LSP connection's API session.
     * Use this when connecting to an API pipe provided by an LSP server via custom/initializeAPISession.
     */
    static get fromLSPConnection(): {
        (options: LSPConnectionOptions): API<true>;
        gen(options: LSPConnectionOptions): Generator<ProtocolRequest, API<true>, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fromLSPConnection",
            function (options: LSPConnectionOptions): API<true> {
                const api = new API<true>(options);
                api.ensureInitialized();
                return api;
            },
            function* (options: LSPConnectionOptions): Generator<ProtocolRequest, API<true>, ProtocolResponse["result"]> {
                const api = new API<true>(options);
                yield* api.ensureInitialized.gen();
                return api;
            },
        );
    }

    batch<T extends readonly AnyAPIRequestGenerator[]>(...requestGenerators: T): ExecutedGeneratorsResults<T> {
        return executeRequestGenerators(requestGenerators, requests => this.client.batchRequests(requests).responses);
    }

    private get ensureInitialized(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "ensureInitialized",
            function (): void {
                if (owner.initialized) return;
                return owner.initializing ??= owner.initializeWorker();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                if (owner.initialized) return;
                return owner.initializing ??= yield* owner.initializeWorker.gen();
            },
        );
    }

    private get initializeWorker(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "initializeWorker",
            function (): void {
                try {
                    // eslint-disable-next-line no-restricted-syntax -- The initialize request requires null parameters.
                    const response = owner.client.apiRequest("initialize", /*params*/ null);
                    owner.currentDirectory = response.currentDirectory;
                    owner.caseSensitivity = response.caseSensitivity;
                    owner.toPath = (fileName: string, basePath = response.currentDirectory) => pathKey(toRootedPath(fileName, toRootedDirectoryPath(basePath, response.currentDirectory)), response.caseSensitivity);
                    owner.initialized = true;
                }
                catch (error) {
                    owner.initializing = undefined;
                    throw error;
                }
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                try {
                    // eslint-disable-next-line no-restricted-syntax -- The initialize request requires null parameters.
                    const response = yield* apiRequest("initialize", null);
                    owner.currentDirectory = response.currentDirectory;
                    owner.caseSensitivity = response.caseSensitivity;
                    owner.toPath = (fileName: string, basePath = response.currentDirectory) => pathKey(toRootedPath(fileName, toRootedDirectoryPath(basePath, response.currentDirectory)), response.caseSensitivity);
                    owner.initialized = true;
                }
                catch (error) {
                    owner.initializing = undefined;
                    throw error;
                }
            },
        );
    }

    getCurrentDirectory(): RootedDirectoryPath {
        if (this.currentDirectory === undefined) {
            throw new Error("API has not been initialized");
        }
        return this.currentDirectory;
    }

    getCanonicalFileName(fileName: string): string {
        return canonicalize(fileName, this.getCaseSensitivity());
    }

    private getCaseSensitivity(): CaseSensitivity {
        if (this.caseSensitivity === undefined) {
            throw new Error("API has not been initialized");
        }
        return this.caseSensitivity;
    }

    getNewLine(): string {
        return "\n";
    }

    /** @internal */
    get createBuildOrchestrator(): {
        (rootNames: readonly string[], buildOrchestratorOptions: BuildOrchestratorOptions): BuildOrchestrator;
        gen(rootNames: readonly string[], buildOrchestratorOptions: BuildOrchestratorOptions): Generator<ProtocolRequest, BuildOrchestrator, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "createBuildOrchestrator",
            function (rootNames: readonly string[], buildOrchestratorOptions: BuildOrchestratorOptions): BuildOrchestrator {
                owner.ensureInitialized();
                const orchestratorResponse = owner.client.apiRequest("createBuildOrchestrator", {
                    ...buildOrchestratorOptions,
                    ...buildOrchestratorOptions.overrideCompilerOptions,
                    cwd: buildOrchestratorOptions.cwd === undefined
                        ? undefined
                        : toRootedDirectoryPath(buildOrchestratorOptions.cwd, owner.getCurrentDirectory()),
                    rootNames,
                });

                const orchestrator = BuildOrchestrator.create(owner.client, orchestratorResponse, () => {
                    owner.activeBuildOrchestrators.delete(orchestrator);
                });
                owner.activeBuildOrchestrators.add(orchestrator);
                return orchestrator;
            },
            function* (rootNames: readonly string[], buildOrchestratorOptions: BuildOrchestratorOptions): Generator<ProtocolRequest, BuildOrchestrator, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                const orchestratorResponse = yield* apiRequest("createBuildOrchestrator", {
                    ...buildOrchestratorOptions,
                    ...buildOrchestratorOptions.overrideCompilerOptions,
                    cwd: buildOrchestratorOptions.cwd === undefined
                        ? undefined
                        : toRootedDirectoryPath(buildOrchestratorOptions.cwd, owner.getCurrentDirectory()),
                    rootNames,
                });

                const orchestrator = BuildOrchestrator.create(owner.client, orchestratorResponse, () => {
                    owner.activeBuildOrchestrators.delete(orchestrator);
                });
                owner.activeBuildOrchestrators.add(orchestrator);
                return orchestrator;
            },
        );
    }

    /** Gets the compiler's default formatting settings, independent of snapshot preferences. */
    get getDefaultFormatCodeSettings(): {
        (): FormatCodeSettings;
        gen(): Generator<ProtocolRequest, FormatCodeSettings, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDefaultFormatCodeSettings",
            function (): FormatCodeSettings {
                owner.ensureInitialized();
                // eslint-disable-next-line no-restricted-syntax -- The getDefaultFormatCodeSettings request requires null parameters.
                return owner.client.apiRequest("getDefaultFormatCodeSettings", /*params*/ null);
            },
            function* (): Generator<ProtocolRequest, FormatCodeSettings, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                // eslint-disable-next-line no-restricted-syntax -- The getDefaultFormatCodeSettings request requires null parameters.
                return yield* apiRequest("getDefaultFormatCodeSettings", null);
            },
        );
    }

    /** Returns configured type roots or ancestor node_modules/@types candidates, without checking directory existence. */
    get getEffectiveTypeRoots(): {
        (compilerOptions: RawCompilerOptions): readonly RootedDirectoryPath[];
        gen(compilerOptions: RawCompilerOptions): Generator<ProtocolRequest, readonly RootedDirectoryPath[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getEffectiveTypeRoots",
            function (compilerOptions: RawCompilerOptions): readonly RootedDirectoryPath[] {
                owner.ensureInitialized();
                return owner.client.apiRequest("getEffectiveTypeRoots", {
                    compilerOptions: prepareCompilerOptions(compilerOptions, owner.getCurrentDirectory()),
                });
            },
            function* (compilerOptions: RawCompilerOptions): Generator<ProtocolRequest, readonly RootedDirectoryPath[], ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("getEffectiveTypeRoots", {
                    compilerOptions: prepareCompilerOptions(compilerOptions, owner.getCurrentDirectory()),
                });
            },
        );
    }

    /** Returns the native build-info output path, or undefined when the options do not produce one. */
    get getTsBuildInfoEmitOutputFilePath(): {
        (compilerOptions: RawCompilerOptions): RootedFilePath | undefined;
        gen(compilerOptions: RawCompilerOptions): Generator<ProtocolRequest, RootedFilePath | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTsBuildInfoEmitOutputFilePath",
            function (compilerOptions: RawCompilerOptions): RootedFilePath | undefined {
                owner.ensureInitialized();
                return (owner.client.apiRequest("getTsBuildInfoEmitOutputFilePath", {
                    compilerOptions: prepareCompilerOptions(compilerOptions, owner.getCurrentDirectory()),
                })) ?? undefined;
            },
            function* (compilerOptions: RawCompilerOptions): Generator<ProtocolRequest, RootedFilePath | undefined, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return (yield* apiRequest("getTsBuildInfoEmitOutputFilePath", {
                    compilerOptions: prepareCompilerOptions(compilerOptions, owner.getCurrentDirectory()),
                })) ?? undefined;
            },
        );
    }

    get parseConfigFile(): {
        (file: DocumentIdentifier): ParsedCommandLine;
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, ParsedCommandLine, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "parseConfigFile",
            function (file: DocumentIdentifier): ParsedCommandLine {
                owner.ensureInitialized();
                return owner.client.apiRequest("parseConfigFile", { file });
            },
            function* (file: DocumentIdentifier): Generator<ProtocolRequest, ParsedCommandLine, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("parseConfigFile", { file });
            },
        );
    }

    get parseCommandLine(): {
        (commandLine: readonly string[]): ParsedCommandLine;
        gen(commandLine: readonly string[]): Generator<ProtocolRequest, ParsedCommandLine, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "parseCommandLine",
            function (commandLine: readonly string[]): ParsedCommandLine {
                owner.ensureInitialized();
                return owner.client.apiRequest("parseCommandLine", { commandLine });
            },
            function* (commandLine: readonly string[]): Generator<ProtocolRequest, ParsedCommandLine, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("parseCommandLine", { commandLine });
            },
        );
    }

    get readConfigFile(): {
        (file: DocumentIdentifier): ReadConfigFileResponse;
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, ReadConfigFileResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "readConfigFile",
            function (file: DocumentIdentifier): ReadConfigFileResponse {
                owner.ensureInitialized();
                return owner.client.apiRequest("readConfigFile", { file });
            },
            function* (file: DocumentIdentifier): Generator<ProtocolRequest, ReadConfigFileResponse, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("readConfigFile", { file });
            },
        );
    }

    get parseConfigFileTextToJson(): {
        (fileName: string, jsonText: string): ReadConfigFileResponse;
        gen(fileName: string, jsonText: string): Generator<ProtocolRequest, ReadConfigFileResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "parseConfigFileTextToJson",
            function (fileName: string, jsonText: string): ReadConfigFileResponse {
                owner.ensureInitialized();
                return owner.client.apiRequest("parseConfigFileTextToJson", { fileName, jsonText });
            },
            function* (fileName: string, jsonText: string): Generator<ProtocolRequest, ReadConfigFileResponse, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("parseConfigFileTextToJson", { fileName, jsonText });
            },
        );
    }

    get parseJsonConfigFileContent(): {
        (
            json: any,
            options:
                | { configDirectory: string; configFileName?: never; }
                | { configFileName: DocumentIdentifier; configDirectory?: never; },
        ): ParsedCommandLine;
        gen(
            json: any,
            options:
                | { configDirectory: string; configFileName?: never; }
                | { configFileName: DocumentIdentifier; configDirectory?: never; },
        ): Generator<ProtocolRequest, ParsedCommandLine, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "parseJsonConfigFileContent",
            function (
                json: any,
                options:
                    | { configDirectory: string; configFileName?: never; }
                    | { configFileName: DocumentIdentifier; configDirectory?: never; },
            ): ParsedCommandLine {
                owner.ensureInitialized();
                return owner.client.apiRequest("parseJsonConfigFileContent", { json, ...options });
            },
            function* (
                json: any,
                options:
                    | { configDirectory: string; configFileName?: never; }
                    | { configFileName: DocumentIdentifier; configDirectory?: never; },
            ): Generator<ProtocolRequest, ParsedCommandLine, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("parseJsonConfigFileContent", { json, ...options });
            },
        );
    }

    /**
     * Create and retain a source file independently of a program.
     * Dispose the returned lease when the source file no longer needs to remain available remotely.
     */
    get createSourceFile(): {
        (fileName: string, sourceText: string, options?: CreateSourceFileOptions): RetainedSourceFile;
        gen(fileName: string, sourceText: string, options?: CreateSourceFileOptions): Generator<ProtocolRequest, RetainedSourceFile, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "createSourceFile",
            function (fileName: string, sourceText: string, options: CreateSourceFileOptions = {}): RetainedSourceFile {
                owner.ensureInitialized();
                const data = owner.client.apiRequestBinary("createSourceFile", { fileName, sourceText, options });
                if (!data) {
                    throw new Error("createSourceFile returned no source file");
                }
                return owner.retainSourceFileResponse(data);
            },
            function* (fileName: string, sourceText: string, options: CreateSourceFileOptions = {}): Generator<ProtocolRequest, RetainedSourceFile, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                const data = sourceFileResponseToUint8Array(yield* apiRequest("createSourceFile", { fileName, sourceText, options }));
                if (!data) {
                    throw new Error("createSourceFile returned no source file");
                }
                return owner.retainSourceFileResponse(data);
            },
        );
    }

    /**
     * Read, create, and retain a source file independently of a program.
     * Dispose the returned lease when the source file no longer needs to remain available remotely.
     */
    get createSourceFileFromFile(): {
        (file: DocumentIdentifier, options?: CreateSourceFileOptions): RetainedSourceFile;
        gen(file: DocumentIdentifier, options?: CreateSourceFileOptions): Generator<ProtocolRequest, RetainedSourceFile, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "createSourceFileFromFile",
            function (file: DocumentIdentifier, options: CreateSourceFileOptions = {}): RetainedSourceFile {
                owner.ensureInitialized();
                const data = owner.client.apiRequestBinary("createSourceFileFromFile", { fileName: resolveFileName(file), options });
                if (!data) {
                    throw new Error("createSourceFileFromFile returned no source file");
                }
                return owner.retainSourceFileResponse(data);
            },
            function* (file: DocumentIdentifier, options: CreateSourceFileOptions = {}): Generator<ProtocolRequest, RetainedSourceFile, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                const data = sourceFileResponseToUint8Array(yield* apiRequest("createSourceFileFromFile", { fileName: resolveFileName(file), options }));
                if (!data) {
                    throw new Error("createSourceFileFromFile returned no source file");
                }
                return owner.retainSourceFileResponse(data);
            },
        );
    }

    /**
     * Retain an ordinary remote source file independently of the snapshot or lease that produced it.
     */
    get retainSourceFile(): {
        (sourceFile: SourceFile): RetainedSourceFile;
        gen(sourceFile: SourceFile): Generator<ProtocolRequest, RetainedSourceFile, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "retainSourceFile",
            function (sourceFile: SourceFile): RetainedSourceFile {
                owner.ensureInitialized();
                if (!(sourceFile instanceof RemoteSourceFile)) {
                    throw new TypeError("Only remote source files can be retained");
                }
                const cached = owner.sourceFileCache.get(sourceFile);
                if (cached && cached !== sourceFile) {
                    throw new Error("Source file is no longer the canonical cached instance");
                }
                const result = owner.client.apiRequest("retainSourceFile", { file: sourceFileDescriptor(sourceFile) });
                return owner.addSourceFileLease(sourceFile, result.lease);
            },
            function* (sourceFile: SourceFile): Generator<ProtocolRequest, RetainedSourceFile, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                if (!(sourceFile instanceof RemoteSourceFile)) {
                    throw new TypeError("Only remote source files can be retained");
                }
                const cached = owner.sourceFileCache.get(sourceFile);
                if (cached && cached !== sourceFile) {
                    throw new Error("Source file is no longer the canonical cached instance");
                }
                const result = yield* apiRequest("retainSourceFile", { file: sourceFileDescriptor(sourceFile) });
                return owner.addSourceFileLease(sourceFile, result.lease);
            },
        );
    }

    private retainSourceFileResponse(data: Uint8Array): RetainedSourceFile {
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const lease = readSourceFileLease(view);
        try {
            const decoded = new RemoteSourceFile(data, this.decoder, this.client.getTimingCollector(), this);
            return this.addSourceFileLease(decoded, lease);
        }
        catch (error) {
            try {
                this.client.apiRequest("releaseSourceFile", { lease });
            }
            catch {}
            throw error;
        }
    }

    private addSourceFileLease(sourceFile: RemoteSourceFile, lease: number): RetainedSourceFile {
        const cached = this.sourceFileCache.setForLease(sourceFile, lease);
        const retained = RetainedSourceFile.create(cached as unknown as SourceFile, lease, () => {
            this.activeSourceFileLeases.delete(lease);
            this.sourceFileCache.releaseLease(lease);
        });
        this.activeSourceFileLeases.set(lease, retained);
        return retained;
    }

    get transpileModule(): {
        (input: string, options?: TranspileOptions): TranspileOutput;
        gen(input: string, options?: TranspileOptions): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "transpileModule",
            function (input: string, options: TranspileOptions = {}): TranspileOutput {
                owner.ensureInitialized();
                return owner.client.apiRequest("transpileModule", { input, options });
            },
            function* (input: string, options: TranspileOptions = {}): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("transpileModule", { input, options });
            },
        );
    }

    get transpileModuleFromFile(): {
        (file: DocumentIdentifier, options?: TranspileOptions): TranspileOutput;
        gen(file: DocumentIdentifier, options?: TranspileOptions): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "transpileModuleFromFile",
            function (file: DocumentIdentifier, options: TranspileOptions = {}): TranspileOutput {
                owner.ensureInitialized();
                return owner.client.apiRequest("transpileModuleFromFile", { fileName: resolveFileName(file), options });
            },
            function* (file: DocumentIdentifier, options: TranspileOptions = {}): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("transpileModuleFromFile", { fileName: resolveFileName(file), options });
            },
        );
    }

    get transpileDeclaration(): {
        (input: string, options?: TranspileOptions): TranspileOutput;
        gen(input: string, options?: TranspileOptions): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "transpileDeclaration",
            function (input: string, options: TranspileOptions = {}): TranspileOutput {
                owner.ensureInitialized();
                return owner.client.apiRequest("transpileDeclaration", { input, options });
            },
            function* (input: string, options: TranspileOptions = {}): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("transpileDeclaration", { input, options });
            },
        );
    }

    get transpileDeclarationFromFile(): {
        (file: DocumentIdentifier, options?: TranspileOptions): TranspileOutput;
        gen(file: DocumentIdentifier, options?: TranspileOptions): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "transpileDeclarationFromFile",
            function (file: DocumentIdentifier, options: TranspileOptions = {}): TranspileOutput {
                owner.ensureInitialized();
                return owner.client.apiRequest("transpileDeclarationFromFile", { fileName: resolveFileName(file), options });
            },
            function* (file: DocumentIdentifier, options: TranspileOptions = {}): Generator<ProtocolRequest, TranspileOutput, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                return yield* apiRequest("transpileDeclarationFromFile", { fileName: resolveFileName(file), options });
            },
        );
    }

    get createSnapshot(): {
        <const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): SnapshotForOperationResults<CreatePrograms, OpenFiles>;
        (): Snapshot;
        gen<const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): Generator<ProtocolRequest, SnapshotForOperationResults<CreatePrograms, OpenFiles>, ProtocolResponse["result"]>;
        gen(): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
    } {
        const owner = this;
        function createSnapshot<const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): SnapshotForOperationResults<CreatePrograms, OpenFiles>;
        function createSnapshot(): Snapshot;
        function createSnapshot(params?: CreateSnapshotParams): Snapshot {
            owner.ensureInitialized();

            const requestParams = owner.prepareCreateSnapshotParams(params);
            const data = owner.client.apiRequest("createSnapshot", requestParams);

            const snapshot = Snapshot.create(
                data,
                owner.toPath!,
                owner,
                () => {
                    owner.activeSnapshots.delete(snapshot.id);
                    owner.sourceFileCache.releaseSnapshot(snapshot.id);
                },
                owner.createSnapshotUpdater(() => snapshot),
                /*baseSnapshot*/ undefined,
            );
            owner.activeSnapshots.set(snapshot.id, snapshot);

            return snapshot;
        }
        function gen<const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): Generator<ProtocolRequest, SnapshotForOperationResults<CreatePrograms, OpenFiles>, ProtocolResponse["result"]>;
        function gen(): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
        function* gen(params?: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]> {
            yield* owner.ensureInitialized.gen();

            const requestParams = owner.prepareCreateSnapshotParams(params);
            const data = yield* apiRequest("createSnapshot", requestParams);

            const snapshot = Snapshot.create(
                data,
                owner.toPath!,
                owner,
                () => {
                    owner.activeSnapshots.delete(snapshot.id);
                    owner.sourceFileCache.releaseSnapshot(snapshot.id);
                },
                owner.createSnapshotUpdater(() => snapshot),
                /*baseSnapshot*/ undefined,
            );
            owner.activeSnapshots.set(snapshot.id, snapshot);

            return snapshot;
        }
        return cacheGeneratorMethod(owner, "createSnapshot", createSnapshot, gen);
    }

    private get updateSnapshot(): {
        (baseSnapshot: Snapshot, params: CreateSnapshotParams): Snapshot;
        gen(baseSnapshot: Snapshot, params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "updateSnapshot",
            function (baseSnapshot: Snapshot, params: CreateSnapshotParams): Snapshot {
                owner.ensureInitialized();
                if (owner.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed()) {
                    throw new Error("Cannot update an inactive snapshot");
                }

                const data = owner.client.apiRequest("updateSnapshot", {
                    snapshot: baseSnapshot.id,
                    changes: owner.prepareCreateSnapshotParams(params),
                });
                if (data.snapshot === baseSnapshot.id) {
                    owner.client.apiRequest("release", { snapshot: data.snapshot });
                    return baseSnapshot;
                }
                owner.sourceFileCache.retainForSnapshot(data.snapshot, baseSnapshot.id, data.changes);
                const snapshot = Snapshot.create(
                    data,
                    owner.toPath!,
                    owner,
                    () => {
                        owner.activeSnapshots.delete(snapshot.id);
                        owner.sourceFileCache.releaseSnapshot(snapshot.id);
                    },
                    owner.createSnapshotUpdater(() => snapshot),
                    baseSnapshot,
                );
                owner.activeSnapshots.set(snapshot.id, snapshot);
                return snapshot;
            },
            function* (baseSnapshot: Snapshot, params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                if (owner.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed()) {
                    throw new Error("Cannot update an inactive snapshot");
                }

                const data = yield* apiRequest("updateSnapshot", {
                    snapshot: baseSnapshot.id,
                    changes: owner.prepareCreateSnapshotParams(params),
                });
                if (data.snapshot === baseSnapshot.id) {
                    yield* apiRequest("release", { snapshot: data.snapshot });
                    return baseSnapshot;
                }
                owner.sourceFileCache.retainForSnapshot(data.snapshot, baseSnapshot.id, data.changes);
                const snapshot = Snapshot.create(
                    data,
                    owner.toPath!,
                    owner,
                    () => {
                        owner.activeSnapshots.delete(snapshot.id);
                        owner.sourceFileCache.releaseSnapshot(snapshot.id);
                    },
                    owner.createSnapshotUpdater(() => snapshot),
                    baseSnapshot,
                );
                owner.activeSnapshots.set(snapshot.id, snapshot);
                return snapshot;
            },
        );
    }

    private prepareCreateSnapshotParams(params: CreateSnapshotParams | undefined): ProtocolCreateSnapshotParams {
        params ??= {};
        if (params.fileSystem?.kind === "snapshot") {
            const sourceId = params.fileSystem.snapshot;
            const source = sourceId === undefined ? undefined : this.activeSnapshots.get(sourceId);
            if (!source || source.isDisposed()) {
                throw new Error("Cannot use an inactive snapshot filesystem");
            }
        }
        const prepareOptions = (options: CreateProgramOptions | undefined): ProtocolCreateProgramOptions | undefined => {
            if (!options) return undefined;
            const { moduleResolver, projectReferences, ...rest } = options;
            moduleResolver?.ensureNotDisposed();
            return {
                ...rest,
                moduleResolver: moduleResolver?.id,
                projectReferences: projectReferences?.map(reference => ({
                    ...reference,
                    path: toRootedPath(reference.path, this.getCurrentDirectory()),
                })),
            };
        };
        return {
            ...params,
            createPrograms: params.createPrograms?.map(program => ({ ...program, options: prepareOptions(program.options) })),
            reconfigurePrograms: params.reconfigurePrograms?.map(program => ({ ...program, options: prepareOptions(program.options) })),
        };
    }

    private prepareLanguageServerSnapshotChanges(changes: LanguageServerSnapshotChanges | undefined): ProtocolLanguageServerSnapshotChanges | undefined {
        if (!changes) return undefined;
        const prepared = this.prepareCreateSnapshotParams(changes);
        return prepared;
    }

    private createSnapshotUpdater(getSnapshot: () => Snapshot): SnapshotUpdater {
        const update = ((params: CreateSnapshotParams) => this.updateSnapshot(getSnapshot(), params)) as SnapshotUpdater;
        const owner = this;
        update.gen = function* (params: CreateSnapshotParams) {
            return yield* owner.updateSnapshot.gen(getSnapshot(), params);
        };
        return update;
    }

    /**
     * Returns the language server's current canonical snapshot after atomically
     * adopting any supplied API-driven changes. Only available on LSP-connected APIs.
     */
    get getCurrentLanguageServerSnapshot(): {
        <const CreatePrograms extends LanguageServerSnapshotChanges["createPrograms"] = undefined, const OpenFiles extends LanguageServerSnapshotChanges["openFiles"] = undefined>(
            ...args: FromLSP extends true ? [changes: SnapshotOperationParams<LanguageServerSnapshotChanges, CreatePrograms, OpenFiles>, baseSnapshot?: Snapshot]
                : [changes: never, baseSnapshot?: never]
        ): SnapshotForOperationResults<CreatePrograms, OpenFiles>;
        (...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]): Snapshot;
        gen<const CreatePrograms extends LanguageServerSnapshotChanges["createPrograms"] = undefined, const OpenFiles extends LanguageServerSnapshotChanges["openFiles"] = undefined>(
            ...args: FromLSP extends true ? [changes: SnapshotOperationParams<LanguageServerSnapshotChanges, CreatePrograms, OpenFiles>, baseSnapshot?: Snapshot]
                : [changes: never, baseSnapshot?: never]
        ): Generator<ProtocolRequest, SnapshotForOperationResults<CreatePrograms, OpenFiles>, ProtocolResponse["result"]>;
        gen(...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getCurrentLanguageServerSnapshot<const CreatePrograms extends LanguageServerSnapshotChanges["createPrograms"] = undefined, const OpenFiles extends LanguageServerSnapshotChanges["openFiles"] = undefined>(
            ...args: FromLSP extends true ? [changes: SnapshotOperationParams<LanguageServerSnapshotChanges, CreatePrograms, OpenFiles>, baseSnapshot?: Snapshot]
                : [changes: never, baseSnapshot?: never]
        ): SnapshotForOperationResults<CreatePrograms, OpenFiles>;
        function getCurrentLanguageServerSnapshot(...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]): Snapshot;
        function getCurrentLanguageServerSnapshot(...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]): Snapshot {
            owner.ensureInitialized();

            const changes = args[0];
            const baseSnapshot = args[1];
            if (baseSnapshot && (owner.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed())) {
                throw new Error("Cannot use an inactive snapshot as a response base");
            }
            const data = owner.client.apiRequest("getCurrentLanguageServerSnapshot", {
                baseSnapshot: baseSnapshot?.id,
                changes: owner.prepareLanguageServerSnapshotChanges(changes),
            });
            if (baseSnapshot) {
                owner.sourceFileCache.retainForSnapshot(data.snapshot, baseSnapshot.id, data.changes);
            }
            const snapshot = Snapshot.create(
                data,
                owner.toPath!,
                owner,
                () => {
                    owner.activeSnapshots.delete(snapshot.id);
                    owner.sourceFileCache.releaseSnapshot(snapshot.id);
                },
                owner.createSnapshotUpdater(() => snapshot),
                baseSnapshot,
            );
            owner.activeSnapshots.set(snapshot.id, snapshot);
            return snapshot;
        }
        function gen<const CreatePrograms extends LanguageServerSnapshotChanges["createPrograms"] = undefined, const OpenFiles extends LanguageServerSnapshotChanges["openFiles"] = undefined>(
            ...args: FromLSP extends true ? [changes: SnapshotOperationParams<LanguageServerSnapshotChanges, CreatePrograms, OpenFiles>, baseSnapshot?: Snapshot]
                : [changes: never, baseSnapshot?: never]
        ): Generator<ProtocolRequest, SnapshotForOperationResults<CreatePrograms, OpenFiles>, ProtocolResponse["result"]>;
        function gen(...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
        function* gen(...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]> {
            yield* owner.ensureInitialized.gen();

            const changes = args[0];
            const baseSnapshot = args[1];
            if (baseSnapshot && (owner.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed())) {
                throw new Error("Cannot use an inactive snapshot as a response base");
            }
            const data = yield* apiRequest("getCurrentLanguageServerSnapshot", {
                baseSnapshot: baseSnapshot?.id,
                changes: owner.prepareLanguageServerSnapshotChanges(changes),
            });
            if (baseSnapshot) {
                owner.sourceFileCache.retainForSnapshot(data.snapshot, baseSnapshot.id, data.changes);
            }
            const snapshot = Snapshot.create(
                data,
                owner.toPath!,
                owner,
                () => {
                    owner.activeSnapshots.delete(snapshot.id);
                    owner.sourceFileCache.releaseSnapshot(snapshot.id);
                },
                owner.createSnapshotUpdater(() => snapshot),
                baseSnapshot,
            );
            owner.activeSnapshots.set(snapshot.id, snapshot);
            return snapshot;
        }
        return cacheGeneratorMethod(owner, "getCurrentLanguageServerSnapshot", getCurrentLanguageServerSnapshot, gen);
    }

    [globalThis.Symbol.dispose](): void {
        this.close();
    }

    get close(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "close",
            function (): void {
                try {
                    for (const retained of [...owner.activeSourceFileLeases.values()]) {
                        retained.dispose();
                    }
                }
                finally {
                    try {
                        for (const orchestrator of [...owner.activeBuildOrchestrators]) {
                            orchestrator.dispose();
                        }
                        for (const snapshot of [...owner.activeSnapshots.values()]) {
                            snapshot.dispose();
                        }
                        owner.sourceFileCache.clear();
                    }
                    finally {
                        owner.client.close(); // always close the underlying connection
                    }
                }
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                try {
                    for (const retained of [...owner.activeSourceFileLeases.values()]) {
                        yield* retained.dispose.gen();
                    }
                }
                finally {
                    try {
                        for (const orchestrator of [...owner.activeBuildOrchestrators]) {
                            yield* orchestrator.dispose.gen();
                        }
                        for (const snapshot of [...owner.activeSnapshots.values()]) {
                            yield* snapshot.dispose.gen();
                        }
                        owner.sourceFileCache.clear();
                    }
                    finally {
                        owner.client.close(); // always close the underlying connection
                    }
                }
            },
        );
    }

    get createModuleResolver(): {
        (compilerOptions: RawCompilerOptions, options?: ModuleResolverOptions): ModuleResolver;
        gen(compilerOptions: RawCompilerOptions, options?: ModuleResolverOptions): Generator<ProtocolRequest, ModuleResolver, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "createModuleResolver",
            function (compilerOptions: RawCompilerOptions, options?: ModuleResolverOptions): ModuleResolver {
                owner.ensureInitialized();
                const callback = options?.resolveModuleName
                    ? registerModuleResolutionCallback(owner.client, options.resolveModuleName, id => owner.activeSnapshots.get(id))
                    : undefined;
                try {
                    const id = owner.client.apiRequest("createModuleResolver", {
                        compilerOptions: prepareCompilerOptions(compilerOptions, owner.getCurrentDirectory()),
                        moduleResolutions: options?.moduleResolutions,
                        resolveModuleNameCallback: callback?.name,
                    });
                    return ModuleResolver.create(id, owner.client, callback?.dispose);
                }
                catch (error) {
                    callback?.dispose();
                    throw error;
                }
            },
            function* (compilerOptions: RawCompilerOptions, options?: ModuleResolverOptions): Generator<ProtocolRequest, ModuleResolver, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                const callback = options?.resolveModuleName
                    ? registerModuleResolutionCallback(owner.client, options.resolveModuleName, id => owner.activeSnapshots.get(id))
                    : undefined;
                try {
                    const id = yield* apiRequest("createModuleResolver", {
                        compilerOptions: prepareCompilerOptions(compilerOptions, owner.getCurrentDirectory()),
                        moduleResolutions: options?.moduleResolutions,
                        resolveModuleNameCallback: callback?.name,
                    });
                    return ModuleResolver.create(id, owner.client, callback?.dispose);
                }
                catch (error) {
                    callback?.dispose();
                    throw error;
                }
            },
        );
    }

    clearSourceFileCache(): void {
        this.sourceFileCache.clear();
    }

    get runWithTemporaryFileUpdate(): {
        (baseSnapshot: Snapshot, file: DocumentIdentifier, newText: string, cb: (newSnapshot: Snapshot) => void): void;
        gen(baseSnapshot: Snapshot, file: DocumentIdentifier, newText: string, cb: (newSnapshot: Snapshot) => void | Generator<ProtocolRequest, void, ProtocolResponse["result"]>): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "runWithTemporaryFileUpdate",
            function (baseSnapshot: Snapshot, file: DocumentIdentifier, newText: string, cb: (newSnapshot: Snapshot) => void): void {
                owner.ensureInitialized();

                if (owner.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed()) {
                    throw new Error("Cannot run a temporary file update on an inactive snapshot");
                }
                const snapshot = baseSnapshot.update({
                    fileSystem: {
                        kind: "layer",
                        files: { [resolveFileName(file)]: newText },
                    },
                    ensurePrograms: true,
                });

                try {
                    cb(snapshot);
                }
                finally {
                    snapshot.dispose();
                }
            },
            function* (baseSnapshot: Snapshot, file: DocumentIdentifier, newText: string, cb: (newSnapshot: Snapshot) => void | Generator<ProtocolRequest, void, ProtocolResponse["result"]>): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();

                if (owner.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed()) {
                    throw new Error("Cannot run a temporary file update on an inactive snapshot");
                }
                const snapshot = yield* baseSnapshot.update.gen({
                    fileSystem: {
                        kind: "layer",
                        files: { [resolveFileName(file)]: newText },
                    },
                    ensurePrograms: true,
                });

                try {
                    yield* (cb(snapshot) ?? []);
                }
                finally {
                    yield* snapshot.dispose.gen();
                }
            },
        );
    }

    /**
     * Returns a snapshot of collected timing information for requests made
     * through this API instance: client-measured round-trip latency and bytes
     * transferred, folded together with the server's own per-request processing
     * time and an estimated transport overhead (round-trip minus server time).
     *
     * Fetching the snapshot issues a lightweight request to the server to
     * retrieve its timing collection. Collection must be enabled via the
     * `collectTiming` option or `TS_API_TIMING_DIR` environment variable; when
     * it is not, the returned snapshot has `enabled: false` and zeroed totals.
     */
    get getTimingInfo(): {
        (): TimingInfo;
        gen(): Generator<ProtocolRequest, TimingInfo, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTimingInfo",
            function (): TimingInfo {
                return owner.client.getTimingInfo();
            },
            function* (): Generator<ProtocolRequest, TimingInfo, ProtocolResponse["result"]> {
                return owner.client.getTimingInfo();
            },
        );
    }

    /** Clears all accumulated timing totals and recent-request history, on both the client and the server. */
    get resetTimingInfo(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "resetTimingInfo",
            function (): void {
                return owner.client.resetTimingInfo();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                return owner.client.resetTimingInfo();
            },
        );
    }

    /** Creates a program from current filesystem state. */
    get createProgram(): {
        (rootFiles: readonly DocumentIdentifier[], compilerOptions: RawCompilerOptions, createProgramOptions?: CreateProgramOptions): Program;
        gen(rootFiles: readonly DocumentIdentifier[], compilerOptions: RawCompilerOptions, createProgramOptions?: CreateProgramOptions): Generator<ProtocolRequest, Program, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "createProgram",
            function (rootFiles: readonly DocumentIdentifier[], compilerOptions: RawCompilerOptions, createProgramOptions?: CreateProgramOptions): Program {
                owner.ensureInitialized();

                const snapshot = owner.createSnapshot({
                    createPrograms: [{ rootFiles, compilerOptions, options: createProgramOptions }],
                });
                const program = snapshot.operation.createdPrograms[0];
                if (!program) {
                    snapshot.dispose();
                    throw new Error("createProgram did not return a project");
                }
                program.setOwnedSnapshot(snapshot);
                return program;
            },
            function* (rootFiles: readonly DocumentIdentifier[], compilerOptions: RawCompilerOptions, createProgramOptions?: CreateProgramOptions): Generator<ProtocolRequest, Program, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();

                const snapshot = yield* owner.createSnapshot.gen({
                    createPrograms: [{ rootFiles, compilerOptions, options: createProgramOptions }],
                });
                const program = snapshot.operation.createdPrograms[0];
                if (!program) {
                    yield* snapshot.dispose.gen();
                    throw new Error("createProgram did not return a project");
                }
                program.setOwnedSnapshot(snapshot);
                return program;
            },
        );
    }
}

type EnsureInitialized = (() => void) & { gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>; };

/** Returns whether a node is backed by a remote compiler response. */
export function isRemoteNode(node: Node): boolean {
    return node instanceof RemoteNode;
}

function getRemoteSourceFile(node: Node): RemoteSourceFile | undefined {
    if (!isRemoteNode(node)) return undefined;
    const file = node.getSourceFile();
    return file instanceof RemoteSourceFile && file.api ? file : undefined;
}

function getNodeAPI(node: Node): API<boolean> | undefined {
    const api = getRemoteSourceFile(node)?.api;
    if (!api) return undefined;
    if (!(api instanceof API)) throw new Error("Source file does not belong to the sync API");
    return api;
}

/** Looks up a remote node's binder symbol through its API. Throws for non-remote nodes. */
export function getSymbol(node: Declaration): Symbol;
export function getSymbol(node: Node): Symbol | undefined;
export function getSymbol(node: Node): Symbol | undefined {
    const api = getNodeAPI(node);
    if (!api) throw new Error("Source file not found for declaration");
    return api.getSymbol(node);
}

export declare namespace getSymbol {
    function gen(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    function gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
}
function getSymbolGenerator(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
function getSymbolGenerator(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
function* getSymbolGenerator(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
    const api = getNodeAPI(node);
    if (!api) throw new Error("Source file not found for declaration");
    return yield* api.getSymbol.gen(node);
}
getSymbol.gen = getSymbolGenerator;

/** An independently retained source file and its disposable remote-lifetime lease. */
export class RetainedSourceFile {
    readonly sourceFile: SourceFile;
    private readonly lease: number;
    private readonly onDispose: () => void;
    private disposed = false;
    private disposePromise: void | undefined;

    /** @internal */
    static create(sourceFile: SourceFile, lease: number, onDispose: () => void): RetainedSourceFile {
        return new RetainedSourceFile(sourceFile, lease, onDispose);
    }

    private constructor(sourceFile: SourceFile, lease: number, onDispose: () => void) {
        this.sourceFile = sourceFile;
        this.lease = lease;
        this.onDispose = onDispose;
    }

    [globalThis.Symbol.dispose](): void {
        this.dispose();
    }

    get dispose(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "dispose",
            function (): void {
                return owner.disposePromise ??= owner.disposeWorker();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                return owner.disposePromise ??= yield* owner.disposeWorker.gen();
            },
        );
    }

    private get disposeWorker(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "disposeWorker",
            function (): void {
                if (owner.disposed) return;
                const api = getNodeAPI(owner.sourceFile);
                if (!api) throw new Error("Retained source file has no owning API");
                owner.disposed = true;
                try {
                    api.client.apiRequest("releaseSourceFile", { lease: owner.lease });
                }
                finally {
                    owner.onDispose();
                }
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                if (owner.disposed) return;
                const api = getNodeAPI(owner.sourceFile);
                if (!api) throw new Error("Retained source file has no owning API");
                owner.disposed = true;
                try {
                    yield* apiRequest("releaseSourceFile", { lease: owner.lease });
                }
                finally {
                    owner.onDispose();
                }
            },
        );
    }
}

export class DebugHandlers {
    private client: Client;
    private ensureInitialized: EnsureInitialized;

    /** @internal */
    static create(client: Client, ensureInitialized: EnsureInitialized): DebugHandlers {
        return new DebugHandlers(client, ensureInitialized);
    }

    private constructor(client: Client, ensureInitialized: EnsureInitialized) {
        this.client = client;
        this.ensureInitialized = ensureInitialized;
    }

    get startCPUProfile(): {
        (dir: string): void;
        gen(dir: string): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "startCPUProfile",
            function (dir: string): void {
                owner.ensureInitialized();
                owner.client.apiRequest("startCPUProfile", { dir });
            },
            function* (dir: string): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                yield* apiRequest("startCPUProfile", { dir });
            },
        );
    }

    get stopCPUProfile(): {
        (): RootedFilePath;
        gen(): Generator<ProtocolRequest, RootedFilePath, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "stopCPUProfile",
            function (): RootedFilePath {
                owner.ensureInitialized();
                // eslint-disable-next-line no-restricted-syntax -- The stopCPUProfile request requires null parameters.
                const result = owner.client.apiRequest("stopCPUProfile", /*params*/ null);
                return result.file;
            },
            function* (): Generator<ProtocolRequest, RootedFilePath, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                // eslint-disable-next-line no-restricted-syntax -- The stopCPUProfile request requires null parameters.
                const result = yield* apiRequest("stopCPUProfile", null);
                return result.file;
            },
        );
    }

    get saveHeapProfile(): {
        (dir: string): RootedFilePath;
        gen(dir: string): Generator<ProtocolRequest, RootedFilePath, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "saveHeapProfile",
            function (dir: string): RootedFilePath {
                owner.ensureInitialized();
                const result = owner.client.apiRequest("saveHeapProfile", { dir });
                return result.file;
            },
            function* (dir: string): Generator<ProtocolRequest, RootedFilePath, ProtocolResponse["result"]> {
                yield* owner.ensureInitialized.gen();
                const result = yield* apiRequest("saveHeapProfile", { dir });
                return result.file;
            },
        );
    }
}

type SnapshotUpdater = ((params: CreateSnapshotParams) => Snapshot) & { gen(params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>; };

export interface SnapshotOperation {
    readonly createdPrograms?: readonly Program<SyntheticProjectId>[] | undefined;
    readonly openedFiles?: readonly SnapshotOpenedFileOperation[] | undefined;
}

export interface SnapshotOpenedFileOperation {
    readonly project: Project;
}

/** Replaces every element of a tuple while preserving its length and index structure. */
export type MapTupleTo<Tuple extends readonly unknown[], Result> = {
    readonly [Index in keyof Tuple]: Result;
};

/**
 * Keeps `Tuple` as an inference target while contextually typing each element from
 * `Elements`. The mapped intersection supplies nested completions and excess-property
 * checks without widening an inferred tuple to an array.
 */
export type ContextualizeTuple<
    Tuple extends readonly unknown[] | undefined,
    Elements extends readonly unknown[] | undefined,
> =
    & Tuple
    & {
        readonly [Index in keyof Tuple]: NonNullable<Elements>[number];
    };

/** Substitutes the operation arrays with contextually typed, tuple-preserving versions. */
export type SnapshotOperationParams<
    Params extends { createPrograms?: readonly unknown[] | undefined; openFiles?: readonly unknown[] | undefined; },
    CreatePrograms extends Params["createPrograms"],
    OpenFiles extends Params["openFiles"],
> = Omit<Params, "createPrograms" | "openFiles"> & {
    createPrograms?: ContextualizeTuple<CreatePrograms, Params["createPrograms"]> | undefined;
    openFiles?: ContextualizeTuple<OpenFiles, Params["openFiles"]> | undefined;
};

/**
 * Refines a snapshot's operation results to required tuples when the corresponding
 * operation arrays were supplied, preserving their lengths for indexed access.
 */
export type SnapshotForOperationResults<
    CreatePrograms extends readonly unknown[] | undefined,
    OpenFiles extends readonly unknown[] | undefined,
> = Snapshot & {
    readonly operation:
        & SnapshotOperation
        & (CreatePrograms extends readonly unknown[] ? { readonly createdPrograms: MapTupleTo<CreatePrograms, Program<SyntheticProjectId>>; } : unknown)
        & (OpenFiles extends readonly unknown[] ? { readonly openedFiles: MapTupleTo<OpenFiles, SnapshotOpenedFileOperation>; } : unknown);
};

/** Derives the refined snapshot result type from a complete operation parameter type. */
export type SnapshotForOperation<Params extends CreateSnapshotParams> = SnapshotForOperationResults<
    Params extends { createPrograms: infer CreatePrograms extends readonly unknown[]; } ? CreatePrograms : undefined,
    Params extends { openFiles: infer OpenFiles extends readonly unknown[]; } ? OpenFiles : undefined
>;

export class Snapshot {
    readonly id: number;
    readonly operation: SnapshotOperation;
    private projectMap: Map<ProjectId, Project>;
    private toPath: (fileName: string, basePath?: string) => PathKey;
    private readonly api: API<boolean>;
    private disposed: boolean = false;
    private disposePromise: void | undefined;
    private onDispose: () => void;
    private snapshotRegistry: SnapshotObjectRegistry;
    private projectDataMap: Map<ProjectId, ProjectResponse>;
    private updateSnapshot: SnapshotUpdater;

    private get client(): Client {
        return this.api.client;
    }

    /** @internal */
    static create(data: CreateSnapshotResponse, toPath: (fileName: string, basePath?: string) => PathKey, api: API<boolean>, onDispose: () => void, updateSnapshot: SnapshotUpdater, baseSnapshot?: Snapshot): Snapshot {
        return new Snapshot(data, toPath, api, onDispose, updateSnapshot, baseSnapshot);
    }

    private constructor(data: CreateSnapshotResponse, toPath: (fileName: string, basePath?: string) => PathKey, api: API<boolean>, onDispose: () => void, updateSnapshot: SnapshotUpdater, baseSnapshot?: Snapshot) {
        this.id = data.snapshot;
        this.api = api;
        this.toPath = toPath;
        this.onDispose = onDispose;
        this.updateSnapshot = updateSnapshot;
        this.projectMap = new Map();
        const projectDataMap = new Map(baseSnapshot?.projectDataMap);
        for (const projectId of data.changes?.removedProjects ?? []) {
            projectDataMap.delete(projectId);
        }
        for (const projectData of data.projects) {
            projectDataMap.set(projectData.id, projectData);
        }
        this.projectDataMap = new Map([...projectDataMap].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
        this.snapshotRegistry = new SnapshotObjectRegistry(this.id);

        for (const projData of this.projectDataMap.values()) {
            const project = Project.create(projData, this.id, toPath, api, this.snapshotRegistry);
            this.projectMap.set(projData.id, project);
        }

        this.operation = {
            createdPrograms: data.operation.createdPrograms?.map(projectId => this.requireProject(projectId).program),
            openedFiles: data.operation.openedFiles?.map(result => ({ project: this.requireProject(result.project) })),
        };
    }

    getProjects(): readonly Project[] {
        this.ensureNotDisposed();
        return [...this.projectMap.values()];
    }

    getConfiguredProject(configFileName: string): Project<ConfiguredProjectId> | undefined {
        this.ensureNotDisposed();
        const id = this.toPath(configFileName) as ConfiguredProjectId;
        return this.projectMap.get(id) as Project<ConfiguredProjectId> | undefined;
    }

    getProject<Id extends ProjectId>(projectId: Id): Project<Id> | undefined {
        this.ensureNotDisposed();
        return this.projectMap.get(projectId) as Project<Id> | undefined;
    }

    getProgram<Id extends ProjectId>(projectId: Id): Program<Id> | undefined {
        return this.getProject(projectId)?.program;
    }

    /**
     * Creates a snapshot using this snapshot's projects and incremental state.
     * Use `createFileSystemFromSnapshot(source)` from the filesystem API as `fileSystem`
     * to overlay another snapshot's retained request entries without replaying
     * intermediate updates. Changes and program reuse are relative to this snapshot.
     */
    get update(): {
        <const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): SnapshotForOperationResults<CreatePrograms, OpenFiles>;
        (params: CreateSnapshotParams): Snapshot;
        gen<const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): Generator<ProtocolRequest, SnapshotForOperationResults<CreatePrograms, OpenFiles>, ProtocolResponse["result"]>;
        gen(params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
    } {
        const owner = this;
        function update<const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): SnapshotForOperationResults<CreatePrograms, OpenFiles>;
        function update(params: CreateSnapshotParams): Snapshot;
        function update(params: CreateSnapshotParams): Snapshot {
            owner.ensureNotDisposed();
            return owner.updateSnapshot(params);
        }
        function gen<const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined, const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined>(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): Generator<ProtocolRequest, SnapshotForOperationResults<CreatePrograms, OpenFiles>, ProtocolResponse["result"]>;
        function gen(params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>;
        function* gen(params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]> {
            owner.ensureNotDisposed();
            return yield* owner.updateSnapshot.gen(params);
        }
        return cacheGeneratorMethod(owner, "update", update, gen);
    }

    /**
     * Gets the default project for a given file from the configured projects and
     * inferred project already loaded in the snapshot. Synthetic projects are not
     * considered. Files that have been opened with `openFiles` are guaranteed to
     * have a result.
     */
    get getDefaultProjectForFile(): {
        (file: DocumentIdentifier): Project | undefined;
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, Project | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDefaultProjectForFile",
            function (file: DocumentIdentifier): Project | undefined {
                owner.ensureNotDisposed();
                const data = owner.client.apiRequest("getDefaultProjectForFile", {
                    snapshot: owner.id,
                    file,
                });
                if (!data) return undefined;
                return owner.projectMap.get(data.id);
            },
            function* (file: DocumentIdentifier): Generator<ProtocolRequest, Project | undefined, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                const data = yield* apiRequest("getDefaultProjectForFile", {
                    snapshot: owner.id,
                    file,
                });
                if (!data) return undefined;
                return owner.projectMap.get(data.id);
            },
        );
    }

    [globalThis.Symbol.dispose](): void {
        this.dispose();
    }
    get dispose(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "dispose",
            function (): void {
                return owner.disposePromise ??= owner.disposeWorker();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                return owner.disposePromise ??= yield* owner.disposeWorker.gen();
            },
        );
    }

    private get disposeWorker(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "disposeWorker",
            function (): void {
                if (owner.disposed) return;
                owner.disposed = true;
                for (const project of owner.projectMap.values()) {
                    project.dispose();
                }
                owner.projectMap.clear();
                owner.snapshotRegistry.clear();
                try {
                    owner.client.apiRequest("release", { snapshot: owner.id });
                }
                finally {
                    owner.onDispose();
                }
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                if (owner.disposed) return;
                owner.disposed = true;
                for (const project of owner.projectMap.values()) {
                    project.dispose();
                }
                owner.projectMap.clear();
                owner.snapshotRegistry.clear();
                try {
                    yield* apiRequest("release", { snapshot: owner.id });
                }
                finally {
                    owner.onDispose();
                }
            },
        );
    }

    isDisposed(): boolean {
        return this.disposed;
    }

    private ensureNotDisposed(): void {
        if (this.disposed) {
            throw new Error("Snapshot is disposed");
        }
    }

    private requireProject<Id extends ProjectId>(projectId: Id): Project<Id> {
        const project = this.projectMap.get(projectId);
        if (!project) {
            throw new Error(`Snapshot operation returned unknown project '${projectId}'`);
        }
        return project as Project<Id>;
    }
}

export class ModuleResolver {
    readonly id: number;
    private readonly client: Client;
    private readonly disposeCallback: (() => void) | undefined;
    private disposed = false;

    /** @internal */
    static create(id: number, client: Client, disposeCallback: (() => void) | undefined): ModuleResolver {
        return new ModuleResolver(id, client, disposeCallback);
    }

    private constructor(id: number, client: Client, disposeCallback: (() => void) | undefined) {
        this.id = id;
        this.client = client;
        this.disposeCallback = disposeCallback;
    }

    get resolveModuleName(): {
        (moduleName: string, containingDirectory: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): ResolveModuleNameResult;
        gen(moduleName: string, containingDirectory: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): Generator<ProtocolRequest, ResolveModuleNameResult, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "resolveModuleName",
            function (moduleName: string, containingDirectory: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): ResolveModuleNameResult {
                owner.ensureNotDisposed();
                if (options?.snapshot instanceof Snapshot && options.snapshot.isDisposed()) {
                    throw new Error("Snapshot is disposed");
                }
                return owner.client.apiRequest("resolveModuleName", {
                    snapshot: options?.snapshot instanceof Snapshot ? options.snapshot.id : undefined,
                    inProgressSnapshot: typeof options?.snapshot === "number" ? -options.snapshot : undefined,
                    resolver: owner.id,
                    moduleName,
                    containingDirectory,
                    resolutionMode,
                });
            },
            function* (moduleName: string, containingDirectory: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): Generator<ProtocolRequest, ResolveModuleNameResult, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                if (options?.snapshot instanceof Snapshot && options.snapshot.isDisposed()) {
                    throw new Error("Snapshot is disposed");
                }
                return yield* apiRequest("resolveModuleName", {
                    snapshot: options?.snapshot instanceof Snapshot ? options.snapshot.id : undefined,
                    inProgressSnapshot: typeof options?.snapshot === "number" ? -options.snapshot : undefined,
                    resolver: owner.id,
                    moduleName,
                    containingDirectory,
                    resolutionMode,
                });
            },
        );
    }

    /** Resolves a type directive using this resolver's options and the selected snapshot or live filesystem. */
    get resolveTypeReferenceDirective(): {
        (typeReferenceDirectiveName: string, containingFile: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): ResolveTypeReferenceDirectiveResult;
        gen(typeReferenceDirectiveName: string, containingFile: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): Generator<ProtocolRequest, ResolveTypeReferenceDirectiveResult, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "resolveTypeReferenceDirective",
            function (typeReferenceDirectiveName: string, containingFile: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): ResolveTypeReferenceDirectiveResult {
                owner.ensureNotDisposed();
                if (options?.snapshot instanceof Snapshot && options.snapshot.isDisposed()) {
                    throw new Error("Snapshot is disposed");
                }
                return owner.client.apiRequest("resolveTypeReferenceDirective", {
                    snapshot: options?.snapshot instanceof Snapshot ? options.snapshot.id : undefined,
                    inProgressSnapshot: typeof options?.snapshot === "number" ? -options.snapshot : undefined,
                    resolver: owner.id,
                    typeReferenceDirectiveName,
                    containingFile,
                    resolutionMode,
                });
            },
            function* (typeReferenceDirectiveName: string, containingFile: DocumentIdentifier, resolutionMode?: ResolutionMode, options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; }): Generator<ProtocolRequest, ResolveTypeReferenceDirectiveResult, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                if (options?.snapshot instanceof Snapshot && options.snapshot.isDisposed()) {
                    throw new Error("Snapshot is disposed");
                }
                return yield* apiRequest("resolveTypeReferenceDirective", {
                    snapshot: options?.snapshot instanceof Snapshot ? options.snapshot.id : undefined,
                    inProgressSnapshot: typeof options?.snapshot === "number" ? -options.snapshot : undefined,
                    resolver: owner.id,
                    typeReferenceDirectiveName,
                    containingFile,
                    resolutionMode,
                });
            },
        );
    }

    [globalThis.Symbol.dispose](): void {
        return this.dispose();
    }

    get dispose(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "dispose",
            function (): void {
                if (owner.disposed) return;
                owner.client.apiRequest("releaseModuleResolver", { resolver: owner.id });
                owner.disposed = true;
                owner.disposeCallback?.();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                if (owner.disposed) return;
                yield* apiRequest("releaseModuleResolver", { resolver: owner.id });
                owner.disposed = true;
                owner.disposeCallback?.();
            },
        );
    }

    /** @internal */
    ensureNotDisposed(): void {
        if (this.disposed) throw new Error("ModuleResolver is disposed");
    }
}

class SnapshotObjectRegistry {
    private readonly symbols: Map<number, Symbol> = new Map();
    private readonly nodeHandles: Map<string, NodeHandle> = new Map();
    private readonly projectRegistries: Map<number, ProjectObjectRegistry> = new Map();
    private readonly snapshotId: number;
    private disposed = false;

    constructor(snapshotId: number) {
        this.snapshotId = snapshotId;
    }

    addProjectRegistry(registry: ProjectObjectRegistry): void {
        this.projectRegistries.set(registry.project.handle, registry);
    }

    getOrCreateSymbol(data: SymbolResponse): Symbol {
        const reference = data.reference;
        if (reference.kind !== SymbolOwnerKind.Snapshot) throw new Error(`Symbol ${reference.id} is not snapshot-owned`);
        let symbol = this.symbols.get(reference.id);
        if (!symbol) {
            if (reference.snapshot !== this.snapshotId) {
                throw new Error(`Symbol ${reference.id} belongs to snapshot ${reference.snapshot}, not ${this.snapshotId}`);
            }
            const registry = this.projectRegistries.get(reference.project);
            if (!registry) throw new Error(`Symbol ${reference.id} references unknown project '${reference.project}'`);
            symbol = Symbol.create(data, { kind: SymbolOwnerKind.Snapshot, registry });
            this.symbols.set(reference.id, symbol);
        }
        return symbol;
    }

    getSymbol(id: number): Symbol | undefined {
        return this.symbols.get(id);
    }

    getOrCreateNodeHandle<T extends Node>(handle: string, project: Project): NodeHandle<T> {
        let node = this.nodeHandles.get(handle);
        if (!node) {
            node = NodeHandle.create<T>(handle, project);
            if (!this.disposed) this.nodeHandles.set(handle, node);
        }
        return node as NodeHandle<T>;
    }

    clear(): void {
        this.disposed = true;
        this.symbols.clear();
        this.nodeHandles.clear();
    }
}

class ProjectObjectRegistry {
    private snapshotId: number;
    readonly project: Project;
    private snapshotRegistry: SnapshotObjectRegistry;
    private types: Map<number, TypeObject> = new Map();
    private conditionalRoots = new Map<string, ConditionalTypeRoot>();
    private signatures: Map<number, Signature> = new Map();
    private disposed = false;

    private get client(): Client {
        return this.project.api.client;
    }

    private get sourceFileCache(): SourceFileCache<Symbol> {
        return this.project.api.sourceFileCache;
    }

    constructor(snapshotId: number, project: Project, snapshotRegistry: SnapshotObjectRegistry) {
        this.snapshotId = snapshotId;
        this.project = project;
        this.snapshotRegistry = snapshotRegistry;
        snapshotRegistry.addProjectRegistry(this);
    }

    getOrCreateSymbol(data: ProtocolSymbolResponse): Symbol {
        this.ensureNotDisposed();
        validateSymbolResponse(data);
        const reference = data.reference;
        if (reference.kind === SymbolOwnerKind.Snapshot) {
            return this.snapshotRegistry.getOrCreateSymbol(data);
        }
        const record = this.sourceFileCache.getOrCreateRecord(reference.file, this.snapshotId, this.project.id);
        return this.sourceFileCache.getOrCreateSymbol(record, reference.file, reference.id, () =>
            Symbol.create(data, {
                kind: SymbolOwnerKind.File,
                owner: { record, api: this.project.api },
            }));
    }

    /** Find an already-interned symbol and retain its file record for this registry. */
    getCachedSymbol(reference: CompactSymbolReference): Symbol | undefined {
        this.ensureNotDisposed();
        if (reference.file === undefined) {
            return this.snapshotRegistry.getSymbol(reference.id);
        }
        const record = this.sourceFileCache.findRecord(reference.file);
        const symbol = record?.symbolsById.get(reference.id);
        if (record && symbol) {
            this.sourceFileCache.retainRecord(record, this.snapshotId, this.project.id);
        }
        return symbol;
    }

    getOrCreateType(data: TypeResponse): TypeObject {
        let type = this.types.get(data.id);
        if (!type) {
            type = new TypeObject(data, this);
            this.types.set(data.id, type);
        }
        return type;
    }

    getType(id: number): TypeObject | undefined {
        return this.types.get(id);
    }

    createNodeHandle<T extends Node>(handle: string): NodeHandle<T> {
        return this.snapshotRegistry.getOrCreateNodeHandle<T>(handle, this.project);
    }

    getOrCreateSignature(data: SignatureResponse): Signature {
        let sig = this.signatures.get(data.id);
        if (!sig) {
            sig = Signature.create(data, this.project, this);
            this.signatures.set(data.id, sig);
        }
        return sig;
    }

    getSignature(id: number): Signature | undefined {
        return this.signatures.get(id);
    }

    clear(): void {
        this.disposed = true;
        this.types.clear();
        this.conditionalRoots.clear();
        this.signatures.clear();
    }

    private ensureNotDisposed(): void {
        if (this.disposed) throw new Error("Project object registry is disposed");
    }

    get fetchConditionalRoot(): {
        (type: Type, node: string): ConditionalTypeRoot;
        gen(type: Type, node: string): Generator<ProtocolRequest, ConditionalTypeRoot, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchConditionalRoot",
            function (type: Type, node: string): ConditionalTypeRoot {
                owner.ensureNotDisposed();
                const cached = owner.conditionalRoots.get(node);
                if (cached) return cached;
                const data = owner.client.apiRequest("getRootOfConditionalType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: type.id,
                });
                owner.ensureNotDisposed();
                let root = owner.conditionalRoots.get(node);
                if (!root) {
                    root = new ConditionalTypeRootObject(data, node, owner);
                    owner.conditionalRoots.set(node, root);
                }
                return root;
            },
            function* (type: Type, node: string): Generator<ProtocolRequest, ConditionalTypeRoot, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                const cached = owner.conditionalRoots.get(node);
                if (cached) return cached;
                const data = yield* apiRequest("getRootOfConditionalType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: type.id,
                });
                owner.ensureNotDisposed();
                let root = owner.conditionalRoots.get(node);
                if (!root) {
                    root = new ConditionalTypeRootObject(data, node, owner);
                    owner.conditionalRoots.set(node, root);
                }
                return root;
            },
        );
    }

    get fetchOptionalType(): {
        <T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): T | undefined;
        gen<T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): Generator<ProtocolRequest, T | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchOptionalType",
            function <T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): T | undefined {
                if (handle !== false) {
                    if (!handle) return undefined;
                    const cached = owner.getType(handle);
                    if (cached) return cached as unknown as T;
                }

                const data = owner.client.apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                if (!data) return undefined;
                return owner.getOrCreateType(data) as unknown as T;
            },
            function* <T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): Generator<ProtocolRequest, T | undefined, ProtocolResponse["result"]> {
                if (handle !== false) {
                    if (!handle) return undefined;
                    const cached = owner.getType(handle);
                    if (cached) return cached as unknown as T;
                }

                const data = yield* apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                if (!data) return undefined;
                return owner.getOrCreateType(data) as unknown as T;
            },
        );
    }

    get fetchType(): {
        <T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): T;
        gen<T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): Generator<ProtocolRequest, T, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchType",
            function <T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): T {
                const result = owner.fetchOptionalType<T>(source, method, handle);
                if (result === undefined) throw new Error(`${method} returned no type for ${source.constructor.name} ${source.id}`);
                return result;
            },
            function* <T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): Generator<ProtocolRequest, T, ProtocolResponse["result"]> {
                const result = yield* owner.fetchOptionalType.gen<T>(source, method, handle);
                if (result === undefined) throw new Error(`${method} returned no type for ${source.constructor.name} ${source.id}`);
                return result;
            },
        );
    }

    get fetchSymbol(): {
        (source: Symbol | Signature | Type, method: SymbolPropertyMethod, reference: CompactSymbolReference | undefined): Symbol;
        gen(source: Symbol | Signature | Type, method: SymbolPropertyMethod, reference: CompactSymbolReference | undefined): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSymbol",
            function (source: Symbol | Signature | Type, method: SymbolPropertyMethod, reference: CompactSymbolReference | undefined): Symbol {
                if (!reference) return undefined as unknown as Symbol;
                const cached = owner.getCachedSymbol(reference);
                if (cached) return cached;
                const data = source instanceof Symbol
                    ? owner.client.apiRequest(method, { symbol: source.reference })
                    : owner.client.apiRequest(method, {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        objectId: source.id,
                    });
                if (!data) throw new Error(`${method} returned null symbol for ${source.constructor.name} ${source.id}`);
                return owner.getOrCreateSymbol(data);
            },
            function* (source: Symbol | Signature | Type, method: SymbolPropertyMethod, reference: CompactSymbolReference | undefined): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                if (!reference) return undefined as unknown as Symbol;
                const cached = owner.getCachedSymbol(reference);
                if (cached) return cached;
                const data = source instanceof Symbol
                    ? yield* apiRequest(method, { symbol: source.reference })
                    : yield* apiRequest(method, {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        objectId: source.id,
                    });
                if (!data) throw new Error(`${method} returned null symbol for ${source.constructor.name} ${source.id}`);
                return owner.getOrCreateSymbol(data);
            },
        );
    }

    get fetchSignature(): {
        (source: Symbol | Signature | Type, method: SignaturePropertyMethod, handle: number | undefined): Signature;
        gen(source: Symbol | Signature | Type, method: SignaturePropertyMethod, handle: number | undefined): Generator<ProtocolRequest, Signature, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSignature",
            function (source: Symbol | Signature | Type, method: SignaturePropertyMethod, handle: number | undefined): Signature {
                if (!handle) return undefined as unknown as Signature;
                const cached = owner.getSignature(handle);
                if (cached) return cached;

                const data = owner.client.apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                if (!data) throw new Error(`${method} returned null signature for ${source.constructor.name} ${source.id}`);
                return owner.getOrCreateSignature(data);
            },
            function* (source: Symbol | Signature | Type, method: SignaturePropertyMethod, handle: number | undefined): Generator<ProtocolRequest, Signature, ProtocolResponse["result"]> {
                if (!handle) return undefined as unknown as Signature;
                const cached = owner.getSignature(handle);
                if (cached) return cached;

                const data = yield* apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                if (!data) throw new Error(`${method} returned null signature for ${source.constructor.name} ${source.id}`);
                return owner.getOrCreateSignature(data);
            },
        );
    }

    get fetchTypes(): {
        (source: Symbol | Signature | Type, method: TypesPropertyMethod, handles?: readonly number[]): readonly Type[];
        gen(source: Symbol | Signature | Type, method: TypesPropertyMethod, handles?: readonly number[]): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchTypes",
            function (source: Symbol | Signature | Type, method: TypesPropertyMethod, handles?: readonly number[]): readonly Type[] {
                if (handles) {
                    const result = new Array<Type>(handles.length);
                    let allCached = true;
                    for (let i = 0; i < handles.length; i++) {
                        const cached = owner.getType(handles[i]);
                        if (!cached) {
                            allCached = false;
                            break;
                        }
                        result[i] = cached;
                    }
                    if (allCached) return result;
                }
                const typesData = owner.client.apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                if (typesData == undefined) return [];
                else return typesData.map(data => owner.getOrCreateType(data));
            },
            function* (source: Symbol | Signature | Type, method: TypesPropertyMethod, handles?: readonly number[]): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                if (handles) {
                    const result = new Array<Type>(handles.length);
                    let allCached = true;
                    for (let i = 0; i < handles.length; i++) {
                        const cached = owner.getType(handles[i]);
                        if (!cached) {
                            allCached = false;
                            break;
                        }
                        result[i] = cached;
                    }
                    if (allCached) return result;
                }
                const typesData = yield* apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                if (typesData == undefined) return [];
                else return typesData.map(data => owner.getOrCreateType(data));
            },
        );
    }

    get fetchSymbols(): {
        (source: Symbol | Signature | Type, method: SymbolsPropertyMethod, references?: readonly CompactSymbolReference[]): readonly Symbol[];
        gen(source: Symbol | Signature | Type, method: SymbolsPropertyMethod, references?: readonly CompactSymbolReference[]): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSymbols",
            function (source: Symbol | Signature | Type, method: SymbolsPropertyMethod, references?: readonly CompactSymbolReference[]): readonly Symbol[] {
                if (references) {
                    const result = new Array<Symbol>(references.length);
                    for (let i = 0; i < references.length; i++) {
                        const cached = owner.getCachedSymbol(references[i]);
                        if (!cached) {
                            return owner.fetchSymbolsFromServer(source, method);
                        }
                        result[i] = cached;
                    }
                    return result;
                }
                return owner.fetchSymbolsFromServer(source, method);
            },
            function* (source: Symbol | Signature | Type, method: SymbolsPropertyMethod, references?: readonly CompactSymbolReference[]): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                if (references) {
                    const result = new Array<Symbol>(references.length);
                    for (let i = 0; i < references.length; i++) {
                        const cached = owner.getCachedSymbol(references[i]);
                        if (!cached) {
                            return yield* owner.fetchSymbolsFromServer.gen(source, method);
                        }
                        result[i] = cached;
                    }
                    return result;
                }
                return yield* owner.fetchSymbolsFromServer.gen(source, method);
            },
        );
    }

    private get fetchSymbolsFromServer(): {
        (source: Symbol | Signature | Type, method: SymbolsPropertyMethod): readonly Symbol[];
        gen(source: Symbol | Signature | Type, method: SymbolsPropertyMethod): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSymbolsFromServer",
            function (source: Symbol | Signature | Type, method: SymbolsPropertyMethod): readonly Symbol[] {
                const data = source instanceof Symbol
                    ? owner.client.apiRequest(method, { symbol: source.reference })
                    : owner.client.apiRequest(method, {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        objectId: source.id,
                    });
                return data?.map(symbol => owner.getOrCreateSymbol(symbol)) ?? [];
            },
            function* (source: Symbol | Signature | Type, method: SymbolsPropertyMethod): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = source instanceof Symbol
                    ? yield* apiRequest(method, { symbol: source.reference })
                    : yield* apiRequest(method, {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        objectId: source.id,
                    });
                return data?.map(symbol => owner.getOrCreateSymbol(symbol)) ?? [];
            },
        );
    }

    // getBaseTypes is a checker-level endpoint keyed by `type` (not `objectId`),
    // so it cannot go through fetchTypes. This helper reuses that server method.
    get fetchBaseTypes(): {
        (source: Type): readonly Type[];
        gen(source: Type): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchBaseTypes",
            function (source: Type): readonly Type[] {
                const typesData = owner.client.apiRequest("getBaseTypes", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                });
                if (typesData == undefined) return [];
                return typesData.map(data => owner.getOrCreateType(data));
            },
            function* (source: Type): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                const typesData = yield* apiRequest("getBaseTypes", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                });
                if (typesData == undefined) return [];
                return typesData.map(data => owner.getOrCreateType(data));
            },
        );
    }

    get fetchPropertiesOfType(): {
        (source: Type): readonly Symbol[];
        gen(source: Type): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchPropertiesOfType",
            function (source: Type): readonly Symbol[] {
                const data = owner.client.apiRequest("getPropertiesOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                });
                return data ? data.map(symbol => owner.getOrCreateSymbol(symbol)) : [];
            },
            function* (source: Type): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getPropertiesOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                });
                return data ? data.map(symbol => owner.getOrCreateSymbol(symbol)) : [];
            },
        );
    }

    get fetchApparentPropertiesOfType(): {
        (source: Type): readonly Symbol[];
        gen(source: Type): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchApparentPropertiesOfType",
            function (source: Type): readonly Symbol[] {
                const data = owner.client.apiRequest("getApparentPropertiesOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                return data ? data.map(symbol => owner.getOrCreateSymbol(symbol)) : [];
            },
            function* (source: Type): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getApparentPropertiesOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    objectId: source.id,
                });
                return data ? data.map(symbol => owner.getOrCreateSymbol(symbol)) : [];
            },
        );
    }

    get fetchPropertyOfType(): {
        (source: Type, name: string): Symbol | undefined;
        gen(source: Type, name: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchPropertyOfType",
            function (source: Type, name: string): Symbol | undefined {
                const data = owner.client.apiRequest("getPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                    name,
                });
                return data ? owner.getOrCreateSymbol(data) : undefined;
            },
            function* (source: Type, name: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                    name,
                });
                return data ? owner.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    get fetchSignaturesOfType(): {
        (source: Type, kind: SignatureKind): readonly Signature[];
        gen(source: Type, kind: SignatureKind): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSignaturesOfType",
            function (source: Type, kind: SignatureKind): readonly Signature[] {
                const data = owner.client.apiRequest("getSignaturesOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                    kind,
                });
                return data.map(signature => owner.getOrCreateSignature(signature));
            },
            function* (source: Type, kind: SignatureKind): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSignaturesOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                    kind,
                });
                return data.map(signature => owner.getOrCreateSignature(signature));
            },
        );
    }

    get fetchIndexInfosOfType(): {
        (source: Type): readonly IndexInfo[];
        gen(source: Type): Generator<ProtocolRequest, readonly IndexInfo[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchIndexInfosOfType",
            function (source: Type): readonly IndexInfo[] {
                const data = owner.client.apiRequest("getIndexInfosOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                });
                if (!data) return [];
                return data.map(info => ({
                    keyType: owner.getOrCreateType(info.keyType),
                    valueType: owner.getOrCreateType(info.valueType),
                    isReadonly: info.isReadonly ?? false,
                    declaration: info.declaration ? owner.createNodeHandle<IndexSignatureDeclaration>(info.declaration) : undefined,
                }));
            },
            function* (source: Type): Generator<ProtocolRequest, readonly IndexInfo[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getIndexInfosOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: source.id,
                });
                if (!data) return [];
                return data.map(info => ({
                    keyType: owner.getOrCreateType(info.keyType),
                    valueType: owner.getOrCreateType(info.valueType),
                    isReadonly: info.isReadonly ?? false,
                    declaration: info.declaration ? owner.createNodeHandle<IndexSignatureDeclaration>(info.declaration) : undefined,
                }));
            },
        );
    }

    get fetchTypeParameterAtPosition(): {
        (source: Signature, pos: number): Type;
        gen(source: Signature, pos: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchTypeParameterAtPosition",
            function (source: Signature, pos: number): Type {
                const data = owner.client.apiRequest("getTypeParameterAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: source.id,
                    index: pos,
                });
                return owner.getOrCreateType(data);
            },
            function* (source: Signature, pos: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypeParameterAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: source.id,
                    index: pos,
                });
                return owner.getOrCreateType(data);
            },
        );
    }
}

export class Project<Id extends ProjectId = ProjectId> {
    /** @internal */
    readonly api: API<boolean>;
    readonly id: Id;
    /**
     * Server identity for this project's lifetime across snapshots.
     * @internal
     */
    readonly handle: number;
    readonly configFileName: RootedFilePath | undefined;
    readonly currentDirectory: RootedDirectoryPath;
    readonly dirty: boolean;
    readonly parsedCommandLine: ParsedCommandLine;

    readonly program: Program<Id>;
    readonly checker: Checker;
    readonly languageService: LanguageService;

    /** @internal */
    static create<Id extends ProjectId>(data: ProjectResponse, snapshotId: number, toPath: (fileName: string, basePath?: string) => PathKey, api: API<boolean>, snapshotRegistry: SnapshotObjectRegistry): Project<Id> {
        return new Project<Id>(data, snapshotId, toPath, api, snapshotRegistry);
    }

    private constructor(data: ProjectResponse, snapshotId: number, toPath: (fileName: string, basePath?: string) => PathKey, api: API<boolean>, snapshotRegistry: SnapshotObjectRegistry) {
        this.id = data.id as Id;
        this.handle = data.handle;
        this.api = api;
        this.configFileName = data.configFileName;
        this.currentDirectory = data.currentDirectory;
        this.dirty = data.dirty;
        if (!data.parsedCommandLine?.options) {
            throw new Error(`Project '${data.configFileName}' has no parsed command line`);
        }
        this.parsedCommandLine = data.parsedCommandLine;
        this.program = Program.create(snapshotId, this, toPath);
        const objectRegistry = new ProjectObjectRegistry(snapshotId, this, snapshotRegistry);
        this.checker = Checker.create(snapshotId, this, objectRegistry);
        this.languageService = LanguageService.create(snapshotId, this, objectRegistry);
    }

    dispose(): void {
        this.checker.dispose();
    }
}

export class LanguageService {
    private snapshotId: number;
    private project: Project;
    private objectRegistry: ProjectObjectRegistry;

    private get client(): Client {
        return this.project.api.client;
    }

    /** @internal */
    static create(snapshotId: number, project: Project, objectRegistry: ProjectObjectRegistry): LanguageService {
        return new LanguageService(snapshotId, project, objectRegistry);
    }

    private constructor(snapshotId: number, project: Project, objectRegistry: ProjectObjectRegistry) {
        this.snapshotId = snapshotId;
        this.project = project;
        this.objectRegistry = objectRegistry;
    }

    get getImportAdderEdits(): {
        (file: DocumentIdentifier, actions: readonly APIImportAdderAction[]): readonly TextEdit[];
        gen(file: DocumentIdentifier, actions: readonly APIImportAdderAction[]): Generator<ProtocolRequest, readonly TextEdit[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getImportAdderEdits",
            function (file: DocumentIdentifier, actions: readonly APIImportAdderAction[]): readonly TextEdit[] {
                const requestActions: ImportAdderAction[] = actions.map(action => {
                    switch (action.kind) {
                        case "importSymbol":
                            const importSymbolAction: ImportAdderAction = {
                                kind: "importSymbol",
                                symbol: action.symbol.reference,
                            };
                            if (action.isValidTypeOnlyUseSite !== undefined) {
                                importSymbolAction.isValidTypeOnlyUseSite = action.isValidTypeOnlyUseSite;
                            }
                            return importSymbolAction;
                        default:
                            return assertNever(action.kind);
                    }
                });

                const data = owner.client.apiRequest("getImportAdderEdits", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    actions: requestActions,
                });
                return data ?? [];
            },
            function* (file: DocumentIdentifier, actions: readonly APIImportAdderAction[]): Generator<ProtocolRequest, readonly TextEdit[], ProtocolResponse["result"]> {
                const requestActions: ImportAdderAction[] = actions.map(action => {
                    switch (action.kind) {
                        case "importSymbol":
                            const importSymbolAction: ImportAdderAction = {
                                kind: "importSymbol",
                                symbol: action.symbol.reference,
                            };
                            if (action.isValidTypeOnlyUseSite !== undefined) {
                                importSymbolAction.isValidTypeOnlyUseSite = action.isValidTypeOnlyUseSite;
                            }
                            return importSymbolAction;
                        default:
                            return assertNever(action.kind);
                    }
                });

                const data = yield* apiRequest("getImportAdderEdits", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    actions: requestActions,
                });
                return data ?? [];
            },
        );
    }

    get getImportEditsForSymbols(): {
        (file: DocumentIdentifier, symbols: readonly Symbol[], options?: GetImportEditsForSymbolsOptions): readonly TextEdit[];
        gen(file: DocumentIdentifier, symbols: readonly Symbol[], options?: GetImportEditsForSymbolsOptions): Generator<ProtocolRequest, readonly TextEdit[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getImportEditsForSymbols",
            function (file: DocumentIdentifier, symbols: readonly Symbol[], options: GetImportEditsForSymbolsOptions = {}): readonly TextEdit[] {
                return owner.getImportAdderEdits(
                    file,
                    symbols.map((symbol): APIImportAdderAction => {
                        if (options.isValidTypeOnlyUseSite !== undefined) {
                            return {
                                kind: "importSymbol",
                                symbol,
                                isValidTypeOnlyUseSite: options.isValidTypeOnlyUseSite,
                            };
                        }
                        return {
                            kind: "importSymbol",
                            symbol,
                        };
                    }),
                );
            },
            function* (file: DocumentIdentifier, symbols: readonly Symbol[], options: GetImportEditsForSymbolsOptions = {}): Generator<ProtocolRequest, readonly TextEdit[], ProtocolResponse["result"]> {
                return yield* owner.getImportAdderEdits.gen(
                    file,
                    symbols.map((symbol): APIImportAdderAction => {
                        if (options.isValidTypeOnlyUseSite !== undefined) {
                            return {
                                kind: "importSymbol",
                                symbol,
                                isValidTypeOnlyUseSite: options.isValidTypeOnlyUseSite,
                            };
                        }
                        return {
                            kind: "importSymbol",
                            symbol,
                        };
                    }),
                );
            },
        );
    }

    get getReferencedSymbolsForNode(): {
        (node: Node, position: number): ReferencedSymbolEntry[];
        gen(node: Node, position: number): Generator<ProtocolRequest, ReferencedSymbolEntry[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getReferencedSymbolsForNode",
            function (node: Node, position: number): ReferencedSymbolEntry[] {
                const data = owner.client.apiRequest("getReferencedSymbolsForNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    node: getNodeRequestHandle(node),
                    position,
                });
                return (data ?? []).map(entry => ({
                    definition: owner.objectRegistry.createNodeHandle(entry.definition),
                    symbol: entry.symbol ? owner.objectRegistry.getOrCreateSymbol(entry.symbol) : undefined,
                    references: (entry.references ?? []).map(h => owner.objectRegistry.createNodeHandle(h)),
                }));
            },
            function* (node: Node, position: number): Generator<ProtocolRequest, ReferencedSymbolEntry[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getReferencedSymbolsForNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    node: getNodeRequestHandle(node),
                    position,
                });
                return (data ?? []).map(entry => ({
                    definition: owner.objectRegistry.createNodeHandle(entry.definition),
                    symbol: entry.symbol ? owner.objectRegistry.getOrCreateSymbol(entry.symbol) : undefined,
                    references: (entry.references ?? []).map(h => owner.objectRegistry.createNodeHandle(h)),
                }));
            },
        );
    }

    get getSignatureUsage(): {
        (signatureDecl: Node): SignatureUsage[];
        gen(signatureDecl: Node): Generator<ProtocolRequest, SignatureUsage[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSignatureUsage",
            function (signatureDecl: Node): SignatureUsage[] {
                const data = owner.client.apiRequest("getSignatureUsages", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signatureDecl: getNodeRequestHandle(signatureDecl),
                });
                return (data ?? []).map(entry => ({
                    name: owner.objectRegistry.createNodeHandle(entry.name),
                    call: entry.call ? owner.objectRegistry.createNodeHandle(entry.call) : undefined,
                }));
            },
            function* (signatureDecl: Node): Generator<ProtocolRequest, SignatureUsage[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSignatureUsages", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signatureDecl: getNodeRequestHandle(signatureDecl),
                });
                return (data ?? []).map(entry => ({
                    name: owner.objectRegistry.createNodeHandle(entry.name),
                    call: entry.call ? owner.objectRegistry.createNodeHandle(entry.call) : undefined,
                }));
            },
        );
    }

    get getCompletionsAtPosition(): {
        (document: string, position: number, options?: CompletionOptions): CompletionInfo | undefined;
        gen(document: string, position: number, options?: CompletionOptions): Generator<ProtocolRequest, CompletionInfo | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getCompletionsAtPosition",
            function (document: string, position: number, options?: CompletionOptions): CompletionInfo | undefined {
                const data = owner.client.apiRequest("getCompletionsAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file: document,
                    position,
                    triggerCharacter: options?.triggerCharacter,
                    includeSymbol: options?.includeSymbol,
                });
                if (!data) return undefined;
                return {
                    isIncomplete: data.isIncomplete,
                    entries: data.entries.map(e => ({
                        ...e,
                        symbol: e.symbol ? owner.objectRegistry.getOrCreateSymbol(e.symbol) : undefined,
                    })),
                };
            },
            function* (document: string, position: number, options?: CompletionOptions): Generator<ProtocolRequest, CompletionInfo | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getCompletionsAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file: document,
                    position,
                    triggerCharacter: options?.triggerCharacter,
                    includeSymbol: options?.includeSymbol,
                });
                if (!data) return undefined;
                return {
                    isIncomplete: data.isIncomplete,
                    entries: data.entries.map(e => ({
                        ...e,
                        symbol: e.symbol ? owner.objectRegistry.getOrCreateSymbol(e.symbol) : undefined,
                    })),
                };
            },
        );
    }

    /**
     * Format a synthesized node with the correct indentation for insertion at a
     * specific position in an existing source file.
     *
     * @param node The synthesized AST node to format.
     * @param file The target file where the node will be inserted.
     * @param position The UTF-16 code-unit offset in the target file for insertion.
     * @returns The formatted text of the node, indented for the insertion position.
     */
    get formatNodeForInsertion(): {
        (node: Node, file: DocumentIdentifier, position: number): string;
        gen(node: Node, file: DocumentIdentifier, position: number): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "formatNodeForInsertion",
            function (node: Node, file: DocumentIdentifier, position: number): string {
                const encoded = encodeNode(node);
                const base64 = uint8ArrayToBase64(encoded);
                return owner.client.apiRequest("formatNodeForInsertion", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    position,
                    data: base64,
                });
            },
            function* (node: Node, file: DocumentIdentifier, position: number): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                const encoded = encodeNode(node);
                const base64 = uint8ArrayToBase64(encoded);
                return yield* apiRequest("formatNodeForInsertion", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    position,
                    data: base64,
                });
            },
        );
    }
}

export class Program<Id extends ProjectId = ProjectId> implements FormatDiagnosticsHost {
    /** @internal */
    readonly snapshotId: number;
    readonly id: Id;
    private readonly project: Project<Id>;
    private readonly toPath: (fileName: string, basePath?: string) => PathKey;
    private readonly decoder = new Wtf8Decoder();
    private readonly sourceFileMetadataCache = new Map<PathKey, SourceFileMetadata | undefined>();
    private ownedSnapshot: Snapshot | undefined;
    private disposePromise: void | undefined;

    private get client(): Client {
        return this.project.api.client;
    }

    private get sourceFileCache(): SourceFileCache<Symbol> {
        return this.project.api.sourceFileCache;
    }

    /** @internal */
    static create<Id extends ProjectId>(snapshotId: number, project: Project<Id>, toPath: (fileName: string, basePath?: string) => PathKey): Program<Id> {
        return new Program<Id>(snapshotId, project, toPath);
    }

    private constructor(snapshotId: number, project: Project<Id>, toPath: (fileName: string, basePath?: string) => PathKey) {
        this.snapshotId = snapshotId;
        this.id = project.id;
        this.project = project;
        this.toPath = toPath;
    }

    getCurrentDirectory(): RootedDirectoryPath {
        return this.project.currentDirectory;
    }

    getCanonicalFileName(fileName: string): string {
        return this.project.api.getCanonicalFileName(fileName);
    }

    getNewLine(): string {
        return this.project.parsedCommandLine.options.newLine === NewLineKind.CRLF ? "\r\n" : "\n";
    }

    /** @internal */
    setOwnedSnapshot(snapshot: Snapshot): void {
        this.ownedSnapshot = snapshot;
    }

    [globalThis.Symbol.dispose](): void {
        this.dispose();
    }

    get dispose(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "dispose",
            function (): void {
                return owner.disposePromise ??= owner.disposeWorker();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                return owner.disposePromise ??= yield* owner.disposeWorker.gen();
            },
        );
    }

    private get disposeWorker(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "disposeWorker",
            function (): void {
                const snapshot = owner.ownedSnapshot;
                owner.ownedSnapshot = undefined;
                if (snapshot) snapshot.dispose();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                const snapshot = owner.ownedSnapshot;
                owner.ownedSnapshot = undefined;
                if (snapshot) yield* snapshot.dispose.gen();
            },
        );
    }

    getCompilerOptions(): CompilerOptions {
        return this.project.parsedCommandLine.options;
    }

    getRootFileNames(): readonly RootedFilePath[] {
        return this.project.parsedCommandLine.fileNames;
    }

    getProjectReferences(): readonly ProjectReference[] | undefined {
        return this.project.parsedCommandLine.projectReferences;
    }

    get getStatistics(): {
        (): ProgramStatisticsResponse;
        gen(): Generator<ProtocolRequest, ProgramStatisticsResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getStatistics",
            function (): ProgramStatisticsResponse {
                return owner.client.apiRequest("getProgramStatistics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
            },
            function* (): Generator<ProtocolRequest, ProgramStatisticsResponse, ProtocolResponse["result"]> {
                return yield* apiRequest("getProgramStatistics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
            },
        );
    }

    get getSourceFile(): {
        (file: DocumentIdentifier): SourceFile | undefined;
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSourceFile",
            function (file: DocumentIdentifier): SourceFile | undefined {
                const fileName = resolveFileName(file);
                const path = owner.pathKeyForFileName(fileName);
                return owner.getSourceFileWorker(file, path);
            },
            function* (file: DocumentIdentifier): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]> {
                const fileName = resolveFileName(file);
                const path = owner.pathKeyForFileName(fileName);
                return yield* owner.getSourceFileWorker.gen(file, path);
            },
        );
    }

    /**
     * Returns the source file for an already-canonical path.
     */
    get getSourceFileByPath(): {
        (path: PathKey): SourceFile | undefined;
        gen(path: PathKey): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSourceFileByPath",
            function (path: PathKey): SourceFile | undefined {
                // The wire format is a string, but the cache key remains the supplied
                // PathKey and is never treated as a RootedPath.
                return owner.getSourceFileWorker(path, path);
            },
            function* (path: PathKey): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]> {
                // The wire format is a string, but the cache key remains the supplied
                // PathKey and is never treated as a RootedPath.
                return yield* owner.getSourceFileWorker.gen(path, path);
            },
        );
    }

    private get getSourceFileWorker(): {
        (file: DocumentIdentifier, path: PathKey): SourceFile | undefined;
        gen(file: DocumentIdentifier, path: PathKey): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSourceFileWorker",
            function (file: DocumentIdentifier, path: PathKey): SourceFile | undefined {
                // Check if we already have a retained cache entry for this (snapshot, project) pair
                const retained = owner.sourceFileCache.getRetained(path, owner.snapshotId, owner.project.id);
                if (retained) {
                    return retained as unknown as SourceFile;
                }

                // Fetch from server
                const binaryData = owner.client.apiRequestBinary("getSourceFile", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                });
                if (!binaryData) {
                    return undefined;
                }

                // Create a new RemoteSourceFile and cache it (set returns existing if hash matches)
                const decoded = new RemoteSourceFile(binaryData, owner.decoder, owner.client.getTimingCollector(), owner.project.api);
                return owner.sourceFileCache.set(decoded, owner.snapshotId, owner.project.id) as unknown as SourceFile;
            },
            function* (file: DocumentIdentifier, path: PathKey): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]> {
                // Check if we already have a retained cache entry for this (snapshot, project) pair
                const retained = owner.sourceFileCache.getRetained(path, owner.snapshotId, owner.project.id);
                if (retained) {
                    return retained as unknown as SourceFile;
                }

                // Fetch from server
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("getSourceFile", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        file,
                    }),
                );
                if (!binaryData) {
                    return undefined;
                }

                // Create a new RemoteSourceFile and cache it (set returns existing if hash matches)
                const decoded = new RemoteSourceFile(binaryData, owner.decoder, owner.client.getTimingCollector(), owner.project.api);
                return owner.sourceFileCache.set(decoded, owner.snapshotId, owner.project.id) as unknown as SourceFile;
            },
        );
    }

    get getResolvedModule(): {
        (file: DocumentIdentifier, moduleName: string, mode: ModuleKind): ResolvedModule | undefined;
        gen(file: DocumentIdentifier, moduleName: string, mode: ModuleKind): Generator<ProtocolRequest, ResolvedModule | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getResolvedModule",
            function (file: DocumentIdentifier, moduleName: string, mode: ModuleKind): ResolvedModule | undefined {
                const result = owner.client.apiRequest("getResolvedModule", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    moduleName,
                    mode,
                });
                return result ?? undefined;
            },
            function* (file: DocumentIdentifier, moduleName: string, mode: ModuleKind): Generator<ProtocolRequest, ResolvedModule | undefined, ProtocolResponse["result"]> {
                const result = yield* apiRequest("getResolvedModule", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    moduleName,
                    mode,
                });
                return result ?? undefined;
            },
        );
    }

    get getModeForUsageLocation(): {
        (file: DocumentIdentifier, usage: StringLiteralLikeNode): ModuleKind;
        gen(file: DocumentIdentifier, usage: StringLiteralLikeNode): Generator<ProtocolRequest, ModuleKind, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getModeForUsageLocation",
            function (file: DocumentIdentifier, usage: StringLiteralLikeNode): ModuleKind {
                return owner.client.apiRequest("getModeForUsageLocation", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    usage: getNodeRequestHandle(usage),
                });
            },
            function* (file: DocumentIdentifier, usage: StringLiteralLikeNode): Generator<ProtocolRequest, ModuleKind, ProtocolResponse["result"]> {
                return yield* apiRequest("getModeForUsageLocation", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    usage: getNodeRequestHandle(usage),
                });
            },
        );
    }

    get getModeForResolutionAtIndex(): {
        (file: DocumentIdentifier, index: number): ModuleKind;
        gen(file: DocumentIdentifier, index: number): Generator<ProtocolRequest, ModuleKind, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getModeForResolutionAtIndex",
            function (file: DocumentIdentifier, index: number): ModuleKind {
                return owner.client.apiRequest("getModeForResolutionAtIndex", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    index,
                });
            },
            function* (file: DocumentIdentifier, index: number): Generator<ProtocolRequest, ModuleKind, ProtocolResponse["result"]> {
                return yield* apiRequest("getModeForResolutionAtIndex", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    index,
                });
            },
        );
    }

    get getResolvedModuleFromModuleSpecifier(): {
        (moduleSpecifier: StringLiteralLikeNode, sourceFile?: DocumentIdentifier): ResolvedModule | undefined;
        gen(moduleSpecifier: StringLiteralLikeNode, sourceFile?: DocumentIdentifier): Generator<ProtocolRequest, ResolvedModule | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getResolvedModuleFromModuleSpecifier",
            function (moduleSpecifier: StringLiteralLikeNode, sourceFile?: DocumentIdentifier): ResolvedModule | undefined {
                const result = owner.client.apiRequest("getResolvedModuleFromModuleSpecifier", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    moduleSpecifier: getNodeRequestHandle(moduleSpecifier),
                    sourceFile,
                });
                return result ?? undefined;
            },
            function* (moduleSpecifier: StringLiteralLikeNode, sourceFile?: DocumentIdentifier): Generator<ProtocolRequest, ResolvedModule | undefined, ProtocolResponse["result"]> {
                const result = yield* apiRequest("getResolvedModuleFromModuleSpecifier", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    moduleSpecifier: getNodeRequestHandle(moduleSpecifier),
                    sourceFile,
                });
                return result ?? undefined;
            },
        );
    }

    get getResolvedTypeReferenceDirective(): {
        (file: DocumentIdentifier, typeDirectiveName: string, mode: ModuleKind): ResolvedTypeReferenceDirective | undefined;
        gen(file: DocumentIdentifier, typeDirectiveName: string, mode: ModuleKind): Generator<ProtocolRequest, ResolvedTypeReferenceDirective | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getResolvedTypeReferenceDirective",
            function (file: DocumentIdentifier, typeDirectiveName: string, mode: ModuleKind): ResolvedTypeReferenceDirective | undefined {
                const result = owner.client.apiRequest("getResolvedTypeReferenceDirective", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    typeDirectiveName,
                    mode,
                });
                return result ?? undefined;
            },
            function* (file: DocumentIdentifier, typeDirectiveName: string, mode: ModuleKind): Generator<ProtocolRequest, ResolvedTypeReferenceDirective | undefined, ProtocolResponse["result"]> {
                const result = yield* apiRequest("getResolvedTypeReferenceDirective", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    typeDirectiveName,
                    mode,
                });
                return result ?? undefined;
            },
        );
    }

    get getResolvedTypeReferenceDirectiveFromTypeReferenceDirective(): {
        (typeReferenceDirective: FileReference, sourceFile: DocumentIdentifier): ResolvedTypeReferenceDirective | undefined;
        gen(typeReferenceDirective: FileReference, sourceFile: DocumentIdentifier): Generator<ProtocolRequest, ResolvedTypeReferenceDirective | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getResolvedTypeReferenceDirectiveFromTypeReferenceDirective",
            function (typeReferenceDirective: FileReference, sourceFile: DocumentIdentifier): ResolvedTypeReferenceDirective | undefined {
                const result = owner.client.apiRequest("getResolvedTypeReferenceDirectiveFromTypeReferenceDirective", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    sourceFile,
                    typeDirectiveName: typeReferenceDirective.fileName,
                    resolutionMode: typeReferenceDirective.resolutionMode,
                });
                return result ?? undefined;
            },
            function* (typeReferenceDirective: FileReference, sourceFile: DocumentIdentifier): Generator<ProtocolRequest, ResolvedTypeReferenceDirective | undefined, ProtocolResponse["result"]> {
                const result = yield* apiRequest("getResolvedTypeReferenceDirectiveFromTypeReferenceDirective", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    sourceFile,
                    typeDirectiveName: typeReferenceDirective.fileName,
                    resolutionMode: typeReferenceDirective.resolutionMode,
                });
                return result ?? undefined;
            },
        );
    }

    get getSourceFileNames(): {
        (): readonly RootedFilePath[];
        gen(): Generator<ProtocolRequest, readonly RootedFilePath[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSourceFileNames",
            function (): readonly RootedFilePath[] {
                const data = owner.client.apiRequest("getSourceFileNames", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
            function* (): Generator<ProtocolRequest, readonly RootedFilePath[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSourceFileNames", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Returns program-stored metadata for the given source file, or `undefined` if the file
     * is not part of the program. Metadata is fetched lazily per file and cached on this
     * `Program` instance.
     */
    get getSourceFileMetadata(): {
        (file: DocumentIdentifier): SourceFileMetadata | undefined;
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, SourceFileMetadata | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSourceFileMetadata",
            function (file: DocumentIdentifier): SourceFileMetadata | undefined {
                return owner.getSourceFileMetadataByPath(owner.pathKeyForFileName(resolveFileName(file)));
            },
            function* (file: DocumentIdentifier): Generator<ProtocolRequest, SourceFileMetadata | undefined, ProtocolResponse["result"]> {
                return yield* owner.getSourceFileMetadataByPath.gen(owner.pathKeyForFileName(resolveFileName(file)));
            },
        );
    }

    /**
     * Returns program-stored metadata for the source file at the given path, or `undefined`
     * if the file is not part of the program. Like {@link getSourceFileMetadata}, but skips
     * the file name to path conversion. Metadata is fetched lazily per file and cached on
     * this `Program` instance.
     */
    get getSourceFileMetadataByPath(): {
        (path: PathKey): SourceFileMetadata | undefined;
        gen(path: PathKey): Generator<ProtocolRequest, SourceFileMetadata | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSourceFileMetadataByPath",
            function (path: PathKey): SourceFileMetadata | undefined {
                let metadata = owner.sourceFileMetadataCache.get(path);
                if (metadata === undefined) {
                    metadata = owner.fetchSourceFileMetadata(path);
                    owner.sourceFileMetadataCache.set(path, metadata);
                }
                return metadata;
            },
            function* (path: PathKey): Generator<ProtocolRequest, SourceFileMetadata | undefined, ProtocolResponse["result"]> {
                let metadata = owner.sourceFileMetadataCache.get(path);
                if (metadata === undefined) {
                    metadata = yield* owner.fetchSourceFileMetadata.gen(path);
                    owner.sourceFileMetadataCache.set(path, metadata);
                }
                return metadata;
            },
        );
    }

    private get fetchSourceFileMetadata(): {
        (path: PathKey): SourceFileMetadata | undefined;
        gen(path: PathKey): Generator<ProtocolRequest, SourceFileMetadata | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSourceFileMetadata",
            function (path: PathKey): SourceFileMetadata | undefined {
                // PathKey is serialized as a string; the server deliberately treats all
                // client-provided path text as untrusted input.
                const data = owner.client.apiRequest("getSourceFileMetadata", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file: path,
                });
                return data ?? undefined;
            },
            function* (path: PathKey): Generator<ProtocolRequest, SourceFileMetadata | undefined, ProtocolResponse["result"]> {
                // PathKey is serialized as a string; the server deliberately treats all
                // client-provided path text as untrusted input.
                const data = yield* apiRequest("getSourceFileMetadata", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file: path,
                });
                return data ?? undefined;
            },
        );
    }

    private pathKeyForFileName(fileName: string): PathKey {
        return this.toPath(fileName, this.project.currentDirectory);
    }

    /**
     * Returns whether the given source file was loaded as part of an external library
     * (e.g. a dependency resolved from `node_modules`). The underlying program metadata is
     * fetched lazily per file and cached on this `Program` instance.
     */
    get isSourceFileFromExternalLibrary(): {
        (file: SourceFile): boolean;
        gen(file: SourceFile): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isSourceFileFromExternalLibrary",
            function (file: SourceFile): boolean {
                const metadata = owner.getSourceFileMetadataByPath(file.path);
                return metadata?.isFromExternalLibrary ?? false;
            },
            function* (file: SourceFile): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                const metadata = yield* owner.getSourceFileMetadataByPath.gen(file.path);
                return metadata?.isFromExternalLibrary ?? false;
            },
        );
    }

    /**
     * Returns whether the given source file is a default library file (e.g. `lib.d.ts`).
     * The underlying program metadata is fetched lazily per file and cached on this
     * `Program` instance.
     */
    get isSourceFileDefaultLibrary(): {
        (file: SourceFile): boolean;
        gen(file: SourceFile): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isSourceFileDefaultLibrary",
            function (file: SourceFile): boolean {
                const metadata = owner.getSourceFileMetadataByPath(file.path);
                return metadata?.isDefaultLibrary ?? false;
            },
            function* (file: SourceFile): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                const metadata = yield* owner.getSourceFileMetadataByPath.gen(file.path);
                return metadata?.isDefaultLibrary ?? false;
            },
        );
    }

    /**
     * Get all config source file names associated with this program's project config.
     * Includes the root config file and any extended config files.
     */
    get getConfigFileNames(): {
        (): readonly RootedFilePath[];
        gen(): Generator<ProtocolRequest, readonly RootedFilePath[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConfigFileNames",
            function (): readonly RootedFilePath[] {
                const data = owner.client.apiRequest("getConfigFileNames", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
            function* (): Generator<ProtocolRequest, readonly RootedFilePath[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getConfigFileNames", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get a config source file by file name/URI.
     * This can return the project's root tsconfig file or one of its extended config files.
     */
    get getConfigSourceFile(): {
        (file: DocumentIdentifier): SourceFile | undefined;
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConfigSourceFile",
            function (file: DocumentIdentifier): SourceFile | undefined {
                const binaryData = owner.client.apiRequestBinary("getConfigSourceFile", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                });
                if (!binaryData) {
                    return undefined;
                }

                return new RemoteSourceFile(binaryData, owner.decoder, /*timing*/ undefined, owner.project.api) as unknown as SourceFile;
            },
            function* (file: DocumentIdentifier): Generator<ProtocolRequest, SourceFile | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("getConfigSourceFile", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        file,
                    }),
                );
                if (!binaryData) {
                    return undefined;
                }

                return new RemoteSourceFile(binaryData, owner.decoder, /*timing*/ undefined, owner.project.api) as unknown as SourceFile;
            },
        );
    }

    /**
     * Get syntactic (parse) diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    get getSyntacticDiagnostics(): {
        (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[];
        gen(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSyntacticDiagnostics",
            function (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[] {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = owner.client.apiRequest("getSyntacticDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
            function* (file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = yield* apiRequest("getSyntacticDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get binder diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    get getBindDiagnostics(): {
        (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[];
        gen(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBindDiagnostics",
            function (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[] {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = owner.client.apiRequest("getBindDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
            function* (file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = yield* apiRequest("getBindDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get semantic (type-check) diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    get getSemanticDiagnostics(): {
        (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[];
        gen(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSemanticDiagnostics",
            function (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[] {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = owner.client.apiRequest("getSemanticDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
            function* (file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = yield* apiRequest("getSemanticDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get suggestion diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    get getSuggestionDiagnostics(): {
        (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[];
        gen(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSuggestionDiagnostics",
            function (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[] {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = owner.client.apiRequest("getSuggestionDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
            function* (file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = yield* apiRequest("getSuggestionDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get declaration emit diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    get getDeclarationDiagnostics(): {
        (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[];
        gen(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDeclarationDiagnostics",
            function (file?: DocumentIdentifier | readonly DocumentIdentifier[]): readonly Diagnostic[] {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = owner.client.apiRequest("getDeclarationDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
            function* (file?: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const files = file === undefined ? undefined
                    : Array.isArray(file) ? file
                    : [file];
                const data = yield* apiRequest("getDeclarationDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get program-wide diagnostics for the project, including compiler options diagnostics.
     */
    get getProgramDiagnostics(): {
        (): readonly Diagnostic[];
        gen(): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getProgramDiagnostics",
            function (): readonly Diagnostic[] {
                const data = owner.client.apiRequest("getProgramDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
            function* (): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getProgramDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get global (non-file-specific) semantic diagnostics for the project.
     */
    get getGlobalDiagnostics(): {
        (): readonly Diagnostic[];
        gen(): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getGlobalDiagnostics",
            function (): readonly Diagnostic[] {
                const data = owner.client.apiRequest("getGlobalDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
            function* (): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getGlobalDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Get config file parsing diagnostics for the project.
     */
    get getConfigFileParsingDiagnostics(): {
        (): readonly Diagnostic[];
        gen(): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConfigFileParsingDiagnostics",
            function (): readonly Diagnostic[] {
                const data = owner.client.apiRequest("getConfigFileParsingDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
            function* (): Generator<ProtocolRequest, readonly Diagnostic[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getConfigFileParsingDiagnostics", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ?? [];
            },
        );
    }

    /**
     * Emits files to the configured filesystem. Layer and host filesystems are
     * written through; full filesystems remain immutable and return emitted
     * files in {@link EmitResult.fileSystem}.
     */
    get emit(): {
        (emitOnly?: EmitOnly): EmitResult;
        gen(emitOnly?: EmitOnly): Generator<ProtocolRequest, EmitResult, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "emit",
            function (emitOnly?: EmitOnly): EmitResult {
                const response = owner.client.apiRequest("emit", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    emitOnly,
                });
                const fileSystem = response.emittedFilesContents.length
                    ? {
                        kind: "layer" as const,
                        files: Object.fromEntries(response.emittedFiles.map((fileName, index) => [fileName, response.emittedFilesContents[index]])),
                    }
                    : undefined;
                return {
                    emitSkipped: response.emitSkipped,
                    diagnostics: response.diagnostics,
                    emittedFiles: response.emittedFiles,
                    fileSystem,
                };
            },
            function* (emitOnly?: EmitOnly): Generator<ProtocolRequest, EmitResult, ProtocolResponse["result"]> {
                const response = yield* apiRequest("emit", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    emitOnly,
                });
                const fileSystem = response.emittedFilesContents.length
                    ? {
                        kind: "layer" as const,
                        files: Object.fromEntries(response.emittedFiles.map((fileName, index) => [fileName, response.emittedFilesContents[index]])),
                    }
                    : undefined;
                return {
                    emitSkipped: response.emitSkipped,
                    diagnostics: response.diagnostics,
                    emittedFiles: response.emittedFiles,
                    fileSystem,
                };
            },
        );
    }

    /**
     * Emits files and returns their contents without writing to the filesystem.
     */
    get emitToString(): {
        (emitOnly?: EmitOnly): EmitOutput;
        gen(emitOnly?: EmitOnly): Generator<ProtocolRequest, EmitOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "emitToString",
            function (emitOnly?: EmitOnly): EmitOutput {
                const response = owner.client.apiRequest("emitToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    emitOnly,
                });
                return toEmitOutput(response);
            },
            function* (emitOnly?: EmitOnly): Generator<ProtocolRequest, EmitOutput, ProtocolResponse["result"]> {
                const response = yield* apiRequest("emitToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    emitOnly,
                });
                return toEmitOutput(response);
            },
        );
    }

    /**
     * Gets JavaScript output for selected files regardless of project `noEmit`, `emitDeclarationOnly`, and `noEmitOnError` settings.
     */
    get getJavaScriptEmit(): {
        (files: readonly DocumentIdentifier[]): EmitOutput;
        gen(files: readonly DocumentIdentifier[]): Generator<ProtocolRequest, EmitOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getJavaScriptEmit",
            function (files: readonly DocumentIdentifier[]): EmitOutput {
                const response = owner.client.apiRequest("getJavaScriptEmit", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return toEmitOutput(response);
            },
            function* (files: readonly DocumentIdentifier[]): Generator<ProtocolRequest, EmitOutput, ProtocolResponse["result"]> {
                const response = yield* apiRequest("getJavaScriptEmit", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return toEmitOutput(response);
            },
        );
    }

    /**
     * Gets declaration output for selected files regardless of project `noEmit`, `declaration`, `emitDeclarationOnly`, and `noEmitOnError` settings.
     */
    get getDeclarationEmit(): {
        (files: readonly DocumentIdentifier[]): EmitOutput;
        gen(files: readonly DocumentIdentifier[]): Generator<ProtocolRequest, EmitOutput, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDeclarationEmit",
            function (files: readonly DocumentIdentifier[]): EmitOutput {
                const response = owner.client.apiRequest("getDeclarationEmit", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return toEmitOutput(response);
            },
            function* (files: readonly DocumentIdentifier[]): Generator<ProtocolRequest, EmitOutput, ProtocolResponse["result"]> {
                const response = yield* apiRequest("getDeclarationEmit", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files,
                });
                return toEmitOutput(response);
            },
        );
    }

    getProject(): Project<Id> {
        return this.project;
    }
}

export interface BuildOrchestratorOptions {
    cwd?: string | undefined;
    dry?: boolean;
    force?: boolean;
    verbose?: boolean;
    stopBuildOnErrors?: boolean;
    overrideCompilerOptions?: OverrideCompilerOptions;
}

export interface OverrideCompilerOptions {
    incremental?: boolean;
    assumeChangesOnlyAffectDirectDependencies?: boolean;
    declaration?: boolean;
    declarationMap?: boolean;
    emitDeclarationOnly?: boolean;
    sourceMap?: boolean;
    inlineSourceMap?: boolean;
    traceResolution?: boolean;
}

export class BuildOrchestrator {
    private client: Client;
    private id: number;
    private disposed = false;
    private disposePromise: void | undefined;
    private onDispose: () => void;

    /** @internal */
    static create(client: Client, orchestratorResponse: CreateBuildOrchestratorResponse, onDispose: () => void): BuildOrchestrator {
        return new BuildOrchestrator(client, orchestratorResponse, onDispose);
    }

    private constructor(
        client: Client,
        orchestratorResponse: CreateBuildOrchestratorResponse,
        onDispose: () => void,
    ) {
        this.client = client;
        this.id = orchestratorResponse.buildOrchestratorID;
        this.onDispose = onDispose;
    }

    [globalThis.Symbol.dispose](): void {
        this.dispose();
    }
    get dispose(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "dispose",
            function (): void {
                return owner.disposePromise ??= owner.disposeWorker();
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                return owner.disposePromise ??= yield* owner.disposeWorker.gen();
            },
        );
    }

    private get disposeWorker(): {
        (): void;
        gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "disposeWorker",
            function (): void {
                if (owner.disposed) return;
                owner.disposed = true;
                try {
                    owner.client.apiRequest("disposeBuildOrchestrator", {
                        buildOrchestratorID: owner.id,
                    });
                }
                finally {
                    owner.onDispose();
                }
            },
            function* (): Generator<ProtocolRequest, void, ProtocolResponse["result"]> {
                if (owner.disposed) return;
                owner.disposed = true;
                try {
                    yield* apiRequest("disposeBuildOrchestrator", {
                        buildOrchestratorID: owner.id,
                    });
                }
                finally {
                    owner.onDispose();
                }
            },
        );
    }

    get build(): {
        (project?: string): BuildResponse;
        gen(project?: string): Generator<ProtocolRequest, BuildResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "build",
            function (project?: string): BuildResponse {
                owner.ensureNotDisposed();
                const response = owner.client.apiRequest("build", {
                    buildOrchestratorID: owner.id,
                    ...(project !== undefined ? { project } : {}),
                });
                return response;
            },
            function* (project?: string): Generator<ProtocolRequest, BuildResponse, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                const response = yield* apiRequest("build", {
                    buildOrchestratorID: owner.id,
                    ...(project !== undefined ? { project } : {}),
                });
                return response;
            },
        );
    }
    get buildReferences(): {
        (project: string): BuildResponse;
        gen(project: string): Generator<ProtocolRequest, BuildResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "buildReferences",
            function (project: string): BuildResponse {
                owner.ensureNotDisposed();
                const response = owner.client.apiRequest("buildReferences", {
                    buildOrchestratorID: owner.id,
                    project,
                });
                return response;
            },
            function* (project: string): Generator<ProtocolRequest, BuildResponse, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                const response = yield* apiRequest("buildReferences", {
                    buildOrchestratorID: owner.id,
                    project,
                });
                return response;
            },
        );
    }
    get clean(): {
        (project?: string): CleanBuildResponse;
        gen(project?: string): Generator<ProtocolRequest, CleanBuildResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "clean",
            function (project?: string): CleanBuildResponse {
                owner.ensureNotDisposed();
                const response = owner.client.apiRequest("cleanBuild", {
                    buildOrchestratorID: owner.id,
                    ...(project !== undefined ? { project } : {}),
                });
                return response;
            },
            function* (project?: string): Generator<ProtocolRequest, CleanBuildResponse, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                const response = yield* apiRequest("cleanBuild", {
                    buildOrchestratorID: owner.id,
                    ...(project !== undefined ? { project } : {}),
                });
                return response;
            },
        );
    }
    get cleanReferences(): {
        (project?: string): CleanBuildResponse;
        gen(project?: string): Generator<ProtocolRequest, CleanBuildResponse, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "cleanReferences",
            function (project?: string): CleanBuildResponse {
                owner.ensureNotDisposed();
                const response = owner.client.apiRequest("cleanReferences", {
                    buildOrchestratorID: owner.id,
                    ...(project !== undefined ? { project } : {}),
                });
                return response;
            },
            function* (project?: string): Generator<ProtocolRequest, CleanBuildResponse, ProtocolResponse["result"]> {
                owner.ensureNotDisposed();
                const response = yield* apiRequest("cleanReferences", {
                    buildOrchestratorID: owner.id,
                    ...(project !== undefined ? { project } : {}),
                });
                return response;
            },
        );
    }

    isDisposed(): boolean {
        return this.disposed;
    }

    private ensureNotDisposed(): void {
        if (this.disposed) {
            throw new Error("Build orchestrator is disposed");
        }
    }
}

function toEmitOutput(response: ProtocolEmitOutputResponse): EmitOutput {
    const outputFiles = new Map<RootedFilePath, EmitOutputFile>();
    for (const { fileName, ...outputFile } of response.outputFiles) {
        outputFiles.set(fileName, outputFile);
    }
    return {
        emitSkipped: response.emitSkipped,
        diagnostics: response.diagnostics,
        outputFiles,
    };
}

// JSON cannot represent NaN/Infinity/-Infinity (they serialize as null), so encode
// them as sentinel strings here; the server decodes them back via
// numberLiteralValueFromJSON, mirroring literalValueToJSON's response-direction encoding.
function encodeNumberLiteralValue(value: number): number | string {
    if (value === Infinity) return "+Infinity";
    if (value === -Infinity) return "-Infinity";
    if (Number.isNaN(value)) return "NaN";
    return value;
}

function isNodeLocation(location: Node | DocumentPosition): location is Node {
    return !!(location as Node).kind;
}

export class Checker {
    /** Get the original symbols underlying a synthetic, instantiated, or mapped property. */
    get getRootSymbols(): {
        (symbol: Symbol): readonly Symbol[];
        gen(symbol: Symbol): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getRootSymbols",
            function (symbol: Symbol): readonly Symbol[] {
                const data = owner.client.apiRequest("getRootSymbols", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? data.map(symbol => owner.objectRegistry.getOrCreateSymbol(symbol)) : [];
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getRootSymbols", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? data.map(symbol => owner.objectRegistry.getOrCreateSymbol(symbol)) : [];
            },
        );
    }

    /** Get inferred or explicit signature type arguments; empty when the signature has no instantiation. */
    get getTypeArgumentsForResolvedSignature(): {
        (signature: Signature): readonly Type[];
        gen(signature: Signature): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeArgumentsForResolvedSignature",
            function (signature: Signature): readonly Type[] {
                return signature.getTypeArguments();
            },
            function* (signature: Signature): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                return yield* signature.getTypeArguments.gen();
            },
        );
    }

    /** Get the source type of an object/array assignment pattern, including nested patterns and for-of initializers. */
    get getTypeOfAssignmentPattern(): {
        (node: ObjectLiteralExpression | ArrayLiteralExpression): Type | undefined;
        gen(node: ObjectLiteralExpression | ArrayLiteralExpression): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeOfAssignmentPattern",
            function (node: ObjectLiteralExpression | ArrayLiteralExpression): Type | undefined {
                const data = owner.client.apiRequest("getTypeOfAssignmentPattern", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
            function* (node: ObjectLiteralExpression | ArrayLiteralExpression): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypeOfAssignmentPattern", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
        );
    }

    /** Get the distinct constructor parameter and instance property symbols of a parameter property. */
    get getSymbolsOfParameterPropertyDeclaration(): {
        (node: ParameterDeclaration): { parameter: Symbol; property: Symbol; };
        gen(node: ParameterDeclaration): Generator<ProtocolRequest, { parameter: Symbol; property: Symbol; }, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSymbolsOfParameterPropertyDeclaration",
            function (node: ParameterDeclaration): { parameter: Symbol; property: Symbol; } {
                const data = owner.client.apiRequest("getSymbolsOfParameterPropertyDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return {
                    parameter: owner.objectRegistry.getOrCreateSymbol(data.parameter),
                    property: owner.objectRegistry.getOrCreateSymbol(data.property),
                };
            },
            function* (node: ParameterDeclaration): Generator<ProtocolRequest, { parameter: Symbol; property: Symbol; }, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSymbolsOfParameterPropertyDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return {
                    parameter: owner.objectRegistry.getOrCreateSymbol(data.parameter),
                    property: owner.objectRegistry.getOrCreateSymbol(data.property),
                };
            },
        );
    }

    /** Whether the named property exists and is accessible at this access location. */
    get isValidPropertyAccess(): {
        (node: PropertyAccessExpression | QualifiedName | ImportTypeNode, propertyName: string): boolean;
        gen(node: PropertyAccessExpression | QualifiedName | ImportTypeNode, propertyName: string): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isValidPropertyAccess",
            function (node: PropertyAccessExpression | QualifiedName | ImportTypeNode, propertyName: string): boolean {
                return owner.client.apiRequest("isValidPropertyAccess", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                    propertyName,
                });
            },
            function* (node: PropertyAccessExpression | QualifiedName | ImportTypeNode, propertyName: string): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isValidPropertyAccess", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                    propertyName,
                });
            },
        );
    }

    /** Whether a parameter may be omitted, including defaults and untyped IIFE parameters. */
    get isOptionalParameter(): {
        (node: ParameterDeclaration): boolean;
        gen(node: ParameterDeclaration): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isOptionalParameter",
            function (node: ParameterDeclaration): boolean {
                return owner.client.apiRequest("isOptionalParameter", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
            },
            function* (node: ParameterDeclaration): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isOptionalParameter", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
            },
        );
    }

    private snapshotId: number;
    private project: Project;
    private objectRegistry: ProjectObjectRegistry;
    private wellKnownSymbols: { unknown: number; undefined: number; arguments: number; } | undefined;
    private wellKnownSignatures: { unknown: number; } | undefined;

    private get client(): Client {
        return this.project.api.client;
    }

    /** @internal */
    static create(snapshotId: number, project: Project, objectRegistry: ProjectObjectRegistry): Checker {
        return new Checker(snapshotId, project, objectRegistry);
    }

    private constructor(snapshotId: number, project: Project, objectRegistry: ProjectObjectRegistry) {
        this.snapshotId = snapshotId;
        this.project = project;
        this.objectRegistry = objectRegistry;
    }

    dispose(): void {
        this.objectRegistry.clear();
    }

    /** Get the merged symbol, or the original symbol if it has not been merged. */
    get getMergedSymbol(): {
        (symbol: Symbol): Symbol;
        gen(symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getMergedSymbol",
            function (symbol: Symbol): Symbol {
                const data = owner.client.apiRequest("getMergedSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateSymbol(data);
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getMergedSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateSymbol(data);
            },
        );
    }

    /**
     * Get a node's merged symbol. For a declaration, prefer
     * {@link Checker.getSymbolOfDeclaration} for a non-nullable result.
     */
    get getSymbolOfNode(): {
        (node: Node): Symbol | undefined;
        gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSymbolOfNode",
            function (node: Node): Symbol | undefined {
                const data = owner.client.apiRequest("getSymbolOfNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSymbolOfNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    /** Get a declaration's merged symbol. */
    get getSymbolOfDeclaration(): {
        (node: Declaration): Symbol;
        gen(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSymbolOfDeclaration",
            function (node: Declaration): Symbol {
                const data = owner.client.apiRequest("getSymbolOfDeclarationForChecker", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                // Declarations normally have symbols, but preserve unexpected null results at runtime.
                return (data && owner.objectRegistry.getOrCreateSymbol(data))!;
            },
            function* (node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSymbolOfDeclarationForChecker", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                // Declarations normally have symbols, but preserve unexpected null results at runtime.
                return (data && owner.objectRegistry.getOrCreateSymbol(data))!;
            },
        );
    }

    /** Get a symbol's merged parent, if any. */
    get getParentOfSymbol(): {
        (symbol: Symbol): Symbol | undefined;
        gen(symbol: Symbol): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getParentOfSymbol",
            function (symbol: Symbol): Symbol | undefined {
                const data = owner.client.apiRequest("getParentOfSymbolForChecker", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getParentOfSymbolForChecker", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    get getSymbolAtLocation(): {
        (node: Node): Symbol | undefined;
        (nodes: readonly Node[]): (Symbol | undefined)[];
        gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        gen(nodes: readonly Node[]): Generator<ProtocolRequest, (Symbol | undefined)[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getSymbolAtLocation(node: Node): Symbol | undefined;
        function getSymbolAtLocation(nodes: readonly Node[]): (Symbol | undefined)[];
        function getSymbolAtLocation(nodeOrNodes: Node | readonly Node[]): Symbol | (Symbol | undefined)[] | undefined {
            if (Array.isArray(nodeOrNodes)) {
                const data = owner.client.apiRequest("getSymbolsAtLocations", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    locations: nodeOrNodes.map(node => getNodeRequestHandle(node)),
                });
                return data.map(d => d ? owner.objectRegistry.getOrCreateSymbol(d) : undefined);
            }
            const data = owner.client.apiRequest("getSymbolAtLocation", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                location: getNodeRequestHandle(nodeOrNodes as Node),
            });
            return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
        }
        function gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        function gen(nodes: readonly Node[]): Generator<ProtocolRequest, (Symbol | undefined)[], ProtocolResponse["result"]>;
        function* gen(nodeOrNodes: Node | readonly Node[]): Generator<ProtocolRequest, Symbol | (Symbol | undefined)[] | undefined, ProtocolResponse["result"]> {
            if (Array.isArray(nodeOrNodes)) {
                const data = yield* apiRequest("getSymbolsAtLocations", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    locations: nodeOrNodes.map(node => getNodeRequestHandle(node)),
                });
                return data.map(d => d ? owner.objectRegistry.getOrCreateSymbol(d) : undefined);
            }
            const data = yield* apiRequest("getSymbolAtLocation", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                location: getNodeRequestHandle(nodeOrNodes as Node),
            });
            return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
        }
        return cacheGeneratorMethod(owner, "getSymbolAtLocation", getSymbolAtLocation, gen);
    }

    get getSymbolAtPosition(): {
        (file: DocumentIdentifier, position: number): Symbol | undefined;
        (file: DocumentIdentifier, positions: readonly number[]): (Symbol | undefined)[];
        gen(file: DocumentIdentifier, position: number): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        gen(file: DocumentIdentifier, positions: readonly number[]): Generator<ProtocolRequest, (Symbol | undefined)[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getSymbolAtPosition(file: DocumentIdentifier, position: number): Symbol | undefined;
        function getSymbolAtPosition(file: DocumentIdentifier, positions: readonly number[]): (Symbol | undefined)[];
        function getSymbolAtPosition(file: DocumentIdentifier, positionOrPositions: number | readonly number[]): Symbol | (Symbol | undefined)[] | undefined {
            if (typeof positionOrPositions === "number") {
                const data = owner.client.apiRequest("getSymbolAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    position: positionOrPositions,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            }
            const data = owner.client.apiRequest("getSymbolsAtPositions", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                file,
                positions: positionOrPositions,
            });
            return data.map(d => d ? owner.objectRegistry.getOrCreateSymbol(d) : undefined);
        }
        function gen(file: DocumentIdentifier, position: number): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        function gen(file: DocumentIdentifier, positions: readonly number[]): Generator<ProtocolRequest, (Symbol | undefined)[], ProtocolResponse["result"]>;
        function* gen(file: DocumentIdentifier, positionOrPositions: number | readonly number[]): Generator<ProtocolRequest, Symbol | (Symbol | undefined)[] | undefined, ProtocolResponse["result"]> {
            if (typeof positionOrPositions === "number") {
                const data = yield* apiRequest("getSymbolAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    position: positionOrPositions,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            }
            const data = yield* apiRequest("getSymbolsAtPositions", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                file,
                positions: positionOrPositions,
            });
            return data.map(d => d ? owner.objectRegistry.getOrCreateSymbol(d) : undefined);
        }
        return cacheGeneratorMethod(owner, "getSymbolAtPosition", getSymbolAtPosition, gen);
    }

    get getSymbolOfSourceFile(): {
        (file: DocumentIdentifier): Symbol | undefined;
        (files: readonly DocumentIdentifier[]): (Symbol | undefined)[];
        gen(file: DocumentIdentifier): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        gen(files: readonly DocumentIdentifier[]): Generator<ProtocolRequest, (Symbol | undefined)[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getSymbolOfSourceFile(file: DocumentIdentifier): Symbol | undefined;
        function getSymbolOfSourceFile(files: readonly DocumentIdentifier[]): (Symbol | undefined)[];
        function getSymbolOfSourceFile(fileOrFiles: DocumentIdentifier | readonly DocumentIdentifier[]): Symbol | (Symbol | undefined)[] | undefined {
            if (Array.isArray(fileOrFiles)) {
                const data = owner.client.apiRequest("getSymbolsOfSourceFiles", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files: fileOrFiles,
                });
                return data.map(d => d ? owner.objectRegistry.getOrCreateSymbol(d) : undefined);
            }
            const data = owner.client.apiRequest("getSymbolOfSourceFile", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                file: fileOrFiles as DocumentIdentifier,
            });
            return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
        }
        function gen(file: DocumentIdentifier): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
        function gen(files: readonly DocumentIdentifier[]): Generator<ProtocolRequest, (Symbol | undefined)[], ProtocolResponse["result"]>;
        function* gen(fileOrFiles: DocumentIdentifier | readonly DocumentIdentifier[]): Generator<ProtocolRequest, Symbol | (Symbol | undefined)[] | undefined, ProtocolResponse["result"]> {
            if (Array.isArray(fileOrFiles)) {
                const data = yield* apiRequest("getSymbolsOfSourceFiles", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    files: fileOrFiles,
                });
                return data.map(d => d ? owner.objectRegistry.getOrCreateSymbol(d) : undefined);
            }
            const data = yield* apiRequest("getSymbolOfSourceFile", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                file: fileOrFiles as DocumentIdentifier,
            });
            return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
        }
        return cacheGeneratorMethod(owner, "getSymbolOfSourceFile", getSymbolOfSourceFile, gen);
    }

    /**
     * Get the type of a symbol. Always returns a type; for symbols whose type
     * cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    get getTypeOfSymbol(): {
        (symbol: Symbol): Type;
        (symbols: readonly Symbol[]): Type[];
        gen(symbol: Symbol): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
        gen(symbols: readonly Symbol[]): Generator<ProtocolRequest, Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getTypeOfSymbol(symbol: Symbol): Type;
        function getTypeOfSymbol(symbols: readonly Symbol[]): Type[];
        function getTypeOfSymbol(symbolOrSymbols: Symbol | readonly Symbol[]): Type | Type[] {
            if (Array.isArray(symbolOrSymbols)) {
                const data = owner.client.apiRequest("getTypesOfSymbols", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbols: symbolOrSymbols.map(symbol => symbol.reference),
                });
                return data.map(d => owner.objectRegistry.getOrCreateType(d));
            }
            const data = owner.client.apiRequest("getTypeOfSymbol", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                symbol: (symbolOrSymbols as Symbol).reference,
            });
            return owner.objectRegistry.getOrCreateType(data);
        }
        function gen(symbol: Symbol): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
        function gen(symbols: readonly Symbol[]): Generator<ProtocolRequest, Type[], ProtocolResponse["result"]>;
        function* gen(symbolOrSymbols: Symbol | readonly Symbol[]): Generator<ProtocolRequest, Type | Type[], ProtocolResponse["result"]> {
            if (Array.isArray(symbolOrSymbols)) {
                const data = yield* apiRequest("getTypesOfSymbols", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbols: symbolOrSymbols.map(symbol => symbol.reference),
                });
                return data.map(d => owner.objectRegistry.getOrCreateType(d));
            }
            const data = yield* apiRequest("getTypeOfSymbol", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                symbol: (symbolOrSymbols as Symbol).reference,
            });
            return owner.objectRegistry.getOrCreateType(data);
        }
        return cacheGeneratorMethod(owner, "getTypeOfSymbol", getTypeOfSymbol, gen);
    }

    /**
     * Get the declared type of a symbol. Always returns a type; for symbols whose
     * declared type cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    get getDeclaredTypeOfSymbol(): {
        (symbol: Symbol): Type;
        gen(symbol: Symbol): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDeclaredTypeOfSymbol",
            function (symbol: Symbol): Type {
                const data = owner.client.apiRequest("getDeclaredTypeOfSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getDeclaredTypeOfSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /**
     * Get the type of a symbol, excluding the missing type when
     * `exactOptionalPropertyTypes: true` is set; for symbols whose
     * type cannot be determined the checker yields the error type
     * (use {@link Type.isErrorType} to detect it).
     */
    get getNonMissingTypeOfSymbol(): {
        (symbol: Symbol): Type;
        gen(symbol: Symbol): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNonMissingTypeOfSymbol",
            function (symbol: Symbol): Type {
                const data = owner.client.apiRequest("getNonMissingTypeOfSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getNonMissingTypeOfSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    get getReferencesToSymbolInFile(): {
        (file: DocumentIdentifier, symbol: Symbol): NodeHandle[];
        gen(file: DocumentIdentifier, symbol: Symbol): Generator<ProtocolRequest, NodeHandle[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getReferencesToSymbolInFile",
            function (file: DocumentIdentifier, symbol: Symbol): NodeHandle[] {
                const data = owner.client.apiRequest("getReferencesToSymbolInFile", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    symbol: symbol.reference,
                });
                return (data ?? []).map(h => owner.objectRegistry.createNodeHandle(h));
            },
            function* (file: DocumentIdentifier, symbol: Symbol): Generator<ProtocolRequest, NodeHandle[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getReferencesToSymbolInFile", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    symbol: symbol.reference,
                });
                return (data ?? []).map(h => owner.objectRegistry.createNodeHandle(h));
            },
        );
    }

    /**
     * Get the type at a node location. Always returns a type; for nodes whose
     * type cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    get getTypeAtLocation(): {
        (node: Node): Type;
        (nodes: readonly Node[]): Type[];
        gen(node: Node): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
        gen(nodes: readonly Node[]): Generator<ProtocolRequest, Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getTypeAtLocation(node: Node): Type;
        function getTypeAtLocation(nodes: readonly Node[]): Type[];
        function getTypeAtLocation(nodeOrNodes: Node | readonly Node[]): Type | Type[] {
            if (Array.isArray(nodeOrNodes)) {
                const data = owner.client.apiRequest("getTypeAtLocations", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    locations: nodeOrNodes.map(node => getNodeRequestHandle(node)),
                });
                return data.map(d => owner.objectRegistry.getOrCreateType(d));
            }
            const data = owner.client.apiRequest("getTypeAtLocation", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                location: getNodeRequestHandle(nodeOrNodes as Node),
            });
            return owner.objectRegistry.getOrCreateType(data);
        }
        function gen(node: Node): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
        function gen(nodes: readonly Node[]): Generator<ProtocolRequest, Type[], ProtocolResponse["result"]>;
        function* gen(nodeOrNodes: Node | readonly Node[]): Generator<ProtocolRequest, Type | Type[], ProtocolResponse["result"]> {
            if (Array.isArray(nodeOrNodes)) {
                const data = yield* apiRequest("getTypeAtLocations", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    locations: nodeOrNodes.map(node => getNodeRequestHandle(node)),
                });
                return data.map(d => owner.objectRegistry.getOrCreateType(d));
            }
            const data = yield* apiRequest("getTypeAtLocation", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                location: getNodeRequestHandle(nodeOrNodes as Node),
            });
            return owner.objectRegistry.getOrCreateType(data);
        }
        return cacheGeneratorMethod(owner, "getTypeAtLocation", getTypeAtLocation, gen);
    }

    get getSignaturesOfType(): {
        (type: Type, kind: SignatureKind): readonly Signature[];
        gen(type: Type, kind: SignatureKind): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSignaturesOfType",
            function (type: Type, kind: SignatureKind): readonly Signature[] {
                return kind === SignatureKind.Call ? type.getCallSignatures() : type.getConstructSignatures();
            },
            function* (type: Type, kind: SignatureKind): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]> {
                return kind === SignatureKind.Call ? (yield* type.getCallSignatures.gen()) : (yield* type.getConstructSignatures.gen());
            },
        );
    }

    /**
     * Get the resolved signature of a call-like expression. Always returns a
     * signature; when a call cannot be resolved the checker yields the unknown
     * signature (use {@link Checker.isUnknownSignature} to detect it).
     */
    get getResolvedSignature(): {
        (node: Node): Signature;
        gen(node: Node): Generator<ProtocolRequest, Signature, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getResolvedSignature",
            function (node: Node): Signature {
                const data = owner.client.apiRequest("getResolvedSignature", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return owner.objectRegistry.getOrCreateSignature(data);
            },
            function* (node: Node): Generator<ProtocolRequest, Signature, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getResolvedSignature", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return owner.objectRegistry.getOrCreateSignature(data);
            },
        );
    }

    get getTypeAtPosition(): {
        (file: DocumentIdentifier, position: number): Type | undefined;
        (file: DocumentIdentifier, positions: readonly number[]): (Type | undefined)[];
        gen(file: DocumentIdentifier, position: number): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
        gen(file: DocumentIdentifier, positions: readonly number[]): Generator<ProtocolRequest, (Type | undefined)[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        function getTypeAtPosition(file: DocumentIdentifier, position: number): Type | undefined;
        function getTypeAtPosition(file: DocumentIdentifier, positions: readonly number[]): (Type | undefined)[];
        function getTypeAtPosition(file: DocumentIdentifier, positionOrPositions: number | readonly number[]): Type | (Type | undefined)[] | undefined {
            if (typeof positionOrPositions === "number") {
                const data = owner.client.apiRequest("getTypeAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    position: positionOrPositions,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            }
            const data = owner.client.apiRequest("getTypesAtPositions", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                file,
                positions: positionOrPositions,
            });
            return data.map(d => d ? owner.objectRegistry.getOrCreateType(d) : undefined);
        }
        function gen(file: DocumentIdentifier, position: number): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
        function gen(file: DocumentIdentifier, positions: readonly number[]): Generator<ProtocolRequest, (Type | undefined)[], ProtocolResponse["result"]>;
        function* gen(file: DocumentIdentifier, positionOrPositions: number | readonly number[]): Generator<ProtocolRequest, Type | (Type | undefined)[] | undefined, ProtocolResponse["result"]> {
            if (typeof positionOrPositions === "number") {
                const data = yield* apiRequest("getTypeAtPosition", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    file,
                    position: positionOrPositions,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            }
            const data = yield* apiRequest("getTypesAtPositions", {
                snapshot: owner.snapshotId,
                project: owner.project.handle,
                file,
                positions: positionOrPositions,
            });
            return data.map(d => d ? owner.objectRegistry.getOrCreateType(d) : undefined);
        }
        return cacheGeneratorMethod(owner, "getTypeAtPosition", getTypeAtPosition, gen);
    }

    get resolveName(): {
        (name: string, meaning: SymbolFlags, location?: Node | DocumentPosition, excludeGlobals?: boolean): Symbol | undefined;
        gen(name: string, meaning: SymbolFlags, location?: Node | DocumentPosition, excludeGlobals?: boolean): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "resolveName",
            function (name: string, meaning: SymbolFlags, location?: Node | DocumentPosition, excludeGlobals?: boolean): Symbol | undefined {
                // Distinguish Node (has `kind`) from DocumentPosition (has `document` and `position`)
                const isNode = location && isNodeLocation(location);
                const data = owner.client.apiRequest("resolveName", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    name,
                    meaning,
                    location: isNode ? getNodeRequestHandle(location) : undefined,
                    file: !isNode && location ? location.document : undefined,
                    position: !isNode && location ? location.position : undefined,
                    excludeGlobals,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (name: string, meaning: SymbolFlags, location?: Node | DocumentPosition, excludeGlobals?: boolean): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                // Distinguish Node (has `kind`) from DocumentPosition (has `document` and `position`)
                const isNode = location && isNodeLocation(location);
                const data = yield* apiRequest("resolveName", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    name,
                    meaning,
                    location: isNode ? getNodeRequestHandle(location) : undefined,
                    file: !isNode && location ? location.document : undefined,
                    position: !isNode && location ? location.position : undefined,
                    excludeGlobals,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    /**
     * Returns all symbols with the given meaning that are visible at `location`.
     */
    get getSymbolsInScope(): {
        (location: Node | DocumentPosition, meaning: SymbolFlags): readonly Symbol[];
        gen(location: Node | DocumentPosition, meaning: SymbolFlags): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSymbolsInScope",
            function (location: Node | DocumentPosition, meaning: SymbolFlags): readonly Symbol[] {
                // Distinguish Node (has `kind`) from DocumentPosition (has `document` and `position`)
                const isNode = isNodeLocation(location);
                const data = owner.client.apiRequest("getSymbolsInScope", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    meaning,
                    location: isNode ? getNodeRequestHandle(location) : undefined,
                    file: isNode ? undefined : location.document,
                    position: isNode ? undefined : location.position,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
            function* (location: Node | DocumentPosition, meaning: SymbolFlags): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                // Distinguish Node (has `kind`) from DocumentPosition (has `document` and `position`)
                const isNode = isNodeLocation(location);
                const data = yield* apiRequest("getSymbolsInScope", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    meaning,
                    location: isNode ? getNodeRequestHandle(location) : undefined,
                    file: isNode ? undefined : location.document,
                    position: isNode ? undefined : location.position,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
        );
    }

    get getResolvedSymbol(): {
        (node: Identifier): Symbol | undefined;
        gen(node: Identifier): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getResolvedSymbol",
            function (node: Identifier): Symbol | undefined {
                const text = node.text;
                if (!text) return undefined;
                return owner.resolveName(text, SymbolFlags.Value | SymbolFlags.ExportValue, node);
            },
            function* (node: Identifier): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const text = node.text;
                if (!text) return undefined;
                return yield* owner.resolveName.gen(text, SymbolFlags.Value | SymbolFlags.ExportValue, node);
            },
        );
    }

    get getContextualType(): {
        (node: Expression): Type | undefined;
        gen(node: Expression): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getContextualType",
            function (node: Expression): Type | undefined {
                const data = owner.client.apiRequest("getContextualType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
            function* (node: Expression): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getContextualType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
        );
    }

    get getContextualTypeForArgumentAtIndex(): {
        (node: CallLikeExpression, argIndex: number): Type | undefined;
        gen(node: CallLikeExpression, argIndex: number): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getContextualTypeForArgumentAtIndex",
            function (node: CallLikeExpression, argIndex: number): Type | undefined {
                const data = owner.client.apiRequest("getContextualTypeForArgument", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                    index: argIndex,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
            function* (node: CallLikeExpression, argIndex: number): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getContextualTypeForArgument", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                    index: argIndex,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
        );
    }

    get getAwaitedType(): {
        (type: Type): Type | undefined;
        gen(type: Type): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getAwaitedType",
            function (type: Type): Type | undefined {
                const data = owner.client.apiRequest("getAwaitedType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
            function* (type: Type): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getAwaitedType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
        );
    }

    /** Get the base type of a literal type (e.g. `number` for `42`). Always returns a type. */
    get getBaseTypeOfLiteralType(): {
        (type: Type): Type;
        gen(type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBaseTypeOfLiteralType",
            function (type: Type): Type {
                const data = owner.client.apiRequest("getBaseTypeOfLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getBaseTypeOfLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /** Get the type with `null` and `undefined` removed. Always returns a type. */
    get getNonNullableType(): {
        (type: Type): Type;
        gen(type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNonNullableType",
            function (type: Type): Type {
                return type.getNonNullableType();
            },
            function* (type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* type.getNonNullableType.gen();
            },
        );
    }

    /** Get the negation of a type. Always returns a type. */
    get getNegatedType(): {
        (type: Type): Type;
        gen(type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNegatedType",
            function (type: Type): Type {
                return type.getNegatedType();
            },
            function* (type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* type.getNegatedType.gen();
            },
        );
    }

    /**
     * Add `undefined` and/or `null` to a type, as indicated by `flags` (a combination of
     * {@link TypeFlags.Undefined} and {@link TypeFlags.Null}). Always returns a type.
     */
    get getNullableType(): {
        (type: Type, flags: TypeFlags): Type;
        gen(type: Type, flags: TypeFlags): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNullableType",
            function (type: Type, flags: TypeFlags): Type {
                const data = owner.client.apiRequest("getNullableType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    flags,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (type: Type, flags: TypeFlags): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getNullableType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    flags,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /**
     * Get the type for a type node. Always returns a type; for type nodes whose
     * type cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    get getTypeFromTypeNode(): {
        (node: TypeNode): Type;
        gen(node: TypeNode): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeFromTypeNode",
            function (node: TypeNode): Type {
                const data = owner.client.apiRequest("getTypeFromTypeNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (node: TypeNode): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypeFromTypeNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /** Get the widened type. Always returns a type. */
    get getWidenedType(): {
        (type: Type): Type;
        gen(type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getWidenedType",
            function (type: Type): Type {
                const data = owner.client.apiRequest("getWidenedType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getWidenedType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /**
     * Get the type of the parameter at the given index in a signature. Always
     * returns a type; an out-of-range index yields the `any` type.
     */
    get getParameterType(): {
        (signature: Signature, index: number): Type;
        gen(signature: Signature, index: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getParameterType",
            function (signature: Signature, index: number): Type {
                const data = owner.client.apiRequest("getParameterType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                    index,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (signature: Signature, index: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getParameterType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                    index,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    get isArrayLikeType(): {
        (type: Type): boolean;
        gen(type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isArrayLikeType",
            function (type: Type): boolean {
                return owner.client.apiRequest("isArrayLikeType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
            },
            function* (type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isArrayLikeType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
            },
        );
    }

    get isTypeAssignableTo(): {
        (source: Type, target: Type): boolean;
        gen(source: Type, target: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isTypeAssignableTo",
            function (source: Type, target: Type): boolean {
                return owner.client.apiRequest("isTypeAssignableTo", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    source: source.id,
                    target: target.id,
                });
            },
            function* (source: Type, target: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isTypeAssignableTo", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    source: source.id,
                    target: target.id,
                });
            },
        );
    }

    get getShorthandAssignmentValueSymbol(): {
        (node: Node): Symbol | undefined;
        gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getShorthandAssignmentValueSymbol",
            function (node: Node): Symbol | undefined {
                const data = owner.client.apiRequest("getShorthandAssignmentValueSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getShorthandAssignmentValueSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    /**
     * Get the type of a symbol as narrowed at a specific location. Always returns
     * a type; for symbols whose type cannot be determined the checker yields the
     * error type (use {@link Type.isErrorType} to detect it).
     */
    get getTypeOfSymbolAtLocation(): {
        (symbol: Symbol, location: Node): Type;
        gen(symbol: Symbol, location: Node): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeOfSymbolAtLocation",
            function (symbol: Symbol, location: Node): Type {
                const data = owner.client.apiRequest("getTypeOfSymbolAtLocation", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: getNodeRequestHandle(location),
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (symbol: Symbol, location: Node): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypeOfSymbolAtLocation", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: getNodeRequestHandle(location),
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    private get getIntrinsicType(): {
        (method: IntrinsicTypeMethod): Type;
        gen(method: IntrinsicTypeMethod): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getIntrinsicType",
            function (method: IntrinsicTypeMethod): Type {
                const data = owner.client.apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (method: IntrinsicTypeMethod): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest(method, {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    get getAnyType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getAnyType",
            function (): Type {
                return owner.getIntrinsicType("getAnyType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getAnyType");
            },
        );
    }
    get getStringType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getStringType",
            function (): Type {
                return owner.getIntrinsicType("getStringType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getStringType");
            },
        );
    }
    get getNumberType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNumberType",
            function (): Type {
                return owner.getIntrinsicType("getNumberType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getNumberType");
            },
        );
    }
    get getBooleanType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBooleanType",
            function (): Type {
                return owner.getIntrinsicType("getBooleanType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getBooleanType");
            },
        );
    }
    get getVoidType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getVoidType",
            function (): Type {
                return owner.getIntrinsicType("getVoidType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getVoidType");
            },
        );
    }
    get getUndefinedType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getUndefinedType",
            function (): Type {
                return owner.getIntrinsicType("getUndefinedType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getUndefinedType");
            },
        );
    }
    get getNullType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNullType",
            function (): Type {
                return owner.getIntrinsicType("getNullType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getNullType");
            },
        );
    }
    get getNeverType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNeverType",
            function (): Type {
                return owner.getIntrinsicType("getNeverType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getNeverType");
            },
        );
    }
    get getUnknownType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getUnknownType",
            function (): Type {
                return owner.getIntrinsicType("getUnknownType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getUnknownType");
            },
        );
    }
    get getBigIntType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBigIntType",
            function (): Type {
                return owner.getIntrinsicType("getBigIntType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getBigIntType");
            },
        );
    }
    get getESSymbolType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getESSymbolType",
            function (): Type {
                return owner.getIntrinsicType("getESSymbolType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getESSymbolType");
            },
        );
    }
    get getNonPrimitiveType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNonPrimitiveType",
            function (): Type {
                return owner.getIntrinsicType("getNonPrimitiveType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getNonPrimitiveType");
            },
        );
    }
    get getFalseType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getFalseType",
            function (): Type {
                return owner.getIntrinsicType("getFalseType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getFalseType");
            },
        );
    }
    get getTrueType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTrueType",
            function (): Type {
                return owner.getIntrinsicType("getTrueType");
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.getIntrinsicType.gen("getTrueType");
            },
        );
    }

    /** Get (or create) the singleton type for a string literal value. Always returns a type. */
    get getStringLiteralType(): {
        (value: string): Type;
        gen(value: string): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getStringLiteralType",
            function (value: string): Type {
                const data = owner.client.apiRequest("getStringLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    value,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (value: string): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getStringLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    value,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /** Get (or create) the singleton type for a numeric literal value. Always returns a type. */
    get getNumberLiteralType(): {
        (value: number): Type;
        gen(value: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNumberLiteralType",
            function (value: number): Type {
                const data = owner.client.apiRequest("getNumberLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    value: encodeNumberLiteralValue(value),
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (value: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getNumberLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    value: encodeNumberLiteralValue(value),
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    /** Get (or create) the singleton type for a bigint literal value. Always returns a type. */
    get getBigIntLiteralType(): {
        (value: bigint): Type;
        gen(value: bigint): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBigIntLiteralType",
            function (value: bigint): Type {
                const negative = value < 0n;
                const absValue = negative ? -value : value;
                const base10Value = absValue === 0n ? "" : absValue.toString();
                const data = owner.client.apiRequest("getBigIntLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    negative,
                    base10Value,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (value: bigint): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const negative = value < 0n;
                const absValue = negative ? -value : value;
                const base10Value = absValue === 0n ? "" : absValue.toString();
                const data = yield* apiRequest("getBigIntLiteralType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    negative,
                    base10Value,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    get getJsxIntrinsicTagNamesAt(): {
        (location: Node): readonly Symbol[];
        gen(location: Node): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getJsxIntrinsicTagNamesAt",
            function (location: Node): readonly Symbol[] {
                const data = owner.client.apiRequest("getJsxIntrinsicTagNamesAt", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(location),
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
            function* (location: Node): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getJsxIntrinsicTagNamesAt", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(location),
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
        );
    }

    /**
     * Look up a private identifier (e.g. `"#foo"`, including the leading `#`) lexically in scope
     * at `location`, and if found, return the corresponding property of `type`.
     */
    get getPrivateIdentifierPropertyOfType(): {
        (type: Type, name: string, location: Node): Symbol | undefined;
        gen(type: Type, name: string, location: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getPrivateIdentifierPropertyOfType",
            function (type: Type, name: string, location: Node): Symbol | undefined {
                const data = owner.client.apiRequest("getPrivateIdentifierPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    name,
                    location: getNodeRequestHandle(location),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (type: Type, name: string, location: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getPrivateIdentifierPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    name,
                    location: getNodeRequestHandle(location),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    get typeToTypeNode(): {
        (type: Type, enclosingDeclaration?: Node, flags?: number): TypeNode | undefined;
        gen(type: Type, enclosingDeclaration?: Node, flags?: number): Generator<ProtocolRequest, TypeNode | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "typeToTypeNode",
            function (type: Type, enclosingDeclaration?: Node, flags?: number): TypeNode | undefined {
                const binaryData = owner.client.apiRequestBinary("typeToTypeNode", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as TypeNode;
            },
            function* (type: Type, enclosingDeclaration?: Node, flags?: number): Generator<ProtocolRequest, TypeNode | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("typeToTypeNode", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        type: type.id,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as TypeNode;
            },
        );
    }

    get signatureToSignatureDeclaration(): {
        (signature: Signature, kind: SyntaxKind, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Node | undefined;
        gen(signature: Signature, kind: SyntaxKind, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, Node | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "signatureToSignatureDeclaration",
            function (signature: Signature, kind: SyntaxKind, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Node | undefined {
                const binaryData = owner.client.apiRequestBinary("signatureToSignatureDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                    kind,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData);
            },
            function* (signature: Signature, kind: SyntaxKind, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, Node | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("signatureToSignatureDeclaration", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        signature: signature.id,
                        kind,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData);
            },
        );
    }

    get symbolToEntityName(): {
        (symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): EntityName | undefined;
        gen(symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, EntityName | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "symbolToEntityName",
            function (symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): EntityName | undefined {
                const binaryData = owner.client.apiRequestBinary("symbolToEntityName", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    meaning,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as EntityName;
            },
            function* (symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, EntityName | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("symbolToEntityName", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        symbol: symbol.reference,
                        meaning,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as EntityName;
            },
        );
    }

    get symbolToExpression(): {
        (symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Expression | undefined;
        gen(symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, Expression | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "symbolToExpression",
            function (symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Expression | undefined {
                const binaryData = owner.client.apiRequestBinary("symbolToExpression", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    meaning,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as Expression;
            },
            function* (symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, Expression | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("symbolToExpression", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        symbol: symbol.reference,
                        meaning,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as Expression;
            },
        );
    }

    get symbolToParameterDeclaration(): {
        (symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): ParameterDeclaration | undefined;
        gen(symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, ParameterDeclaration | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "symbolToParameterDeclaration",
            function (symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): ParameterDeclaration | undefined {
                const binaryData = owner.client.apiRequestBinary("symbolToParameterDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as ParameterDeclaration;
            },
            function* (symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, ParameterDeclaration | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("symbolToParameterDeclaration", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        symbol: symbol.reference,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as ParameterDeclaration;
            },
        );
    }

    get symbolToTypeParameterDeclarations(): {
        (symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): readonly TypeParameterDeclaration[] | undefined;
        gen(symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, readonly TypeParameterDeclaration[] | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "symbolToTypeParameterDeclarations",
            function (symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): readonly TypeParameterDeclaration[] | undefined {
                const data = owner.client.apiRequest("symbolToTypeParameterDeclarations", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                return data?.length ? data.map(node => decodeNode(sourceFileResponseToUint8Array(node)!) as TypeParameterDeclaration) : undefined;
            },
            function* (symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, readonly TypeParameterDeclaration[] | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("symbolToTypeParameterDeclarations", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                return data?.length ? data.map(node => decodeNode(sourceFileResponseToUint8Array(node)!) as TypeParameterDeclaration) : undefined;
            },
        );
    }

    get typeParameterToDeclaration(): {
        (parameter: TypeParameter, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): TypeParameterDeclaration | undefined;
        gen(parameter: TypeParameter, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, TypeParameterDeclaration | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "typeParameterToDeclaration",
            function (parameter: TypeParameter, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): TypeParameterDeclaration | undefined {
                const binaryData = owner.client.apiRequestBinary("typeParameterToDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: parameter.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as TypeParameterDeclaration;
            },
            function* (parameter: TypeParameter, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, TypeParameterDeclaration | undefined, ProtocolResponse["result"]> {
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("typeParameterToDeclaration", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        type: parameter.id,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as TypeParameterDeclaration;
            },
        );
    }

    get indexInfoToIndexSignatureDeclaration(): {
        (info: IndexInfo, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): IndexSignatureDeclaration | undefined;
        gen(info: IndexInfo, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, IndexSignatureDeclaration | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "indexInfoToIndexSignatureDeclaration",
            function (info: IndexInfo, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): IndexSignatureDeclaration | undefined {
                const declaration = info.declaration ? info.declaration.resolve(owner.project) : undefined;
                const binaryData = owner.client.apiRequestBinary("indexInfoToIndexSignatureDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    keyType: info.keyType.id,
                    valueType: info.valueType.id,
                    isReadonly: info.isReadonly,
                    declaration: declaration ? getNodeRequestHandle(declaration) : undefined,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as IndexSignatureDeclaration;
            },
            function* (info: IndexInfo, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Generator<ProtocolRequest, IndexSignatureDeclaration | undefined, ProtocolResponse["result"]> {
                const declaration = info.declaration ? (yield* info.declaration.resolve.gen(owner.project)) : undefined;
                const binaryData = sourceFileResponseToUint8Array(
                    yield* apiRequest("indexInfoToIndexSignatureDeclaration", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        keyType: info.keyType.id,
                        valueType: info.valueType.id,
                        isReadonly: info.isReadonly,
                        declaration: declaration ? getNodeRequestHandle(declaration) : undefined,
                        location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                        flags,
                    }),
                );
                if (!binaryData) return undefined;
                return decodeNode(binaryData) as IndexSignatureDeclaration;
            },
        );
    }

    get typePredicateToString(): {
        (predicate: TypePredicate, enclosingDeclaration?: Node, flags?: TypeFormatFlags): string;
        gen(predicate: TypePredicate, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "typePredicateToString",
            function (predicate: TypePredicate, enclosingDeclaration?: Node, flags?: TypeFormatFlags): string {
                return owner.client.apiRequest("typePredicateToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    kind: predicate.kind,
                    parameterName: predicate.parameterName,
                    parameterIndex: predicate.parameterIndex,
                    type: predicate.type?.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
            },
            function* (predicate: TypePredicate, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* apiRequest("typePredicateToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    kind: predicate.kind,
                    parameterName: predicate.parameterName,
                    parameterIndex: predicate.parameterIndex,
                    type: predicate.type?.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
            },
        );
    }

    /** Formats a call or construct signature, using the signature's own kind. */
    get signatureToString(): {
        (signature: Signature, enclosingDeclaration?: Node, flags?: TypeFormatFlags): string;
        gen(signature: Signature, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "signatureToString",
            function (signature: Signature, enclosingDeclaration?: Node, flags?: TypeFormatFlags): string {
                return owner.client.apiRequest("signatureToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
            },
            function* (signature: Signature, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* apiRequest("signatureToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
            },
        );
    }

    /** Formats a symbol, optionally qualifying its name relative to an enclosing declaration. */
    get symbolToString(): {
        (symbol: Symbol, enclosingDeclaration?: Node, meaning?: SymbolFlags, flags?: SymbolFormatFlags): string;
        gen(symbol: Symbol, enclosingDeclaration?: Node, meaning?: SymbolFlags, flags?: SymbolFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "symbolToString",
            function (symbol: Symbol, enclosingDeclaration?: Node, meaning?: SymbolFlags, flags?: SymbolFormatFlags): string {
                return owner.client.apiRequest("symbolToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    meaning,
                    flags,
                });
            },
            function* (symbol: Symbol, enclosingDeclaration?: Node, meaning?: SymbolFlags, flags?: SymbolFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* apiRequest("symbolToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    meaning,
                    flags,
                });
            },
        );
    }

    get typeToString(): {
        (type: Type, enclosingDeclaration?: Node, flags?: TypeFormatFlags): string;
        gen(type: Type, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "typeToString",
            function (type: Type, enclosingDeclaration?: Node, flags?: TypeFormatFlags): string {
                const result = owner.client.apiRequest("typeToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (typeof result !== "string") throw new TypeError("typeToString returned a non-string result");
                return result;
            },
            function* (type: Type, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                const result = yield* apiRequest("typeToString", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
                    flags,
                });
                if (typeof result !== "string") throw new TypeError("typeToString returned a non-string result");
                return result;
            },
        );
    }

    get isContextSensitive(): {
        (node: Node): boolean;
        gen(node: Node): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isContextSensitive",
            function (node: Node): boolean {
                return owner.client.apiRequest("isContextSensitive", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
            },
            function* (node: Node): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isContextSensitive", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
            },
        );
    }

    get isArrayType(): {
        (type: Type): boolean;
        gen(type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isArrayType",
            function (type: Type): boolean {
                return owner.client.apiRequest("isArrayType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
            },
            function* (type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isArrayType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
            },
        );
    }

    get isTupleType(): {
        (type: Type): boolean;
        gen(type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isTupleType",
            function (type: Type): boolean {
                return type.isTupleType();
            },
            function* (type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return type.isTupleType();
            },
        );
    }

    get isTupleTypeTarget(): {
        (type: Type): boolean;
        gen(type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isTupleTypeTarget",
            function (type: Type): boolean {
                return type.isTupleTypeTarget();
            },
            function* (type: Type): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return type.isTupleTypeTarget();
            },
        );
    }

    /**
     * The following symbols are considered read-only:
     * - Properties with a `readonly` modifier
     * - Variables declared with `const`
     * - Get accessors without matching set accessors
     * - Enum members
     * - `Object.defineProperty` assignments with `writable: false` or no setter
     * - Unions and intersections of the above
     */
    get isReadonlySymbol(): {
        (symbol: Symbol): boolean;
        gen(symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isReadonlySymbol",
            function (symbol: Symbol): boolean {
                return owner.client.apiRequest("isReadonlySymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isReadonlySymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
            },
        );
    }

    /**
     * Returns `true` if the function-like declaration is the implementation
     * signature of a set of overloads (i.e. it has a body and is not a
     * get/set accessor).
     */
    get isImplementationOfOverload(): {
        (node: Node): boolean;
        gen(node: Node): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isImplementationOfOverload",
            function (node: Node): boolean {
                return owner.client.apiRequest("isImplementationOfOverload", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
            },
            function* (node: Node): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return yield* apiRequest("isImplementationOfOverload", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
            },
        );
    }

    /**
     * Get the property symbol corresponding to an identifier in a destructuring
     * assignment or `for..of` statement, e.g. `a` in `({ property1: a } = obj)`.
     */
    get getPropertySymbolOfDestructuringAssignment(): {
        (location: Identifier): Symbol | undefined;
        gen(location: Identifier): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getPropertySymbolOfDestructuringAssignment",
            function (location: Identifier): Symbol | undefined {
                const data = owner.client.apiRequest("getPropertySymbolOfDestructuringAssignment", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(location),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (location: Identifier): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getPropertySymbolOfDestructuringAssignment", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(location),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    /** Get all ambient modules declared in the program (e.g. `declare module "foo" { ... }`). */
    get getAmbientModules(): {
        (): readonly Symbol[];
        gen(): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getAmbientModules",
            function (): readonly Symbol[] {
                const data = owner.client.apiRequest("getAmbientModules", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
            function* (): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getAmbientModules", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
        );
    }

    /** Get the return type of a signature. Always returns a type. */
    get getReturnTypeOfSignature(): {
        (signature: Signature): Type;
        gen(signature: Signature): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getReturnTypeOfSignature",
            function (signature: Signature): Type {
                return signature.getReturnType();
            },
            function* (signature: Signature): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* signature.getReturnType.gen();
            },
        );
    }

    /**
     * Get the rest type of a signature. Always returns a type; a signature with
     * no rest parameter yields the `any` type.
     */
    get getRestTypeOfSignature(): {
        (signature: Signature): Type;
        gen(signature: Signature): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getRestTypeOfSignature",
            function (signature: Signature): Type {
                const data = owner.client.apiRequest("getRestTypeOfSignature", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
            function* (signature: Signature): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getRestTypeOfSignature", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                });
                return owner.objectRegistry.getOrCreateType(data);
            },
        );
    }

    get getTypePredicateOfSignature(): {
        (signature: Signature): TypePredicate | undefined;
        gen(signature: Signature): Generator<ProtocolRequest, TypePredicate | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypePredicateOfSignature",
            function (signature: Signature): TypePredicate | undefined {
                const data = owner.client.apiRequest("getTypePredicateOfSignature", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                });
                if (!data) return undefined;
                return {
                    kind: data.kind,
                    parameterIndex: data.parameterIndex,
                    parameterName: data.parameterName,
                    type: data.type ? owner.objectRegistry.getOrCreateType(data.type) : undefined,
                } as TypePredicate;
            },
            function* (signature: Signature): Generator<ProtocolRequest, TypePredicate | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypePredicateOfSignature", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    signature: signature.id,
                });
                if (!data) return undefined;
                return {
                    kind: data.kind,
                    parameterIndex: data.parameterIndex,
                    parameterName: data.parameterName,
                    type: data.type ? owner.objectRegistry.getOrCreateType(data.type) : undefined,
                } as TypePredicate;
            },
        );
    }

    /**
     * Get the base types of a class or interface type. A type with no base types
     * yields an empty array.
     */
    get getBaseTypes(): {
        (type: InterfaceType): readonly Type[];
        gen(type: InterfaceType): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBaseTypes",
            function (type: InterfaceType): readonly Type[] {
                return type.getBaseTypes() ?? [];
            },
            function* (type: InterfaceType): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                return (yield* type.getBaseTypes.gen()) ?? [];
            },
        );
    }

    /** Get the apparent type of a type. Always returns a type. */
    get getApparentType(): {
        (type: Type): Type;
        gen(type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getApparentType",
            function (type: Type): Type {
                return type.getApparentType();
            },
            function* (type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* type.getApparentType.gen();
            },
        );
    }

    /** Get the reduced type of a type. Always returns a type. */
    get getReducedType(): {
        (type: Type): Type;
        gen(type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getReducedType",
            function (type: Type): Type {
                return type.getReducedType();
            },
            function* (type: Type): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* type.getReducedType.gen();
            },
        );
    }

    get getPropertiesOfType(): {
        (type: Type): readonly Symbol[];
        gen(type: Type): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getPropertiesOfType",
            function (type: Type): readonly Symbol[] {
                return type.getProperties();
            },
            function* (type: Type): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                return yield* type.getProperties.gen();
            },
        );
    }

    get getIndexInfosOfType(): {
        (type: Type): readonly IndexInfo[];
        gen(type: Type): Generator<ProtocolRequest, readonly IndexInfo[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getIndexInfosOfType",
            function (type: Type): readonly IndexInfo[] {
                return type.getIndexInfos();
            },
            function* (type: Type): Generator<ProtocolRequest, readonly IndexInfo[], ProtocolResponse["result"]> {
                return yield* type.getIndexInfos.gen();
            },
        );
    }

    get getIndexInfoOfType(): {
        (type: Type, kind: IndexKind): IndexInfo | undefined;
        gen(type: Type, kind: IndexKind): Generator<ProtocolRequest, IndexInfo | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getIndexInfoOfType",
            function (type: Type, kind: IndexKind): IndexInfo | undefined {
                const data = owner.client.apiRequest("getIndexInfoOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    kind,
                });
                return data ? {
                    keyType: owner.objectRegistry.getOrCreateType(data.keyType),
                    valueType: owner.objectRegistry.getOrCreateType(data.valueType),
                    isReadonly: data.isReadonly ?? false,
                    declaration: data.declaration ? owner.objectRegistry.createNodeHandle<IndexSignatureDeclaration>(data.declaration) : undefined,
                } : undefined;
            },
            function* (type: Type, kind: IndexKind): Generator<ProtocolRequest, IndexInfo | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getIndexInfoOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    kind,
                });
                return data ? {
                    keyType: owner.objectRegistry.getOrCreateType(data.keyType),
                    valueType: owner.objectRegistry.getOrCreateType(data.valueType),
                    isReadonly: data.isReadonly ?? false,
                    declaration: data.declaration ? owner.objectRegistry.createNodeHandle<IndexSignatureDeclaration>(data.declaration) : undefined,
                } : undefined;
            },
        );
    }

    get getIndexTypeOfType(): {
        (type: Type, kind: IndexKind): Type | undefined;
        gen(type: Type, kind: IndexKind): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getIndexTypeOfType",
            function (type: Type, kind: IndexKind): Type | undefined {
                return kind === IndexKind.String ? type.getStringIndexType() : type.getNumberIndexType();
            },
            function* (type: Type, kind: IndexKind): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                return kind === IndexKind.String ? (yield* type.getStringIndexType.gen()) : (yield* type.getNumberIndexType.gen());
            },
        );
    }

    get getTypeOfPropertyOfType(): {
        (type: Type, propertyName: string): Type | undefined;
        gen(type: Type, propertyName: string): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeOfPropertyOfType",
            function (type: Type, propertyName: string): Type | undefined {
                const data = owner.client.apiRequest("getTypeOfPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    name: propertyName,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
            function* (type: Type, propertyName: string): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypeOfPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    name: propertyName,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
        );
    }

    /**
     * Get the constraint of a type parameter (the `T` in `<U extends T>`), or
     * undefined if it has none.
     */
    get getConstraintOfTypeParameter(): {
        (type: TypeParameter): Type | undefined;
        gen(type: TypeParameter): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConstraintOfTypeParameter",
            function (type: TypeParameter): Type | undefined {
                return type.getConstraint();
            },
            function* (type: TypeParameter): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                return yield* type.getConstraint.gen();
            },
        );
    }

    get getDefaultFromTypeParameter(): {
        (type: TypeParameter): Type | undefined;
        gen(type: TypeParameter): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDefaultFromTypeParameter",
            function (type: TypeParameter): Type | undefined {
                return type.getDefault();
            },
            function* (type: TypeParameter): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                return yield* type.getDefault.gen();
            },
        );
    }

    get getBaseConstraintOfType(): {
        (type: Type): Type | undefined;
        gen(type: Type): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBaseConstraintOfType",
            function (type: Type): Type | undefined {
                const data = owner.client.apiRequest("getBaseConstraintOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
            function* (type: Type): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getBaseConstraintOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return data ? owner.objectRegistry.getOrCreateType(data) : undefined;
            },
        );
    }

    get getPropertyOfType(): {
        (type: Type, name: string): Symbol | undefined;
        gen(type: Type, name: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getPropertyOfType",
            function (type: Type, name: string): Symbol | undefined {
                const data = owner.client.apiRequest("getPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    name,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (type: Type, name: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getPropertyOfType", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                    name,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    get getConstantValue(): {
        (node: Node): string | number | undefined;
        gen(node: Node): Generator<ProtocolRequest, string | number | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConstantValue",
            function (node: Node): string | number | undefined {
                const data = owner.client.apiRequest("getConstantValue", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                if (!data || (typeof data.value !== "string" && typeof data.value !== "number")) {
                    return undefined;
                }
                if (data.isNumber && typeof data.value === "string") {
                    if (data.value === "+Infinity") {
                        return Infinity;
                    }
                    else if (data.value === "-Infinity") {
                        return -Infinity;
                    }
                    return NaN;
                }
                return data.value;
            },
            function* (node: Node): Generator<ProtocolRequest, string | number | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getConstantValue", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                if (!data || (typeof data.value !== "string" && typeof data.value !== "number")) {
                    return undefined;
                }
                if (data.isNumber && typeof data.value === "string") {
                    if (data.value === "+Infinity") {
                        return Infinity;
                    }
                    else if (data.value === "-Infinity") {
                        return -Infinity;
                    }
                    return NaN;
                }
                return data.value;
            },
        );
    }

    /** Get the signature of a function-like declaration. Always returns a signature. */
    get getSignatureFromDeclaration(): {
        (node: Node): Signature;
        gen(node: Node): Generator<ProtocolRequest, Signature, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSignatureFromDeclaration",
            function (node: Node): Signature {
                const data = owner.client.apiRequest("getSignatureFromDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return owner.objectRegistry.getOrCreateSignature(data);
            },
            function* (node: Node): Generator<ProtocolRequest, Signature, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getSignatureFromDeclaration", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return owner.objectRegistry.getOrCreateSignature(data);
            },
        );
    }

    get getExportSpecifierLocalTargetSymbol(): {
        (node: Node): Symbol | undefined;
        gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getExportSpecifierLocalTargetSymbol",
            function (node: Node): Symbol | undefined {
                const data = owner.client.apiRequest("getExportSpecifierLocalTargetSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getExportSpecifierLocalTargetSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    location: getNodeRequestHandle(node),
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    /**
     * Follow all aliases to get the original symbol. Always returns a symbol; for
     * an unresolved alias the checker yields the unknown symbol (use
     * {@link Checker.isUnknownSymbol} to detect it).
     */
    get getAliasedSymbol(): {
        (symbol: Symbol): Symbol;
        gen(symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getAliasedSymbol",
            function (symbol: Symbol): Symbol {
                const data = owner.client.apiRequest("getAliasedSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateSymbol(data);
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getAliasedSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateSymbol(data);
            },
        );
    }

    /**
     * Returns the combined flags of the symbol and its alias targets.
     * If `excludeTypeOnlyMeanings` is true, stops at a type-only alias.
     */
    get getSymbolFlags(): {
        (symbol: Symbol, excludeTypeOnlyMeanings?: boolean): SymbolFlags;
        gen(symbol: Symbol, excludeTypeOnlyMeanings?: boolean): Generator<ProtocolRequest, SymbolFlags, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSymbolFlags",
            function (symbol: Symbol, excludeTypeOnlyMeanings?: boolean): SymbolFlags {
                return owner.client.apiRequest("getSymbolFlags", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    excludeTypeOnlyMeanings,
                });
            },
            function* (symbol: Symbol, excludeTypeOnlyMeanings?: boolean): Generator<ProtocolRequest, SymbolFlags, ProtocolResponse["result"]> {
                return yield* apiRequest("getSymbolFlags", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    excludeTypeOnlyMeanings,
                });
            },
        );
    }

    /**
     * Get the fully qualified name of a symbol, walking up its parent chain
     * (e.g. `"/path/to/module".Namespace.Name`).
     */
    get getFullyQualifiedName(): {
        (symbol: Symbol): string;
        gen(symbol: Symbol): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getFullyQualifiedName",
            function (symbol: Symbol): string {
                return owner.client.apiRequest("getFullyQualifiedName", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* apiRequest("getFullyQualifiedName", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
            },
        );
    }

    get getImmediateAliasedSymbol(): {
        (symbol: Symbol): Symbol | undefined;
        gen(symbol: Symbol): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getImmediateAliasedSymbol",
            function (symbol: Symbol): Symbol | undefined {
                const data = owner.client.apiRequest("getImmediateAliasedSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getImmediateAliasedSymbol", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    /**
     * Get the target symbol if instantiated, or the provided symbol otherwise.
     */
    get getTargetSymbol(): {
        (symbol: Symbol): Symbol;
        gen(symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTargetSymbol",
            function (symbol: Symbol): Symbol {
                if (symbol.checkFlags & CheckFlags.Instantiated) {
                    const data = owner.client.apiRequest("getTargetSymbol", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        symbol: symbol.reference,
                    });
                    return owner.objectRegistry.getOrCreateSymbol(data);
                }
                return symbol;
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                if (symbol.checkFlags & CheckFlags.Instantiated) {
                    const data = yield* apiRequest("getTargetSymbol", {
                        snapshot: owner.snapshotId,
                        project: owner.project.handle,
                        symbol: symbol.reference,
                    });
                    return owner.objectRegistry.getOrCreateSymbol(data);
                }
                return symbol;
            },
        );
    }

    get getExportSymbolOfSymbol(): {
        (symbol: Symbol): Symbol;
        gen(symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getExportSymbolOfSymbol",
            function (symbol: Symbol): Symbol {
                const data = owner.client.apiRequest("getExportSymbolOfSymbolForChecker", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateSymbol(data);
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getExportSymbolOfSymbolForChecker", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return owner.objectRegistry.getOrCreateSymbol(data);
            },
        );
    }

    /**
     * Fetch (once, then cache) the handle ids of the per-checker singleton
     * symbols (unknown, undefined, arguments). These ids are stable for the life
     * of the project's checker, so identity checks against them are local after
     * the first call.
     */
    private get getWellKnownSymbols(): {
        (): { unknown: number; undefined: number; arguments: number; };
        gen(): Generator<ProtocolRequest, { unknown: number; undefined: number; arguments: number; }, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getWellKnownSymbols",
            function (): { unknown: number; undefined: number; arguments: number; } {
                return owner.wellKnownSymbols ??= owner.client.apiRequest("getWellKnownSymbols", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
            },
            function* (): Generator<ProtocolRequest, { unknown: number; undefined: number; arguments: number; }, ProtocolResponse["result"]> {
                return owner.wellKnownSymbols ??= yield* apiRequest("getWellKnownSymbols", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
            },
        );
    }

    /**
     * Returns `true` if the symbol is the checker's "unknown" symbol (e.g. the
     * result of {@link Checker.getAliasedSymbol} on an unresolved alias).
     */
    get isUnknownSymbol(): {
        (symbol: Symbol): boolean;
        gen(symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isUnknownSymbol",
            function (symbol: Symbol): boolean {
                return symbol.id === (owner.getWellKnownSymbols()).unknown;
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return symbol.id === (yield* owner.getWellKnownSymbols.gen()).unknown;
            },
        );
    }

    /**
     * Returns `true` if the symbol is the checker's "undefined" symbol.
     */
    get isUndefinedSymbol(): {
        (symbol: Symbol): boolean;
        gen(symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isUndefinedSymbol",
            function (symbol: Symbol): boolean {
                return symbol.id === (owner.getWellKnownSymbols()).undefined;
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return symbol.id === (yield* owner.getWellKnownSymbols.gen()).undefined;
            },
        );
    }

    /**
     * Returns `true` if the symbol is the checker's "arguments" symbol.
     */
    get isArgumentsSymbol(): {
        (symbol: Symbol): boolean;
        gen(symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isArgumentsSymbol",
            function (symbol: Symbol): boolean {
                return symbol.id === (owner.getWellKnownSymbols()).arguments;
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return symbol.id === (yield* owner.getWellKnownSymbols.gen()).arguments;
            },
        );
    }

    /**
     * Fetch (once, then cache) the handle id of the per-checker unknown
     * signature. This id is stable for the life of the project's checker, so
     * identity checks against it are local after the first call.
     */
    private get getWellKnownSignatures(): {
        (): { unknown: number; };
        gen(): Generator<ProtocolRequest, { unknown: number; }, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getWellKnownSignatures",
            function (): { unknown: number; } {
                return owner.wellKnownSignatures ??= owner.client.apiRequest("getWellKnownSignatures", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
            },
            function* (): Generator<ProtocolRequest, { unknown: number; }, ProtocolResponse["result"]> {
                return owner.wellKnownSignatures ??= yield* apiRequest("getWellKnownSignatures", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                });
            },
        );
    }

    /**
     * Returns `true` if the signature is the checker's "unknown" signature (e.g.
     * the result of {@link Checker.getResolvedSignature} on a call that cannot be
     * resolved).
     */
    get isUnknownSignature(): {
        (signature: Signature): boolean;
        gen(signature: Signature): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "isUnknownSignature",
            function (signature: Signature): boolean {
                return signature.id === (owner.getWellKnownSignatures()).unknown;
            },
            function* (signature: Signature): Generator<ProtocolRequest, boolean, ProtocolResponse["result"]> {
                return signature.id === (yield* owner.getWellKnownSignatures.gen()).unknown;
            },
        );
    }

    get getExportsOfModule(): {
        (symbol: Symbol): readonly Symbol[];
        gen(symbol: Symbol): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getExportsOfModule",
            function (symbol: Symbol): readonly Symbol[] {
                const data = owner.client.apiRequest("getExportsOfModule", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getExportsOfModule", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateSymbol(d)) : [];
            },
        );
    }

    get getMemberInModuleExports(): {
        (symbol: Symbol, name: string): Symbol | undefined;
        gen(symbol: Symbol, name: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getMemberInModuleExports",
            function (symbol: Symbol, name: string): Symbol | undefined {
                const data = owner.client.apiRequest("getMemberInModuleExports", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    name,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
            function* (symbol: Symbol, name: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                const data = yield* apiRequest("getMemberInModuleExports", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                    name,
                });
                return data ? owner.objectRegistry.getOrCreateSymbol(data) : undefined;
            },
        );
    }

    get getJsDocTagsOfSymbol(): {
        (symbol: Symbol): readonly JSDocTagInfo[];
        gen(symbol: Symbol): Generator<ProtocolRequest, readonly JSDocTagInfo[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getJsDocTagsOfSymbol",
            function (symbol: Symbol): readonly JSDocTagInfo[] {
                const data = owner.client.apiRequest("getJsDocTags", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ?? [];
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, readonly JSDocTagInfo[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getJsDocTags", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
                return data ?? [];
            },
        );
    }

    get getDocumentationCommentOfSymbol(): {
        (symbol: Symbol): string;
        gen(symbol: Symbol): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDocumentationCommentOfSymbol",
            function (symbol: Symbol): string {
                return owner.client.apiRequest("getDocumentationComment", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
            },
            function* (symbol: Symbol): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* apiRequest("getDocumentationComment", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    symbol: symbol.reference,
                });
            },
        );
    }

    /**
     * Get the type arguments of a type reference (e.g. the `string` in `Array<string>`).
     */
    get getTypeArguments(): {
        (type: TypeReference): readonly Type[];
        gen(type: TypeReference): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeArguments",
            function (type: TypeReference): readonly Type[] {
                const data = owner.client.apiRequest("getTypeArguments", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateType(d)) : [];
            },
            function* (type: TypeReference): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                const data = yield* apiRequest("getTypeArguments", {
                    snapshot: owner.snapshotId,
                    project: owner.project.handle,
                    type: type.id,
                });
                return data ? data.map(d => owner.objectRegistry.getOrCreateType(d)) : [];
            },
        );
    }
}

export class Printer {
    private client: Client;

    /** @internal */
    static create(client: Client): Printer {
        return new Printer(client);
    }

    private constructor(client: Client) {
        this.client = client;
    }

    get printNode(): {
        (node: Node, options?: PrintNodeOptions): string;
        gen(node: Node, options?: PrintNodeOptions): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "printNode",
            function (node: Node, options: PrintNodeOptions = {}): string {
                return owner.client.apiRequest("printNode", {
                    ...encodePrintNode(node, options.emitContext),
                    preserveSourceNewlines: options.preserveSourceNewlines,
                    neverAsciiEscape: options.neverAsciiEscape,
                    terminateUnterminatedLiterals: options.terminateUnterminatedLiterals,
                });
            },
            function* (node: Node, options: PrintNodeOptions = {}): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* apiRequest("printNode", {
                    ...encodePrintNode(node, options.emitContext),
                    preserveSourceNewlines: options.preserveSourceNewlines,
                    neverAsciiEscape: options.neverAsciiEscape,
                    terminateUnterminatedLiterals: options.terminateUnterminatedLiterals,
                });
            },
        );
    }

    get printFile(): {
        (sourceFile: SourceFile, options?: PrintNodeOptions): string;
        gen(sourceFile: SourceFile, options?: PrintNodeOptions): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "printFile",
            function (sourceFile: SourceFile, options: PrintNodeOptions = {}): string {
                return owner.printNode(sourceFile, options);
            },
            function* (sourceFile: SourceFile, options: PrintNodeOptions = {}): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* owner.printNode.gen(sourceFile, options);
            },
        );
    }

    createEmitContext(): EmitContext {
        return createEmitContext();
    }
}

export class NodeHandle<out T extends Node = Node> {
    /**
     * The project where this handle was first materialized, used as the default for {@link resolve}.
     * Node handles are only meaningful within a project's program, so the producing project
     * is remembered so callers don't have to pass it explicitly.
     */
    private readonly canonicalProject: Project | undefined;
    /** The owning source file of a file-owned symbol's declaration. */
    private readonly fileOwner: SourceFileOwner | undefined;
    readonly index: number;
    readonly kind: SyntaxKind;
    /** Identity of the exact parsed source file, shared across programs that reuse that AST. */
    readonly sourceFileId: string;
    /** Retrieval metadata; never used to substitute a different source-file AST. */
    readonly path: PathKey;

    /** @internal */
    static create<T extends Node = Node>(handle: string, canonicalProject: Project | undefined, fileOwner?: SourceFileOwner): NodeHandle<T> {
        return new NodeHandle<T>(handle, canonicalProject, fileOwner);
    }

    private constructor(handle: string, canonicalProject: Project | undefined, fileOwner?: SourceFileOwner) {
        const parsed = parseNodeHandleFromCompiler(handle);
        this.index = parsed.index;
        this.kind = parsed.kind;
        this.sourceFileId = parsed.sourceFileId;
        this.path = parsed.path;
        this.canonicalProject = canonicalProject;
        this.fileOwner = fileOwner;
    }

    /**
     * Resolve this handle to the actual AST node by fetching the source file from a project
     * and looking up the node by index. If no project is passed, the project that produced
     * the handle is used. Declarations of file-owned symbols identify an exact source file and
     * resolve through it, independently of any project. A different AST at the
     * same path is never substituted.
     */
    get resolve(): {
        (project?: Project | undefined): T | undefined;
        gen(project?: Project | undefined): Generator<ProtocolRequest, T | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "resolve",
            function (project: Project | undefined = owner.canonicalProject): T | undefined {
                if (owner.fileOwner) {
                    const sourceFile = owner.fileOwner.record.file ?? owner.fetchOwnerFile(owner.fileOwner);
                    return owner.resolveInFile(sourceFile);
                }
                if (!project) throw new Error(`Node handle for source file '${owner.sourceFileId}' has no project context`);
                const sourceFile = project.program.getSourceFileByPath(owner.path);
                if (!sourceFile) {
                    throw new Error("Node handle source file is not part of the requested program");
                }
                return owner.resolveInFile(sourceFile as unknown as RemoteSourceFile);
            },
            function* (project: Project | undefined = owner.canonicalProject): Generator<ProtocolRequest, T | undefined, ProtocolResponse["result"]> {
                if (owner.fileOwner) {
                    const sourceFile = owner.fileOwner.record.file ?? (yield* owner.fetchOwnerFile.gen(owner.fileOwner));
                    return owner.resolveInFile(sourceFile);
                }
                if (!project) throw new Error(`Node handle for source file '${owner.sourceFileId}' has no project context`);
                const sourceFile = yield* project.program.getSourceFileByPath.gen(owner.path);
                if (!sourceFile) {
                    throw new Error("Node handle source file is not part of the requested program");
                }
                return owner.resolveInFile(sourceFile as unknown as RemoteSourceFile);
            },
        );
    }

    private resolveInFile(sourceFile: RemoteSourceFile): T | undefined {
        if (sourceFile.nodeId !== this.sourceFileId) {
            throw new Error(`Node handle source file is not part of the requested program`);
        }
        const node = sourceFile.getOrCreateNodeAtIndex(this.index);
        if (!node || node.kind !== this.kind) {
            throw new Error("Node handle does not identify a node of the expected kind");
        }
        return node as T;
    }

    private get fetchOwnerFile(): {
        (fileOwner: SourceFileOwner): RemoteSourceFile;
        gen(fileOwner: SourceFileOwner): Generator<ProtocolRequest, RemoteSourceFile, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchOwnerFile",
            function (fileOwner: SourceFileOwner): RemoteSourceFile {
                const data = fileOwner.api.client.apiRequestBinary("getCachedSourceFile", { file: fileOwner.record.descriptor });
                if (!data) throw new Error(`Source file '${fileOwner.record.descriptor.fileName}' is not available`);
                return fileOwner.api.sourceFileCache.attachFile(
                    fileOwner.record,
                    new RemoteSourceFile(data, new Wtf8Decoder(), fileOwner.api.client.getTimingCollector(), fileOwner.api),
                );
            },
            function* (fileOwner: SourceFileOwner): Generator<ProtocolRequest, RemoteSourceFile, ProtocolResponse["result"]> {
                const data = sourceFileResponseToUint8Array(yield* apiRequest("getCachedSourceFile", { file: fileOwner.record.descriptor }));
                if (!data) throw new Error(`Source file '${fileOwner.record.descriptor.fileName}' is not available`);
                return fileOwner.api.sourceFileCache.attachFile(
                    fileOwner.record,
                    new RemoteSourceFile(data, new Wtf8Decoder(), fileOwner.api.client.getTimingCollector(), fileOwner.api),
                );
            },
        );
    }
}

/** A symbol definition paired with all of its reference nodes. */
export interface ReferencedSymbolEntry {
    /** The node handle for the symbol's definition. */
    definition: NodeHandle;
    /** The resolved symbol for the definition, if available. */
    symbol?: Symbol | undefined;
    /** The node handles for each reference to the symbol. */
    references: NodeHandle[];
}

/** A single usage of a signature, pairing the reference name with its call expression (if any). */
export interface SignatureUsage {
    /** The node handle for the name reference. */
    name: NodeHandle;
    /** The node handle for the call expression, if the reference is invoked. */
    call?: NodeHandle | undefined;
}

/** A cached source-file record and its owning API. */
interface SourceFileOwner {
    readonly record: CachedSourceFile<Symbol>;
    readonly api: API<boolean>;
}

type SymbolStorage =
    | { readonly kind: typeof SymbolOwnerKind.File; readonly owner: SourceFileOwner; }
    | { readonly kind: typeof SymbolOwnerKind.Snapshot; readonly registry: ProjectObjectRegistry; };

export class Symbol {
    private readonly storage: SymbolStorage;

    get id(): number {
        return this.reference.id;
    }
    /** The escaped (`__String`) name, used as the key in member/export tables. */
    readonly escapedName: __String;
    /** The display name, including the source spelling of private identifiers. */
    readonly name: string;
    readonly flags: SymbolFlags;
    readonly checkFlags: CheckFlags;
    /** @internal */
    readonly reference: SymbolReference;
    // Declaration handles are kept in their wire form until first accessed.
    private readonly declarationHandles: readonly string[] | undefined;
    private readonly valueDeclarationHandle: string | undefined;
    private declarationsCache: readonly NodeHandle<Declaration>[] | undefined;
    private valueDeclarationCache: NodeHandle<Declaration> | undefined;
    private readonly parent!: CompactSymbolReference;
    private readonly exportSymbol!: CompactSymbolReference;
    private membersCache: ReadonlyMap<__String, Symbol> | undefined;
    private exportsCache: ReadonlyMap<__String, Symbol> | undefined;

    /** @internal */
    static create(data: SymbolResponse, storage: SymbolStorage): Symbol {
        return new Symbol(data, storage);
    }

    private constructor(data: SymbolResponse, storage: SymbolStorage) {
        if (data.reference.kind !== storage.kind) throw new Error(`Symbol ${data.reference.id} has mismatched ownership and storage`);
        this.storage = storage;
        this.reference = data.reference;

        this.escapedName = data.name as __String;
        this.name = symbolName(this);
        this.flags = data.flags;
        this.checkFlags = data.checkFlags ?? 0;
        this.declarationHandles = data.declarations;
        this.valueDeclarationHandle = data.valueDeclaration;
        this.declarationsCache = undefined;
        this.valueDeclarationCache = undefined;

        if (data.parent !== undefined) this.parent = data.parent;
        if (data.exportSymbol !== undefined) this.exportSymbol = data.exportSymbol;
    }

    get declarations(): readonly NodeHandle<Declaration>[] {
        return this.declarationsCache ??= this.declarationHandles?.map(handle => this.createDeclarationHandle(handle)) ?? [];
    }

    get valueDeclaration(): NodeHandle<Declaration> | undefined {
        if (this.valueDeclarationCache === undefined && this.valueDeclarationHandle) {
            this.valueDeclarationCache = this.createDeclarationHandle(this.valueDeclarationHandle);
        }
        return this.valueDeclarationCache;
    }

    private createDeclarationHandle(handle: string): NodeHandle<Declaration> {
        // A file-owned symbol has no canonical project; its declarations resolve through its file.
        return this.storage.kind === SymbolOwnerKind.Snapshot
            ? this.storage.registry.createNodeHandle<Declaration>(handle)
            : NodeHandle.create<Declaration>(handle, /*canonicalProject*/ undefined, this.storage.owner);
    }

    get getParent(): {
        (): Symbol | undefined;
        gen(): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getParent",
            function (): Symbol | undefined {
                if (!owner.parent) return undefined;
                return owner.fetchSymbol("getParentOfSymbol", owner.parent);
            },
            function* (): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                if (!owner.parent) return undefined;
                return yield* owner.fetchSymbol.gen("getParentOfSymbol", owner.parent);
            },
        );
    }

    /**
     * Get this symbol's members keyed by escaped name. The result is cached on
     * the symbol, so repeated calls do not round-trip to the server.
     */
    get getMembers(): {
        (): ReadonlyMap<__String, Symbol>;
        gen(): Generator<ProtocolRequest, ReadonlyMap<__String, Symbol>, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getMembers",
            function (): ReadonlyMap<__String, Symbol> {
                return owner.membersCache ??= owner.fetchSymbolTable("getMembersOfSymbol");
            },
            function* (): Generator<ProtocolRequest, ReadonlyMap<__String, Symbol>, ProtocolResponse["result"]> {
                return owner.membersCache ??= yield* owner.fetchSymbolTable.gen("getMembersOfSymbol");
            },
        );
    }

    /**
     * Get this symbol's exports keyed by escaped name. The result is cached on
     * the symbol, so repeated calls do not round-trip to the server.
     */
    get getExports(): {
        (): ReadonlyMap<__String, Symbol>;
        gen(): Generator<ProtocolRequest, ReadonlyMap<__String, Symbol>, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getExports",
            function (): ReadonlyMap<__String, Symbol> {
                return owner.exportsCache ??= owner.fetchSymbolTable("getExportsOfSymbol");
            },
            function* (): Generator<ProtocolRequest, ReadonlyMap<__String, Symbol>, ProtocolResponse["result"]> {
                return owner.exportsCache ??= yield* owner.fetchSymbolTable.gen("getExportsOfSymbol");
            },
        );
    }

    private get fetchSymbolTable(): {
        (method: SymbolsPropertyMethod): ReadonlyMap<__String, Symbol>;
        gen(method: SymbolsPropertyMethod): Generator<ProtocolRequest, ReadonlyMap<__String, Symbol>, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSymbolTable",
            function (method: SymbolsPropertyMethod): ReadonlyMap<__String, Symbol> {
                const symbols = owner.fetchSymbols(method);
                const table = new Map<__String, Symbol>();
                for (const symbol of symbols) {
                    table.set(symbol.escapedName, symbol);
                }
                return table;
            },
            function* (method: SymbolsPropertyMethod): Generator<ProtocolRequest, ReadonlyMap<__String, Symbol>, ProtocolResponse["result"]> {
                const symbols = yield* owner.fetchSymbols.gen(method);
                const table = new Map<__String, Symbol>();
                for (const symbol of symbols) {
                    table.set(symbol.escapedName, symbol);
                }
                return table;
            },
        );
    }

    get getExportSymbol(): {
        (): Symbol;
        gen(): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getExportSymbol",
            function (): Symbol {
                if (!owner.exportSymbol) return owner;
                return owner.fetchSymbol("getExportSymbolOfSymbol", owner.exportSymbol);
            },
            function* (): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                if (!owner.exportSymbol) return owner;
                return yield* owner.fetchSymbol.gen("getExportSymbolOfSymbol", owner.exportSymbol);
            },
        );
    }

    get getJsDocTags(): {
        (checker: Checker): readonly JSDocTagInfo[];
        gen(checker: Checker): Generator<ProtocolRequest, readonly JSDocTagInfo[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getJsDocTags",
            function (checker: Checker): readonly JSDocTagInfo[] {
                return checker.getJsDocTagsOfSymbol(owner);
            },
            function* (checker: Checker): Generator<ProtocolRequest, readonly JSDocTagInfo[], ProtocolResponse["result"]> {
                return yield* checker.getJsDocTagsOfSymbol.gen(owner);
            },
        );
    }

    get getDocumentationComment(): {
        (checker: Checker): string;
        gen(checker: Checker): Generator<ProtocolRequest, string, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDocumentationComment",
            function (checker: Checker): string {
                return checker.getDocumentationCommentOfSymbol(owner);
            },
            function* (checker: Checker): Generator<ProtocolRequest, string, ProtocolResponse["result"]> {
                return yield* checker.getDocumentationCommentOfSymbol.gen(owner);
            },
        );
    }

    private get fetchSymbol(): {
        (method: SymbolPropertyMethod, reference: CompactSymbolReference): Symbol;
        gen(method: SymbolPropertyMethod, reference: CompactSymbolReference): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSymbol",
            function (method: SymbolPropertyMethod, reference: CompactSymbolReference): Symbol {
                if (owner.storage.kind === SymbolOwnerKind.Snapshot) {
                    return owner.storage.registry.fetchSymbol(owner, method, reference);
                }
                const fileOwner = owner.storage.owner;
                // A file-owned symbol's relationships are always owned by the same file.
                const cached = reference.file === fileOwner.record.descriptor.nodeId ? fileOwner.record.symbolsById.get(reference.id) : undefined;
                if (cached) return cached;
                const data = fileOwner.api.client.apiRequest(method, { symbol: owner.reference });
                if (!data) throw new Error(`${method} returned null symbol for Symbol ${owner.id}`);
                return owner.internFileSymbol(fileOwner, data);
            },
            function* (method: SymbolPropertyMethod, reference: CompactSymbolReference): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]> {
                if (owner.storage.kind === SymbolOwnerKind.Snapshot) {
                    return yield* owner.storage.registry.fetchSymbol.gen(owner, method, reference);
                }
                const fileOwner = owner.storage.owner;
                // A file-owned symbol's relationships are always owned by the same file.
                const cached = reference.file === fileOwner.record.descriptor.nodeId ? fileOwner.record.symbolsById.get(reference.id) : undefined;
                if (cached) return cached;
                const data = yield* apiRequest(method, { symbol: owner.reference });
                if (!data) throw new Error(`${method} returned null symbol for Symbol ${owner.id}`);
                return owner.internFileSymbol(fileOwner, data);
            },
        );
    }

    private get fetchSymbols(): {
        (method: SymbolsPropertyMethod): readonly Symbol[];
        gen(method: SymbolsPropertyMethod): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "fetchSymbols",
            function (method: SymbolsPropertyMethod): readonly Symbol[] {
                if (owner.storage.kind === SymbolOwnerKind.Snapshot) {
                    return owner.storage.registry.fetchSymbols(owner, method);
                }
                const fileOwner = owner.storage.owner;
                const data = fileOwner.api.client.apiRequest(method, { symbol: owner.reference });
                return data?.map(symbol => owner.internFileSymbol(fileOwner, symbol)) ?? [];
            },
            function* (method: SymbolsPropertyMethod): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                if (owner.storage.kind === SymbolOwnerKind.Snapshot) {
                    return yield* owner.storage.registry.fetchSymbols.gen(owner, method);
                }
                const fileOwner = owner.storage.owner;
                const data = yield* apiRequest(method, { symbol: owner.reference });
                return data?.map(symbol => owner.internFileSymbol(fileOwner, symbol)) ?? [];
            },
        );
    }

    private internFileSymbol(fileOwner: SourceFileOwner, data: ProtocolSymbolResponse): Symbol {
        validateSymbolResponse(data);
        const reference = data.reference;
        if (reference.kind !== SymbolOwnerKind.File) throw new Error(`Symbol ${reference.id} is not file-owned`);
        return fileOwner.api.sourceFileCache.getOrCreateSymbol(fileOwner.record, reference.file, reference.id, () => Symbol.create(data, { kind: SymbolOwnerKind.File, owner: fileOwner }));
    }
}

class ConditionalTypeRootObject implements ConditionalTypeRoot {
    readonly node: NodeHandle<ConditionalTypeNode>;
    readonly checkType: Type;
    readonly extendsType: Type;
    readonly isDistributive: boolean;
    readonly inferTypeParameters: readonly TypeParameter[];
    readonly outerTypeParameters: readonly TypeParameter[];
    readonly alias: TypeAlias | undefined;

    constructor(data: ConditionalTypeRootResponse, node: string, registry: ProjectObjectRegistry) {
        this.node = registry.createNodeHandle(node);
        this.checkType = registry.getOrCreateType(data.checkType);
        this.extendsType = registry.getOrCreateType(data.extendsType);
        this.isDistributive = data.isDistributive;
        this.inferTypeParameters = (data.inferTypeParameters ?? []).map(type => registry.getOrCreateType(type));
        this.outerTypeParameters = (data.outerTypeParameters ?? []).map(type => registry.getOrCreateType(type));
        this.alias = data.alias && {
            symbol: registry.getOrCreateSymbol(data.alias.symbol),
            typeArguments: (data.alias.typeArguments ?? []).map(type => registry.getOrCreateType(type)),
        };
    }
}

class TypeObject implements Type {
    private readonly conditionalRootNode: string | undefined;
    private objectRegistry: ProjectObjectRegistry;

    // Fields included in TypeResponse. References to other objects are stored as IDs
    // and resolved lazily via the object registry.
    readonly id: number;
    readonly flags: TypeFlags;
    readonly objectFlags!: ObjectFlags;
    readonly symbol!: CompactSymbolReference;
    readonly value!: string | number | boolean | bigint;
    readonly intrinsicName!: string;
    readonly escapedName!: __String;
    readonly isThisType!: boolean;
    readonly freshType!: number;
    readonly regularType!: number;
    readonly origin!: number;
    readonly target!: number;
    private readonly tupleType: boolean;
    readonly typeParameters!: readonly number[];
    readonly outerTypeParameters!: readonly number[];
    readonly localTypeParameters!: readonly number[];
    readonly thisType!: number;
    readonly aliasTypeArguments!: readonly number[];
    readonly aliasSymbol!: CompactSymbolReference;
    readonly elementFlags!: readonly ElementFlags[];
    readonly fixedLength!: number;
    readonly readonly!: boolean;
    readonly labeledElementDeclarations?: readonly (NodeHandle<NamedTupleMember | ParameterDeclaration> | undefined)[];
    readonly texts!: readonly string[];
    readonly objectType!: number;
    readonly indexType!: number;
    readonly checkType!: number;
    readonly extendsType!: number;
    readonly baseType!: number;
    readonly substConstraint!: number;
    readonly typeParameter!: number;
    readonly constraintType!: number;
    readonly nameType!: number;
    readonly templateType!: number;

    // Cached results of lazy fetches, not included in TypeResponse
    // (typically because they require some amount of computation or
    // could cause an arbitrarily large number of types to be cached
    // on the server for ID-based lookup). `false` is a sentinel value
    // indicating a fetch has not yet occurred.
    private trueType: number | false;
    private falseType: number | false;
    private constraint: number | false;
    private default: number | false;
    private nonNullableType: number | false;
    private negatedType: number | false;
    private apparentType: number | false;
    private reducedType: number | false;
    private properties: readonly Symbol[] | false;
    private apparentProperties: readonly Symbol[] | false;
    private callSignatures: readonly Signature[] | false;
    private constructSignatures: readonly Signature[] | false;
    private indexInfos: readonly IndexInfo[] | false;
    private baseTypes: readonly Type[] | false;
    private types: readonly Type[] | false;
    private stringIndexType: Type | undefined | false;
    private numberIndexType: Type | undefined | false;

    constructor(data: TypeResponse, objectRegistry: ProjectObjectRegistry) {
        this.objectRegistry = objectRegistry;

        this.id = data.id;
        this.flags = data.flags;
        this.objectFlags = data.objectFlags ?? 0;
        if (data.symbol !== undefined) this.symbol = data.symbol;
        const typeValue = data.value;
        if (typeValue != undefined) {
            // BigInt literal values are serialized as decimal strings (e.g. "-123") because
            // JSON cannot represent bigint. Decode them back into a real bigint here.
            const value = typeValue as string | number | boolean;
            if (data.flags & TypeFlags.BigIntLiteral) {
                this.value = BigInt(value);
            }
            // JSON cannot represent infinities, so the API serializes them as strings.
            else if (data.flags & TypeFlags.NumberLiteral && typeof value === "string") {
                if (value === "+Infinity") {
                    this.value = Infinity;
                }
                else if (value === "-Infinity") {
                    this.value = -Infinity;
                }
                else {
                    this.value = NaN;
                }
            }
            else {
                this.value = value;
            }
        }
        if (data.intrinsicName !== undefined) this.intrinsicName = data.intrinsicName;
        if (data.escapedName !== undefined) this.escapedName = data.escapedName as __String;
        this.isThisType = data.isThisType ?? false;
        if (data.freshType !== undefined) this.freshType = data.freshType;
        if (data.regularType !== undefined) this.regularType = data.regularType;
        if (data.origin !== undefined) this.origin = data.origin;
        if (data.target !== undefined) this.target = data.target;
        this.tupleType = data.isTupleType ?? false;
        this.typeParameters = data.typeParameters ?? [];
        this.outerTypeParameters = data.outerTypeParameters ?? [];
        this.localTypeParameters = data.localTypeParameters ?? [];
        if (data.thisType !== undefined) this.thisType = data.thisType;
        this.aliasTypeArguments = data.aliasTypeArguments ?? [];
        if (data.aliasSymbol !== undefined) this.aliasSymbol = data.aliasSymbol;
        if (data.fixedLength !== undefined) {
            this.elementFlags = data.elementFlags ?? [];
            this.fixedLength = data.fixedLength;
        }
        if (data.readonly !== undefined) this.readonly = data.readonly;
        if (data.labeledElementDeclarations !== undefined) {
            this.labeledElementDeclarations = data.labeledElementDeclarations.map(handle => handle ? objectRegistry.createNodeHandle<NamedTupleMember | ParameterDeclaration>(handle) : undefined);
        }
        if (data.texts !== undefined) this.texts = data.texts;
        if (data.objectType !== undefined) this.objectType = data.objectType;
        if (data.indexType !== undefined) this.indexType = data.indexType;
        if (data.checkType !== undefined) this.checkType = data.checkType;
        if (data.extendsType !== undefined) this.extendsType = data.extendsType;
        this.conditionalRootNode = data.conditionalRootNode;
        if (data.baseType !== undefined) this.baseType = data.baseType;
        if (data.substConstraint !== undefined) this.substConstraint = data.substConstraint;
        if (data.typeParameter !== undefined) this.typeParameter = data.typeParameter;
        if (data.constraintType !== undefined) this.constraintType = data.constraintType;
        if (data.nameType !== undefined) this.nameType = data.nameType;
        if (data.templateType !== undefined) this.templateType = data.templateType;

        this.trueType = false;
        this.falseType = false;
        this.constraint = false;
        this.default = false;
        this.nonNullableType = false;
        this.negatedType = false;
        this.apparentType = false;
        this.reducedType = false;
        this.properties = false;
        this.apparentProperties = false;
        this.callSignatures = false;
        this.constructSignatures = false;
        this.indexInfos = false;
        this.baseTypes = false;
        this.types = false;
        this.stringIndexType = false;
        this.numberIndexType = false;
    }

    get getSymbol(): {
        (): Symbol | undefined;
        gen(): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getSymbol",
            function (): Symbol | undefined {
                return owner.objectRegistry.fetchSymbol(owner, "getSymbolOfType", owner.symbol);
            },
            function* (): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchSymbol.gen(owner, "getSymbolOfType", owner.symbol);
            },
        );
    }

    get getProperties(): {
        (): readonly Symbol[];
        gen(): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getProperties",
            function (): readonly Symbol[] {
                if (owner.properties === false) {
                    owner.properties = owner.objectRegistry.fetchPropertiesOfType(owner);
                }
                return owner.properties;
            },
            function* (): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                if (owner.properties === false) {
                    owner.properties = yield* owner.objectRegistry.fetchPropertiesOfType.gen(owner);
                }
                return owner.properties;
            },
        );
    }

    get getProperty(): {
        (propertyName: string): Symbol | undefined;
        gen(propertyName: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getProperty",
            function (propertyName: string): Symbol | undefined {
                return owner.objectRegistry.fetchPropertyOfType(owner, propertyName);
            },
            function* (propertyName: string): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchPropertyOfType.gen(owner, propertyName);
            },
        );
    }

    get getApparentProperties(): {
        (): readonly Symbol[];
        gen(): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getApparentProperties",
            function (): readonly Symbol[] {
                if (owner.apparentProperties === false) {
                    owner.apparentProperties = owner.objectRegistry.fetchApparentPropertiesOfType(owner);
                }
                return owner.apparentProperties;
            },
            function* (): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                if (owner.apparentProperties === false) {
                    owner.apparentProperties = yield* owner.objectRegistry.fetchApparentPropertiesOfType.gen(owner);
                }
                return owner.apparentProperties;
            },
        );
    }

    get getCallSignatures(): {
        (): readonly Signature[];
        gen(): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getCallSignatures",
            function (): readonly Signature[] {
                if (owner.callSignatures === false) {
                    owner.callSignatures = owner.objectRegistry.fetchSignaturesOfType(owner, SignatureKind.Call);
                }
                return owner.callSignatures;
            },
            function* (): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]> {
                if (owner.callSignatures === false) {
                    owner.callSignatures = yield* owner.objectRegistry.fetchSignaturesOfType.gen(owner, SignatureKind.Call);
                }
                return owner.callSignatures;
            },
        );
    }

    get getConstructSignatures(): {
        (): readonly Signature[];
        gen(): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConstructSignatures",
            function (): readonly Signature[] {
                if (owner.constructSignatures === false) {
                    owner.constructSignatures = owner.objectRegistry.fetchSignaturesOfType(owner, SignatureKind.Construct);
                }
                return owner.constructSignatures;
            },
            function* (): Generator<ProtocolRequest, readonly Signature[], ProtocolResponse["result"]> {
                if (owner.constructSignatures === false) {
                    owner.constructSignatures = yield* owner.objectRegistry.fetchSignaturesOfType.gen(owner, SignatureKind.Construct);
                }
                return owner.constructSignatures;
            },
        );
    }

    get getNonNullableType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNonNullableType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getNonNullableType", owner.nonNullableType);
                owner.nonNullableType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getNonNullableType", owner.nonNullableType);
                owner.nonNullableType = result.id;
                return result;
            },
        );
    }

    get getNegatedType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNegatedType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getNegatedType", owner.negatedType);
                owner.negatedType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getNegatedType", owner.negatedType);
                owner.negatedType = result.id;
                return result;
            },
        );
    }

    get getStringIndexType(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getStringIndexType",
            function (): Type | undefined {
                if (owner.stringIndexType === false) {
                    owner.stringIndexType = owner.getStringIndexTypeWorker();
                }
                return owner.stringIndexType;
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                if (owner.stringIndexType === false) {
                    owner.stringIndexType = yield* owner.getStringIndexTypeWorker.gen();
                }
                return owner.stringIndexType;
            },
        );
    }

    private get getStringIndexTypeWorker(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getStringIndexTypeWorker",
            function (): Type | undefined {
                const infos = owner.getIndexInfos();
                return infos.find(info => (info.keyType.flags & TypeFlags.String) !== 0)?.valueType;
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const infos = yield* owner.getIndexInfos.gen();
                return infos.find(info => (info.keyType.flags & TypeFlags.String) !== 0)?.valueType;
            },
        );
    }

    get getNumberIndexType(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNumberIndexType",
            function (): Type | undefined {
                if (owner.numberIndexType === false) {
                    owner.numberIndexType = owner.getNumberIndexTypeWorker();
                }
                return owner.numberIndexType;
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                if (owner.numberIndexType === false) {
                    owner.numberIndexType = yield* owner.getNumberIndexTypeWorker.gen();
                }
                return owner.numberIndexType;
            },
        );
    }

    private get getNumberIndexTypeWorker(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNumberIndexTypeWorker",
            function (): Type | undefined {
                const infos = owner.getIndexInfos();
                return infos.find(info => (info.keyType.flags & TypeFlags.Number) !== 0)?.valueType;
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const infos = yield* owner.getIndexInfos.gen();
                return infos.find(info => (info.keyType.flags & TypeFlags.Number) !== 0)?.valueType;
            },
        );
    }

    get getApparentType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getApparentType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getApparentType", owner.apparentType);
                owner.apparentType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getApparentType", owner.apparentType);
                owner.apparentType = result.id;
                return result;
            },
        );
    }

    get getReducedType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getReducedType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getReducedType", owner.reducedType);
                owner.reducedType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getReducedType", owner.reducedType);
                owner.reducedType = result.id;
                return result;
            },
        );
    }

    get getIndexInfos(): {
        (): readonly IndexInfo[];
        gen(): Generator<ProtocolRequest, readonly IndexInfo[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getIndexInfos",
            function (): readonly IndexInfo[] {
                if (owner.indexInfos === false) {
                    owner.indexInfos = owner.objectRegistry.fetchIndexInfosOfType(owner);
                }
                return owner.indexInfos;
            },
            function* (): Generator<ProtocolRequest, readonly IndexInfo[], ProtocolResponse["result"]> {
                if (owner.indexInfos === false) {
                    owner.indexInfos = yield* owner.objectRegistry.fetchIndexInfosOfType.gen(owner);
                }
                return owner.indexInfos;
            },
        );
    }

    get getAliasSymbol(): {
        (): Symbol | undefined;
        gen(): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getAliasSymbol",
            function (): Symbol | undefined {
                return owner.objectRegistry.fetchSymbol(owner, "getAliasSymbolOfType", owner.aliasSymbol);
            },
            function* (): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchSymbol.gen(owner, "getAliasSymbolOfType", owner.aliasSymbol);
            },
        );
    }

    get getTarget(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTarget",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getTargetOfType", owner.target);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getTargetOfType", owner.target);
            },
        );
    }

    get getFreshType(): {
        (): FreshableType | undefined;
        gen(): Generator<ProtocolRequest, FreshableType | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getFreshType",
            function (): FreshableType | undefined {
                return owner.objectRegistry.fetchOptionalType(owner, "getFreshTypeOfType", owner.freshType);
            },
            function* (): Generator<ProtocolRequest, FreshableType | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchOptionalType.gen(owner, "getFreshTypeOfType", owner.freshType);
            },
        );
    }

    get getRegularType(): {
        (): FreshableType | undefined;
        gen(): Generator<ProtocolRequest, FreshableType | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getRegularType",
            function (): FreshableType | undefined {
                return owner.objectRegistry.fetchOptionalType(owner, "getRegularTypeOfType", owner.regularType);
            },
            function* (): Generator<ProtocolRequest, FreshableType | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchOptionalType.gen(owner, "getRegularTypeOfType", owner.regularType);
            },
        );
    }

    get getOrigin(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getOrigin",
            function (): Type | undefined {
                return owner.objectRegistry.fetchOptionalType(owner, "getOriginOfType", owner.origin);
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchOptionalType.gen(owner, "getOriginOfType", owner.origin);
            },
        );
    }

    get getTypes(): {
        (): readonly Type[] | undefined;
        gen(): Generator<ProtocolRequest, readonly Type[] | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypes",
            function (): readonly Type[] | undefined {
                // Only union, intersection, and template literal types have constituent
                // types; any other kind has none, so return undefined rather than sending
                // a request the server cannot satisfy.
                if (!(owner.flags & (TypeFlags.UnionOrIntersection | TypeFlags.TemplateLiteral))) {
                    return undefined;
                }
                if (owner.types === false) {
                    owner.types = owner.objectRegistry.fetchTypes(owner, "getTypesOfType");
                }
                return owner.types;
            },
            function* (): Generator<ProtocolRequest, readonly Type[] | undefined, ProtocolResponse["result"]> {
                // Only union, intersection, and template literal types have constituent
                // types; any other kind has none, so return undefined rather than sending
                // a request the server cannot satisfy.
                if (!(owner.flags & (TypeFlags.UnionOrIntersection | TypeFlags.TemplateLiteral))) {
                    return undefined;
                }
                if (owner.types === false) {
                    owner.types = yield* owner.objectRegistry.fetchTypes.gen(owner, "getTypesOfType");
                }
                return owner.types;
            },
        );
    }

    get getTypeParameters(): {
        (): readonly TypeParameter[];
        gen(): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeParameters",
            function (): readonly TypeParameter[] {
                return owner.objectRegistry.fetchTypes(owner, "getTypeParametersOfType", owner.typeParameters) as readonly TypeParameter[];
            },
            function* (): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]> {
                return (yield* owner.objectRegistry.fetchTypes.gen(owner, "getTypeParametersOfType", owner.typeParameters)) as readonly TypeParameter[];
            },
        );
    }

    get getOuterTypeParameters(): {
        (): readonly TypeParameter[];
        gen(): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getOuterTypeParameters",
            function (): readonly TypeParameter[] {
                return owner.objectRegistry.fetchTypes(owner, "getOuterTypeParametersOfType", owner.outerTypeParameters) as readonly TypeParameter[];
            },
            function* (): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]> {
                return (yield* owner.objectRegistry.fetchTypes.gen(owner, "getOuterTypeParametersOfType", owner.outerTypeParameters)) as readonly TypeParameter[];
            },
        );
    }

    get getLocalTypeParameters(): {
        (): readonly TypeParameter[];
        gen(): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getLocalTypeParameters",
            function (): readonly TypeParameter[] {
                return owner.objectRegistry.fetchTypes(owner, "getLocalTypeParametersOfType", owner.localTypeParameters) as readonly TypeParameter[];
            },
            function* (): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]> {
                return (yield* owner.objectRegistry.fetchTypes.gen(owner, "getLocalTypeParametersOfType", owner.localTypeParameters)) as readonly TypeParameter[];
            },
        );
    }

    get getThisType(): {
        (): TypeParameter | undefined;
        gen(): Generator<ProtocolRequest, TypeParameter | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getThisType",
            function (): TypeParameter | undefined {
                return owner.objectRegistry.fetchOptionalType<TypeParameter>(owner, "getThisTypeOfType", owner.thisType);
            },
            function* (): Generator<ProtocolRequest, TypeParameter | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchOptionalType.gen<TypeParameter>(owner, "getThisTypeOfType", owner.thisType);
            },
        );
    }

    get getAliasTypeArguments(): {
        (): readonly Type[];
        gen(): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getAliasTypeArguments",
            function (): readonly Type[] {
                return owner.objectRegistry.fetchTypes(owner, "getAliasTypeArgumentsOfType", owner.aliasTypeArguments);
            },
            function* (): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchTypes.gen(owner, "getAliasTypeArgumentsOfType", owner.aliasTypeArguments);
            },
        );
    }

    get getTypeParameter(): {
        (): TypeParameter;
        gen(): Generator<ProtocolRequest, TypeParameter, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeParameter",
            function (): TypeParameter {
                return owner.objectRegistry.fetchType(owner, "getTypeParameterOfMappedType", owner.typeParameter);
            },
            function* (): Generator<ProtocolRequest, TypeParameter, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getTypeParameterOfMappedType", owner.typeParameter);
            },
        );
    }

    get getConstraintType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConstraintType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getConstraintTypeOfMappedType", owner.constraintType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getConstraintTypeOfMappedType", owner.constraintType);
            },
        );
    }

    get getNameType(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getNameType",
            function (): Type | undefined {
                return owner.objectRegistry.fetchOptionalType(owner, "getNameTypeOfMappedType", owner.nameType);
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchOptionalType.gen(owner, "getNameTypeOfMappedType", owner.nameType);
            },
        );
    }

    get getTemplateType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTemplateType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getTemplateTypeOfMappedType", owner.templateType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getTemplateTypeOfMappedType", owner.templateType);
            },
        );
    }

    get getObjectType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getObjectType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getObjectTypeOfType", owner.objectType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getObjectTypeOfType", owner.objectType);
            },
        );
    }

    get getIndexType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getIndexType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getIndexTypeOfType", owner.indexType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getIndexTypeOfType", owner.indexType);
            },
        );
    }

    get getRoot(): {
        (): ConditionalTypeRoot;
        gen(): Generator<ProtocolRequest, ConditionalTypeRoot, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getRoot",
            function (): ConditionalTypeRoot {
                if (owner.conditionalRootNode === undefined) throw new Error("Type has no conditional root");
                return owner.objectRegistry.fetchConditionalRoot(owner, owner.conditionalRootNode);
            },
            function* (): Generator<ProtocolRequest, ConditionalTypeRoot, ProtocolResponse["result"]> {
                if (owner.conditionalRootNode === undefined) throw new Error("Type has no conditional root");
                return yield* owner.objectRegistry.fetchConditionalRoot.gen(owner, owner.conditionalRootNode);
            },
        );
    }

    get getCheckType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getCheckType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getCheckTypeOfType", owner.checkType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getCheckTypeOfType", owner.checkType);
            },
        );
    }

    get getExtendsType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getExtendsType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getExtendsTypeOfType", owner.extendsType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getExtendsTypeOfType", owner.extendsType);
            },
        );
    }

    get getBaseType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBaseType",
            function (): Type {
                return owner.objectRegistry.fetchType(owner, "getBaseTypeOfType", owner.baseType);
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchType.gen(owner, "getBaseTypeOfType", owner.baseType);
            },
        );
    }

    get getConstraint(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getConstraint",
            function (): Type | undefined {
                // Type parameters resolve their constraint lazily through the checker,
                // whereas substitution types carry a preloaded constraint handle.
                if (owner.flags & TypeFlags.TypeParameter) {
                    const result = owner.objectRegistry.fetchOptionalType(owner, "getConstraintOfTypeParameter", owner.constraint);
                    owner.constraint = result ? result.id : 0;
                    return result;
                }
                return owner.objectRegistry.fetchType(owner, "getConstraintOfType", owner.substConstraint);
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                // Type parameters resolve their constraint lazily through the checker,
                // whereas substitution types carry a preloaded constraint handle.
                if (owner.flags & TypeFlags.TypeParameter) {
                    const result = yield* owner.objectRegistry.fetchOptionalType.gen(owner, "getConstraintOfTypeParameter", owner.constraint);
                    owner.constraint = result ? result.id : 0;
                    return result;
                }
                return yield* owner.objectRegistry.fetchType.gen(owner, "getConstraintOfType", owner.substConstraint);
            },
        );
    }

    get getDefault(): {
        (): Type | undefined;
        gen(): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getDefault",
            function (): Type | undefined {
                const result = owner.objectRegistry.fetchOptionalType(owner, "getDefaultFromTypeParameter", owner.default);
                owner.default = result ? result.id : 0;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type | undefined, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchOptionalType.gen(owner, "getDefaultFromTypeParameter", owner.default);
                owner.default = result ? result.id : 0;
                return result;
            },
        );
    }

    get getTrueType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTrueType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getTrueTypeOfConditionalType", owner.trueType);
                owner.trueType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getTrueTypeOfConditionalType", owner.trueType);
                owner.trueType = result.id;
                return result;
            },
        );
    }

    get getFalseType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getFalseType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getFalseTypeOfConditionalType", owner.falseType);
                owner.falseType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getFalseTypeOfConditionalType", owner.falseType);
                owner.falseType = result.id;
                return result;
            },
        );
    }

    /**
     * Get the base types of this type. Returns `undefined` for any type that is
     * not a class or interface.
     */
    get getBaseTypes(): {
        (): readonly Type[] | undefined;
        gen(): Generator<ProtocolRequest, readonly Type[] | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getBaseTypes",
            function (): readonly Type[] | undefined {
                if (!owner.isClassOrInterface()) {
                    return undefined;
                }
                if (owner.baseTypes === false) {
                    owner.baseTypes = owner.objectRegistry.fetchBaseTypes(owner);
                }
                return owner.baseTypes;
            },
            function* (): Generator<ProtocolRequest, readonly Type[] | undefined, ProtocolResponse["result"]> {
                if (!owner.isClassOrInterface()) {
                    return undefined;
                }
                if (owner.baseTypes === false) {
                    owner.baseTypes = yield* owner.objectRegistry.fetchBaseTypes.gen(owner);
                }
                return owner.baseTypes;
            },
        );
    }

    isClassOrInterface(): this is InterfaceType {
        return isClassOrInterfaceType(this);
    }

    isUnionType(): this is UnionType {
        return isUnionType(this);
    }

    isIntersectionType(): this is IntersectionType {
        return isIntersectionType(this);
    }

    isObjectType(): this is ObjectType {
        return isObjectType(this);
    }

    isIntrinsicType(): this is IntrinsicType {
        return isIntrinsicType(this);
    }

    isErrorType(): boolean {
        return isErrorType(this);
    }

    isLiteralType(): this is LiteralType {
        return isLiteralType(this);
    }

    isStringLiteralType(): this is StringLiteralType {
        return isStringLiteralType(this);
    }

    isNumberLiteralType(): this is NumberLiteralType {
        return isNumberLiteralType(this);
    }

    isBigIntLiteralType(): this is BigIntLiteralType {
        return isBigIntLiteralType(this);
    }

    isBooleanLiteralType(): this is BooleanLiteralType {
        return isBooleanLiteralType(this);
    }

    isUniqueESSymbolType(): this is UniqueESSymbolType {
        return isUniqueESSymbolType(this);
    }

    isTypeReference(): this is TypeReference {
        return isTypeReference(this);
    }

    isTupleType(): this is TupleTypeReference {
        return this.tupleType;
    }

    isTupleTypeTarget(): this is TupleType {
        return this.fixedLength !== undefined;
    }

    isIndexType(): this is IndexType {
        return isIndexType(this);
    }

    isIndexedAccessType(): this is IndexedAccessType {
        return isIndexedAccessType(this);
    }

    isConditionalType(): this is ConditionalType {
        return isConditionalType(this);
    }

    isSubstitutionType(): this is SubstitutionType {
        return isSubstitutionType(this);
    }

    isTemplateLiteralType(): this is TemplateLiteralType {
        return isTemplateLiteralType(this);
    }

    isStringMappingType(): this is StringMappingType {
        return isStringMappingType(this);
    }

    isTypeParameter(): this is TypeParameter {
        return isTypeParameter(this);
    }

    isMappedType(): this is MappedType {
        return !!(this.flags & TypeFlags.Object) && !!(this.objectFlags & ObjectFlags.Mapped);
    }
}

export function isUnionType(type: Type): type is UnionType {
    return (type.flags & TypeFlags.Union) !== 0;
}

export function isIntersectionType(type: Type): type is IntersectionType {
    return (type.flags & TypeFlags.Intersection) !== 0;
}

export function isObjectType(type: Type): type is ObjectType {
    return (type.flags & TypeFlags.Object) !== 0;
}

export function isClassOrInterfaceType(type: Type): type is InterfaceType {
    return isObjectType(type) && (type.objectFlags & ObjectFlags.ClassOrInterface) !== 0;
}

export function isIntrinsicType(type: Type): type is IntrinsicType {
    return (type.flags & TypeFlags.Intrinsic) !== 0;
}

/**
 * Whether this is the error type — the placeholder the checker produces when a
 * type cannot be determined (e.g. an unresolved reference). It is an intrinsic
 * type named `"error"` (this covers both the singleton error type and the
 * per-alias error types manufactured for unresolved type alias references).
 */
export function isErrorType(type: Type): boolean {
    return isIntrinsicType(type) && type.intrinsicName === "error";
}

export function isLiteralType(type: Type): type is LiteralType {
    return (type.flags & TypeFlags.Literal) !== 0;
}

export function isStringLiteralType(type: Type): type is StringLiteralType {
    return (type.flags & TypeFlags.StringLiteral) !== 0;
}

export function isNumberLiteralType(type: Type): type is NumberLiteralType {
    return (type.flags & TypeFlags.NumberLiteral) !== 0;
}

export function isBigIntLiteralType(type: Type): type is BigIntLiteralType {
    return (type.flags & TypeFlags.BigIntLiteral) !== 0;
}

export function isBooleanLiteralType(type: Type): type is BooleanLiteralType {
    return (type.flags & TypeFlags.BooleanLiteral) !== 0;
}

export function isUniqueESSymbolType(type: Type): type is UniqueESSymbolType {
    return (type.flags & TypeFlags.UniqueESSymbol) !== 0;
}

export function isTypeReference(type: Type): type is TypeReference {
    return isObjectType(type) && (type.objectFlags & ObjectFlags.Reference) !== 0;
}

export function isTupleType(type: Type): type is TupleTypeReference {
    return type.isTupleType();
}

export function isTupleTypeTarget(type: Type): type is TupleType {
    return type.isTupleTypeTarget();
}

export function isIndexType(type: Type): type is IndexType {
    return (type.flags & TypeFlags.Index) !== 0;
}

export function isIndexedAccessType(type: Type): type is IndexedAccessType {
    return (type.flags & TypeFlags.IndexedAccess) !== 0;
}

export function isConditionalType(type: Type): type is ConditionalType {
    return (type.flags & TypeFlags.Conditional) !== 0;
}

export function isSubstitutionType(type: Type): type is SubstitutionType {
    return (type.flags & TypeFlags.Substitution) !== 0;
}

export function isTemplateLiteralType(type: Type): type is TemplateLiteralType {
    return (type.flags & TypeFlags.TemplateLiteral) !== 0;
}

export function isStringMappingType(type: Type): type is StringMappingType {
    return (type.flags & TypeFlags.StringMapping) !== 0;
}

export function isTypeParameter(type: Type): type is TypeParameter {
    return (type.flags & TypeFlags.TypeParameter) !== 0;
}

export class Signature {
    private flags: number;
    private objectRegistry: ProjectObjectRegistry;

    readonly id: number;
    private readonly project: Project;
    private readonly declarationHandle: string | undefined;
    private declarationCache: NodeHandle<Declaration> | undefined;
    readonly typeParameters?: readonly number[] | undefined;
    readonly parameters: readonly CompactSymbolReference[];
    readonly thisParameter?: CompactSymbolReference | undefined;
    readonly target?: number | undefined;
    private returnType: number | false;
    private typeArguments: readonly number[] | false;

    /** @internal */
    static create(data: SignatureResponse, project: Project, objectRegistry: ProjectObjectRegistry): Signature {
        return new Signature(data, project, objectRegistry);
    }

    private constructor(data: SignatureResponse, project: Project, objectRegistry: ProjectObjectRegistry) {
        this.id = data.id;
        this.flags = data.flags ?? 0;
        this.objectRegistry = objectRegistry;
        this.project = project;
        this.declarationHandle = data.declaration;
        this.declarationCache = undefined;
        this.typeParameters = data.typeParameters ?? [];
        this.parameters = data.parameters ?? [];
        this.thisParameter = data.thisParameter;
        this.target = data.target;
        this.returnType = false;
        this.typeArguments = false;
    }

    get declaration(): NodeHandle<Declaration> | undefined {
        if (this.declarationCache === undefined && this.declarationHandle) {
            this.declarationCache = this.objectRegistry.createNodeHandle<Declaration>(this.declarationHandle);
        }
        return this.declarationCache;
    }

    get getTypeParameters(): {
        (): readonly TypeParameter[];
        gen(): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeParameters",
            function (): readonly TypeParameter[] {
                return owner.objectRegistry.fetchTypes(owner, "getTypeParametersOfSignature", owner.typeParameters) as readonly TypeParameter[];
            },
            function* (): Generator<ProtocolRequest, readonly TypeParameter[], ProtocolResponse["result"]> {
                return (yield* owner.objectRegistry.fetchTypes.gen(owner, "getTypeParametersOfSignature", owner.typeParameters)) as readonly TypeParameter[];
            },
        );
    }

    /** Get inferred or explicit type arguments; empty when this signature has no instantiation. */
    get getTypeArguments(): {
        (): readonly Type[];
        gen(): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeArguments",
            function (): readonly Type[] {
                const result = owner.objectRegistry.fetchTypes(owner, "getTypeArgumentsForResolvedSignature", owner.typeArguments || undefined);
                owner.typeArguments = result.map(type => type.id);
                return result;
            },
            function* (): Generator<ProtocolRequest, readonly Type[], ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchTypes.gen(owner, "getTypeArgumentsForResolvedSignature", owner.typeArguments || undefined);
                owner.typeArguments = result.map(type => type.id);
                return result;
            },
        );
    }

    get getParameters(): {
        (): readonly Symbol[];
        gen(): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getParameters",
            function (): readonly Symbol[] {
                return owner.objectRegistry.fetchSymbols(owner, "getParametersOfSignature", owner.parameters);
            },
            function* (): Generator<ProtocolRequest, readonly Symbol[], ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchSymbols.gen(owner, "getParametersOfSignature", owner.parameters);
            },
        );
    }

    get getThisParameter(): {
        (): Symbol | undefined;
        gen(): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getThisParameter",
            function (): Symbol | undefined {
                return owner.objectRegistry.fetchSymbol(owner, "getThisParameterOfSignature", owner.thisParameter);
            },
            function* (): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchSymbol.gen(owner, "getThisParameterOfSignature", owner.thisParameter);
            },
        );
    }

    get getTarget(): {
        (): Signature | undefined;
        gen(): Generator<ProtocolRequest, Signature | undefined, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTarget",
            function (): Signature | undefined {
                return owner.objectRegistry.fetchSignature(owner, "getTargetOfSignature", owner.target);
            },
            function* (): Generator<ProtocolRequest, Signature | undefined, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchSignature.gen(owner, "getTargetOfSignature", owner.target);
            },
        );
    }

    get getReturnType(): {
        (): Type;
        gen(): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getReturnType",
            function (): Type {
                const result = owner.objectRegistry.fetchType(owner, "getReturnTypeOfSignature", owner.returnType);
                owner.returnType = result.id;
                return result;
            },
            function* (): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                const result = yield* owner.objectRegistry.fetchType.gen(owner, "getReturnTypeOfSignature", owner.returnType);
                owner.returnType = result.id;
                return result;
            },
        );
    }

    get getTypeParameterAtPosition(): {
        (pos: number): Type;
        gen(pos: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]>;
    } {
        const owner = this;
        return cacheGeneratorMethod(
            owner,
            "getTypeParameterAtPosition",
            function (pos: number): Type {
                return owner.objectRegistry.fetchTypeParameterAtPosition(owner, pos);
            },
            function* (pos: number): Generator<ProtocolRequest, Type, ProtocolResponse["result"]> {
                return yield* owner.objectRegistry.fetchTypeParameterAtPosition.gen(owner, pos);
            },
        );
    }

    get hasRestParameter(): boolean {
        return (this.flags & SignatureFlags.HasRestParameter) !== 0;
    }

    get isConstruct(): boolean {
        return (this.flags & SignatureFlags.Construct) !== 0;
    }

    get isAbstract(): boolean {
        return (this.flags & SignatureFlags.Abstract) !== 0;
    }
}
