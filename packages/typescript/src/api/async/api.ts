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
    APIOptions, // @sync:     SyncAPIOptions as APIOptions,
    LSPConnectionOptions,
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
    ContentMapperEntry,
    ContentMappersConfig,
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
    type Client, // @sync:     Client,
    type ClientSocketOptions,
    type ClientSpawnOptions,
    createClient, // @sync-skip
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
export type { AsyncClientTransportOptions, TransportOptionsBase } from "../options.ts"; // @sync: export type { ClientTransportOptions, TransportOptionsBase } from "../options.ts";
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
    ContentMapperEntry,
    ContentMappersConfig,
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

export type ResolveModuleNameCallback = (moduleName: string, containingDirectory: string, resolutionMode: ResolutionMode | undefined, options: ResolveModuleNameCallbackOptions) => StaticModuleResolution | undefined | Promise<StaticModuleResolution | undefined>; // @sync: export type ResolveModuleNameCallback = (moduleName: string, containingDirectory: string, resolutionMode: ResolutionMode | undefined, options: ResolveModuleNameCallbackOptions) => StaticModuleResolution | undefined;

export type CreateProgramOptions = Omit<ProtocolCreateProgramOptions, "moduleResolver" | "projectReferences" | "contentMappers"> & {
    moduleResolver?: ModuleResolver | undefined;
    projectReferences?: readonly (Omit<ProjectReference, "path"> & { path: string; })[] | undefined;
    contentMappers?: {
        directory: string;
        entries: readonly (Omit<ContentMapperEntry, "extensions" | "include" | "outputExtensions" | "options"> & {
            extensions?: readonly string[] | undefined;
            include?: readonly string[] | undefined;
            // eslint-disable-next-line no-restricted-syntax -- Null explicitly clears manifest default outputExtensions.
            outputExtensions?: Readonly<Record<string, string>> | null | undefined;
            options?: Readonly<Record<string, unknown>> | undefined;
        })[];
    } | undefined;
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

// @sync-only-start
// export { all, defer, type APIRequestGenerator, type APIRequestGeneratorYield, type AnyAPIRequestGenerator, type AllAPIRequest, type AllAPIRequestGenerator, type DeferredAPIRequest, type DeferredAPIRequestGenerator, type ExecutedGeneratorsResults, type GeneratorReturn } from "./generatorSupport.ts";
// import {executeRequestGenerators, type ExecutedGeneratorsResults, type AnyAPIRequestGenerator} from "./generatorSupport.ts";
// @sync-only-end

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
    private initializing: Promise<void> | undefined;
    private activeSnapshots: Map<number, Snapshot> = new Map();
    private activeBuildOrchestrators: Set<BuildOrchestrator> = new Set();
    private activeSourceFileLeases: Map<number, RetainedSourceFile> = new Map();
    readonly printer: Printer;
    readonly debug: DebugHandlers;

    constructor(options: APIOptions | LSPConnectionOptions = {}) {
        this.client = createClient(options); // @sync: this.client = new Client(options);
        this.sourceFileCache = new SourceFileCache<Symbol>();
        this.printer = Printer.create(this.client);
        this.debug = DebugHandlers.create(this.client, () => this.ensureInitialized()); // @sync: this.debug = DebugHandlers.create(this.client, this.ensureInitialized);
    }

    /**
     * Looks up a remote node's binder symbol. Throws for synthesized or configuration ASTs.
     */
    getSymbol(node: Declaration): Promise<Symbol>;
    getSymbol(node: Node): Promise<Symbol | undefined>;
    async getSymbol(node: Node): Promise<Symbol | undefined> {
        const file = getRemoteSourceFile(node);
        if (!file) throw new Error(`Source file not found for declaration`);
        const record = file.symbolCache as CachedSourceFile<Symbol> | undefined;
        if (!record) throw new Error(`Cached source file not found for declaration`);
        const index = parseNodeHandleFromCompiler(getNodeId(node)).index;
        if (record.symbolsByDeclarationNodeIndex.has(index)) return record.symbolsByDeclarationNodeIndex.get(index);
        // @sync-only-start
        // return this.fetchDeclarationSymbol(record, index);
        // @sync-only-end
        // @sync-skip-block-start
        let request = record.declarationSymbolRequests.get(index);
        if (!request) {
            request = this.fetchDeclarationSymbol(record, index);
            record.declarationSymbolRequests.set(index, request);
        }
        try {
            return await request;
        }
        finally {
            record.declarationSymbolRequests.delete(index);
        }
        // @sync-skip-block-end
    }

    private async fetchDeclarationSymbol(record: CachedSourceFile<Symbol>, index: number): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getSymbolOfDeclaration", {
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
        const fileOwner: SourceFileOwner = { record, api: this };
        const symbol = this.sourceFileCache.getOrCreateSymbol(
            record,
            reference.file,
            reference.id,
            () => Symbol.create(data, { kind: SymbolOwnerKind.File, owner: fileOwner }),
        );
        record.symbolsByDeclarationNodeIndex.set(index, symbol);
        return symbol;
    }

    /**
     * Create an API instance from an existing LSP connection's API session.
     * Use this when connecting to an API pipe provided by an LSP server via custom/initializeAPISession.
     */
    static async fromLSPConnection(options: LSPConnectionOptions): Promise<API<true>> {
        const api = new API<true>(options);
        await api.ensureInitialized();
        return api;
    }

    // @sync-skip-block-start
    batchContext(): { [globalThis.Symbol.dispose](): void; } {
        return this.client.batchContext();
    }
    // @sync-skip-block-end
    // @sync-only-start
    // batch<T extends readonly AnyAPIRequestGenerator[]>(...requestGenerators: T): ExecutedGeneratorsResults<T> {
    //     return executeRequestGenerators(requestGenerators, requests => this.client.batchRequests(requests).responses);
    // }
    // @sync-only-end

    private async ensureInitialized(): Promise<void> {
        if (this.initialized) return;
        return this.initializing ??= this.initializeWorker();
    }

    private async initializeWorker(): Promise<void> {
        try {
            // eslint-disable-next-line no-restricted-syntax -- The initialize request requires null parameters.
            const response = await this.client.apiRequest("initialize", /*params*/ null);
            this.currentDirectory = response.currentDirectory;
            this.caseSensitivity = response.caseSensitivity;
            this.toPath = (fileName: string, basePath = response.currentDirectory) => pathKey(toRootedPath(fileName, toRootedDirectoryPath(basePath, response.currentDirectory)), response.caseSensitivity);
            this.initialized = true;
        }
        catch (error) {
            this.initializing = undefined;
            throw error;
        }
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
    async createBuildOrchestrator(rootNames: readonly string[], buildOrchestratorOptions: BuildOrchestratorOptions): Promise<BuildOrchestrator> {
        await this.ensureInitialized();
        const orchestratorResponse = await this.client.apiRequest("createBuildOrchestrator", {
            ...buildOrchestratorOptions,
            ...buildOrchestratorOptions.overrideCompilerOptions,
            cwd: buildOrchestratorOptions.cwd === undefined
                ? undefined
                : toRootedDirectoryPath(buildOrchestratorOptions.cwd, this.getCurrentDirectory()),
            rootNames,
        });

        const orchestrator = BuildOrchestrator.create(this.client, orchestratorResponse, () => {
            this.activeBuildOrchestrators.delete(orchestrator);
        });
        this.activeBuildOrchestrators.add(orchestrator);
        return orchestrator;
    }

    /** Gets the compiler's default formatting settings, independent of snapshot preferences. */
    async getDefaultFormatCodeSettings(): Promise<FormatCodeSettings> {
        await this.ensureInitialized();
        // eslint-disable-next-line no-restricted-syntax -- The getDefaultFormatCodeSettings request requires null parameters.
        return this.client.apiRequest("getDefaultFormatCodeSettings", /*params*/ null);
    }

    /** Returns configured type roots or ancestor node_modules/@types candidates, without checking directory existence. */
    async getEffectiveTypeRoots(compilerOptions: RawCompilerOptions): Promise<readonly RootedDirectoryPath[]> {
        await this.ensureInitialized();
        return this.client.apiRequest("getEffectiveTypeRoots", {
            compilerOptions: prepareCompilerOptions(compilerOptions, this.getCurrentDirectory()),
        });
    }

    /** Returns the native build-info output path, or undefined when the options do not produce one. */
    async getTsBuildInfoEmitOutputFilePath(compilerOptions: RawCompilerOptions): Promise<RootedFilePath | undefined> {
        await this.ensureInitialized();
        return (await this.client.apiRequest("getTsBuildInfoEmitOutputFilePath", {
            compilerOptions: prepareCompilerOptions(compilerOptions, this.getCurrentDirectory()),
        })) ?? undefined;
    }

    async parseConfigFile(file: DocumentIdentifier): Promise<ParsedCommandLine> {
        await this.ensureInitialized();
        return this.client.apiRequest("parseConfigFile", { file });
    }

    async parseCommandLine(commandLine: readonly string[]): Promise<ParsedCommandLine> {
        await this.ensureInitialized();
        return this.client.apiRequest("parseCommandLine", { commandLine });
    }

    async readConfigFile(file: DocumentIdentifier): Promise<ReadConfigFileResponse> {
        await this.ensureInitialized();
        return this.client.apiRequest("readConfigFile", { file });
    }

    async parseConfigFileTextToJson(fileName: string, jsonText: string): Promise<ReadConfigFileResponse> {
        await this.ensureInitialized();
        return this.client.apiRequest("parseConfigFileTextToJson", { fileName, jsonText });
    }

    async parseJsonConfigFileContent(
        json: any,
        options:
            | { configDirectory: string; configFileName?: never; }
            | { configFileName: DocumentIdentifier; configDirectory?: never; },
    ): Promise<ParsedCommandLine> {
        await this.ensureInitialized();
        return this.client.apiRequest("parseJsonConfigFileContent", { json, ...options });
    }

    /**
     * Create and retain a source file independently of a program.
     * Dispose the returned lease when the source file no longer needs to remain available remotely.
     */
    async createSourceFile(fileName: string, sourceText: string, options: CreateSourceFileOptions = {}): Promise<RetainedSourceFile> {
        await this.ensureInitialized();
        const data = await this.client.apiRequestBinary("createSourceFile", { fileName, sourceText, options });
        if (!data) {
            throw new Error("createSourceFile returned no source file");
        }
        return this.retainSourceFileResponse(data);
    }

    /**
     * Read, create, and retain a source file independently of a program.
     * Dispose the returned lease when the source file no longer needs to remain available remotely.
     */
    async createSourceFileFromFile(file: DocumentIdentifier, options: CreateSourceFileOptions = {}): Promise<RetainedSourceFile> {
        await this.ensureInitialized();
        const data = await this.client.apiRequestBinary("createSourceFileFromFile", { fileName: resolveFileName(file), options });
        if (!data) {
            throw new Error("createSourceFileFromFile returned no source file");
        }
        return this.retainSourceFileResponse(data);
    }

    /**
     * Retain an ordinary remote source file independently of the snapshot or lease that produced it.
     */
    async retainSourceFile(sourceFile: SourceFile): Promise<RetainedSourceFile> {
        await this.ensureInitialized();
        if (!(sourceFile instanceof RemoteSourceFile)) {
            throw new TypeError("Only remote source files can be retained");
        }
        const cached = this.sourceFileCache.get(sourceFile);
        if (cached && cached !== sourceFile) {
            throw new Error("Source file is no longer the canonical cached instance");
        }
        const result = await this.client.apiRequest("retainSourceFile", { file: sourceFileDescriptor(sourceFile) });
        return this.addSourceFileLease(sourceFile, result.lease);
    }

    private retainSourceFileResponse(data: Uint8Array): RetainedSourceFile {
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const lease = readSourceFileLease(view);
        try {
            const decoded = new RemoteSourceFile(data, this.decoder, this.client.getTimingCollector(), this);
            return this.addSourceFileLease(decoded, lease);
        }
        catch (error) {
            // @sync-skip-block-start
            void this.client.apiRequest("releaseSourceFile", { lease }).catch(() => {});
            // @sync-skip-block-end
            // @sync-only-start
            // try {
            //     this.client.apiRequest("releaseSourceFile", { lease });
            // }
            // catch {}
            // @sync-only-end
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

    async transpileModule(input: string, options: TranspileOptions = {}): Promise<TranspileOutput> {
        await this.ensureInitialized();
        return this.client.apiRequest("transpileModule", { input, options });
    }

    async transpileModuleFromFile(file: DocumentIdentifier, options: TranspileOptions = {}): Promise<TranspileOutput> {
        await this.ensureInitialized();
        return this.client.apiRequest("transpileModuleFromFile", { fileName: resolveFileName(file), options });
    }

    async transpileDeclaration(input: string, options: TranspileOptions = {}): Promise<TranspileOutput> {
        await this.ensureInitialized();
        return this.client.apiRequest("transpileDeclaration", { input, options });
    }

    async transpileDeclarationFromFile(file: DocumentIdentifier, options: TranspileOptions = {}): Promise<TranspileOutput> {
        await this.ensureInitialized();
        return this.client.apiRequest("transpileDeclarationFromFile", { fileName: resolveFileName(file), options });
    }

    createSnapshot<
        const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined,
        const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined,
    >(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): Promise<SnapshotForOperationResults<CreatePrograms, OpenFiles>>;
    createSnapshot(): Promise<Snapshot>;
    async createSnapshot(params?: CreateSnapshotParams): Promise<Snapshot> {
        await this.ensureInitialized();

        const requestParams = this.prepareCreateSnapshotParams(params);
        const data = await this.client.apiRequest("createSnapshot", requestParams);

        const snapshot = Snapshot.create(
            data,
            this.toPath!,
            this,
            () => {
                this.activeSnapshots.delete(snapshot.id);
                this.sourceFileCache.releaseSnapshot(snapshot.id);
            },
            this.createSnapshotUpdater(() => snapshot),
            /*baseSnapshot*/ undefined,
        );
        this.activeSnapshots.set(snapshot.id, snapshot);

        return snapshot;
    }

    private async updateSnapshot(baseSnapshot: Snapshot, params: CreateSnapshotParams): Promise<Snapshot> {
        await this.ensureInitialized();
        if (this.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed()) {
            throw new Error("Cannot update an inactive snapshot");
        }

        const data = await this.client.apiRequest("updateSnapshot", {
            snapshot: baseSnapshot.id,
            changes: this.prepareCreateSnapshotParams(params),
        });
        if (data.snapshot === baseSnapshot.id) {
            await this.client.apiRequest("release", { snapshot: data.snapshot });
            return baseSnapshot;
        }
        this.sourceFileCache.retainForSnapshot(data.snapshot, baseSnapshot.id, data.changes);
        const snapshot = Snapshot.create(
            data,
            this.toPath!,
            this,
            () => {
                this.activeSnapshots.delete(snapshot.id);
                this.sourceFileCache.releaseSnapshot(snapshot.id);
            },
            this.createSnapshotUpdater(() => snapshot),
            baseSnapshot,
        );
        this.activeSnapshots.set(snapshot.id, snapshot);
        return snapshot;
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
            const { moduleResolver, projectReferences, contentMappers, ...rest } = options;
            moduleResolver?.ensureNotDisposed();
            return {
                ...rest,
                moduleResolver: moduleResolver?.id,
                projectReferences: projectReferences?.map(reference => ({
                    ...reference,
                    path: toRootedPath(reference.path, this.getCurrentDirectory()),
                })),
                contentMappers: contentMappers && {
                    directory: toRootedDirectoryPath(contentMappers.directory, this.getCurrentDirectory()),
                    entries: contentMappers.entries.map(entry => ({
                        ...entry,
                        extensions: entry.extensions && [...entry.extensions],
                        include: entry.include && [...entry.include],
                        outputExtensions: entry.outputExtensions ? { ...entry.outputExtensions } : entry.outputExtensions,
                        options: entry.options && { ...entry.options },
                    })),
                },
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
        const update: SnapshotUpdater = params => this.updateSnapshot(getSnapshot(), params); // @sync: const update = ((params: CreateSnapshotParams) => this.updateSnapshot(getSnapshot(), params)) as SnapshotUpdater;
        // @sync-only-start
        // const owner = this;
        // update.gen = function* (params: CreateSnapshotParams) { return yield* owner.updateSnapshot.gen(getSnapshot(), params); };
        // @sync-only-end
        return update;
    }

    /**
     * Returns the language server's current canonical snapshot after atomically
     * adopting any supplied API-driven changes. Only available on LSP-connected APIs.
     */
    getCurrentLanguageServerSnapshot<
        const CreatePrograms extends LanguageServerSnapshotChanges["createPrograms"] = undefined,
        const OpenFiles extends LanguageServerSnapshotChanges["openFiles"] = undefined,
    >(
        ...args: FromLSP extends true ? [changes: SnapshotOperationParams<LanguageServerSnapshotChanges, CreatePrograms, OpenFiles>, baseSnapshot?: Snapshot]
            : [changes: never, baseSnapshot?: never]
    ): Promise<SnapshotForOperationResults<CreatePrograms, OpenFiles>>;
    getCurrentLanguageServerSnapshot(
        ...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]
    ): Promise<Snapshot>;
    async getCurrentLanguageServerSnapshot(
        ...args: FromLSP extends true ? [changes?: LanguageServerSnapshotChanges, baseSnapshot?: Snapshot] : [changes: never, baseSnapshot?: never]
    ): Promise<Snapshot> {
        await this.ensureInitialized();

        const changes = args[0];
        const baseSnapshot = args[1];
        if (baseSnapshot && (this.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed())) {
            throw new Error("Cannot use an inactive snapshot as a response base");
        }
        const data = await this.client.apiRequest("getCurrentLanguageServerSnapshot", {
            baseSnapshot: baseSnapshot?.id,
            changes: this.prepareLanguageServerSnapshotChanges(changes),
        });
        if (baseSnapshot) {
            this.sourceFileCache.retainForSnapshot(data.snapshot, baseSnapshot.id, data.changes);
        }
        const snapshot = Snapshot.create(
            data,
            this.toPath!,
            this,
            () => {
                this.activeSnapshots.delete(snapshot.id);
                this.sourceFileCache.releaseSnapshot(snapshot.id);
            },
            this.createSnapshotUpdater(() => snapshot),
            baseSnapshot,
        );
        this.activeSnapshots.set(snapshot.id, snapshot);
        return snapshot;
    }

    async [globalThis.Symbol.asyncDispose](): Promise<void> { // @sync: [globalThis.Symbol.dispose](): void {
        await this.close(); // @sync: this.close();
    }

    async close(): Promise<void> {
        // @sync-skip-block-start
        if (this.initializing && !this.initialized) {
            const initializing = this.initializing;
            await this.client.close();
            await initializing.catch(() => {});
            this.sourceFileCache.clear();
            return;
        }
        // @sync-skip-block-end
        await this.initializing?.catch(() => {}); // @sync-skip
        try {
            for (const retained of [...this.activeSourceFileLeases.values()]) {
                await retained.dispose();
            }
        }
        finally {
            try {
                for (const orchestrator of [...this.activeBuildOrchestrators]) {
                    await orchestrator.dispose();
                }
                for (const snapshot of [...this.activeSnapshots.values()]) {
                    await snapshot.dispose();
                }
                this.sourceFileCache.clear();
            }
            finally {
                await this.client.close(); // always close the underlying connection
            }
        }
    }

    async createModuleResolver(compilerOptions: RawCompilerOptions, options?: ModuleResolverOptions): Promise<ModuleResolver> {
        await this.ensureInitialized();
        const callback = options?.resolveModuleName
            ? registerModuleResolutionCallback(this.client, options.resolveModuleName, id => this.activeSnapshots.get(id))
            : undefined;
        try {
            const id = await this.client.apiRequest("createModuleResolver", {
                compilerOptions: prepareCompilerOptions(compilerOptions, this.getCurrentDirectory()),
                moduleResolutions: options?.moduleResolutions,
                resolveModuleNameCallback: callback?.name,
            });
            return ModuleResolver.create(id, this.client, callback?.dispose);
        }
        catch (error) {
            callback?.dispose();
            throw error;
        }
    }

    clearSourceFileCache(): void {
        this.sourceFileCache.clear();
    }

    async runWithTemporaryFileUpdate(baseSnapshot: Snapshot, file: DocumentIdentifier, newText: string, cb: (newSnapshot: Snapshot) => void | Promise<void>): Promise<void> {
        await this.ensureInitialized();

        if (this.activeSnapshots.get(baseSnapshot.id) !== baseSnapshot || baseSnapshot.isDisposed()) {
            throw new Error("Cannot run a temporary file update on an inactive snapshot");
        }
        const snapshot = await baseSnapshot.update({
            fileSystem: {
                kind: "layer",
                files: { [resolveFileName(file)]: newText },
            },
            ensurePrograms: true,
        });

        try {
            await cb(snapshot);
        }
        finally {
            await snapshot.dispose();
        }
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
    getTimingInfo(): Promise<TimingInfo> {
        return this.client.getTimingInfo();
    }

    /** Clears all accumulated timing totals and recent-request history, on both the client and the server. */
    resetTimingInfo(): Promise<void> {
        return this.client.resetTimingInfo();
    }

    /** Creates a program from current filesystem state. */
    async createProgram(
        rootFiles: readonly DocumentIdentifier[],
        compilerOptions: RawCompilerOptions,
        createProgramOptions?: CreateProgramOptions,
    ): Promise<Program> {
        await this.ensureInitialized();

        const snapshot = await this.createSnapshot({
            createPrograms: [{ rootFiles, compilerOptions, options: createProgramOptions }],
        });
        const program = snapshot.operation.createdPrograms[0];
        if (!program) {
            await snapshot.dispose();
            throw new Error("createProgram did not return a project");
        }
        program.setOwnedSnapshot(snapshot);
        return program;
    }
}

type EnsureInitialized = () => Promise<void>; // @sync: type EnsureInitialized = (() => void) & { gen(): Generator<ProtocolRequest, void, ProtocolResponse["result"]>; };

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
    if (!(api instanceof API)) throw new Error("Source file does not belong to the async API"); // @sync: if (!(api instanceof API)) throw new Error("Source file does not belong to the sync API");
    return api;
}

/** Looks up a remote node's binder symbol through its API. Throws for non-remote nodes. */
export function getSymbol(node: Declaration): Promise<Symbol>;
export function getSymbol(node: Node): Promise<Symbol | undefined>;
export async function getSymbol(node: Node): Promise<Symbol | undefined> {
    const api = getNodeAPI(node);
    if (!api) throw new Error("Source file not found for declaration");
    return api.getSymbol(node);
}

// @sync-only-start
// export declare namespace getSymbol {
//     function gen(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
//     function gen(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
// }
// function getSymbolGenerator(node: Declaration): Generator<ProtocolRequest, Symbol, ProtocolResponse["result"]>;
// function getSymbolGenerator(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]>;
// function* getSymbolGenerator(node: Node): Generator<ProtocolRequest, Symbol | undefined, ProtocolResponse["result"]> {
//     const api = getNodeAPI(node);
//     if (!api) throw new Error("Source file not found for declaration");
//     return yield* api.getSymbol.gen(node);
// }
// getSymbol.gen = getSymbolGenerator;
// @sync-only-end

/** An independently retained source file and its disposable remote-lifetime lease. */
export class RetainedSourceFile {
    readonly sourceFile: SourceFile;
    private readonly lease: number;
    private readonly onDispose: () => void;
    private disposed = false;
    private disposePromise: Promise<void> | undefined;

    /** @internal */
    static create(sourceFile: SourceFile, lease: number, onDispose: () => void): RetainedSourceFile {
        return new RetainedSourceFile(sourceFile, lease, onDispose);
    }

    private constructor(sourceFile: SourceFile, lease: number, onDispose: () => void) {
        this.sourceFile = sourceFile;
        this.lease = lease;
        this.onDispose = onDispose;
    }

    [globalThis.Symbol.asyncDispose](): Promise<void> { // @sync: [globalThis.Symbol.dispose](): void {
        return this.dispose(); // @sync: this.dispose();
    }

    dispose(): Promise<void> {
        return this.disposePromise ??= this.disposeWorker();
    }

    private async disposeWorker(): Promise<void> {
        if (this.disposed) return;
        const api = getNodeAPI(this.sourceFile);
        if (!api) throw new Error("Retained source file has no owning API");
        this.disposed = true;
        try {
            await api.client.apiRequest("releaseSourceFile", { lease: this.lease });
        }
        finally {
            this.onDispose();
        }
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

    async startCPUProfile(dir: string): Promise<void> {
        await this.ensureInitialized();
        await this.client.apiRequest("startCPUProfile", { dir });
    }

    async stopCPUProfile(): Promise<RootedFilePath> {
        await this.ensureInitialized();
        // eslint-disable-next-line no-restricted-syntax -- The stopCPUProfile request requires null parameters.
        const result = await this.client.apiRequest("stopCPUProfile", /*params*/ null);
        return result.file;
    }

    async saveHeapProfile(dir: string): Promise<RootedFilePath> {
        await this.ensureInitialized();
        const result = await this.client.apiRequest("saveHeapProfile", { dir });
        return result.file;
    }
}

type SnapshotUpdater = (params: CreateSnapshotParams) => Promise<Snapshot>; // @sync: type SnapshotUpdater = ((params: CreateSnapshotParams) => Snapshot) & { gen(params: CreateSnapshotParams): Generator<ProtocolRequest, Snapshot, ProtocolResponse["result"]>; };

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
    private disposePromise: Promise<void> | undefined;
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
    update<
        const CreatePrograms extends CreateSnapshotParams["createPrograms"] = undefined,
        const OpenFiles extends CreateSnapshotParams["openFiles"] = undefined,
    >(params: SnapshotOperationParams<CreateSnapshotParams, CreatePrograms, OpenFiles>): Promise<SnapshotForOperationResults<CreatePrograms, OpenFiles>>;
    update(params: CreateSnapshotParams): Promise<Snapshot>;
    update(params: CreateSnapshotParams): Promise<Snapshot> {
        this.ensureNotDisposed();
        return this.updateSnapshot(params);
    }

    /**
     * Gets the default project for a given file from the configured projects and
     * inferred project already loaded in the snapshot. Synthetic projects are not
     * considered. Files that have been opened with `openFiles` are guaranteed to
     * have a result.
     */
    async getDefaultProjectForFile(file: DocumentIdentifier): Promise<Project | undefined> {
        this.ensureNotDisposed();
        const data = await this.client.apiRequest("getDefaultProjectForFile", {
            snapshot: this.id,
            file,
        });
        if (!data) return undefined;
        return this.projectMap.get(data.id);
    }

    [globalThis.Symbol.asyncDispose](): Promise<void> { // @sync: [globalThis.Symbol.dispose](): void {
        return this.dispose(); // @sync: this.dispose();
    }
    dispose(): Promise<void> {
        return this.disposePromise ??= this.disposeWorker();
    }

    private async disposeWorker(): Promise<void> {
        if (this.disposed) return;
        this.disposed = true;
        for (const project of this.projectMap.values()) {
            project.dispose();
        }
        this.projectMap.clear();
        this.snapshotRegistry.clear();
        try {
            await this.client.apiRequest("release", { snapshot: this.id });
        }
        finally {
            this.onDispose();
        }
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

    async resolveModuleName(
        moduleName: string,
        containingDirectory: DocumentIdentifier,
        resolutionMode?: ResolutionMode,
        options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; },
    ): Promise<ResolveModuleNameResult> {
        this.ensureNotDisposed();
        if (options?.snapshot instanceof Snapshot && options.snapshot.isDisposed()) {
            throw new Error("Snapshot is disposed");
        }
        return this.client.apiRequest("resolveModuleName", {
            snapshot: options?.snapshot instanceof Snapshot ? options.snapshot.id : undefined,
            inProgressSnapshot: typeof options?.snapshot === "number" ? -options.snapshot : undefined,
            resolver: this.id,
            moduleName,
            containingDirectory,
            resolutionMode,
        });
    }

    /** Resolves a type directive using this resolver's options and the selected snapshot or live filesystem. */
    async resolveTypeReferenceDirective(
        typeReferenceDirectiveName: string,
        containingFile: DocumentIdentifier,
        resolutionMode?: ResolutionMode,
        options?: { snapshot?: Snapshot | InProgressSnapshot | undefined; },
    ): Promise<ResolveTypeReferenceDirectiveResult> {
        this.ensureNotDisposed();
        if (options?.snapshot instanceof Snapshot && options.snapshot.isDisposed()) {
            throw new Error("Snapshot is disposed");
        }
        return this.client.apiRequest("resolveTypeReferenceDirective", {
            snapshot: options?.snapshot instanceof Snapshot ? options.snapshot.id : undefined,
            inProgressSnapshot: typeof options?.snapshot === "number" ? -options.snapshot : undefined,
            resolver: this.id,
            typeReferenceDirectiveName,
            containingFile,
            resolutionMode,
        });
    }

    [globalThis.Symbol.asyncDispose](): Promise<void> { // @sync: [globalThis.Symbol.dispose](): void {
        return this.dispose();
    }

    async dispose(): Promise<void> {
        if (this.disposed) return;
        await this.client.apiRequest("releaseModuleResolver", { resolver: this.id });
        this.disposed = true;
        this.disposeCallback?.();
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

    async fetchConditionalRoot(type: Type, node: string): Promise<ConditionalTypeRoot> {
        this.ensureNotDisposed();
        const cached = this.conditionalRoots.get(node);
        if (cached) return cached;
        const data = await this.client.apiRequest("getRootOfConditionalType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            objectId: type.id,
        });
        this.ensureNotDisposed();
        let root = this.conditionalRoots.get(node);
        if (!root) {
            root = new ConditionalTypeRootObject(data, node, this);
            this.conditionalRoots.set(node, root);
        }
        return root;
    }

    async fetchOptionalType<T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): Promise<T | undefined> {
        if (handle !== false) {
            if (!handle) return undefined;
            const cached = this.getType(handle);
            if (cached) return cached as unknown as T;
        }

        const data = await this.client.apiRequest(method, {
            snapshot: this.snapshotId,
            project: this.project.handle,
            objectId: source.id,
        });
        if (!data) return undefined;
        return this.getOrCreateType(data) as unknown as T;
    }

    async fetchType<T extends Type>(source: Symbol | Signature | Type, method: TypePropertyMethod, handle: number | false | undefined): Promise<T> {
        const result = await this.fetchOptionalType<T>(source, method, handle);
        if (result === undefined) throw new Error(`${method} returned no type for ${source.constructor.name} ${source.id}`);
        return result;
    }

    async fetchSymbol(source: Symbol | Signature | Type, method: SymbolPropertyMethod, reference: CompactSymbolReference | undefined): Promise<Symbol> {
        if (!reference) return undefined as unknown as Symbol;
        const cached = this.getCachedSymbol(reference);
        if (cached) return cached;
        const data = source instanceof Symbol
            ? await this.client.apiRequest(method, { symbol: source.reference })
            : await this.client.apiRequest(method, {
                snapshot: this.snapshotId,
                project: this.project.handle,
                objectId: source.id,
            });
        if (!data) throw new Error(`${method} returned null symbol for ${source.constructor.name} ${source.id}`);
        return this.getOrCreateSymbol(data);
    }

    async fetchSignature(source: Symbol | Signature | Type, method: SignaturePropertyMethod, handle: number | undefined): Promise<Signature> {
        if (!handle) return undefined as unknown as Signature;
        const cached = this.getSignature(handle);
        if (cached) return cached;

        const data = await this.client.apiRequest(method, {
            snapshot: this.snapshotId,
            project: this.project.handle,
            objectId: source.id,
        });
        if (!data) throw new Error(`${method} returned null signature for ${source.constructor.name} ${source.id}`);
        return this.getOrCreateSignature(data);
    }

    async fetchTypes(source: Symbol | Signature | Type, method: TypesPropertyMethod, handles?: readonly number[]): Promise<readonly Type[]> {
        if (handles) {
            const result = new Array<Type>(handles.length);
            let allCached = true;
            for (let i = 0; i < handles.length; i++) {
                const cached = this.getType(handles[i]);
                if (!cached) {
                    allCached = false;
                    break;
                }
                result[i] = cached;
            }
            if (allCached) return result;
        }
        const typesData = await this.client.apiRequest(method, {
            snapshot: this.snapshotId,
            project: this.project.handle,
            objectId: source.id,
        });
        if (typesData == undefined) return [];
        else return typesData.map(data => this.getOrCreateType(data));
    }

    async fetchSymbols(source: Symbol | Signature | Type, method: SymbolsPropertyMethod, references?: readonly CompactSymbolReference[]): Promise<readonly Symbol[]> {
        if (references) {
            const result = new Array<Symbol>(references.length);
            for (let i = 0; i < references.length; i++) {
                const cached = this.getCachedSymbol(references[i]);
                if (!cached) {
                    return this.fetchSymbolsFromServer(source, method);
                }
                result[i] = cached;
            }
            return result;
        }
        return this.fetchSymbolsFromServer(source, method);
    }

    private async fetchSymbolsFromServer(source: Symbol | Signature | Type, method: SymbolsPropertyMethod): Promise<readonly Symbol[]> {
        const data = source instanceof Symbol
            ? await this.client.apiRequest(method, { symbol: source.reference })
            : await this.client.apiRequest(method, {
                snapshot: this.snapshotId,
                project: this.project.handle,
                objectId: source.id,
            });
        return data?.map(symbol => this.getOrCreateSymbol(symbol)) ?? [];
    }

    // getBaseTypes is a checker-level endpoint keyed by `type` (not `objectId`),
    // so it cannot go through fetchTypes. This helper reuses that server method.
    async fetchBaseTypes(source: Type): Promise<readonly Type[]> {
        const typesData = await this.client.apiRequest("getBaseTypes", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: source.id,
        });
        if (typesData == undefined) return [];
        return typesData.map(data => this.getOrCreateType(data));
    }

    async fetchPropertiesOfType(source: Type): Promise<readonly Symbol[]> {
        const data = await this.client.apiRequest("getPropertiesOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: source.id,
        });
        return data ? data.map(symbol => this.getOrCreateSymbol(symbol)) : [];
    }

    async fetchApparentPropertiesOfType(source: Type): Promise<readonly Symbol[]> {
        const data = await this.client.apiRequest("getApparentPropertiesOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            objectId: source.id,
        });
        return data ? data.map(symbol => this.getOrCreateSymbol(symbol)) : [];
    }

    async fetchPropertyOfType(source: Type, name: string): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getPropertyOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: source.id,
            name,
        });
        return data ? this.getOrCreateSymbol(data) : undefined;
    }

    async fetchSignaturesOfType(source: Type, kind: SignatureKind): Promise<readonly Signature[]> {
        const data = await this.client.apiRequest("getSignaturesOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: source.id,
            kind,
        });
        return data.map(signature => this.getOrCreateSignature(signature));
    }

    async fetchIndexInfosOfType(source: Type): Promise<readonly IndexInfo[]> {
        const data = await this.client.apiRequest("getIndexInfosOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: source.id,
        });
        if (!data) return [];
        return data.map(info => ({
            keyType: this.getOrCreateType(info.keyType),
            valueType: this.getOrCreateType(info.valueType),
            isReadonly: info.isReadonly ?? false,
            declaration: info.declaration ? this.createNodeHandle<IndexSignatureDeclaration>(info.declaration) : undefined,
        }));
    }

    async fetchTypeParameterAtPosition(source: Signature, pos: number): Promise<Type> {
        const data = await this.client.apiRequest("getTypeParameterAtPosition", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signature: source.id,
            index: pos,
        });
        return this.getOrCreateType(data);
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

    async getImportAdderEdits(file: DocumentIdentifier, actions: readonly APIImportAdderAction[]): Promise<readonly TextEdit[]> {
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

        const data = await this.client.apiRequest("getImportAdderEdits", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            actions: requestActions,
        });
        return data ?? [];
    }

    async getImportEditsForSymbols(file: DocumentIdentifier, symbols: readonly Symbol[], options: GetImportEditsForSymbolsOptions = {}): Promise<readonly TextEdit[]> {
        return this.getImportAdderEdits(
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
    }

    async getReferencedSymbolsForNode(node: Node, position: number): Promise<ReferencedSymbolEntry[]> {
        const data = await this.client.apiRequest("getReferencedSymbolsForNode", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            node: getNodeRequestHandle(node),
            position,
        });
        return (data ?? []).map(entry => ({
            definition: this.objectRegistry.createNodeHandle(entry.definition),
            symbol: entry.symbol ? this.objectRegistry.getOrCreateSymbol(entry.symbol) : undefined,
            references: (entry.references ?? []).map(h => this.objectRegistry.createNodeHandle(h)),
        }));
    }

    async getSignatureUsage(signatureDecl: Node): Promise<SignatureUsage[]> {
        const data = await this.client.apiRequest("getSignatureUsages", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signatureDecl: getNodeRequestHandle(signatureDecl),
        });
        return (data ?? []).map(entry => ({
            name: this.objectRegistry.createNodeHandle(entry.name),
            call: entry.call ? this.objectRegistry.createNodeHandle(entry.call) : undefined,
        }));
    }

    async getCompletionsAtPosition(document: string, position: number, options?: CompletionOptions): Promise<CompletionInfo | undefined> {
        const data = await this.client.apiRequest("getCompletionsAtPosition", {
            snapshot: this.snapshotId,
            project: this.project.handle,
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
                symbol: e.symbol ? this.objectRegistry.getOrCreateSymbol(e.symbol) : undefined,
            })),
        };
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
    async formatNodeForInsertion(node: Node, file: DocumentIdentifier, position: number): Promise<string> {
        const encoded = encodeNode(node);
        const base64 = uint8ArrayToBase64(encoded);
        return this.client.apiRequest("formatNodeForInsertion", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            position,
            data: base64,
        });
    }
}

