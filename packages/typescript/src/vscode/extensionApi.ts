import type { TypeScriptModuleLoader } from "./moduleLoader.ts";
import type { LspMiddlewareRequests } from "./protocol.generated.ts";
export { createTypeScriptModuleLoader, type TypeScriptModuleLoader } from "./moduleLoader.ts";
export type * from "./protocol.generated.ts";

export interface Disposable {
    dispose(): unknown;
}

export interface Event<T> {
    // eslint-disable-next-line @typescript-eslint/prefer-function-type -- Preserve declaration merging for this exported interface.
    (listener: (event: T) => unknown, thisArgs?: unknown, disposables?: Disposable[] | undefined): Disposable;
}

export interface CancellationToken {
    readonly isCancellationRequested: boolean;
    readonly onCancellationRequested: Event<unknown>;
}

/** The URI properties used when launching a content mapper. */
export interface ContentMapperUri {
    readonly scheme: string;
    readonly fsPath: string;
}

export interface ContentMapperManifest {
    readonly name: string;
    readonly version?: string | undefined;
    readonly exec: readonly string[];
    readonly cwd?: ContentMapperUri | undefined;
    readonly compilerOptions?: readonly string[] | undefined;
    readonly dynamicConfig?: boolean | undefined;
    readonly outputExtensions?: Readonly<Record<string, string>> | undefined;
    readonly extensions?: readonly string[] | undefined;
}

export interface ContentMapperContribution {
    readonly extensions?: readonly string[] | undefined;
    readonly inferredProjectContribution?: {
        readonly options?: Readonly<Record<string, unknown>> | undefined;
        readonly manifest: ContentMapperManifest;
    } | undefined;
}

export type LspMiddlewareMethod = keyof LspMiddlewareRequests;

export type DeepReadonly<T> = unknown extends T ? unknown : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]>; } : T;

export type LspMiddlewareResult<M extends LspMiddlewareMethod> = LspMiddlewareRequests[M]["result"];

export interface LspMiddlewareContext<M extends LspMiddlewareMethod> {
    readonly params: DeepReadonly<LspMiddlewareRequests[M]["params"]>;
}

export type LspMiddlewareTransformer<M extends LspMiddlewareMethod> = (
    result: LspMiddlewareResult<M>,
    context: LspMiddlewareContext<M>,
) => LspMiddlewareResult<M> | PromiseLike<LspMiddlewareResult<M>>;

export interface APIModules {
    "typescript/async": typeof import("../api/async/api.ts");
    "typescript/sync": typeof import("../api/sync/api.ts");
    "typescript/fs": typeof import("../api/fs.ts");
    "typescript/path": typeof import("../api/typedPaths.ts");
    "typescript/proto": typeof import("../api/proto.ts");
    "typescript/ast": typeof import("../ast/index.ts");
    "typescript/ast/is": typeof import("../ast/is.ts");
    "typescript/ast/factory": typeof import("../ast/factory.generated.ts");
    "typescript/ast/utils": typeof import("../ast/utils.ts");
    "typescript/ast/scanner": typeof import("../ast/scanner.ts");
    "typescript/ast/visitor": typeof import("../ast/visitor.ts");
    "typescript/ast/clone": typeof import("../ast/clone.ts");
    [exportPath: string]: unknown;
}

/**
 * The selected TypeScript installation and its module loader.
 * Restart TS Server offers to restart extensions if an acquired installation's
 * version changed on disk, without first restarting the server.
 */
export interface TypeScriptSDK extends TypeScriptModuleLoader {
    readonly version: string;
    /** The matching API package manifest; undefined for a bare executable without a companion package. */
    readonly packageJsonPath: string | undefined;
    /**
     * Cancelled when this language server initialization is superseded by a restart,
     * stopped, or when the TypeScript extension is disposed.
     */
    readonly token: CancellationToken;
    /**
     * Whether an initialized language server currently uses this installation.
     * False while stopped or restarting; true again after a same-installation restart.
     * This is a synchronous snapshot, not a guarantee for subsequent async operations
     * or a check for changes on disk.
     */
    isCurrent(): boolean;
    /**
     * Opens an API pipe, waiting for scheduled server restarts to complete.
     * Handles remain usable after restarts of the same installation. If a different
     * installation is selected, use the SDK from the latest initialization event.
     */
    initializeAPIConnection(pipe?: string): Promise<string>;
}

export interface ExtensionAPI {
    /**
     * Fires after each language server initialization. Existing API connections
     * should be discarded and recreated when this fires. Newly registered listeners
     * are invoked immediately if the server is already initialized.
     */
    onLanguageServerInitialized: Event<TypeScriptSDK>;
    registerContentMappers(contributorId: string, contributions: readonly ContentMapperContribution[]): Disposable;

    /**
     * Changes an LSP language-feature response before conversion to VS Code objects.
     * Each callback gets its own copy of the request parameters.
     *
     * Callbacks run in registration order. Order between extensions may vary.
     * If a callback fails, we log the error and use the original server response.
     *
     * Registrations survive server restarts. Disposing removes the callback from
     * future responses but does not interrupt a response already being processed.
     *
     * Requests, notifications, lifecycle messages, and partial results are excluded.
     */
    registerLspMiddleware<M extends LspMiddlewareMethod>(
        method: M,
        transformer: LspMiddlewareTransformer<NoInfer<M>>,
    ): Disposable;
}
