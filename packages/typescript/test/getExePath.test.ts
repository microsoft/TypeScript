import assert from "node:assert/strict";
import fs from "node:fs";
import module from "node:module";
import os from "node:os";
import path from "node:path";
import test, { describe } from "node:test";
import url from "node:url";

const getExePathSource = new URL("../lib/getExePath.js", import.meta.url);

function createFixture(t: test.TestContext): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "get-exe-path-"));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    return fs.realpathSync(root);
}

function setupInstalledTypeScript(root: string, relDir: string): string {
    const libDir = path.join(root, relDir, "lib");
    fs.mkdirSync(libDir, { recursive: true });
    fs.writeFileSync(
        path.join(root, relDir, "package.json"),
        JSON.stringify({ name: "typescript", version: "7.1.0", type: "module", bin: { tsc: "./bin/tsc.js" } }),
    );
    const file = path.join(libDir, "getExePath.js");
    fs.copyFileSync(getExePathSource, file);
    return file;
}

function setupPlatformPackage(root: string, relNodeModules: string, platform: string): { pkgDir: string; exePath: string; } {
    const pkgName = `@typescript/typescript-${platform}-${process.arch}`;
    const pkgDir = path.join(root, relNodeModules, ...pkgName.split("/"));
    const libDir = path.join(pkgDir, "lib");
    fs.mkdirSync(libDir, { recursive: true });
    fs.writeFileSync(path.join(pkgDir, "package.json"), JSON.stringify({ name: pkgName, version: "7.1.0" }));
    const exePath = path.join(libDir, platform === "win32" ? "tsc.exe" : "tsc");
    fs.writeFileSync(exePath, "");
    return { pkgDir, exePath };
}

describe("getExePath", () => {
    test("rejects a platform package resolved from a Windows drive-root node_modules unless typescript is inside it", async t => {
        const origPlatform = process.platform;
        Object.defineProperty(process, "platform", { value: "win32", configurable: true });
        t.after(() => Object.defineProperty(process, "platform", { value: origPlatform, configurable: true }));

        const root = createFixture(t);
        const nestedTs = setupInstalledTypeScript(root, "Users/victim/proj/node_modules/typescript");
        const rootTs = setupInstalledTypeScript(root, "node_modules/typescript");
        setupPlatformPackage(root, "node_modules", "win32");

        const toReal = (p: fs.PathLike): fs.PathLike => {
            if (typeof p !== "string") return p;
            const rel = path.win32.relative("C:\\", p.replace(/^\\\\\?\\/, ""));
            return path.join(root, ...rel.split("\\"));
        };
        const modules = {
            fs: {
                ...fs,
                existsSync: (p: fs.PathLike) => fs.existsSync(toReal(p)),
                readFileSync: ((p: fs.PathLike, ...args: unknown[]) => (fs.readFileSync as (...a: unknown[]) => unknown)(toReal(p), ...args)) as typeof fs.readFileSync,
                statSync: ((p: fs.PathLike, options?: fs.StatSyncOptions) => fs.statSync(toReal(p), options)) as typeof fs.statSync,
            },
            module,
            path: path.win32,
            url: {
                ...url,
                fileURLToPath: (u: string | URL) => path.win32.join("C:\\", ...path.relative(root, url.fileURLToPath(u)).split(path.sep)),
            },
        };

        const nestedGetExePath = (await import(url.pathToFileURL(nestedTs).href)).default;
        assert.throws(() => nestedGetExePath(modules), /Refusing to load .* from drive root/);

        const rootGetExePath = (await import(url.pathToFileURL(rootTs).href)).default;
        const expected = path.win32.join("C:\\", "node_modules", "@typescript", `typescript-win32-${process.arch}`, "lib", "tsc.exe");
        assert.equal(rootGetExePath(modules), expected);

        // Also reject when C:\node_modules links to a package outside C:\node_modules (e.g. a directory junction).
        const { pkgDir: attackerPkgDir } = setupPlatformPackage(root, "Users/attacker/evil", "win32");
        const driveRootPkgDir = path.join(root, "node_modules", "@typescript", `typescript-win32-${process.arch}`);
        fs.rmSync(driveRootPkgDir, { recursive: true, force: true });
        fs.symlinkSync(attackerPkgDir, driveRootPkgDir, "junction");
        assert.throws(() => nestedGetExePath(modules), /Refusing to load .* from drive root/);
    });

    test("rejects a platform package owned by another user below the common ancestor on POSIX", { skip: process.platform === "win32" }, async t => {
        const root = createFixture(t);
        const tsFile = setupInstalledTypeScript(root, "shared/victim-proj/node_modules/typescript");
        const { pkgDir, exePath } = setupPlatformPackage(root, "shared/node_modules", process.platform);
        const sharedNodeModules = path.join(root, "shared/node_modules");
        const rootBin = path.join(root, "root-bin");
        const getExePath = (await import(url.pathToFileURL(tsFile).href)).default;

        const attackerUid = (process.geteuid?.() ?? 1000) + 1;
        const victimUid = attackerUid + 1;
        let platformUid = attackerUid;
        let attackerDirs = [sharedNodeModules];
        const fakeStat = (fn: typeof fs.statSync) =>
            ((p: fs.PathLike, options?: fs.StatSyncOptions) => {
                const stat = fn(p, options);
                if (!stat) return stat;
                const s = String(p);
                const isAttacker = attackerDirs.some(d => s === d || s.startsWith(d + path.sep));
                const uid = s === rootBin ? 0 : isAttacker ? platformUid : victimUid;
                return Object.assign(Object.create(Object.getPrototypeOf(stat)), stat, { uid });
            }) as typeof fs.statSync;
        const fakeFs = {
            ...fs,
            statSync: fakeStat(fs.statSync),
            lstatSync: fakeStat(fs.lstatSync),
        };

        // Attacker-owned package under /tmp/node_modules is rejected.
        assert.throws(() => getExePath({ fs: fakeFs, module, path, url }), /Refusing to load .* owned by a different user/);

        // Root-owned package is allowed.
        platformUid = 0;
        assert.equal(getExePath({ fs: fakeFs, module, path, url }), exePath);

        // Symlinked lib/tsc pointing to a root-owned binary is still rejected because the link/package dir is attacker-owned.
        fs.writeFileSync(rootBin, "");
        fs.rmSync(exePath);
        fs.symlinkSync(rootBin, exePath);
        platformUid = attackerUid;
        assert.throws(() => getExePath({ fs: fakeFs, module, path, url }), /Refusing to load .* owned by a different user/);

        // Symlinked package directory resolving outside shared/node_modules is also rejected.
        const { pkgDir: externalPkgDir } = setupPlatformPackage(root, "attacker-home", process.platform);
        fs.rmSync(pkgDir, { recursive: true, force: true });
        fs.symlinkSync(externalPkgDir, pkgDir, "dir");
        attackerDirs = [sharedNodeModules, externalPkgDir];
        assert.throws(() => getExePath({ fs: fakeFs, module, path, url }), /Refusing to load .* owned by a different user/);
    });
});