export class Program<Id extends ProjectId = ProjectId> implements FormatDiagnosticsHost {
    /** @internal */
    readonly snapshotId: number;
    readonly id: Id;
    private readonly project: Project<Id>;
    private readonly toPath: (fileName: string, basePath?: string) => PathKey;
    private readonly decoder = new Wtf8Decoder();
    private readonly sourceFileMetadataCache = new Map<PathKey, Promise<SourceFileMetadata | undefined>>();
    private readonly pendingSourceFiles = new Map<PathKey, Promise<SourceFile | undefined>>(); // @sync-skip
    private ownedSnapshot: Snapshot | undefined;
    private disposePromise: Promise<void> | undefined;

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

    [globalThis.Symbol.asyncDispose](): Promise<void> { // @sync: [globalThis.Symbol.dispose](): void {
        return this.dispose(); // @sync: this.dispose();
    }

    dispose(): Promise<void> {
        return this.disposePromise ??= this.disposeWorker();
    }

    private async disposeWorker(): Promise<void> {
        const snapshot = this.ownedSnapshot;
        this.ownedSnapshot = undefined;
        if (snapshot) await snapshot.dispose();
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

    getStatistics(): Promise<ProgramStatisticsResponse> {
        return this.client.apiRequest("getProgramStatistics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
    }

    async getSourceFile(file: DocumentIdentifier): Promise<SourceFile | undefined> {
        const fileName = resolveFileName(file);
        const path = this.pathKeyForFileName(fileName);
        return this.getSourceFileWithPendingRequest(file, path); // @sync: return this.getSourceFileWorker(file, path);
    }

    /**
     * Returns the source file for an already-canonical path.
     */
    getSourceFileByPath(path: PathKey): Promise<SourceFile | undefined> {
        // The wire format is a string, but the cache key remains the supplied
        // PathKey and is never treated as a RootedPath.
        return this.getSourceFileWithPendingRequest(path, path); // @sync: return this.getSourceFileWorker(path, path);
    }

    // @sync-skip-block-start
    private getSourceFileWithPendingRequest(file: DocumentIdentifier, path: PathKey): Promise<SourceFile | undefined> {
        let pending = this.pendingSourceFiles.get(path);
        if (!pending) {
            pending = this.getSourceFileWorker(file, path).finally(() => this.pendingSourceFiles.delete(path));
            this.pendingSourceFiles.set(path, pending);
        }
        return pending;
    }
    // @sync-skip-block-end

    private async getSourceFileWorker(file: DocumentIdentifier, path: PathKey): Promise<SourceFile | undefined> {
        // Check if we already have a retained cache entry for this (snapshot, project) pair
        const retained = this.sourceFileCache.getRetained(path, this.snapshotId, this.project.id);
        if (retained) {
            return retained as unknown as SourceFile;
        }

        // Fetch from server
        const binaryData = await this.client.apiRequestBinary("getSourceFile", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
        });
        if (!binaryData) {
            return undefined;
        }

        // Create a new RemoteSourceFile and cache it (set returns existing if hash matches)
        const decoded = new RemoteSourceFile(binaryData, this.decoder, this.client.getTimingCollector(), this.project.api);
        return this.sourceFileCache.set(decoded, this.snapshotId, this.project.id) as unknown as SourceFile;
    }

    async getResolvedModule(
        file: DocumentIdentifier,
        moduleName: string,
        mode: ModuleKind,
    ): Promise<ResolvedModule | undefined> {
        const result = await this.client.apiRequest("getResolvedModule", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            moduleName,
            mode,
        });
        return result ?? undefined;
    }

