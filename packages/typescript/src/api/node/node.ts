import {
    computeLineStarts,
    type FileReference,
    type LineAndCharacter,
    type MappedDiagnosticDirective,
    type Node,
    NodeFlags,
    type PathKey,
    type RootedFilePath,
    SpanMap,
    SpanMapFeature,
    SpanMapKind,
    SyntaxKind,
} from "../../ast/index.ts";
import type { API as AsyncAPI } from "../async/api.ts";
import { tryPathKeyFromCanonical } from "../path.ts";
import type { SourceFileDescriptor } from "../proto.generated.ts";
import type { CachedSourceFile } from "../sourceFileCache.ts";
import type { API as SyncAPI } from "../sync/api.ts";
import type { TimingCollector } from "../timing.ts";
import { MsgpackReader } from "./msgpack.ts";
import {
    RemoteNode,
    RemoteNodeList,
} from "./node.generated.ts";
import {
    NODE_EXTENDED_DATA_MASK,
    readParseOptionsKey,
    readSourceFileHash,
    readSourceFileNodeId,
    type SourceFileInfo,
    type TextDecoder,
} from "./node.infrastructure.ts";
import {
    HEADER_OFFSET_EXTENDED_DATA,
    HEADER_OFFSET_NODES,
    HEADER_OFFSET_SOURCE_FILE_ID,
    HEADER_OFFSET_STRING_TABLE,
    HEADER_OFFSET_STRING_TABLE_OFFSETS,
    HEADER_OFFSET_STRUCTURED_DATA,
    KIND_NODE_LIST,
    NODE_LEN,
    NODE_OFFSET_KIND,
    NODE_OFFSET_PARENT,
} from "./protocol.ts";
import { Wtf8Decoder } from "./wtf8.ts";

// Re-export everything consumers need from the other two files.
export { RemoteNode, RemoteNodeList } from "./node.generated.ts";
export { readParseOptionsKey, readSourceFileHash, readSourceFileLease, readSourceFileNodeId, RemoteNodeBase } from "./node.infrastructure.ts";

const sourceFileExtendedDataOffsets = {
    Text: 0,
    FileName: 4,
    Path: 8,
    LanguageVariant: 12,
    ScriptKind: 16,
    ReferencedFiles: 20,
    TypeReferenceDirectives: 24,
    LibReferenceDirectives: 28,
    Imports: 32,
    ModuleAugmentations: 36,
    AmbientModuleNames: 40,
    ExternalModuleIndicator: 44,
    CommonJsModuleIndicator: 48,
    OriginalText: 52,
    SpanMap: 56,
    SupplementalSourceFileNames: 60,
    CanonicalSourceFileName: 64,
    ContentMapper: 68,
    VirtualFileName: 72,
    DiagnosticDirectives: 76,
} as const;

