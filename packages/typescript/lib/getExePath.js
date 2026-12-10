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

    function findPlatformLookupPath(fromDir, name) {
        for (let dir = fromDir, prev; dir !== prev; prev = dir, dir = path.dirname(dir)) {
            if (path.basename(dir).toLowerCase() === "node_modules") continue;
            const candidate = path.join(dir, "node_modules", name, "package.json");
            if (fs.existsSync(candidate)) {
                return candidate;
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
            if (typeof import.meta.resolve === "undefined") {
                // v16.20.1
                const require = module.createRequire(import.meta.url);
                packageJsonPath = require.resolve(platformPackageName + "/package.json");
            }
            else {
                // v20.6.0, v18.19.0
                const packageJson = import.meta.resolve(platformPackageName + "/package.json");
                packageJsonPath = url.fileURLToPath(packageJson);
            }
        }
        catch (e) {
            throw new Error("Unable to resolve " + platformPackageName + ". Either your platform is unsupported, or you are missing the package on disk.");
        }

        if (process.platform === "win32") {
            // Authenticated Users can create top-level directories like C:\node_modules by default on Windows.
            // Reject a platform package resolved from a drive-root or share-root node_modules (including via a
            // junction) unless TypeScript is also inside it.
            const normalizeWinPath = p => p.replace(/^\\\\\?\\UNC\\/i, "\\\\").replace(/^\\\\\?\\/, "");
            const normalizedTsPath = normalizeWinPath(tsPackageJsonPath);
            const lookupPath = findPlatformLookupPath(path.dirname(tsPackageJsonPath), platformPackageName);
            for (const candidate of lookupPath ? [lookupPath, packageJsonPath] : [packageJsonPath]) {
                const normalizedCandidate = normalizeWinPath(candidate);
                const rootNodeModules = path.join(path.parse(normalizedCandidate).root, "node_modules");
                const resolvedRel = path.relative(rootNodeModules, normalizedCandidate);
                const tsRel = path.relative(rootNodeModules, normalizedTsPath);
                if (
                    !resolvedRel.startsWith("..") && !path.isAbsolute(resolvedRel) &&
                    (tsRel.startsWith("..") || path.isAbsolute(tsRel))
                ) {
                    throw new Error("Refusing to load " + platformPackageName + " from drive root: " + candidate);
                }
            }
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
                const stat = fs.lstatSync(cur, { throwIfNoEntry: false });
                if (stat && !isTrustedUid(stat.uid)) {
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
            checkOwnedBelowCommonAncestor(exe, tsDir);
        }
        const lookupPath = findPlatformLookupPath(tsDir, platformPackageName);
        if (lookupPath) {
            checkOwnedBelowCommonAncestor(path.join(path.dirname(lookupPath), "lib", "tsc"), tsDir);
        }
        exe = realExe;
    }

    return exe;
}