    async getModeForUsageLocation(file: DocumentIdentifier, usage: StringLiteralLikeNode): Promise<ModuleKind> {
        return this.client.apiRequest("getModeForUsageLocation", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            usage: getNodeRequestHandle(usage),
        });
    }

    async getModeForResolutionAtIndex(file: DocumentIdentifier, index: number): Promise<ModuleKind> {
        return this.client.apiRequest("getModeForResolutionAtIndex", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            index,
        });
    }

    async getResolvedModuleFromModuleSpecifier(
        moduleSpecifier: StringLiteralLikeNode,
        sourceFile?: DocumentIdentifier,
    ): Promise<ResolvedModule | undefined> {
        const result = await this.client.apiRequest("getResolvedModuleFromModuleSpecifier", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            moduleSpecifier: getNodeRequestHandle(moduleSpecifier),
            sourceFile,
        });
        return result ?? undefined;
    }

    async getResolvedTypeReferenceDirective(
        file: DocumentIdentifier,
        typeDirectiveName: string,
        mode: ModuleKind,
    ): Promise<ResolvedTypeReferenceDirective | undefined> {
        const result = await this.client.apiRequest("getResolvedTypeReferenceDirective", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            typeDirectiveName,
            mode,
        });
        return result ?? undefined;
    }

    async getResolvedTypeReferenceDirectiveFromTypeReferenceDirective(
        typeReferenceDirective: FileReference,
        sourceFile: DocumentIdentifier,
    ): Promise<ResolvedTypeReferenceDirective | undefined> {
        const result = await this.client.apiRequest("getResolvedTypeReferenceDirectiveFromTypeReferenceDirective", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            sourceFile,
            typeDirectiveName: typeReferenceDirective.fileName,
            resolutionMode: typeReferenceDirective.resolutionMode,
        });
        return result ?? undefined;
    }

    async getSourceFileNames(): Promise<readonly RootedFilePath[]> {
        const data = await this.client.apiRequest("getSourceFileNames", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return data ?? [];
    }

    /**
     * Returns program-stored metadata for the given source file, or `undefined` if the file
     * is not part of the program. Metadata is fetched lazily per file and cached on this
     * `Program` instance.
     */
    getSourceFileMetadata(file: DocumentIdentifier): Promise<SourceFileMetadata | undefined> {
        return this.getSourceFileMetadataByPath(this.pathKeyForFileName(resolveFileName(file)));
    }

    /**
     * Returns program-stored metadata for the source file at the given path, or `undefined`
     * if the file is not part of the program. Like {@link getSourceFileMetadata}, but skips
     * the file name to path conversion. Metadata is fetched lazily per file and cached on
     * this `Program` instance.
     */
    getSourceFileMetadataByPath(path: PathKey): Promise<SourceFileMetadata | undefined> {
        let metadata = this.sourceFileMetadataCache.get(path);
        if (metadata === undefined) {
            metadata = this.fetchSourceFileMetadata(path);
            this.sourceFileMetadataCache.set(path, metadata);
        }
        return metadata;
    }

    private async fetchSourceFileMetadata(path: PathKey): Promise<SourceFileMetadata | undefined> {
        // PathKey is serialized as a string; the server deliberately treats all
        // client-provided path text as untrusted input.
        const data = await this.client.apiRequest("getSourceFileMetadata", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file: path,
        });
        return data ?? undefined;
    }

    private pathKeyForFileName(fileName: string): PathKey {
        return this.toPath(fileName, this.project.currentDirectory);
    }

    /**
     * Returns whether the given source file was loaded as part of an external library
     * (e.g. a dependency resolved from `node_modules`). The underlying program metadata is
     * fetched lazily per file and cached on this `Program` instance.
     */
    async isSourceFileFromExternalLibrary(file: SourceFile): Promise<boolean> {
        const metadata = await this.getSourceFileMetadataByPath(file.path);
        return metadata?.isFromExternalLibrary ?? false;
    }

    /**
     * Returns whether the given source file is a default library file (e.g. `lib.d.ts`).
     * The underlying program metadata is fetched lazily per file and cached on this
     * `Program` instance.
     */
    async isSourceFileDefaultLibrary(file: SourceFile): Promise<boolean> {
        const metadata = await this.getSourceFileMetadataByPath(file.path);
        return metadata?.isDefaultLibrary ?? false;
    }

    /**
     * Get all config source file names associated with this program's project config.
     * Includes the root config file and any extended config files.
     */
    async getConfigFileNames(): Promise<readonly RootedFilePath[]> {
        const data = await this.client.apiRequest("getConfigFileNames", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return data ?? [];
    }

    /**
     * Get a config source file by file name/URI.
     * This can return the project's root tsconfig file or one of its extended config files.
     */
    async getConfigSourceFile(file: DocumentIdentifier): Promise<SourceFile | undefined> {
        const binaryData = await this.client.apiRequestBinary("getConfigSourceFile", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
        });
        if (!binaryData) {
            return undefined;
        }

        return new RemoteSourceFile(binaryData, this.decoder, /*timing*/ undefined, this.project.api) as unknown as SourceFile;
    }

    /**
     * Get syntactic (parse) diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    async getSyntacticDiagnostics(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Promise<readonly Diagnostic[]> {
        const files = file === undefined ? undefined
            : Array.isArray(file) ? file
            : [file];
        const data = await this.client.apiRequest("getSyntacticDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return data ?? [];
    }

    /**
     * Get binder diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    async getBindDiagnostics(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Promise<readonly Diagnostic[]> {
        const files = file === undefined ? undefined
            : Array.isArray(file) ? file
            : [file];
        const data = await this.client.apiRequest("getBindDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return data ?? [];
    }

    /**
     * Get semantic (type-check) diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    async getSemanticDiagnostics(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Promise<readonly Diagnostic[]> {
        const files = file === undefined ? undefined
            : Array.isArray(file) ? file
            : [file];
        const data = await this.client.apiRequest("getSemanticDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return data ?? [];
    }

    /**
     * Get suggestion diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    async getSuggestionDiagnostics(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Promise<readonly Diagnostic[]> {
        const files = file === undefined ? undefined
            : Array.isArray(file) ? file
            : [file];
        const data = await this.client.apiRequest("getSuggestionDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return data ?? [];
    }

    /**
     * Get declaration emit diagnostics for specific files or all files.
     * @param file - Optional file(s) to get diagnostics for. If omitted, returns diagnostics for all files.
     */
    async getDeclarationDiagnostics(file?: DocumentIdentifier | readonly DocumentIdentifier[]): Promise<readonly Diagnostic[]> {
        const files = file === undefined ? undefined
            : Array.isArray(file) ? file
            : [file];
        const data = await this.client.apiRequest("getDeclarationDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return data ?? [];
    }

    /**
     * Get program-wide diagnostics for the project, including compiler options diagnostics.
     */
    async getProgramDiagnostics(): Promise<readonly Diagnostic[]> {
        const data = await this.client.apiRequest("getProgramDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return data ?? [];
    }

    /**
     * Get global (non-file-specific) semantic diagnostics for the project.
     */
    async getGlobalDiagnostics(): Promise<readonly Diagnostic[]> {
        const data = await this.client.apiRequest("getGlobalDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return data ?? [];
    }

    /**
     * Get config file parsing diagnostics for the project.
     */
    async getConfigFileParsingDiagnostics(): Promise<readonly Diagnostic[]> {
        const data = await this.client.apiRequest("getConfigFileParsingDiagnostics", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return data ?? [];
    }

    /**
     * Emits files to the configured filesystem. Layer and host filesystems are
     * written through; full filesystems remain immutable and return emitted
     * files in {@link EmitResult.fileSystem}.
     */
    async emit(emitOnly?: EmitOnly): Promise<EmitResult> {
        const response = await this.client.apiRequest("emit", {
            snapshot: this.snapshotId,
            project: this.project.handle,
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
    }

    /**
     * Emits files and returns their contents without writing to the filesystem.
     */
    async emitToString(emitOnly?: EmitOnly): Promise<EmitOutput> {
        const response = await this.client.apiRequest("emitToString", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            emitOnly,
        });
        return toEmitOutput(response);
    }

    /**
     * Gets JavaScript output for selected files regardless of project `noEmit`, `emitDeclarationOnly`, and `noEmitOnError` settings.
     */
    async getJavaScriptEmit(files: readonly DocumentIdentifier[]): Promise<EmitOutput> {
        const response = await this.client.apiRequest("getJavaScriptEmit", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return toEmitOutput(response);
    }

    /**
     * Gets declaration output for selected files regardless of project `noEmit`, `declaration`, `emitDeclarationOnly`, and `noEmitOnError` settings.
     */
    async getDeclarationEmit(files: readonly DocumentIdentifier[]): Promise<EmitOutput> {
        const response = await this.client.apiRequest("getDeclarationEmit", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            files,
        });
        return toEmitOutput(response);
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
    private disposePromise: Promise<void> | undefined;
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

    [globalThis.Symbol.asyncDispose](): Promise<void> { // @sync: [globalThis.Symbol.dispose](): void {
        return this.dispose(); // @sync: this.dispose();
    }
    dispose(): Promise<void> {
        return this.disposePromise ??= this.disposeWorker();
    }

    private async disposeWorker(): Promise<void> {
        if (this.disposed) return;
        this.disposed = true;
        try {
            await this.client.apiRequest("disposeBuildOrchestrator", {
                buildOrchestratorID: this.id,
            });
        }
        finally {
            this.onDispose();
        }
    }

    async build(project?: string): Promise<BuildResponse> {
        this.ensureNotDisposed();
        const response = await this.client.apiRequest("build", {
            buildOrchestratorID: this.id,
            ...(project !== undefined ? { project } : {}),
        });
        return response;
    }
    async buildReferences(project: string): Promise<BuildResponse> {
        this.ensureNotDisposed();
        const response = await this.client.apiRequest("buildReferences", {
            buildOrchestratorID: this.id,
            project,
        });
        return response;
    }
    async clean(project?: string): Promise<CleanBuildResponse> {
        this.ensureNotDisposed();
        const response = await this.client.apiRequest("cleanBuild", {
            buildOrchestratorID: this.id,
            ...(project !== undefined ? { project } : {}),
        });
        return response;
    }
    async cleanReferences(project?: string): Promise<CleanBuildResponse> {
        this.ensureNotDisposed();
        const response = await this.client.apiRequest("cleanReferences", {
            buildOrchestratorID: this.id,
            ...(project !== undefined ? { project } : {}),
        });
        return response;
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
    async getRootSymbols(symbol: Symbol): Promise<readonly Symbol[]> {
        const data = await this.client.apiRequest("getRootSymbols", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return data ? data.map(symbol => this.objectRegistry.getOrCreateSymbol(symbol)) : [];
    }

    /** Get inferred or explicit signature type arguments; empty when the signature has no instantiation. */
    async getTypeArgumentsForResolvedSignature(signature: Signature): Promise<readonly Type[]> {
        return signature.getTypeArguments();
    }

    /** Get the source type of an object/array assignment pattern, including nested patterns and for-of initializers. */
    async getTypeOfAssignmentPattern(node: ObjectLiteralExpression | ArrayLiteralExpression): Promise<Type | undefined> {
        const data = await this.client.apiRequest("getTypeOfAssignmentPattern", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return data ? this.objectRegistry.getOrCreateType(data) : undefined;
    }

    /** Get the distinct constructor parameter and instance property symbols of a parameter property. */
    async getSymbolsOfParameterPropertyDeclaration(node: ParameterDeclaration): Promise<{ parameter: Symbol; property: Symbol; }> {
        const data = await this.client.apiRequest("getSymbolsOfParameterPropertyDeclaration", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return {
            parameter: this.objectRegistry.getOrCreateSymbol(data.parameter),
            property: this.objectRegistry.getOrCreateSymbol(data.property),
        };
    }

    /** Whether the named property exists and is accessible at this access location. */
    async isValidPropertyAccess(node: PropertyAccessExpression | QualifiedName | ImportTypeNode, propertyName: string): Promise<boolean> {
        return this.client.apiRequest("isValidPropertyAccess", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
            propertyName,
        });
    }

    /** Whether a parameter may be omitted, including defaults and untyped IIFE parameters. */
    async isOptionalParameter(node: ParameterDeclaration): Promise<boolean> {
        return this.client.apiRequest("isOptionalParameter", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
    }

    private snapshotId: number;
    private project: Project;
    private objectRegistry: ProjectObjectRegistry;
    private wellKnownSymbols: Promise<{ unknown: number; undefined: number; arguments: number; }> | undefined;
    private wellKnownSignatures: Promise<{ unknown: number; }> | undefined;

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
    async getMergedSymbol(symbol: Symbol): Promise<Symbol> {
        const data = await this.client.apiRequest("getMergedSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return this.objectRegistry.getOrCreateSymbol(data);
    }

    /**
     * Get a node's merged symbol. For a declaration, prefer
     * {@link Checker.getSymbolOfDeclaration} for a non-nullable result.
     */
    async getSymbolOfNode(node: Node): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getSymbolOfNode", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /** Get a declaration's merged symbol. */
    async getSymbolOfDeclaration(node: Declaration): Promise<Symbol> {
        const data = await this.client.apiRequest("getSymbolOfDeclarationForChecker", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        // Declarations normally have symbols, but preserve unexpected null results at runtime.
        return (data && this.objectRegistry.getOrCreateSymbol(data))!;
    }

    /** Get a symbol's merged parent, if any. */
    async getParentOfSymbol(symbol: Symbol): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getParentOfSymbolForChecker", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    getSymbolAtLocation(node: Node): Promise<Symbol | undefined>;
    getSymbolAtLocation(nodes: readonly Node[]): Promise<(Symbol | undefined)[]>;
    async getSymbolAtLocation(nodeOrNodes: Node | readonly Node[]): Promise<Symbol | (Symbol | undefined)[] | undefined> {
        if (Array.isArray(nodeOrNodes)) {
            const data = await this.client.apiRequest("getSymbolsAtLocations", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                locations: nodeOrNodes.map(node => getNodeRequestHandle(node)),
            });
            return data.map(d => d ? this.objectRegistry.getOrCreateSymbol(d) : undefined);
        }
        const data = await this.client.apiRequest("getSymbolAtLocation", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(nodeOrNodes as Node),
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    getSymbolAtPosition(file: DocumentIdentifier, position: number): Promise<Symbol | undefined>;
    getSymbolAtPosition(file: DocumentIdentifier, positions: readonly number[]): Promise<(Symbol | undefined)[]>;
    async getSymbolAtPosition(file: DocumentIdentifier, positionOrPositions: number | readonly number[]): Promise<Symbol | (Symbol | undefined)[] | undefined> {
        if (typeof positionOrPositions === "number") {
            const data = await this.client.apiRequest("getSymbolAtPosition", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                file,
                position: positionOrPositions,
            });
            return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
        }
        const data = await this.client.apiRequest("getSymbolsAtPositions", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            positions: positionOrPositions,
        });
        return data.map(d => d ? this.objectRegistry.getOrCreateSymbol(d) : undefined);
    }

    getSymbolOfSourceFile(file: DocumentIdentifier): Promise<Symbol | undefined>;
    getSymbolOfSourceFile(files: readonly DocumentIdentifier[]): Promise<(Symbol | undefined)[]>;
    async getSymbolOfSourceFile(fileOrFiles: DocumentIdentifier | readonly DocumentIdentifier[]): Promise<Symbol | (Symbol | undefined)[] | undefined> {
        if (Array.isArray(fileOrFiles)) {
            const data = await this.client.apiRequest("getSymbolsOfSourceFiles", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                files: fileOrFiles,
            });
            return data.map(d => d ? this.objectRegistry.getOrCreateSymbol(d) : undefined);
        }
        const data = await this.client.apiRequest("getSymbolOfSourceFile", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file: fileOrFiles as DocumentIdentifier,
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /**
     * Get the type of a symbol. Always returns a type; for symbols whose type
     * cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    getTypeOfSymbol(symbol: Symbol): Promise<Type>;
    getTypeOfSymbol(symbols: readonly Symbol[]): Promise<Type[]>;
    async getTypeOfSymbol(symbolOrSymbols: Symbol | readonly Symbol[]): Promise<Type | Type[]> {
        if (Array.isArray(symbolOrSymbols)) {
            const data = await this.client.apiRequest("getTypesOfSymbols", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                symbols: symbolOrSymbols.map(symbol => symbol.reference),
            });
            return data.map(d => this.objectRegistry.getOrCreateType(d));
        }
        const data = await this.client.apiRequest("getTypeOfSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: (symbolOrSymbols as Symbol).reference,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /**
     * Get the declared type of a symbol. Always returns a type; for symbols whose
     * declared type cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    async getDeclaredTypeOfSymbol(symbol: Symbol): Promise<Type> {
        const data = await this.client.apiRequest("getDeclaredTypeOfSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /**
     * Get the type of a symbol, excluding the missing type when
     * `exactOptionalPropertyTypes: true` is set; for symbols whose
     * type cannot be determined the checker yields the error type
     * (use {@link Type.isErrorType} to detect it).
     */
    async getNonMissingTypeOfSymbol(symbol: Symbol): Promise<Type> {
        const data = await this.client.apiRequest("getNonMissingTypeOfSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    async getReferencesToSymbolInFile(file: DocumentIdentifier, symbol: Symbol): Promise<NodeHandle[]> {
        const data = await this.client.apiRequest("getReferencesToSymbolInFile", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            symbol: symbol.reference,
        });
        return (data ?? []).map(h => this.objectRegistry.createNodeHandle(h));
    }

    /**
     * Get the type at a node location. Always returns a type; for nodes whose
     * type cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    getTypeAtLocation(node: Node): Promise<Type>;
    getTypeAtLocation(nodes: readonly Node[]): Promise<Type[]>;
    async getTypeAtLocation(nodeOrNodes: Node | readonly Node[]): Promise<Type | Type[]> {
        if (Array.isArray(nodeOrNodes)) {
            const data = await this.client.apiRequest("getTypeAtLocations", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                locations: nodeOrNodes.map(node => getNodeRequestHandle(node)),
            });
            return data.map(d => this.objectRegistry.getOrCreateType(d));
        }
        const data = await this.client.apiRequest("getTypeAtLocation", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(nodeOrNodes as Node),
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    async getSignaturesOfType(type: Type, kind: SignatureKind): Promise<readonly Signature[]> {
        return kind === SignatureKind.Call ? type.getCallSignatures() : type.getConstructSignatures();
    }

    /**
     * Get the resolved signature of a call-like expression. Always returns a
     * signature; when a call cannot be resolved the checker yields the unknown
     * signature (use {@link Checker.isUnknownSignature} to detect it).
     */
    async getResolvedSignature(node: Node): Promise<Signature> {
        const data = await this.client.apiRequest("getResolvedSignature", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return this.objectRegistry.getOrCreateSignature(data);
    }

    getTypeAtPosition(file: DocumentIdentifier, position: number): Promise<Type | undefined>;
    getTypeAtPosition(file: DocumentIdentifier, positions: readonly number[]): Promise<(Type | undefined)[]>;
    async getTypeAtPosition(file: DocumentIdentifier, positionOrPositions: number | readonly number[]): Promise<Type | (Type | undefined)[] | undefined> {
        if (typeof positionOrPositions === "number") {
            const data = await this.client.apiRequest("getTypeAtPosition", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                file,
                position: positionOrPositions,
            });
            return data ? this.objectRegistry.getOrCreateType(data) : undefined;
        }
        const data = await this.client.apiRequest("getTypesAtPositions", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            file,
            positions: positionOrPositions,
        });
        return data.map(d => d ? this.objectRegistry.getOrCreateType(d) : undefined);
    }

    async resolveName(
        name: string,
        meaning: SymbolFlags,
        location?: Node | DocumentPosition,
        excludeGlobals?: boolean,
    ): Promise<Symbol | undefined> {
        // Distinguish Node (has `kind`) from DocumentPosition (has `document` and `position`)
        const isNode = location && isNodeLocation(location);
        const data = await this.client.apiRequest("resolveName", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            name,
            meaning,
            location: isNode ? getNodeRequestHandle(location) : undefined,
            file: !isNode && location ? location.document : undefined,
            position: !isNode && location ? location.position : undefined,
            excludeGlobals,
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /**
     * Returns all symbols with the given meaning that are visible at `location`.
     */
    async getSymbolsInScope(location: Node | DocumentPosition, meaning: SymbolFlags): Promise<readonly Symbol[]> {
        // Distinguish Node (has `kind`) from DocumentPosition (has `document` and `position`)
        const isNode = isNodeLocation(location);
        const data = await this.client.apiRequest("getSymbolsInScope", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            meaning,
            location: isNode ? getNodeRequestHandle(location) : undefined,
            file: isNode ? undefined : location.document,
            position: isNode ? undefined : location.position,
        });
        return data ? data.map(d => this.objectRegistry.getOrCreateSymbol(d)) : [];
    }

    async getResolvedSymbol(node: Identifier): Promise<Symbol | undefined> {
        const text = node.text;
        if (!text) return undefined;
        return this.resolveName(text, SymbolFlags.Value | SymbolFlags.ExportValue, node);
    }

    async getContextualType(node: Expression): Promise<Type | undefined> {
        const data = await this.client.apiRequest("getContextualType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return data ? this.objectRegistry.getOrCreateType(data) : undefined;
    }

    async getContextualTypeForArgumentAtIndex(node: CallLikeExpression, argIndex: number): Promise<Type | undefined> {
        const data = await this.client.apiRequest("getContextualTypeForArgument", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
            index: argIndex,
        });
        return data ? this.objectRegistry.getOrCreateType(data) : undefined;
    }

    async getAwaitedType(type: Type): Promise<Type | undefined> {
        const data = await this.client.apiRequest("getAwaitedType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
        return data ? this.objectRegistry.getOrCreateType(data) : undefined;
    }

    /** Get the base type of a literal type (e.g. `number` for `42`). Always returns a type. */
    async getBaseTypeOfLiteralType(type: Type): Promise<Type> {
        const data = await this.client.apiRequest("getBaseTypeOfLiteralType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /** Get the type with `null` and `undefined` removed. Always returns a type. */
    async getNonNullableType(type: Type): Promise<Type> {
        return type.getNonNullableType();
    }

    /**
     * Add `undefined` and/or `null` to a type, as indicated by `flags` (a combination of
     * {@link TypeFlags.Undefined} and {@link TypeFlags.Null}). Always returns a type.
     */
    async getNullableType(type: Type, flags: TypeFlags): Promise<Type> {
        const data = await this.client.apiRequest("getNullableType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            flags,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /**
     * Get the type for a type node. Always returns a type; for type nodes whose
     * type cannot be determined the checker yields the error type (use
     * {@link Type.isErrorType} to detect it).
     */
    async getTypeFromTypeNode(node: TypeNode): Promise<Type> {
        const data = await this.client.apiRequest("getTypeFromTypeNode", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /** Get the widened type. Always returns a type. */
    async getWidenedType(type: Type): Promise<Type> {
        const data = await this.client.apiRequest("getWidenedType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /**
     * Get the type of the parameter at the given index in a signature. Always
     * returns a type; an out-of-range index yields the `any` type.
     */
    async getParameterType(signature: Signature, index: number): Promise<Type> {
        const data = await this.client.apiRequest("getParameterType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signature: signature.id,
            index,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    async isArrayLikeType(type: Type): Promise<boolean> {
        return this.client.apiRequest("isArrayLikeType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
    }

    async isTypeAssignableTo(source: Type, target: Type): Promise<boolean> {
        return this.client.apiRequest("isTypeAssignableTo", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            source: source.id,
            target: target.id,
        });
    }

    async getShorthandAssignmentValueSymbol(node: Node): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getShorthandAssignmentValueSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /**
     * Get the type of a symbol as narrowed at a specific location. Always returns
     * a type; for symbols whose type cannot be determined the checker yields the
     * error type (use {@link Type.isErrorType} to detect it).
     */
    async getTypeOfSymbolAtLocation(symbol: Symbol, location: Node): Promise<Type> {
        const data = await this.client.apiRequest("getTypeOfSymbolAtLocation", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            location: getNodeRequestHandle(location),
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    private async getIntrinsicType(method: IntrinsicTypeMethod): Promise<Type> {
        const data = await this.client.apiRequest(method, {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    async getAnyType(): Promise<Type> {
        return this.getIntrinsicType("getAnyType");
    }
    async getStringType(): Promise<Type> {
        return this.getIntrinsicType("getStringType");
    }
    async getNumberType(): Promise<Type> {
        return this.getIntrinsicType("getNumberType");
    }
    async getBooleanType(): Promise<Type> {
        return this.getIntrinsicType("getBooleanType");
    }
    async getVoidType(): Promise<Type> {
        return this.getIntrinsicType("getVoidType");
    }
    async getUndefinedType(): Promise<Type> {
        return this.getIntrinsicType("getUndefinedType");
    }
    async getNullType(): Promise<Type> {
        return this.getIntrinsicType("getNullType");
    }
    async getNeverType(): Promise<Type> {
        return this.getIntrinsicType("getNeverType");
    }
    async getUnknownType(): Promise<Type> {
        return this.getIntrinsicType("getUnknownType");
    }
    async getBigIntType(): Promise<Type> {
        return this.getIntrinsicType("getBigIntType");
    }
    async getESSymbolType(): Promise<Type> {
        return this.getIntrinsicType("getESSymbolType");
    }
    async getNonPrimitiveType(): Promise<Type> {
        return this.getIntrinsicType("getNonPrimitiveType");
    }
    async getFalseType(): Promise<Type> {
        return this.getIntrinsicType("getFalseType");
    }
    async getTrueType(): Promise<Type> {
        return this.getIntrinsicType("getTrueType");
    }

    /** Get (or create) the singleton type for a string literal value. Always returns a type. */
    async getStringLiteralType(value: string): Promise<Type> {
        const data = await this.client.apiRequest("getStringLiteralType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            value,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /** Get (or create) the singleton type for a numeric literal value. Always returns a type. */
    async getNumberLiteralType(value: number): Promise<Type> {
        const data = await this.client.apiRequest("getNumberLiteralType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            value: encodeNumberLiteralValue(value),
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    /** Get (or create) the singleton type for a bigint literal value. Always returns a type. */
    async getBigIntLiteralType(value: bigint): Promise<Type> {
        const negative = value < 0n;
        const absValue = negative ? -value : value;
        const base10Value = absValue === 0n ? "" : absValue.toString();
        const data = await this.client.apiRequest("getBigIntLiteralType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            negative,
            base10Value,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    async getJsxIntrinsicTagNamesAt(location: Node): Promise<readonly Symbol[]> {
        const data = await this.client.apiRequest("getJsxIntrinsicTagNamesAt", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(location),
        });
        return data ? data.map(d => this.objectRegistry.getOrCreateSymbol(d)) : [];
    }

    /**
     * Look up a private identifier (e.g. `"#foo"`, including the leading `#`) lexically in scope
     * at `location`, and if found, return the corresponding property of `type`.
     */
    async getPrivateIdentifierPropertyOfType(type: Type, name: string, location: Node): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getPrivateIdentifierPropertyOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            name,
            location: getNodeRequestHandle(location),
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    async typeToTypeNode(type: Type, enclosingDeclaration?: Node, flags?: number): Promise<TypeNode | undefined> {
        const binaryData = await this.client.apiRequestBinary("typeToTypeNode", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData) as TypeNode;
    }

    async signatureToSignatureDeclaration(signature: Signature, kind: SyntaxKind, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<Node | undefined> {
        const binaryData = await this.client.apiRequestBinary("signatureToSignatureDeclaration", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signature: signature.id,
            kind,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData);
    }

    async symbolToEntityName(symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<EntityName | undefined> {
        const binaryData = await this.client.apiRequestBinary("symbolToEntityName", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            meaning,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData) as EntityName;
    }

    async symbolToExpression(symbol: Symbol, meaning: SymbolFlags, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<Expression | undefined> {
        const binaryData = await this.client.apiRequestBinary("symbolToExpression", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            meaning,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData) as Expression;
    }

    async symbolToParameterDeclaration(symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<ParameterDeclaration | undefined> {
        const binaryData = await this.client.apiRequestBinary("symbolToParameterDeclaration", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData) as ParameterDeclaration;
    }

    async symbolToTypeParameterDeclarations(symbol: Symbol, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<readonly TypeParameterDeclaration[] | undefined> {
        const data = await this.client.apiRequest("symbolToTypeParameterDeclarations", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        return data?.length ? data.map(node => decodeNode(sourceFileResponseToUint8Array(node)!) as TypeParameterDeclaration) : undefined;
    }

    async typeParameterToDeclaration(parameter: TypeParameter, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<TypeParameterDeclaration | undefined> {
        const binaryData = await this.client.apiRequestBinary("typeParameterToDeclaration", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: parameter.id,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData) as TypeParameterDeclaration;
    }

    async indexInfoToIndexSignatureDeclaration(info: IndexInfo, enclosingDeclaration?: Node, flags?: NodeBuilderFlags): Promise<IndexSignatureDeclaration | undefined> {
        const declaration = info.declaration ? await info.declaration.resolve(this.project) : undefined;
        const binaryData = await this.client.apiRequestBinary("indexInfoToIndexSignatureDeclaration", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            keyType: info.keyType.id,
            valueType: info.valueType.id,
            isReadonly: info.isReadonly,
            declaration: declaration ? getNodeRequestHandle(declaration) : undefined,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (!binaryData) return undefined;
        return decodeNode(binaryData) as IndexSignatureDeclaration;
    }

    async typePredicateToString(predicate: TypePredicate, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Promise<string> {
        return this.client.apiRequest("typePredicateToString", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            kind: predicate.kind,
            parameterName: predicate.parameterName,
            parameterIndex: predicate.parameterIndex,
            type: predicate.type?.id,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
    }

    /** Formats a call or construct signature, using the signature's own kind. */
    async signatureToString(signature: Signature, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Promise<string> {
        return this.client.apiRequest("signatureToString", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signature: signature.id,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
    }

    /** Formats a symbol, optionally qualifying its name relative to an enclosing declaration. */
    async symbolToString(symbol: Symbol, enclosingDeclaration?: Node, meaning?: SymbolFlags, flags?: SymbolFormatFlags): Promise<string> {
        return this.client.apiRequest("symbolToString", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            meaning,
            flags,
        });
    }

    async typeToString(type: Type, enclosingDeclaration?: Node, flags?: TypeFormatFlags): Promise<string> {
        const result = await this.client.apiRequest("typeToString", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            location: enclosingDeclaration ? getNodeRequestHandle(enclosingDeclaration) : undefined,
            flags,
        });
        if (typeof result !== "string") throw new TypeError("typeToString returned a non-string result");
        return result;
    }

    async isContextSensitive(node: Node): Promise<boolean> {
        return this.client.apiRequest("isContextSensitive", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
    }

    async isArrayType(type: Type): Promise<boolean> {
        return this.client.apiRequest("isArrayType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
    }

    async isTupleType(type: Type): Promise<boolean> {
        return type.isTupleType();
    }

    async isTupleTypeTarget(type: Type): Promise<boolean> {
        return type.isTupleTypeTarget();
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
    async isReadonlySymbol(symbol: Symbol): Promise<boolean> {
        return this.client.apiRequest("isReadonlySymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
    }

    /**
     * Returns `true` if the function-like declaration is the implementation
     * signature of a set of overloads (i.e. it has a body and is not a
     * get/set accessor).
     */
    async isImplementationOfOverload(node: Node): Promise<boolean> {
        return this.client.apiRequest("isImplementationOfOverload", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
    }

    /**
     * Get the property symbol corresponding to an identifier in a destructuring
     * assignment or `for..of` statement, e.g. `a` in `({ property1: a } = obj)`.
     */
    async getPropertySymbolOfDestructuringAssignment(location: Identifier): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getPropertySymbolOfDestructuringAssignment", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(location),
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /** Get all ambient modules declared in the program (e.g. `declare module "foo" { ... }`). */
    async getAmbientModules(): Promise<readonly Symbol[]> {
        const data = await this.client.apiRequest("getAmbientModules", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
        return data ? data.map(d => this.objectRegistry.getOrCreateSymbol(d)) : [];
    }

    /** Get the return type of a signature. Always returns a type. */
    async getReturnTypeOfSignature(signature: Signature): Promise<Type> {
        return signature.getReturnType();
    }

    /**
     * Get the rest type of a signature. Always returns a type; a signature with
     * no rest parameter yields the `any` type.
     */
    async getRestTypeOfSignature(signature: Signature): Promise<Type> {
        const data = await this.client.apiRequest("getRestTypeOfSignature", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signature: signature.id,
        });
        return this.objectRegistry.getOrCreateType(data);
    }

    async getTypePredicateOfSignature(signature: Signature): Promise<TypePredicate | undefined> {
        const data = await this.client.apiRequest("getTypePredicateOfSignature", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            signature: signature.id,
        });
        if (!data) return undefined;
        return {
            kind: data.kind,
            parameterIndex: data.parameterIndex,
            parameterName: data.parameterName,
            type: data.type ? this.objectRegistry.getOrCreateType(data.type) : undefined,
        } as TypePredicate;
    }

    /**
     * Get the base types of a class or interface type. A type with no base types
     * yields an empty array.
     */
    async getBaseTypes(type: InterfaceType): Promise<readonly Type[]> {
        return await type.getBaseTypes() ?? [];
    }

    /** Get the apparent type of a type. Always returns a type. */
    async getApparentType(type: Type): Promise<Type> {
        return type.getApparentType();
    }

    /** Get the reduced type of a type. Always returns a type. */
    async getReducedType(type: Type): Promise<Type> {
        return type.getReducedType();
    }

    async getPropertiesOfType(type: Type): Promise<readonly Symbol[]> {
        return type.getProperties();
    }

    async getIndexInfosOfType(type: Type): Promise<readonly IndexInfo[]> {
        return type.getIndexInfos();
    }

    async getIndexInfoOfType(type: Type, kind: IndexKind): Promise<IndexInfo | undefined> {
        const data = await this.client.apiRequest("getIndexInfoOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            kind,
        });
        return data ? {
            keyType: this.objectRegistry.getOrCreateType(data.keyType),
            valueType: this.objectRegistry.getOrCreateType(data.valueType),
            isReadonly: data.isReadonly ?? false,
            declaration: data.declaration ? this.objectRegistry.createNodeHandle<IndexSignatureDeclaration>(data.declaration) : undefined,
        } : undefined;
    }

    async getIndexTypeOfType(type: Type, kind: IndexKind): Promise<Type | undefined> {
        return kind === IndexKind.String ? type.getStringIndexType() : type.getNumberIndexType();
    }

    async getTypeOfPropertyOfType(type: Type, propertyName: string): Promise<Type | undefined> {
        const data = await this.client.apiRequest("getTypeOfPropertyOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            name: propertyName,
        });
        return data ? this.objectRegistry.getOrCreateType(data) : undefined;
    }

    /**
     * Get the constraint of a type parameter (the `T` in `<U extends T>`), or
     * undefined if it has none.
     */
    async getConstraintOfTypeParameter(type: TypeParameter): Promise<Type | undefined> {
        return type.getConstraint();
    }

    async getDefaultFromTypeParameter(type: TypeParameter): Promise<Type | undefined> {
        return type.getDefault();
    }

    async getBaseConstraintOfType(type: Type): Promise<Type | undefined> {
        const data = await this.client.apiRequest("getBaseConstraintOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
        return data ? this.objectRegistry.getOrCreateType(data) : undefined;
    }

    async getPropertyOfType(type: Type, name: string): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getPropertyOfType", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
            name,
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    async getConstantValue(node: Node): Promise<string | number | undefined> {
        const data = await this.client.apiRequest("getConstantValue", {
            snapshot: this.snapshotId,
            project: this.project.handle,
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
    }

    /** Get the signature of a function-like declaration. Always returns a signature. */
    async getSignatureFromDeclaration(node: Node): Promise<Signature> {
        const data = await this.client.apiRequest("getSignatureFromDeclaration", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return this.objectRegistry.getOrCreateSignature(data);
    }

    async getExportSpecifierLocalTargetSymbol(node: Node): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getExportSpecifierLocalTargetSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            location: getNodeRequestHandle(node),
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /**
     * Follow all aliases to get the original symbol. Always returns a symbol; for
     * an unresolved alias the checker yields the unknown symbol (use
     * {@link Checker.isUnknownSymbol} to detect it).
     */
    async getAliasedSymbol(symbol: Symbol): Promise<Symbol> {
        const data = await this.client.apiRequest("getAliasedSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return this.objectRegistry.getOrCreateSymbol(data);
    }

    /**
     * Returns the combined flags of the symbol and its alias targets.
     * If `excludeTypeOnlyMeanings` is true, stops at a type-only alias.
     */
    async getSymbolFlags(symbol: Symbol, excludeTypeOnlyMeanings?: boolean): Promise<SymbolFlags> {
        return this.client.apiRequest("getSymbolFlags", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            excludeTypeOnlyMeanings,
        });
    }

    /**
     * Get the fully qualified name of a symbol, walking up its parent chain
     * (e.g. `"/path/to/module".Namespace.Name`).
     */
    async getFullyQualifiedName(symbol: Symbol): Promise<string> {
        return this.client.apiRequest("getFullyQualifiedName", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
    }

    async getImmediateAliasedSymbol(symbol: Symbol): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getImmediateAliasedSymbol", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    /**
     * Get the target symbol if instantiated, or the provided symbol otherwise.
     */
    async getTargetSymbol(symbol: Symbol): Promise<Symbol> {
        if (symbol.checkFlags & CheckFlags.Instantiated) {
            const data = await this.client.apiRequest("getTargetSymbol", {
                snapshot: this.snapshotId,
                project: this.project.handle,
                symbol: symbol.reference,
            });
            return this.objectRegistry.getOrCreateSymbol(data);
        }
        return symbol;
    }

    async getExportSymbolOfSymbol(symbol: Symbol): Promise<Symbol> {
        const data = await this.client.apiRequest("getExportSymbolOfSymbolForChecker", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return this.objectRegistry.getOrCreateSymbol(data);
    }

    /**
     * Fetch (once, then cache) the handle ids of the per-checker singleton
     * symbols (unknown, undefined, arguments). These ids are stable for the life
     * of the project's checker, so identity checks against them are local after
     * the first call.
     */
    private getWellKnownSymbols(): Promise<{ unknown: number; undefined: number; arguments: number; }> {
        return this.wellKnownSymbols ??= this.client.apiRequest("getWellKnownSymbols", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
    }

    /**
     * Returns `true` if the symbol is the checker's "unknown" symbol (e.g. the
     * result of {@link Checker.getAliasedSymbol} on an unresolved alias).
     */
    async isUnknownSymbol(symbol: Symbol): Promise<boolean> {
        return symbol.id === (await this.getWellKnownSymbols()).unknown;
    }

    /**
     * Returns `true` if the symbol is the checker's "undefined" symbol.
     */
    async isUndefinedSymbol(symbol: Symbol): Promise<boolean> {
        return symbol.id === (await this.getWellKnownSymbols()).undefined;
    }

    /**
     * Returns `true` if the symbol is the checker's "arguments" symbol.
     */
    async isArgumentsSymbol(symbol: Symbol): Promise<boolean> {
        return symbol.id === (await this.getWellKnownSymbols()).arguments;
    }

    /**
     * Fetch (once, then cache) the handle id of the per-checker unknown
     * signature. This id is stable for the life of the project's checker, so
     * identity checks against it are local after the first call.
     */
    private getWellKnownSignatures(): Promise<{ unknown: number; }> {
        return this.wellKnownSignatures ??= this.client.apiRequest("getWellKnownSignatures", {
            snapshot: this.snapshotId,
            project: this.project.handle,
        });
    }

    /**
     * Returns `true` if the signature is the checker's "unknown" signature (e.g.
     * the result of {@link Checker.getResolvedSignature} on a call that cannot be
     * resolved).
     */
    async isUnknownSignature(signature: Signature): Promise<boolean> {
        return signature.id === (await this.getWellKnownSignatures()).unknown;
    }

    async getExportsOfModule(symbol: Symbol): Promise<readonly Symbol[]> {
        const data = await this.client.apiRequest("getExportsOfModule", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return data ? data.map(d => this.objectRegistry.getOrCreateSymbol(d)) : [];
    }

    async getMemberInModuleExports(symbol: Symbol, name: string): Promise<Symbol | undefined> {
        const data = await this.client.apiRequest("getMemberInModuleExports", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
            name,
        });
        return data ? this.objectRegistry.getOrCreateSymbol(data) : undefined;
    }

    async getJsDocTagsOfSymbol(symbol: Symbol): Promise<readonly JSDocTagInfo[]> {
        const data = await this.client.apiRequest("getJsDocTags", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
        return data ?? [];
    }

    async getDocumentationCommentOfSymbol(symbol: Symbol): Promise<string> {
        return this.client.apiRequest("getDocumentationComment", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            symbol: symbol.reference,
        });
    }

    /**
     * Get the type arguments of a type reference (e.g. the `string` in `Array<string>`).
     */
    async getTypeArguments(type: TypeReference): Promise<readonly Type[]> {
        const data = await this.client.apiRequest("getTypeArguments", {
            snapshot: this.snapshotId,
            project: this.project.handle,
            type: type.id,
        });
        return data ? data.map(d => this.objectRegistry.getOrCreateType(d)) : [];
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

    async printNode(node: Node, options: PrintNodeOptions = {}): Promise<string> {
        return this.client.apiRequest("printNode", {
            ...encodePrintNode(node, options.emitContext),
            preserveSourceNewlines: options.preserveSourceNewlines,
            neverAsciiEscape: options.neverAsciiEscape,
            terminateUnterminatedLiterals: options.terminateUnterminatedLiterals,
        });
    }

    async printFile(sourceFile: SourceFile, options: PrintNodeOptions = {}): Promise<string> {
        return this.printNode(sourceFile, options);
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
    async resolve(project: Project | undefined = this.canonicalProject): Promise<T | undefined> {
        if (this.fileOwner) {
            const sourceFile = this.fileOwner.record.file ?? await this.fetchOwnerFile(this.fileOwner);
            return this.resolveInFile(sourceFile);
        }
        if (!project) throw new Error(`Node handle for source file '${this.sourceFileId}' has no project context`);
        const sourceFile = await project.program.getSourceFileByPath(this.path);
        if (!sourceFile) {
            throw new Error("Node handle source file is not part of the requested program");
        }
        return this.resolveInFile(sourceFile as unknown as RemoteSourceFile);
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

    private async fetchOwnerFile(fileOwner: SourceFileOwner): Promise<RemoteSourceFile> {
        const data = await fileOwner.api.client.apiRequestBinary("getCachedSourceFile", { file: fileOwner.record.descriptor });
        if (!data) throw new Error(`Source file '${fileOwner.record.descriptor.fileName}' is not available`);
        return fileOwner.api.sourceFileCache.attachFile(
            fileOwner.record,
            new RemoteSourceFile(data, new Wtf8Decoder(), fileOwner.api.client.getTimingCollector(), fileOwner.api),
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
    private membersCache: Promise<ReadonlyMap<__String, Symbol>> | undefined;
    private exportsCache: Promise<ReadonlyMap<__String, Symbol>> | undefined;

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

    async getParent(): Promise<Symbol | undefined> {
        if (!this.parent) return undefined;
        return this.fetchSymbol("getParentOfSymbol", this.parent);
    }

    /**
     * Get this symbol's members keyed by escaped name. The result is cached on
     * the symbol, so repeated calls do not round-trip to the server.
     */
    getMembers(): Promise<ReadonlyMap<__String, Symbol>> {
        return this.membersCache ??= this.fetchSymbolTable("getMembersOfSymbol");
    }

    /**
     * Get this symbol's exports keyed by escaped name. The result is cached on
     * the symbol, so repeated calls do not round-trip to the server.
     */
    getExports(): Promise<ReadonlyMap<__String, Symbol>> {
        return this.exportsCache ??= this.fetchSymbolTable("getExportsOfSymbol");
    }

    private async fetchSymbolTable(method: SymbolsPropertyMethod): Promise<ReadonlyMap<__String, Symbol>> {
        const symbols = await this.fetchSymbols(method);
        const table = new Map<__String, Symbol>();
        for (const symbol of symbols) {
            table.set(symbol.escapedName, symbol);
        }
        return table;
    }

    async getExportSymbol(): Promise<Symbol> {
        if (!this.exportSymbol) return this;
        return this.fetchSymbol("getExportSymbolOfSymbol", this.exportSymbol);
    }

    async getJsDocTags(checker: Checker): Promise<readonly JSDocTagInfo[]> {
        return checker.getJsDocTagsOfSymbol(this);
    }

    async getDocumentationComment(checker: Checker): Promise<string> {
        return checker.getDocumentationCommentOfSymbol(this);
    }

    private async fetchSymbol(method: SymbolPropertyMethod, reference: CompactSymbolReference): Promise<Symbol> {
        if (this.storage.kind === SymbolOwnerKind.Snapshot) {
            return this.storage.registry.fetchSymbol(this, method, reference);
        }
        const fileOwner = this.storage.owner;
        // A file-owned symbol's relationships are always owned by the same file.
        const cached = reference.file === fileOwner.record.descriptor.nodeId ? fileOwner.record.symbolsById.get(reference.id) : undefined;
        if (cached) return cached;
        const data = await fileOwner.api.client.apiRequest(method, { symbol: this.reference });
        if (!data) throw new Error(`${method} returned null symbol for Symbol ${this.id}`);
        return this.internFileSymbol(fileOwner, data);
    }

    private async fetchSymbols(method: SymbolsPropertyMethod): Promise<readonly Symbol[]> {
        if (this.storage.kind === SymbolOwnerKind.Snapshot) {
            return this.storage.registry.fetchSymbols(this, method);
        }
        const fileOwner = this.storage.owner;
        const data = await fileOwner.api.client.apiRequest(method, { symbol: this.reference });
        return data?.map(symbol => this.internFileSymbol(fileOwner, symbol)) ?? [];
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

    async getSymbol(): Promise<Symbol | undefined> {
        return this.objectRegistry.fetchSymbol(this, "getSymbolOfType", this.symbol);
    }

    async getProperties(): Promise<readonly Symbol[]> {
        if (this.properties === false) {
            this.properties = await this.objectRegistry.fetchPropertiesOfType(this);
        }
        return this.properties;
    }

    getProperty(propertyName: string): Promise<Symbol | undefined> {
        return this.objectRegistry.fetchPropertyOfType(this, propertyName);
    }

    async getApparentProperties(): Promise<readonly Symbol[]> {
        if (this.apparentProperties === false) {
            this.apparentProperties = await this.objectRegistry.fetchApparentPropertiesOfType(this);
        }
        return this.apparentProperties;
    }

    async getCallSignatures(): Promise<readonly Signature[]> {
        if (this.callSignatures === false) {
            this.callSignatures = await this.objectRegistry.fetchSignaturesOfType(this, SignatureKind.Call);
        }
        return this.callSignatures;
    }

    async getConstructSignatures(): Promise<readonly Signature[]> {
        if (this.constructSignatures === false) {
            this.constructSignatures = await this.objectRegistry.fetchSignaturesOfType(this, SignatureKind.Construct);
        }
        return this.constructSignatures;
    }

    async getNonNullableType(): Promise<Type> {
        const result = await this.objectRegistry.fetchType(this, "getNonNullableType", this.nonNullableType);
        this.nonNullableType = result.id;
        return result;
    }

    async getStringIndexType(): Promise<Type | undefined> {
        if (this.stringIndexType === false) {
            this.stringIndexType = await this.getStringIndexTypeWorker();
        }
        return this.stringIndexType;
    }

    private async getStringIndexTypeWorker(): Promise<Type | undefined> {
        const infos = await this.getIndexInfos();
        return infos.find(info => (info.keyType.flags & TypeFlags.String) !== 0)?.valueType;
    }

    async getNumberIndexType(): Promise<Type | undefined> {
        if (this.numberIndexType === false) {
            this.numberIndexType = await this.getNumberIndexTypeWorker();
        }
        return this.numberIndexType;
    }

    private async getNumberIndexTypeWorker(): Promise<Type | undefined> {
        const infos = await this.getIndexInfos();
        return infos.find(info => (info.keyType.flags & TypeFlags.Number) !== 0)?.valueType;
    }

    async getApparentType(): Promise<Type> {
        const result = await this.objectRegistry.fetchType(this, "getApparentType", this.apparentType);
        this.apparentType = result.id;
        return result;
    }

    async getReducedType(): Promise<Type> {
        const result = await this.objectRegistry.fetchType(this, "getReducedType", this.reducedType);
        this.reducedType = result.id;
        return result;
    }

    async getIndexInfos(): Promise<readonly IndexInfo[]> {
        if (this.indexInfos === false) {
            this.indexInfos = await this.objectRegistry.fetchIndexInfosOfType(this);
        }
        return this.indexInfos;
    }

    async getAliasSymbol(): Promise<Symbol | undefined> {
        return this.objectRegistry.fetchSymbol(this, "getAliasSymbolOfType", this.aliasSymbol);
    }

    async getTarget(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getTargetOfType", this.target);
    }

    async getFreshType(): Promise<FreshableType | undefined> {
        return this.objectRegistry.fetchOptionalType(this, "getFreshTypeOfType", this.freshType);
    }

    async getRegularType(): Promise<FreshableType | undefined> {
        return this.objectRegistry.fetchOptionalType(this, "getRegularTypeOfType", this.regularType);
    }

    async getOrigin(): Promise<Type | undefined> {
        return this.objectRegistry.fetchOptionalType(this, "getOriginOfType", this.origin);
    }

    async getTypes(): Promise<readonly Type[] | undefined> {
        // Only union, intersection, and template literal types have constituent
        // types; any other kind has none, so return undefined rather than sending
        // a request the server cannot satisfy.
        if (!(this.flags & (TypeFlags.UnionOrIntersection | TypeFlags.TemplateLiteral))) {
            return undefined;
        }
        if (this.types === false) {
            this.types = await this.objectRegistry.fetchTypes(this, "getTypesOfType");
        }
        return this.types;
    }

    async getTypeParameters(): Promise<readonly TypeParameter[]> {
        return this.objectRegistry.fetchTypes(this, "getTypeParametersOfType", this.typeParameters) as Promise<readonly TypeParameter[]>;
    }

    async getOuterTypeParameters(): Promise<readonly TypeParameter[]> {
        return this.objectRegistry.fetchTypes(this, "getOuterTypeParametersOfType", this.outerTypeParameters) as Promise<readonly TypeParameter[]>;
    }

    async getLocalTypeParameters(): Promise<readonly TypeParameter[]> {
        return this.objectRegistry.fetchTypes(this, "getLocalTypeParametersOfType", this.localTypeParameters) as Promise<readonly TypeParameter[]>;
    }

    async getThisType(): Promise<TypeParameter | undefined> {
        return this.objectRegistry.fetchOptionalType<TypeParameter>(this, "getThisTypeOfType", this.thisType);
    }

    async getAliasTypeArguments(): Promise<readonly Type[]> {
        return this.objectRegistry.fetchTypes(this, "getAliasTypeArgumentsOfType", this.aliasTypeArguments);
    }

    async getTypeParameter(): Promise<TypeParameter> {
        return this.objectRegistry.fetchType(this, "getTypeParameterOfMappedType", this.typeParameter);
    }

    async getConstraintType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getConstraintTypeOfMappedType", this.constraintType);
    }

    async getNameType(): Promise<Type | undefined> {
        return this.objectRegistry.fetchOptionalType(this, "getNameTypeOfMappedType", this.nameType);
    }

    async getTemplateType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getTemplateTypeOfMappedType", this.templateType);
    }

    async getObjectType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getObjectTypeOfType", this.objectType);
    }

    async getIndexType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getIndexTypeOfType", this.indexType);
    }

    async getRoot(): Promise<ConditionalTypeRoot> {
        if (this.conditionalRootNode === undefined) throw new Error("Type has no conditional root");
        return this.objectRegistry.fetchConditionalRoot(this, this.conditionalRootNode);
    }

    async getCheckType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getCheckTypeOfType", this.checkType);
    }

    async getExtendsType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getExtendsTypeOfType", this.extendsType);
    }

    async getBaseType(): Promise<Type> {
        return this.objectRegistry.fetchType(this, "getBaseTypeOfType", this.baseType);
    }

    async getConstraint(): Promise<Type | undefined> {
        // Type parameters resolve their constraint lazily through the checker,
        // whereas substitution types carry a preloaded constraint handle.
        if (this.flags & TypeFlags.TypeParameter) {
            const result = await this.objectRegistry.fetchOptionalType(this, "getConstraintOfTypeParameter", this.constraint);
            this.constraint = result ? result.id : 0;
            return result;
        }
        return this.objectRegistry.fetchType(this, "getConstraintOfType", this.substConstraint);
    }

    async getDefault(): Promise<Type | undefined> {
        const result = await this.objectRegistry.fetchOptionalType(this, "getDefaultFromTypeParameter", this.default);
        this.default = result ? result.id : 0;
        return result;
    }

    async getTrueType(): Promise<Type> {
        const result = await this.objectRegistry.fetchType(this, "getTrueTypeOfConditionalType", this.trueType);
        this.trueType = result.id;
        return result;
    }

    async getFalseType(): Promise<Type> {
        const result = await this.objectRegistry.fetchType(this, "getFalseTypeOfConditionalType", this.falseType);
        this.falseType = result.id;
        return result;
    }

    /**
     * Get the base types of this type. Returns `undefined` for any type that is
     * not a class or interface.
     */
    async getBaseTypes(): Promise<readonly Type[] | undefined> {
        if (!this.isClassOrInterface()) {
            return undefined;
        }
        if (this.baseTypes === false) {
            this.baseTypes = await this.objectRegistry.fetchBaseTypes(this);
        }
        return this.baseTypes;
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

    async getTypeParameters(): Promise<readonly TypeParameter[]> {
        return this.objectRegistry.fetchTypes(this, "getTypeParametersOfSignature", this.typeParameters) as Promise<readonly TypeParameter[]>;
    }

    /** Get inferred or explicit type arguments; empty when this signature has no instantiation. */
    async getTypeArguments(): Promise<readonly Type[]> {
        const result = await this.objectRegistry.fetchTypes(this, "getTypeArgumentsForResolvedSignature", this.typeArguments || undefined);
        this.typeArguments = result.map(type => type.id);
        return result;
    }

    async getParameters(): Promise<readonly Symbol[]> {
        return this.objectRegistry.fetchSymbols(this, "getParametersOfSignature", this.parameters);
    }

    async getThisParameter(): Promise<Symbol | undefined> {
        return this.objectRegistry.fetchSymbol(this, "getThisParameterOfSignature", this.thisParameter);
    }

    async getTarget(): Promise<Signature | undefined> {
        return this.objectRegistry.fetchSignature(this, "getTargetOfSignature", this.target);
    }

    async getReturnType(): Promise<Type> {
        const result = await this.objectRegistry.fetchType(this, "getReturnTypeOfSignature", this.returnType);
        this.returnType = result.id;
        return result;
    }

    getTypeParameterAtPosition(pos: number): Promise<Type> {
        return this.objectRegistry.fetchTypeParameterAtPosition(this, pos);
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