for (const [index, offset] of Object.values(sourceFileExtendedDataOffsets).entries()) {
    if (offset !== index * Uint32Array.BYTES_PER_ELEMENT) {
        throw new Error(`Invalid SourceFile extended data offset ${offset} at index ${index}`);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// RemoteSourceFile
// ═══════════════════════════════════════════════════════════════════════════

const NO_STRUCTURED_DATA = 0xFFFFFFFF;

export class RemoteSourceFile extends RemoteNode implements SourceFileInfo {
    readonly api: AsyncAPI<boolean> | SyncAPI<boolean> | undefined;
    symbolCache: CachedSourceFile<unknown> | undefined;
    readonly nodes: (RemoteNode | RemoteNodeList)[];
    readonly _offsetNodes: number;
    readonly _offsetStringTableOffsets: number;
    readonly _offsetStringTable: number;
    readonly _offsetExtendedData: number;
    readonly _offsetStructuredData: number;
    readonly _decoder: TextDecoder;
    readonly _timing: TimingCollector | undefined;
    private _lineStarts: readonly number[] | undefined;
    private _cachedText: string | undefined;
    private _cachedReferencedFiles: readonly FileReference[] | undefined;
    private _cachedTypeReferenceDirectives: readonly FileReference[] | undefined;
    private _cachedLibReferenceDirectives: readonly FileReference[] | undefined;
    private _cachedImports: readonly Node[] | undefined;
    private _cachedModuleAugmentations: readonly Node[] | undefined;
    private _cachedAmbientModuleNames: readonly string[] | undefined;
    private _cachedSpanMap: SpanMap | undefined;
    private _spanMapRead = false;
    private _cachedSupplementalSourceFileNames: readonly RootedFilePath[] | undefined;
    private _cachedDiagnosticDirectives: readonly MappedDiagnosticDirective[] | undefined;
    private _diagnosticDirectivesRead = false;
    private _handleFileKey: string | undefined;

    constructor(
        data: Uint8Array,
        decoder: TextDecoder,
        timing?: TimingCollector,
        api?: AsyncAPI<boolean> | SyncAPI<boolean> | undefined,
    ) {
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const offsetNodes = view.getUint32(HEADER_OFFSET_NODES, /*littleEndian*/ true);
        super(view, 1, undefined!, undefined!, offsetNodes);
        this._sourceFile = this;
        this._offsetNodes = offsetNodes;
        this._offsetStringTableOffsets = view.getUint32(HEADER_OFFSET_STRING_TABLE_OFFSETS, /*littleEndian*/ true);
        this._offsetStringTable = view.getUint32(HEADER_OFFSET_STRING_TABLE, /*littleEndian*/ true);
        this._offsetExtendedData = view.getUint32(HEADER_OFFSET_EXTENDED_DATA, /*littleEndian*/ true);
        this._offsetStructuredData = view.getUint32(HEADER_OFFSET_STRUCTURED_DATA, /*littleEndian*/ true);
        this._decoder = decoder;
        this._timing = timing;
        this.api = api;
        this.nodes = Array((view.byteLength - offsetNodes) / NODE_LEN);
        this.nodes[1] = this;
        // Every node slot is materializable on demand except the nil sentinel at
        // index 0 and the source-file node at index 1, which is pre-materialized.
        timing?.recordSourceFileFetched(Math.max(0, this.nodes.length - 2));
    }

    /** @internal */
    get contentHash(): string {
        return readSourceFileHash(this.view);
    }

    /** @internal */
    get parseOptionsKey(): string {
        return readParseOptionsKey(this.view);
    }

    /** @internal */
    get nodeId(): string {
        return readSourceFileNodeId(this.view);
    }

    /** @internal */
    get hasServerIdentity(): boolean {
        return this.view.getBigUint64(HEADER_OFFSET_SOURCE_FILE_ID, /*littleEndian*/ true) !== 0n;
    }

    /**
     * The file component of node handles sent to the server: `#` followed by the
     * server's identity for this exact source file.
     * @internal
     */
    get handleFileKey(): string {
        if (this._handleFileKey === undefined) {
            const nodeId = this.view.getBigUint64(HEADER_OFFSET_SOURCE_FILE_ID, /*littleEndian*/ true);
            if (nodeId === 0n) {
                throw new Error("Node has no server source-file identity");
            }
            this._handleFileKey = `#${nodeId}`;
        }
        return this._handleFileKey;
    }

    readFileReferences(structuredDataOffset: number): readonly FileReference[] {
        if (structuredDataOffset === NO_STRUCTURED_DATA) {
            return [];
        }
        const buf = new Uint8Array(this.view.buffer, this.view.byteOffset, this.view.byteLength);
        const reader = new MsgpackReader(buf, this._offsetStructuredData + structuredDataOffset);
        const count = reader.readArrayHeader();
        const result: FileReference[] = [];
        for (let i = 0; i < count; i++) {
            reader.readArrayHeader(); // 5-element tuple
            const pos = reader.readUint();
            const end = reader.readUint();
            const fileName = reader.readString();
            const resolutionMode = reader.readUint();
            const preserve = reader.readBool();
            result.push({ pos, end, fileName, resolutionMode, preserve });
        }
        return result;
    }

    readNodeIndexArray(structuredDataOffset: number): readonly Node[] {
        if (structuredDataOffset === NO_STRUCTURED_DATA) {
            return [];
        }
        const buf = new Uint8Array(this.view.buffer, this.view.byteOffset, this.view.byteLength);
        const reader = new MsgpackReader(buf, this._offsetStructuredData + structuredDataOffset);
        const count = reader.readArrayHeader();
        const result: Node[] = [];
        for (let i = 0; i < count; i++) {
            const nodeIndex = reader.readUint();
            result.push(this.getOrCreateNodeAtIndex(nodeIndex));
        }
        return result;
    }

    readStringArray(structuredDataOffset: number): readonly string[] {
        if (structuredDataOffset === NO_STRUCTURED_DATA) {
            return [];
        }
        const buf = new Uint8Array(this.view.buffer, this.view.byteOffset, this.view.byteLength);
        const reader = new MsgpackReader(buf, this._offsetStructuredData + structuredDataOffset);
        const count = reader.readArrayHeader();
        const result: string[] = [];
        for (let i = 0; i < count; i++) {
            result.push(reader.readString());
        }
        return result;
    }

    getOrCreateNodeAtIndex(index: number): Node {
        let node = this.nodes[index];
        if (!node) {
            // Resolve the real parent so that nodes looked up directly by index (e.g. via
            // NodeHandle.resolve) report the correct `parent`, rather than always pointing at
            // the source file. The stored parent index can refer to a synthetic NodeList
            // container; skip those to mirror normal traversal, where list elements take the
            // list's parent. The walk terminates at the source file, which occupies index 1
            // and is already cached.
            let parentIndex = this.view.getUint32(this._offsetNodes + index * NODE_LEN + NODE_OFFSET_PARENT, /*littleEndian*/ true);
            while (
                parentIndex !== index &&
                this.view.getUint32(this._offsetNodes + parentIndex * NODE_LEN + NODE_OFFSET_KIND, /*littleEndian*/ true) === KIND_NODE_LIST
            ) {
                parentIndex = this.view.getUint32(this._offsetNodes + parentIndex * NODE_LEN + NODE_OFFSET_PARENT, /*littleEndian*/ true);
            }
            const parent = parentIndex === index ? this : this.getOrCreateNodeAtIndex(parentIndex) as RemoteNode;
            node = new RemoteNode(this.view, index, parent, this, this._offsetNodes);
            this.nodes[index] = node;
            this._timing?.recordMaterialization();
        }
        return node as Node;
    }

    // ═══ SourceFile-specific extended data getters ═══

    private get extendedDataOffset(): number {
        return this._offsetExtendedData + (this.data & NODE_EXTENDED_DATA_MASK);
    }

    private getFileName(stringIndex: number): RootedFilePath {
        return this.getString(stringIndex) as RootedFilePath;
    }

    private getPathKey(stringIndex: number): PathKey {
        return this.getString(stringIndex) as PathKey;
    }

    private readFileNameArray(structuredDataOffset: number): readonly RootedFilePath[] {
        return this.readStringArray(structuredDataOffset) as readonly RootedFilePath[];
    }

    get fileName(): RootedFilePath {
        const stringIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.FileName, /*littleEndian*/ true);
        return this.getFileName(stringIndex);
    }

    get path(): PathKey {
        const stringIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.Path, /*littleEndian*/ true);
        return this.getPathKey(stringIndex);
    }

    get languageVariant(): number {
        return this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.LanguageVariant, /*littleEndian*/ true);
    }

    get scriptKind(): number {
        return this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.ScriptKind, /*littleEndian*/ true);
    }

    get referencedFiles(): readonly FileReference[] {
        if (this._cachedReferencedFiles !== undefined) return this._cachedReferencedFiles;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.ReferencedFiles, /*littleEndian*/ true);
        const files = this.readFileReferences(offset);
        this._cachedReferencedFiles = files;
        return files;
    }

    get typeReferenceDirectives(): readonly FileReference[] {
        if (this._cachedTypeReferenceDirectives !== undefined) return this._cachedTypeReferenceDirectives;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.TypeReferenceDirectives, /*littleEndian*/ true);
        const directives = this.readFileReferences(offset);
        this._cachedTypeReferenceDirectives = directives;
        return directives;
    }

    get libReferenceDirectives(): readonly FileReference[] {
        if (this._cachedLibReferenceDirectives !== undefined) return this._cachedLibReferenceDirectives;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.LibReferenceDirectives, /*littleEndian*/ true);
        const directives = this.readFileReferences(offset);
        this._cachedLibReferenceDirectives = directives;
        return directives;
    }

    get imports(): readonly Node[] {
        if (this._cachedImports !== undefined) return this._cachedImports;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.Imports, /*littleEndian*/ true);
        const imports = this.readNodeIndexArray(offset);
        this._cachedImports = imports;
        return imports;
    }

    get moduleAugmentations(): readonly Node[] {
        if (this._cachedModuleAugmentations !== undefined) return this._cachedModuleAugmentations;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.ModuleAugmentations, /*littleEndian*/ true);
        const moduleAugmentations = this.readNodeIndexArray(offset);
        this._cachedModuleAugmentations = moduleAugmentations;
        return moduleAugmentations;
    }

    get ambientModuleNames(): readonly string[] {
        if (this._cachedAmbientModuleNames !== undefined) return this._cachedAmbientModuleNames;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.AmbientModuleNames, /*littleEndian*/ true);
        const names = this.readStringArray(offset);
        this._cachedAmbientModuleNames = names;
        return names;
    }

    get externalModuleIndicator(): Node | true | undefined {
        const nodeIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.ExternalModuleIndicator, /*littleEndian*/ true);
        if (nodeIndex === 0) return undefined;
        if (nodeIndex === this.index) return true;
        return this.getOrCreateNodeAtIndex(nodeIndex);
    }

    get commonJsModuleIndicator(): Node | undefined {
        const nodeIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.CommonJsModuleIndicator, /*littleEndian*/ true);
        return nodeIndex === 0 ? undefined : this.getOrCreateNodeAtIndex(nodeIndex);
    }

    get originalText(): string {
        const stringIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.OriginalText, /*littleEndian*/ true);
        return this.getString(stringIndex);
    }

    get spanMap(): SpanMap | undefined {
        if (this._spanMapRead) return this._cachedSpanMap;
        this._spanMapRead = true;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.SpanMap, /*littleEndian*/ true);
        if (offset === NO_STRUCTURED_DATA) return undefined;
        const buf = new Uint8Array(this.view.buffer, this.view.byteOffset, this.view.byteLength);
        const reader = new MsgpackReader(buf, this._offsetStructuredData + offset);
        const count = reader.readArrayHeader();
        const segments = Array(count);
        for (let i = 0; i < count; i++) {
            const tupleLength = reader.readArrayHeader();
            if (tupleLength !== 5 && tupleLength !== 6) throw new Error("Invalid span map segment");
            const virtualStart = reader.readUint();
            const virtualLength = reader.readUint();
            const originalStart = reader.readUint();
            const originalLength = reader.readUint();
            const kind = reader.readUint();
            const features = tupleLength === 6 ? reader.readUint() as SpanMapFeature : SpanMapFeature.All;
            if (kind !== SpanMapKind.Verbatim && kind !== SpanMapKind.Atom && kind !== SpanMapKind.Alias) throw new Error(`Invalid span map kind: ${kind}`);
            segments[i] = {
                virtualStart,
                virtualEnd: virtualStart + virtualLength,
                originalStart,
                originalEnd: originalStart + originalLength,
                kind,
                features,
            };
        }
        return this._cachedSpanMap = new SpanMap(segments);
    }

    get supplementalSourceFileNames(): readonly RootedFilePath[] | undefined {
        if (this._cachedSupplementalSourceFileNames !== undefined) return this._cachedSupplementalSourceFileNames;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.SupplementalSourceFileNames, /*littleEndian*/ true);
        if (offset === NO_STRUCTURED_DATA) return undefined;
        return this._cachedSupplementalSourceFileNames = this.readFileNameArray(offset);
    }

    get canonicalSourceFileName(): RootedFilePath | undefined {
        const stringIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.CanonicalSourceFileName, /*littleEndian*/ true);
        return stringIndex === NO_STRUCTURED_DATA ? undefined : this.getFileName(stringIndex);
    }

    get contentMapper(): string | undefined {
        const stringIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.ContentMapper, /*littleEndian*/ true);
        return stringIndex === NO_STRUCTURED_DATA ? undefined : this.getString(stringIndex);
    }

    get virtualFileName(): RootedFilePath | undefined {
        const stringIndex = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.VirtualFileName, /*littleEndian*/ true);
        return stringIndex === NO_STRUCTURED_DATA ? undefined : this.getFileName(stringIndex);
    }

    get diagnosticDirectives(): readonly MappedDiagnosticDirective[] | undefined {
        if (this._diagnosticDirectivesRead) return this._cachedDiagnosticDirectives;
        this._diagnosticDirectivesRead = true;
        const offset = this.view.getUint32(this.extendedDataOffset + sourceFileExtendedDataOffsets.DiagnosticDirectives, /*littleEndian*/ true);
        if (offset === NO_STRUCTURED_DATA) return undefined;
        const buf = new Uint8Array(this.view.buffer, this.view.byteOffset, this.view.byteLength);
        const reader = new MsgpackReader(buf, this._offsetStructuredData + offset);
        const count = reader.readArrayHeader();
        const directives = Array<MappedDiagnosticDirective>(count);
        for (let i = 0; i < count; i++) {
            if (reader.readArrayHeader() !== 6) throw new Error("Invalid diagnostic directive");
            const originalStart = reader.readUint();
            const originalLength = reader.readUint();
            const virtualStart = reader.readUint();
            const virtualLength = reader.readUint();
            directives[i] = {
                originalRange: { pos: originalStart, end: originalStart + originalLength },
                virtualRange: { pos: virtualStart, end: virtualStart + virtualLength },
                policy: reader.readUint(),
                unusedCode: reader.readUint(),
            };
        }
        return this._cachedDiagnosticDirectives = directives;
    }

    get isDeclarationFile(): boolean {
        return (this.flags & NodeFlags.Ambient) !== 0;
    }

    get text(): string {
        if (this._cachedText !== undefined) return this._cachedText;
        const text = super.text!;
        this._cachedText = text;
        return text;
    }

    // ═══ Line/character position mapping ═══

    getLineStarts(): readonly number[] {
        return this._lineStarts ??= computeLineStarts(this.text ?? "");
    }

    getLineAndCharacterOfPosition(position: number): LineAndCharacter {
        const lineStarts = this.getLineStarts();
        const line = computeLineOfPosition(lineStarts, position);
        return { line, character: position - lineStarts[line] };
    }

    getPositionOfLineAndCharacter(line: number, character: number): number {
        const lineStarts = this.getLineStarts();
        if (line < 0 || line >= lineStarts.length) {
            throw new Error(`Bad line number. Line: ${line}, lineStarts.length: ${lineStarts.length}`);
        }
        return lineStarts[line] + character;
    }
}

