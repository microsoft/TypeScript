// @target: esnext
// @module: esnext,preserve
// @moduleDetection: legacy
// @rewriteRelativeImportExtensions: true
// @disableDynamicImportExtensionRewriting: true,false
// @noTypesAndSymbols: true
// @allowJs: true
// @outDir: dist

// @filename: script.ts
const dir = "./";
import(dir + "target.ts");
import("./target.ts");
import("./target.js");

// @filename: js-script.js
function loadFromScript(path) {
    require("./target.ts");
    require(path + "target.ts");
    import("./target.ts");
    import(path + "target.ts");
}

// @filename: target.ts
export {};
