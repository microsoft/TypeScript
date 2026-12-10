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

    test("rejects a platform package under a world-writable ancestor owned by another user on POSIX", { skip: process.platform === "win32" }, async t => {
        const root = createFixture(t);
        const tsFile = setupInstalledTypeScript(root, "shared/victim-proj/node_modules/typescript");
        const { pkgDir, exePath } = setupPlatformPackage(root, "shared/node_modules", process.platform);
        const sharedDir = path.join(root, "shared");
        const getExePath = (await import(url.pathToFileURL(tsFile).href)).default;

        const attackerUid = (process.geteuid?.() ?? 1000) + 1;
        const victimUid = attackerUid + 1;
        let platformUid = attackerUid;
        let worldWritable = true;
        let attackerDir = pkgDir;
        const fakeFs = {
            ...fs,
            statSync: ((p: fs.PathLike, options?: fs.StatSyncOptions) => {
                const stat = fs.statSync(p, options);
                if (!stat) return stat;
                const s = String(p);
                const uid = fs.realpathSync(s).startsWith(attackerDir) ? platformUid : victimUid;
                const mode = worldWritable && s === sharedDir ? (Number(stat.mode) | 0o1777) : (Number(stat.mode) & ~0o002);
                return Object.assign(Object.create(Object.getPrototypeOf(stat)), stat, { uid, mode });
            }) as typeof fs.statSync,
        };

        assert.throws(() => getExePath({ fs: fakeFs, module, path, url }), /Refusing to load .* owned by a different user/);

        worldWritable = false;
        assert.equal(getExePath({ fs: fakeFs, module, path, url }), exePath);

        worldWritable = true;
        platformUid = 0;
        assert.equal(getExePath({ fs: fakeFs, module, path, url }), exePath);

        // Also reject when the package under the world-writable ancestor is a symlink to a non-world-writable directory.
        const { pkgDir: externalPkgDir } = setupPlatformPackage(root, "attacker-home", process.platform);
        fs.rmSync(pkgDir, { recursive: true, force: true });
        fs.symlinkSync(externalPkgDir, pkgDir, "dir");
        attackerDir = externalPkgDir;
        platformUid = attackerUid;
        assert.throws(() => getExePath({ fs: fakeFs, module, path, url }), /Refusing to load .* owned by a different user/);
    });
});