/**
 * Find the 0-based line number containing the given position via binary search.
 * Assumes the first line starts at position 0 and `position` is non-negative.
 */
function computeLineOfPosition(lineStarts: readonly number[], position: number): number {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low <= high) {
        const middle = low + ((high - low) >> 1);
        const value = lineStarts[middle];
        if (value < position) {
            low = middle + 1;
        }
        else if (value > position) {
            high = middle - 1;
        }
        else {
            return middle;
        }
    }
    return low - 1;
}

/**
 * Find a descendant node at a specific position with matching kind and end position.
 */
export function findDescendant(root: Node, pos: number, end: number, kind: SyntaxKind): Node | undefined {
    if (root.pos === pos && root.end === end && root.kind === kind) {
        return root;
    }

    // Search children
    let result: Node | undefined;
    root.forEachChild(child => {
        if (result) return result; // Already found
        // Only search in children that could contain our target
        if (child.pos <= pos && child.end >= end) {
            result = findDescendant(child, pos, end, kind);
        }
        return undefined;
    });

    return result;
}

/**
 * Parsed components of a node handle.
 */
export interface ParsedNodeHandle {
    index: number;
    kind: SyntaxKind;
    sourceFileId: string;
    path: PathKey;
}

/**
 * Parse a compiler-produced node handle into its components.
 * Handle format: "index.kind.#sourceFileId.path" where path may contain dots.
 */
