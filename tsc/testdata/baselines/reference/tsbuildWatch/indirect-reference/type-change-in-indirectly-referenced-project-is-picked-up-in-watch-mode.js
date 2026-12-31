currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/p0/a.ts] *new* 
export const x: number = 1;
//// [/home/src/workspaces/project/p0/tsconfig.json] *new* 
{
    "compilerOptions": {
        "composite": true,
        "types": [],
        "module": "nodenext",
        "declaration": true,
        "outDir": "dist"
    },

}
//// [/home/src/workspaces/project/p1/a.ts] *new* 
export { x } from "../p0/a.js";
//// [/home/src/workspaces/project/p1/tsconfig.json] *new* 
{
    "compilerOptions": {
        "composite": true,
        "types": [],
        "module": "nodenext",
        "declaration": true,
        "outDir": "dist"
    },
    "references": [{ "path": "../p0" }]
}
//// [/home/src/workspaces/project/p2/a.ts] *new* 
import { x } from "../p1/a.js";
export const n: number = x;
//// [/home/src/workspaces/project/p2/tsconfig.json] *new* 
{
    "compilerOptions": {
        "composite": true,
        "types": [],
        "module": "nodenext",
        "declaration": true,
        "outDir": "dist"
    },
    "references": [{ "path": "../p1" }]
}

