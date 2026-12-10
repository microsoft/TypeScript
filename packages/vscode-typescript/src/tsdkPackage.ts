import {
    type APIModules,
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

function findPlatformLookupPath(fromDir: string, platformPackage: string): string | undefined {
    for (let dir = fromDir, prev: string | undefined; dir !== prev; prev = dir, dir = path.dirname(dir)) {
        if (path.basename(dir).toLowerCase() === "node_modules") continue;
        const candidate = path.join(dir, "node_modules", platformPackage, "package.json");
        if (fs.existsSync(candidate)) {
            return candidate;
        }
    }
}

export function resolvePackageExecutable(packageJsonPath: string, platformPackage: string, exeName: string): string {
    const require = module.createRequire(packageJsonPath);
    const platformPackageJson = require.resolve(`${platformPackage}/package.json`);
    const exePath = path.join(path.dirname(platformPackageJson), "lib", exeName);
    if (process.platform === "win32") {
        // Authenticated Users can create top-level directories like C:\node_modules by default on Windows.
        // Reject a platform package resolved from a drive-root node_modules (including via a junction)
        // unless TypeScript is also inside it.
        const lookupPath = findPlatformLookupPath(path.dirname(packageJsonPath), platformPackage);
        for (const candidate of lookupPath ? [lookupPath, platformPackageJson] : [platformPackageJson]) {
            const rootNodeModules = path.join(path.parse(candidate).root, "node_modules");
            const resolvedRel = path.relative(rootNodeModules, candidate);
            const tsRel = path.relative(rootNodeModules, packageJsonPath);
            if (
                !resolvedRel.startsWith("..") && !path.isAbsolute(resolvedRel) &&
                (tsRel.startsWith("..") || path.isAbsolute(tsRel))
            ) {
                throw new Error(`Refusing to load ${platformPackage} from drive root: ${candidate}`);
            }
        }
    }
    else {
        // On POSIX, a project under a world-writable directory such as /tmp can resolve up to an attacker-planted
        // node_modules (including via a symlink to another directory). Unprivileged users cannot chown files to
        // another UID, so allow binaries owned by the TypeScript package owner, the current effective UID, or
        // root, and reject other owners when either the resolved binary or its lookup path has a world-writable
        // ancestor.
        const targetStat = fs.statSync(exePath, { throwIfNoEntry: false }) ?? fs.statSync(platformPackageJson);
        const tsUid = fs.statSync(packageJsonPath).uid;
        if (targetStat.uid !== tsUid && targetStat.uid !== 0 && targetStat.uid !== process.geteuid?.()) {
            const lookupPath = findPlatformLookupPath(path.dirname(packageJsonPath), platformPackage);
            for (const start of lookupPath ? [path.dirname(exePath), path.dirname(lookupPath)] : [path.dirname(exePath)]) {
                for (let dir = start, prev; dir !== prev; prev = dir, dir = path.dirname(dir)) {
                    const dirStat = fs.statSync(dir, { throwIfNoEntry: false });
                    if (dirStat && (dirStat.mode & 0o002)) {
                        throw new Error(`Refusing to load ${platformPackage} owned by a different user: ${exePath}`);
                    }
                }
            }
        }
    }
    return exePath;
}

export function createTypeScriptSDK(
    version: string,
    packageJsonPath: string | undefined,
    openAPIPipe: (pipe?: string) => Promise<string>,
    isCurrent: () => boolean,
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