export function parseNodeHandleFromCompiler(handle: string): ParsedNodeHandle {
    const firstDot = handle.indexOf(".");
    if (firstDot === -1) {
        throw new Error(`Invalid node handle: ${handle}`);
    }
    const secondDot = handle.indexOf(".", firstDot + 1);
    if (secondDot === -1) {
        throw new Error(`Invalid node handle: ${handle}`);
    }

    const indexText = handle.slice(0, firstDot);
    const kindText = handle.slice(firstDot + 1, secondDot);
    const thirdDot = handle.indexOf(".", secondDot + 1);
    if (thirdDot === -1) {
        throw new Error(`Invalid node handle: ${handle}`);
    }
    const fileKey = handle.slice(secondDot + 1, thirdDot);
    const sourceFileId = fileKey.slice(1);
    const path = handle.slice(thirdDot + 1);
    const index = Number(indexText);
    const kind = Number(kindText);
    const key = tryPathKeyFromCanonical(path);
    if (
        !Number.isSafeInteger(index) ||
        index < 0 ||
        String(index) !== indexText ||
        !Number.isSafeInteger(kind) ||
        kind < 0 ||
        String(kind) !== kindText ||
        !/^#[1-9]\d*$/.test(fileKey) ||
        BigInt(sourceFileId) > 0xFFFFFFFFFFFFFFFFn ||
        key === undefined
    ) {
        throw new Error(`Invalid node handle: ${handle}`);
    }
    return {
        index,
        kind,
        sourceFileId,
        path: key,
    };
}

