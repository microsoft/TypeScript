import {
    type APIModules,
    type CancellationToken,
    createTypeScriptModuleLoader,
    type TypeScriptSDK,
} from "@typescript/typescript/vscode";
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import type { ExeInfo } from "./util";

// Maps real package.json paths to their contents when API modules were first loaded.
// Node caches the entire ESM graph, so a changed manifest must not reuse that graph.
const loadedPackageManifests = new Map<string, string>();
// Records the first version exposed to a consumer at each real package.json path.
// Server restarts must not hide an in-place upgrade from already-acquired SDKs.
const acquiredPackageVersions = new Map<string, string>();

export interface DetectedTypeScriptVersion {
    version: string;
    tsdkPath: string;
    exePath: string;
}

export async function findWorkspaceTypeScriptVersions(
    configuredPaths: readonly string[],
    workspaceFolders: readonly string[],
    resolve: (tsdkPath: string) => Promise<ExeInfo | undefined>,
): Promise<DetectedTypeScriptVersion[]> {
    const candidates = [
        ...configuredPaths,
        ...workspaceFolders.flatMap(folder => [
            path.join(folder, "node_modules", "typescript"),
            path.join(folder, "node_modules", "@typescript", "native"),
            path.join(folder, "node_modules", "@typescript", "native-preview"),
        ]),
    ];
    const results: DetectedTypeScriptVersion[] = [];
    for (const tsdkPath of new Set(candidates)) {
        const exe = await resolve(tsdkPath);
        if (!exe || results.some(result => result.exePath === exe.path)) continue;
        results.push({ tsdkPath, exePath: exe.path, version: exe.version });
    }
    return results;
}

export function acquireTypeScriptSDK(sdk: TypeScriptSDK): void {
    if (!sdk.packageJsonPath) return;
    const manifestPath = fs.realpathSync.native(sdk.packageJsonPath);
    if (acquiredPackageVersions.has(manifestPath)) return;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const version = sdk.version === "local" || sdk.version === "unknown" ? manifest.version : sdk.version;
    if (typeof version === "string") acquiredPackageVersions.set(manifestPath, version);
}

export async function hasModifiedAcquiredTypeScriptInstallation(packageJsonPath: string | undefined): Promise<boolean> {
    if (!packageJsonPath) return false;
    const manifestPath = await fs.promises.realpath(packageJsonPath);
    const version = acquiredPackageVersions.get(manifestPath);
    if (version === undefined) return false;
    const manifest = JSON.parse(await fs.promises.readFile(manifestPath, "utf8"));
    return manifest.version !== version;
}

export class TypeScriptPackageChangedError extends Error {
    constructor(packageJsonPath: string) {
        super(`The TypeScript API package at '${packageJsonPath}' has changed. Restart extensions to load the matching API client.`);
    }
}

export function isSameTypeScriptInstallation(current: ExeInfo | undefined, selected: ExeInfo): boolean {
    return current !== undefined
        && current.path === selected.path
        && current.version === selected.version
        && current.apiPackageJsonPath === selected.apiPackageJsonPath
        && current.isLocal === selected.isLocal;
}

function normalizeWinPath(p: string): string {
    return p.replace(/^\\\\\?\\UNC\\/i, "\\\\").replace(/^\\\\\?\\/, "");
}

function resolvePlatformPackageJson(packageJsonPath: string, platformPackage: string): string {
    if ("pnp" in process.versions) {
        const require = module.createRequire(packageJsonPath);
        return require.resolve(`${platformPackage}/package.json`);
    }

    const tsDir = path.dirname(packageJsonPath);
    let realTsDir = tsDir;
    try {
        realTsDir = fs.realpathSync(tsDir);
    }
    catch {}
    const searchDirs = realTsDir !== tsDir ? [realTsDir, tsDir] : [tsDir];
    const isWin32 = process.platform === "win32";

    for (const startDir of searchDirs) {
        const normalizedStartDir = isWin32 ? normalizeWinPath(startDir) : startDir;
        for (let dir = startDir, prev: string | undefined; dir !== prev; prev = dir, dir = path.dirname(dir)) {
            if (path.basename(dir).toLowerCase() === "node_modules") continue;
            let isRoot = false;
            if (isWin32) {
                // Authenticated Users can create top-level directories like C:\node_modules by default on Windows.
                // Skip drive-root and share-root node_modules unless TypeScript itself is installed inside it.
                const normalizedDir = normalizeWinPath(dir);
                if (path.dirname(normalizedDir) === normalizedDir) {
                    isRoot = true;
                    const rootNodeModules = path.join(normalizedDir, "node_modules");
                    const tsRel = path.relative(rootNodeModules, normalizedStartDir);
                    if (tsRel.startsWith("..") || path.isAbsolute(tsRel)) {
                        break;
                    }
                }
            }
            const candidate = path.join(dir, "node_modules", platformPackage, "package.json");
            if (fs.existsSync(candidate)) {
                return candidate;
            }
            if (isRoot) break;
        }
    }

    const err = new Error(`Unable to resolve ${platformPackage}/package.json from ${packageJsonPath}`) as NodeJS.ErrnoException;
    err.code = "MODULE_NOT_FOUND";
    throw err;
}

