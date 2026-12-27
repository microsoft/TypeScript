// Node modules are passed in rather than imported so that this file can be
// loaded in any environment; callers choose how to obtain them.
/** @typedef {import("./getExePath.d.ts").NodeModules} NodeModules */

// NOTE: Keep VS Code extension's resolveTsdkPathToExe in sync with this function.
/** @param {NodeModules} modules */
export default function getExePath({ fs, module, path, url }) {
    const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
    const normalizedDirname = __dirname.replace(/\\/g, "/");

    const tsPackageJsonPath = path.join(__dirname, "..", "package.json");
    const pkg = JSON.parse(fs.readFileSync(tsPackageJsonPath, "utf8"));
    const pkgName = pkg.name;
    const [scope, baseName] = pkgName.startsWith("@") ? pkgName.split("/") : ["@typescript", pkgName];
    const binNames = pkg.bin && typeof pkg.bin === "object" ? Object.keys(pkg.bin) : [];
    if (binNames.length !== 1 || binNames[0] !== "tsc") {
        throw new Error(`Expected ${pkgName} to declare exactly one bin entry named tsc.`);
    }
    let exeDir;
    let platformPackageName;

    const expectedPackage = baseName + "-" + process.platform + "-" + process.arch;
    const normalizeWinPath = p => p.replace(/^\\\\\?\\UNC\\/i, "\\\\").replace(/^\\\\\?\\/, "");

    function resolvePlatformPackageJson(fromPackageJsonPath, name) {
        if (process.versions.pnp) {
            if (typeof import.meta.resolve === "undefined") {
                const require = module.createRequire(import.meta.url);
                return require.resolve(name + "/package.json");
            }
            return url.fileURLToPath(import.meta.resolve(name + "/package.json"));
        }

        const tsDir = path.dirname(fromPackageJsonPath);
        let realTsDir = tsDir;
        try {
            realTsDir = fs.realpathSync(tsDir);
        }
        catch {}
        const searchDirs = realTsDir !== tsDir ? [realTsDir, tsDir] : [tsDir];
        const isWin32 = process.platform === "win32";

        for (const startDir of searchDirs) {
            const normalizedStartDir = isWin32 ? normalizeWinPath(startDir) : startDir;
            for (let dir = startDir, prev; dir !== prev; prev = dir, dir = path.dirname(dir)) {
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
                const candidate = path.join(dir, "node_modules", name, "package.json");
                if (fs.existsSync(candidate)) {
                    return candidate;
                }
                if (isRoot) break;
            }
        }
    }

    if (normalizedDirname.endsWith("/packages/" + baseName + "/lib")) {
        // We're running directly from source in the repo.
        exeDir = path.resolve(__dirname, "..", "..", "..", "built", "local");
    }
    else if (normalizedDirname.endsWith("/built/npm/" + baseName + "/lib")) {
        // We're running from the built output.
        exeDir = path.resolve(__dirname, "..", "..", expectedPackage, "lib");
    }
    else {
        // We're actually running from an installed package.
        platformPackageName = scope + "/" + expectedPackage;
        let packageJsonPath;
        try {
            packageJsonPath = resolvePlatformPackageJson(tsPackageJsonPath, platformPackageName);
        }
        catch {}
        if (!packageJsonPath) {
            throw new Error("Unable to resolve " + platformPackageName + ". Either your platform is unsupported, or you are missing the package on disk.");
        }

        exeDir = path.join(path.dirname(packageJsonPath), "lib");
    }

    let exe = path.join(exeDir, "tsc");
    if (process.platform === "win32") {
        exe += ".exe";
        if (exe.length >= 248) {
            exe = "\\\\?\\" + exe;
        }
    }

    if (!fs.existsSync(exe)) {
        throw new Error("Executable not found: " + exe);
    }
    if (platformPackageName && process.platform !== "win32") {
        // On POSIX, verify that every path component strictly below the common ancestor with TypeScript's
        // package directory is owned by the TypeScript package owner, the current effective UID, or root.
        // Unprivileged users cannot chown files to another UID, so this rejects attacker-planted directories
        // and symlinks (including under /tmp or shared group-writable directories) without checking mode bits.
        const tsDir = path.dirname(tsPackageJsonPath);
        const tsUid = fs.statSync(tsPackageJsonPath).uid;
        const euid = process.geteuid?.();
        const isTrustedUid = uid => uid === 0 || uid === tsUid || uid === euid;
        const checkOwnedBelowCommonAncestor = (targetPath, basePath) => {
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
                    throw new Error("Refusing to load " + platformPackageName + " owned by a different user: " + cur);
                }
                const parent = path.dirname(cur);
                if (parent === cur) break;
            }
        };
        const realExe = fs.realpathSync(exe);
        const realTsDir = fs.realpathSync(tsDir);
        checkOwnedBelowCommonAncestor(realExe, realTsDir);
        if (exe !== realExe) {
            checkOwnedBelowCommonAncestor(exe, realTsDir);
        }
        exe = realExe;
    }

    return exe;
}