/**
 * Decode binary-encoded AST data into a Node.
 * Works for any binary-encoded node, including synthetic nodes
 * (e.g. from typeToTypeNode) that don't have a source file.
 */
export function decodeNode(data: Uint8Array): Node {
    const sf = new RemoteSourceFile(data, new Wtf8Decoder());
    return sf;
}

/** @internal */
export function sourceFileDescriptor(sourceFile: RemoteSourceFile): SourceFileDescriptor {
    return {
        fileName: sourceFile.fileName,
        path: sourceFile.path,
        contentHash: sourceFile.contentHash,
        parseOptionsKey: sourceFile.parseOptionsKey,
        scriptKind: sourceFile.scriptKind,
        nodeId: sourceFile.nodeId,
    };
}

/**
 * Returns the server source file containing `node` and the node's index within it,
 * or `undefined` if `node` was not decoded from a server source file.
 * @internal
 */
export function getRemoteNodeLocation(node: Node): { sourceFile: RemoteSourceFile; index: number; } | undefined {
    if (!(node instanceof RemoteNode)) return undefined;
    const sourceFile = node["_sourceFile"];
    if (!(sourceFile instanceof RemoteSourceFile) || !sourceFile.hasServerIdentity) return undefined;
    return { sourceFile, index: node["index"] };
}

/**
 * Get the unique ID string for a remote node.
 * Throws if the node is not a RemoteNode (i.e. not decoded from binary data).
 */
export function getNodeId(node: Node): string {
    if (!(node instanceof RemoteNode)) {
        throw new Error("getNodeId requires a RemoteNode");
    }
    const sourceFile = node["_sourceFile"];
    if (sourceFile instanceof RemoteSourceFile) {
        return `${node["index"]}.${node.kind}.${sourceFile.handleFileKey}.${sourceFile.path}`;
    }
    throw new Error("Node has no server source-file identity");
}

/**
 * Get the compact handle identifying a node in its exact server source-file AST.
 * @internal
 */
export function getNodeRequestHandle(node: Node): string {
    if (!(node instanceof RemoteNode)) {
        throw new Error("getNodeRequestHandle requires a RemoteNode");
    }
    const sourceFile = node["_sourceFile"];
    if (sourceFile instanceof RemoteSourceFile) {
        return `${node["index"]}.${sourceFile.handleFileKey}`;
    }
    throw new Error("Node has no server source-file identity");
}
