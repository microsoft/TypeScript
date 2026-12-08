// @target: esnext
// @module: esnext, preserve
// @rewriteRelativeImportExtensions: true
// @allowJs: true
// @outDir: out
// @noTypesAndSymbols: true

// @filename: script.ts
let a = "";
import(a + "file.ts");
import("./file.ts");

// @filename: require-script.js
let b = "";
require(b + "file.ts");
require("./file.ts");

// @filename: file.ts
export {};
