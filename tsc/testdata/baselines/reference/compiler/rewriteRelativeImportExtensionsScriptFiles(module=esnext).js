//// [tests/cases/compiler/rewriteRelativeImportExtensionsScriptFiles.ts] ////

//// [script.ts]
let a = "";
import(a + "file.ts");
import("./file.ts");

//// [require-script.js]
let b = "";
require(b + "file.ts");
require("./file.ts");

//// [file.ts]
export {};


//// [file.js]
export {};
//// [script.js]
"use strict";
let a = "";
import(a + "file.ts");
import("./file.ts");
//// [require-script.js]
"use strict";
let b = "";
require(b + "file.ts");
require("./file.ts");
