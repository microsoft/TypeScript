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
                readFileSync: ((p: fs.PathLike, ...args: unknown[]) => (fs.readFileSync as (...a: unknown[]) => unknown)(toReal(p), ...args)) as typeof fs.readFileSync,
                existsSync: (p: fs.PathLike) => fs.existsSync(toReal(p)),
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
    });
});