tsc -b p2 -w --verbose
ExitStatus:: Success
Output::
[2J[3J[H[[90mHH:MM:SS AM[0m] Starting compilation in watch mode...

[[90mHH:MM:SS AM[0m] Projects in this build: 
    * p0/tsconfig.json
    * p1/tsconfig.json
    * p2/tsconfig.json

[[90mHH:MM:SS AM[0m] Project 'p0/tsconfig.json' is out of date because output file 'p0/dist/tsconfig.tsbuildinfo' does not exist

[[90mHH:MM:SS AM[0m] Building project 'p0/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Project 'p1/tsconfig.json' is out of date because output file 'p1/dist/tsconfig.tsbuildinfo' does not exist

[[90mHH:MM:SS AM[0m] Building project 'p1/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Project 'p2/tsconfig.json' is out of date because output file 'p2/dist/tsconfig.tsbuildinfo' does not exist

[[90mHH:MM:SS AM[0m] Building project 'p2/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Found 0 errors. Watching for file changes.

//// [/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts] *Lib*
/// <reference no-default-lib="true"/>
interface Boolean {}
interface Function {}
interface CallableFunction {}
interface NewableFunction {}
interface IArguments {}
interface Number { toExponential: any; }
interface Object {}
interface RegExp {}
interface String { charAt: any; }
interface Array<T> { length: number; [n: number]: T; }
interface ReadonlyArray<T> {}
interface SymbolConstructor {
    (desc?: string | number): symbol;
    for(name: string): symbol;
    readonly toStringTag: symbol;
}
declare var Symbol: SymbolConstructor;
interface Symbol {
    readonly [Symbol.toStringTag]: string;
}
declare const console: { log(msg: any): void; };
//// [/home/src/workspaces/project/p0/dist/a.d.ts] *new* 
export declare const x: number;

//// [/home/src/workspaces/project/p0/dist/a.js] *new* 
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.x = void 0;
exports.x = 1;

//// [/home/src/workspaces/project/p0/dist/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"3d43f2f66ba6f1103ac195bd9a62677b-export const x: number = 1;","signature":"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n","impliedNodeFormat":1}],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p0/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../a.ts",
      "version": "3d43f2f66ba6f1103ac195bd9a62677b-export const x: number = 1;",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "3d43f2f66ba6f1103ac195bd9a62677b-export const x: number = 1;",
        "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1167
}
//// [/home/src/workspaces/project/p1/dist/a.d.ts] *new* 
export { x } from "../p0/a.js";

//// [/home/src/workspaces/project/p1/dist/a.js] *new* 
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.x = void 0;
var a_js_1 = require("../p0/a.js");
Object.defineProperty(exports, "x", { enumerable: true, get: function () { return a_js_1.x; } });

//// [/home/src/workspaces/project/p1/dist/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[3],"fileNames":["lib.es2026.full.d.ts","../../p0/dist/a.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",{"version":"e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";","signature":"96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n","impliedNodeFormat":1}],"fileIdsList":[[2]],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"referencedMap":[[3,1]],"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p1/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 3
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../p0/dist/a.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../../p0/dist/a.d.ts",
      "version": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../a.ts",
      "version": "e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";",
      "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";",
        "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../p0/dist/a.d.ts"
    ]
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "referencedMap": {
    "../a.ts": [
      "../../p0/dist/a.d.ts"
    ]
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1311
}
//// [/home/src/workspaces/project/p2/dist/a.d.ts] *new* 
export declare const n: number;

//// [/home/src/workspaces/project/p2/dist/a.js] *new* 
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.n = void 0;
const a_js_1 = require("../p1/a.js");
exports.n = a_js_1.x;

//// [/home/src/workspaces/project/p2/dist/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[4],"fileNames":["lib.es2026.full.d.ts","../../p0/dist/a.d.ts","../../p1/dist/a.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n","96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",{"version":"2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;","signature":"3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n","impliedNodeFormat":1}],"fileIdsList":[[2],[3]],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"referencedMap":[[3,1],[4,2]],"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p2/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 4
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../p0/dist/a.d.ts",
    "../../p1/dist/a.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../../p0/dist/a.d.ts",
      "version": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../../p1/dist/a.d.ts",
      "version": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../a.ts",
      "version": "2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;",
      "signature": "3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;",
        "signature": "3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../p0/dist/a.d.ts"
    ],
    [
      "../../p1/dist/a.d.ts"
    ]
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "referencedMap": {
    "../../p1/dist/a.d.ts": [
      "../../p0/dist/a.d.ts"
    ],
    "../a.ts": [
      "../../p1/dist/a.d.ts"
    ]
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1442
}

Watch Registrations::
Directory watches::
  /home/src/tslibs/TS/Lib
  /home/src/workspaces/project
  /home/src/workspaces/project/p0 (recursive)
  /home/src/workspaces/project/p1 (recursive)
  /home/src/workspaces/project/p2 (recursive)
p0/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/p0/a.ts
Signatures::
(stored at emit) /home/src/workspaces/project/p0/a.ts

p1/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/p0/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p1/a.ts
Signatures::
(stored at emit) /home/src/workspaces/project/p1/a.ts

p2/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/p0/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p1/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p2/a.ts
Signatures::
(stored at emit) /home/src/workspaces/project/p2/a.ts


Edit [0]:: no change


Output::

Watch Registrations::
Directory watches::
  /home/src/tslibs/TS/Lib
  /home/src/workspaces/project
  /home/src/workspaces/project/p0 (recursive)
  /home/src/workspaces/project/p1 (recursive)
  /home/src/workspaces/project/p2 (recursive)


Edit [1]:: change x in p0 from number to string
//// [/home/src/workspaces/project/p0/a.ts] *modified* 
export const x: string = "";


Output::
[2J[3J[H[[90mHH:MM:SS AM[0m] File change detected. Starting incremental compilation...

[[90mHH:MM:SS AM[0m] Projects in this build: 
    * p0/tsconfig.json
    * p1/tsconfig.json
    * p2/tsconfig.json

[[90mHH:MM:SS AM[0m] Project 'p0/tsconfig.json' is out of date because output 'p0/dist/tsconfig.tsbuildinfo' is older than input 'p0/a.ts'

[[90mHH:MM:SS AM[0m] Building project 'p0/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Project 'p1/tsconfig.json' is out of date because output 'p1/dist/a.js' is older than input 'p0/tsconfig.json'

[[90mHH:MM:SS AM[0m] Building project 'p1/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Project 'p2/tsconfig.json' is out of date because output 'p2/dist/a.js' is older than input 'p1/tsconfig.json'

[[90mHH:MM:SS AM[0m] Building project 'p2/tsconfig.json'...

[96mp2/a.ts[0m:[93m2[0m:[93m14[0m - [91merror[0m[90m TS2322: [0mType 'string' is not assignable to type 'number'.

[7m2[0m export const n: number = x;
[7m [0m [91m             ~[0m

[[90mHH:MM:SS AM[0m] Found 1 error. Watching for file changes.

//// [/home/src/workspaces/project/p0/dist/a.d.ts] *modified* 
export declare const x: string;

//// [/home/src/workspaces/project/p0/dist/a.js] *modified* 
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.x = void 0;
exports.x = "";

//// [/home/src/workspaces/project/p0/dist/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"83a7e07e7059a4b2f23d2366d3fb47eb-export const x: string = \"\";","signature":"49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n","impliedNodeFormat":1}],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p0/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../a.ts",
      "version": "83a7e07e7059a4b2f23d2366d3fb47eb-export const x: string = \"\";",
      "signature": "49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "83a7e07e7059a4b2f23d2366d3fb47eb-export const x: string = \"\";",
        "signature": "49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1170
}
//// [/home/src/workspaces/project/p1/dist/a.js] *rewrite with same content*
//// [/home/src/workspaces/project/p1/dist/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[3],"fileNames":["lib.es2026.full.d.ts","../../p0/dist/a.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",{"version":"e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";","signature":"96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n","impliedNodeFormat":1}],"fileIdsList":[[2]],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"referencedMap":[[3,1]],"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p1/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 3
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../p0/dist/a.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../../p0/dist/a.d.ts",
      "version": "49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",
      "signature": "49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../a.ts",
      "version": "e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";",
      "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";",
        "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../p0/dist/a.d.ts"
    ]
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "referencedMap": {
    "../a.ts": [
      "../../p0/dist/a.d.ts"
    ]
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1311
}
//// [/home/src/workspaces/project/p2/dist/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[4],"fileNames":["lib.es2026.full.d.ts","../../p0/dist/a.d.ts","../../p1/dist/a.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n","96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",{"version":"2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;","signature":"3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n","impliedNodeFormat":1}],"fileIdsList":[[2],[3]],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"referencedMap":[[3,1],[4,2]],"semanticDiagnosticsPerFile":[[4,[{"pos":45,"end":46,"code":2322,"category":1,"messageKey":"Type_0_is_not_assignable_to_type_1_2322","messageArgs":["string","number"]}]]],"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p2/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 4
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../p0/dist/a.d.ts",
    "../../p1/dist/a.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../../p0/dist/a.d.ts",
      "version": "49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",
      "signature": "49a05637a9ff68acc6b8999180640cf3-export declare const x: string;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../../p1/dist/a.d.ts",
      "version": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../a.ts",
      "version": "2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;",
      "signature": "3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;",
        "signature": "3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../p0/dist/a.d.ts"
    ],
    [
      "../../p1/dist/a.d.ts"
    ]
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "referencedMap": {
    "../../p1/dist/a.d.ts": [
      "../../p0/dist/a.d.ts"
    ],
    "../a.ts": [
      "../../p1/dist/a.d.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "../a.ts",
      [
        {
          "pos": 45,
          "end": 46,
          "code": 2322,
          "category": 1,
          "messageKey": "Type_0_is_not_assignable_to_type_1_2322",
          "messageArgs": [
            "string",
            "number"
          ]
        }
      ]
    ]
  ],
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1613
}

Watch Registrations::
Directory watches::
  /home/src/tslibs/TS/Lib
  /home/src/workspaces/project
  /home/src/workspaces/project/p0 (recursive)
  /home/src/workspaces/project/p1 (recursive)
  /home/src/workspaces/project/p2 (recursive)
p0/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/p0/a.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/p0/a.ts

p1/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/p0/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p1/a.ts
Signatures::
(used version)   /home/src/workspaces/project/p0/dist/a.d.ts
(computed .d.ts) /home/src/workspaces/project/p1/a.ts

p2/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/p0/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p1/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p2/a.ts
Signatures::
(used version)   /home/src/workspaces/project/p0/dist/a.d.ts
(used version)   /home/src/workspaces/project/p1/dist/a.d.ts
(stored at emit) /home/src/workspaces/project/p2/a.ts


Edit [2]:: change x in p0 back to number
//// [/home/src/workspaces/project/p0/a.ts] *modified* 
export const x: number = 1;


Output::
[2J[3J[H[[90mHH:MM:SS AM[0m] File change detected. Starting incremental compilation...

[[90mHH:MM:SS AM[0m] Projects in this build: 
    * p0/tsconfig.json
    * p1/tsconfig.json
    * p2/tsconfig.json

[[90mHH:MM:SS AM[0m] Project 'p0/tsconfig.json' is out of date because output 'p0/dist/tsconfig.tsbuildinfo' is older than input 'p0/a.ts'

[[90mHH:MM:SS AM[0m] Building project 'p0/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Project 'p1/tsconfig.json' is out of date because output 'p1/dist/a.js' is older than input 'p0/tsconfig.json'

[[90mHH:MM:SS AM[0m] Building project 'p1/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Project 'p2/tsconfig.json' is out of date because it has errors.

[[90mHH:MM:SS AM[0m] Building project 'p2/tsconfig.json'...

[[90mHH:MM:SS AM[0m] Found 0 errors. Watching for file changes.

//// [/home/src/workspaces/project/p0/dist/a.d.ts] *modified* 
export declare const x: number;

//// [/home/src/workspaces/project/p0/dist/a.js] *modified* 
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.x = void 0;
exports.x = 1;

//// [/home/src/workspaces/project/p0/dist/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"3d43f2f66ba6f1103ac195bd9a62677b-export const x: number = 1;","signature":"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n","impliedNodeFormat":1}],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p0/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../a.ts",
      "version": "3d43f2f66ba6f1103ac195bd9a62677b-export const x: number = 1;",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "3d43f2f66ba6f1103ac195bd9a62677b-export const x: number = 1;",
        "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1167
}
//// [/home/src/workspaces/project/p1/dist/a.js] *rewrite with same content*
//// [/home/src/workspaces/project/p1/dist/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[3],"fileNames":["lib.es2026.full.d.ts","../../p0/dist/a.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",{"version":"e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";","signature":"96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n","impliedNodeFormat":1}],"fileIdsList":[[2]],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"referencedMap":[[3,1]],"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p1/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 3
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../p0/dist/a.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../../p0/dist/a.d.ts",
      "version": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../a.ts",
      "version": "e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";",
      "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "e82da26deee1039951d7611bdfb551cc-export { x } from \"../p0/a.js\";",
        "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../p0/dist/a.d.ts"
    ]
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "referencedMap": {
    "../a.ts": [
      "../../p0/dist/a.d.ts"
    ]
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1311
}
//// [/home/src/workspaces/project/p2/dist/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[4],"fileNames":["lib.es2026.full.d.ts","../../p0/dist/a.d.ts","../../p1/dist/a.d.ts","../a.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n","96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",{"version":"2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;","signature":"3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n","impliedNodeFormat":1}],"fileIdsList":[[2],[3]],"options":{"composite":true,"declaration":true,"module":199,"outDir":"./","types":[]},"referencedMap":[[3,1],[4,2]],"latestChangedDtsFile":"./a.d.ts"}
//// [/home/src/workspaces/project/p2/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../a.ts"
      ],
      "original": 4
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../p0/dist/a.d.ts",
    "../../p1/dist/a.d.ts",
    "../a.ts"
  ],
  "fileInfos": [
    {
      "fileName": "lib.es2026.full.d.ts",
      "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "signature": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
      "affectsGlobalScope": true,
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };",
        "affectsGlobalScope": true,
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "../../p0/dist/a.d.ts",
      "version": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../../p1/dist/a.d.ts",
      "version": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "signature": "96168aa300f42be7b843a14bee01b709-export { x } from \"../p0/a.js\";\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../a.ts",
      "version": "2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;",
      "signature": "3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "2a1290420d39cb86ff7ca26ddccdfaf0-import { x } from \"../p1/a.js\";\nexport const n: number = x;",
        "signature": "3d01ec51536810851f52ebd881c4789f-export declare const n: number;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../p0/dist/a.d.ts"
    ],
    [
      "../../p1/dist/a.d.ts"
    ]
  ],
  "options": {
    "composite": true,
    "declaration": true,
    "module": 199,
    "outDir": "./",
    "types": []
  },
  "referencedMap": {
    "../../p1/dist/a.d.ts": [
      "../../p0/dist/a.d.ts"
    ],
    "../a.ts": [
      "../../p1/dist/a.d.ts"
    ]
  },
  "latestChangedDtsFile": "./a.d.ts",
  "size": 1442
}

Watch Registrations::
Directory watches::
  /home/src/tslibs/TS/Lib
  /home/src/workspaces/project
  /home/src/workspaces/project/p0 (recursive)
  /home/src/workspaces/project/p1 (recursive)
  /home/src/workspaces/project/p2 (recursive)
p0/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/p0/a.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/p0/a.ts

p1/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/p0/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p1/a.ts
Signatures::
(used version)   /home/src/workspaces/project/p0/dist/a.d.ts
(computed .d.ts) /home/src/workspaces/project/p1/a.ts

p2/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/p0/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p1/dist/a.d.ts
*refresh*    /home/src/workspaces/project/p2/a.ts
Signatures::
(used version)   /home/src/workspaces/project/p0/dist/a.d.ts
(used version)   /home/src/workspaces/project/p1/dist/a.d.ts
(stored at emit) /home/src/workspaces/project/p2/a.ts
