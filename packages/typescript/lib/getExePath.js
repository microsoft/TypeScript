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
            // Reject a platform package resolved from a drive-root node_modules unless TypeScript is also inside it.
            const rootNodeModules = path.join(path.parse(packageJsonPath).root, "node_modules");
            const resolvedRel = path.relative(rootNodeModules, packageJsonPath);
            const tsRel = path.relative(rootNodeModules, tsPackageJsonPath);
            if (
                !resolvedRel.startsWith("..") && !path.isAbsolute(resolvedRel) &&
                (tsRel.startsWith("..") || path.isAbsolute(tsRel))
            ) {
                throw new Error("Refusing to load " + platformPackageName + " from drive root: " + packageJsonPath);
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

    const exeStat = fs.statSync(exe, { throwIfNoEntry: false });
    if (!exeStat) {
        throw new Error("Executable not found: " + exe);
    }
    if (platformPackageName && process.platform !== "win32") {
        // On POSIX, a project under a world-writable directory such as /tmp can resolve up to an attacker-planted
        // node_modules. Unprivileged users cannot chown files to another UID, so allow binaries owned by the
        // TypeScript package owner, the current effective UID, or root, and reject other owners under a
        // world-writable ancestor.
        const tsUid = fs.statSync(tsPackageJsonPath).uid;
        if (exeStat.uid !== tsUid && exeStat.uid !== 0 && exeStat.uid !== process.geteuid?.()) {
            for (let dir = path.dirname(exe), prev; dir !== prev; prev = dir, dir = path.dirname(dir)) {
                if (fs.statSync(dir).mode & 0o002) {
                    throw new Error("Refusing to load " + platformPackageName + " owned by a different user: " + exe);
                }
            }
        }
    }

    return exe;
}
