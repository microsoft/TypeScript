//// [tests/cases/compiler/rewriteRelativeImportExtensionsDynamicImportScript.ts] ////

//// [script.ts]
const dir = "./";
import(dir + "target.ts");
import("./target.ts");
import("./target.js");

//// [js-script.js]
function loadFromScript(path) {
    require("./target.ts");
    require(path + "target.ts");
    import("./target.ts");
    import(path + "target.ts");
}

//// [target.ts]
export {};


//// [target.js]
export {};
//// [script.js]
"use strict";
const dir = "./";
import(dir + "target.ts");
import("./target.js");
import("./target.js");
//// [js-script.js]
"use strict";
function loadFromScript(path) {
    require("./target.ts");
    require(path + "target.ts");
    import("./target.js");
    import(path + "target.ts");
}