export function resolvePackageExecutable(packageJsonPath: string, platformPackage: string, exeName: string): string {
    const platformPackageJson = resolvePlatformPackageJson(packageJsonPath, platformPackage);
    const exePath = path.join(path.dirname(platformPackageJson), "lib", exeName);
    if (process.platform !== "win32") {
        // On POSIX, verify that every path component strictly below the common ancestor with TypeScript's
        // package directory is owned by the TypeScript package owner, the current effective UID, or root.
        // Unprivileged users cannot chown files to another UID, so this rejects attacker-planted directories
        // and symlinks (including under /tmp or shared group-writable directories) without checking mode bits.
        const tsDir = path.dirname(packageJsonPath);
        const tsUid = fs.statSync(packageJsonPath).uid;
        const euid = process.geteuid?.();
        const isTrustedUid = (uid: number) => uid === 0 || uid === tsUid || uid === euid;
        const checkOwnedBelowCommonAncestor = (targetPath: string, basePath: string) => {
            let common = basePath;
            while (true) {
                const rel = path.relative(common, targetPath);
                if (!rel.startsWith("..") && !path.isAbsolute(rel)) break;
                const parent = path.dirname(common);
                if (parent === common) break;
                common = parent;
            }
            for (let cur = targetPath; cur !== common; cur = path.dirname(cur)) {
                const stat = fs.lstatSync(cur);
                if (!isTrustedUid(stat.uid)) {
                    throw new Error(`Refusing to load ${platformPackage} owned by a different user: ${cur}`);
                }
                const parent = path.dirname(cur);
                if (parent === cur) break;
            }
        };
        const realTsDir = fs.realpathSync(tsDir);
        const hasExe = fs.existsSync(exePath);
        const target = hasExe ? exePath : platformPackageJson;
        const realTarget = fs.realpathSync(target);
        checkOwnedBelowCommonAncestor(realTarget, realTsDir);
        if (target !== realTarget) {
            checkOwnedBelowCommonAncestor(target, realTsDir);
        }
        return hasExe ? realTarget : path.join(path.dirname(realTarget), "lib", exeName);
    }
    try {
        return path.join(path.dirname(fs.realpathSync(platformPackageJson)), "lib", exeName);
    }
    catch {
        return exePath;
    }
}

const noneCancellationToken: CancellationToken = {
    isCancellationRequested: false,
    onCancellationRequested: () => ({ dispose() {} }),
};

export function createTypeScriptSDK(
    version: string,
    packageJsonPath: string | undefined,
    openAPIPipe: (pipe?: string) => Promise<string>,
    isCurrent: () => boolean,
    token: CancellationToken = noneCancellationToken,
): TypeScriptSDK {
    const loader = packageJsonPath ? createTypeScriptModuleLoader(packageJsonPath) : undefined;
    function importModule<K extends string>(exportPath: K): Promise<APIModules[K]>;
    async function importModule(exportPath: string): Promise<unknown> {
        if (!loader || !packageJsonPath) {
            throw new Error("The selected TypeScript server does not provide a matching JavaScript API package.");
        }
        const manifest = await readAPIManifest(packageJsonPath, version);
        loadedPackageManifests.set(manifest.path, manifest.contents);
        return loader.importModule(exportPath);
    }

    return {
        version,
        packageJsonPath,
        token,
        isCurrent,
        importModule,
        async initializeAPIConnection(pipe?: string): Promise<string> {
            if (packageJsonPath) {
                await readAPIManifest(packageJsonPath, version);
            }
            return openAPIPipe(pipe);
        },
    };
}

async function readAPIManifest(packageJsonPath: string, expectedVersion: string): Promise<{ path: string; contents: string; }> {
    const manifestPath = await fs.promises.realpath(packageJsonPath);
    const contents = await fs.promises.readFile(manifestPath, "utf8");
    const packageJson: unknown = JSON.parse(contents);
    if (!packageJson || typeof packageJson !== "object" || !("name" in packageJson) || typeof packageJson.name !== "string") {
        throw new Error(`TypeScript API package manifest at '${packageJsonPath}' does not contain a package name.`);
    }
    const loadedManifest = loadedPackageManifests.get(manifestPath);
    const modulesChanged = loadedManifest !== undefined && loadedManifest !== contents;
    const versionChanged = expectedVersion !== "local" && expectedVersion !== "unknown"
        && "version" in packageJson && typeof packageJson.version === "string" && packageJson.version !== expectedVersion;
    if (modulesChanged || versionChanged) {
        throw new TypeScriptPackageChangedError(packageJsonPath);
    }
    return { path: manifestPath, contents };
}
