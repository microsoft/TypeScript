currentDirectory::/home/src/workspaces/solution
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/solution/app/app.ts] *new* 
import { lib } from "../lib/lib";
export const app = lib;
//// [/home/src/workspaces/solution/app/tsconfig.json] *new* 
{
    "compilerOptions": { "composite": true },
    "files": ["app.ts"],
    "references": [{ "path": "../lib" }]
}
//// [/home/src/workspaces/solution/lib/lib.ts] *new* 
export const lib = { a: 1 };
//// [/home/src/workspaces/solution/lib/tsconfig.json] *new* 
{
    "compilerOptions": { "composite": true },
    "files": ["lib.ts"]
}
//// [/home/src/workspaces/solution/tsconfig.json] *new* 
{
    "files": [],
    "references": [{ "path": "app" }]
}

tsc --build --generateTrace /home/src/workspaces/solution/trace --singleThreaded
ExitStatus:: Success
Output::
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
//// [/home/src/workspaces/solution/app/app.d.ts] *new* 
export declare const app: {
    a: number;
};

//// [/home/src/workspaces/solution/app/app.js] *new* 
import { lib } from "../lib/lib";
export const app = lib;

//// [/home/src/workspaces/solution/app/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[3],"fileNames":["lib.es2026.full.d.ts","../lib/lib.d.ts","./app.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"ac74ceb0c098848c2267b47ad2ae3cd5-export declare const lib: {\n    a: number;\n};\n",{"version":"8c9bad67201af56b5fae5891c0aca298-import { lib } from \"../lib/lib\";\nexport const app = lib;","signature":"a54f68d128b95717f73e544652ab4ca2-export declare const app: {\n    a: number;\n};\n","impliedNodeFormat":1}],"fileIdsList":[[2]],"options":{"composite":true},"referencedMap":[[3,1]],"latestChangedDtsFile":"./app.d.ts"}
//// [/home/src/workspaces/solution/app/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./app.ts"
      ],
      "original": 3
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../lib/lib.d.ts",
    "./app.ts"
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
      "fileName": "../lib/lib.d.ts",
      "version": "ac74ceb0c098848c2267b47ad2ae3cd5-export declare const lib: {\n    a: number;\n};\n",
      "signature": "ac74ceb0c098848c2267b47ad2ae3cd5-export declare const lib: {\n    a: number;\n};\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./app.ts",
      "version": "8c9bad67201af56b5fae5891c0aca298-import { lib } from \"../lib/lib\";\nexport const app = lib;",
      "signature": "a54f68d128b95717f73e544652ab4ca2-export declare const app: {\n    a: number;\n};\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "8c9bad67201af56b5fae5891c0aca298-import { lib } from \"../lib/lib\";\nexport const app = lib;",
        "signature": "a54f68d128b95717f73e544652ab4ca2-export declare const app: {\n    a: number;\n};\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../lib/lib.d.ts"
    ]
  ],
  "options": {
    "composite": true
  },
  "referencedMap": {
    "./app.ts": [
      "../lib/lib.d.ts"
    ]
  },
  "latestChangedDtsFile": "./app.d.ts",
  "size": 1309
}
//// [/home/src/workspaces/solution/lib/lib.d.ts] *new* 
export declare const lib: {
    a: number;
};

//// [/home/src/workspaces/solution/lib/lib.js] *new* 
export const lib = { a: 1 };

//// [/home/src/workspaces/solution/lib/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","./lib.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"7663d2cd90a4670a02044f4d2cc3e2ac-export const lib = { a: 1 };","signature":"ac74ceb0c098848c2267b47ad2ae3cd5-export declare const lib: {\n    a: number;\n};\n","impliedNodeFormat":1}],"options":{"composite":true},"latestChangedDtsFile":"./lib.d.ts"}
//// [/home/src/workspaces/solution/lib/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./lib.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./lib.ts"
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
      "fileName": "./lib.ts",
      "version": "7663d2cd90a4670a02044f4d2cc3e2ac-export const lib = { a: 1 };",
      "signature": "ac74ceb0c098848c2267b47ad2ae3cd5-export declare const lib: {\n    a: number;\n};\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "7663d2cd90a4670a02044f4d2cc3e2ac-export const lib = { a: 1 };",
        "signature": "ac74ceb0c098848c2267b47ad2ae3cd5-export declare const lib: {\n    a: number;\n};\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "composite": true
  },
  "latestChangedDtsFile": "./lib.d.ts",
  "size": 1130
}
//// [/home/src/workspaces/solution/trace/legend.json] *new* 
[
  {
    "configFilePath": "/home/src/workspaces/solution/lib/tsconfig.json",
    "tracePath": "/home/src/workspaces/solution/trace/trace.1-1.json",
    "typesPath": "/home/src/workspaces/solution/trace/types.1-1_0.json",
    "checkerId": 0
  },
  {
    "configFilePath": "/home/src/workspaces/solution/app/tsconfig.json",
    "tracePath": "/home/src/workspaces/solution/trace/trace.1-2.json",
    "typesPath": "/home/src/workspaces/solution/trace/types.1-2_0.json",
    "checkerId": 0
  }
]
//// [/home/src/workspaces/solution/trace/trace.1-1.json] *new* 
[
{"pid":1,"tid":1,"ph":"M","cat":"__metadata","ts":1,"name":"process_name","args":{"name":"tsc"}},
{"pid":1,"tid":1,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"Main"}},
{"pid":1,"tid":1,"ph":"M","cat":"disabled-by-default-devtools.timeline","ts":1,"name":"TracingStartedInBrowser"},
{"pid":1,"tid":1,"ph":"B","cat":"program","ts":2,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/solution/lib/tsconfig.json"}},
{"pid":1,"tid":181085097,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"B","cat":"parse","ts":3,"name":"createSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"E","cat":"parse","ts":4,"name":"createSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":709171580,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":709171580,"ph":"B","cat":"parse","ts":5,"name":"createSourceFile","args":{"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":709171580,"ph":"E","cat":"parse","ts":6,"name":"createSourceFile","args":{"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"program","ts":7,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/solution/lib/tsconfig.json"}},
{"pid":1,"tid":181085097,"ph":"B","cat":"bind","ts":8,"name":"bindSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"E","cat":"bind","ts":9,"name":"bindSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":1,"ph":"B","cat":"bind","ts":10,"name":"bindSourceFiles"},
{"pid":1,"tid":1,"ph":"E","cat":"bind","ts":11,"name":"bindSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"check","ts":12,"name":"checkSourceFiles"},
{"pid":1,"tid":2,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"checker:0"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":13,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":14,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":15,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":16,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"check","ts":17,"name":"checkSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"emit","ts":18,"name":"emit"},
{"pid":1,"tid":709171580,"ph":"B","cat":"emit","ts":19,"name":"emit","args":{"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":512920334,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/lib/lib.js"}},
{"pid":1,"tid":512920334,"ph":"B","cat":"emit","ts":20,"name":"emitJsFileOrBundle","args":{"jsFilePath":"/home/src/workspaces/solution/lib/lib.js"}},
{"pid":1,"tid":512920334,"ph":"E","cat":"emit","ts":21,"name":"emitJsFileOrBundle","args":{"jsFilePath":"/home/src/workspaces/solution/lib/lib.js"}},
{"pid":1,"tid":93237832,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":93237832,"ph":"B","cat":"emit","ts":22,"name":"emitDeclarationFileOrBundle","args":{"declarationFilePath":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":93237832,"ph":"E","cat":"emit","ts":23,"name":"emitDeclarationFileOrBundle","args":{"declarationFilePath":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":709171580,"ph":"E","cat":"emit","ts":24,"name":"emit","args":{"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":709171580,"ph":"B","cat":"emit","ts":25,"name":"emitPrint","args":{"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":709171580,"ph":"E","cat":"emit","ts":26,"name":"emitPrint","args":{"path":"/home/src/workspaces/solution/lib/lib.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"emit","ts":27,"name":"emit"},
{"pid":1,"tid":1,"ph":"B","cat":"emit","ts":28,"name":"emitBuildInfo"},
{"pid":1,"tid":1,"ph":"E","cat":"emit","ts":29,"name":"emitBuildInfo"}
]

//// [/home/src/workspaces/solution/trace/trace.1-2.json] *new* 
[
{"pid":1,"tid":1,"ph":"M","cat":"__metadata","ts":1,"name":"process_name","args":{"name":"tsc"}},
{"pid":1,"tid":1,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"Main"}},
{"pid":1,"tid":1,"ph":"M","cat":"disabled-by-default-devtools.timeline","ts":1,"name":"TracingStartedInBrowser"},
{"pid":1,"tid":1,"ph":"B","cat":"program","ts":2,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/solution/app/tsconfig.json"}},
{"pid":1,"tid":181085097,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"B","cat":"parse","ts":3,"name":"createSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"E","cat":"parse","ts":4,"name":"createSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":467345547,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":467345547,"ph":"B","cat":"parse","ts":5,"name":"createSourceFile","args":{"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":467345547,"ph":"E","cat":"parse","ts":6,"name":"createSourceFile","args":{"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":93237832,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":93237832,"ph":"B","cat":"parse","ts":7,"name":"createSourceFile","args":{"path":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":93237832,"ph":"E","cat":"parse","ts":8,"name":"createSourceFile","args":{"path":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"program","ts":9,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/solution/app/tsconfig.json"}},
{"pid":1,"tid":93237832,"ph":"B","cat":"bind","ts":10,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":93237832,"ph":"E","cat":"bind","ts":11,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":1,"ph":"B","cat":"bind","ts":12,"name":"bindSourceFiles"},
{"pid":1,"tid":1,"ph":"E","cat":"bind","ts":13,"name":"bindSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"check","ts":14,"name":"checkSourceFiles"},
{"pid":1,"tid":2,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"checker:0"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":15,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":16,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":17,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":18,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/solution/lib/lib.d.ts"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":19,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":20,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"check","ts":21,"name":"checkSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"emit","ts":22,"name":"emit"},
{"pid":1,"tid":467345547,"ph":"B","cat":"emit","ts":23,"name":"emit","args":{"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":588909121,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/app/app.js"}},
{"pid":1,"tid":588909121,"ph":"B","cat":"emit","ts":24,"name":"emitJsFileOrBundle","args":{"jsFilePath":"/home/src/workspaces/solution/app/app.js"}},
{"pid":1,"tid":588909121,"ph":"E","cat":"emit","ts":25,"name":"emitJsFileOrBundle","args":{"jsFilePath":"/home/src/workspaces/solution/app/app.js"}},
{"pid":1,"tid":329629978,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/solution/app/app.d.ts"}},
{"pid":1,"tid":329629978,"ph":"B","cat":"emit","ts":26,"name":"emitDeclarationFileOrBundle","args":{"declarationFilePath":"/home/src/workspaces/solution/app/app.d.ts"}},
{"pid":1,"tid":329629978,"ph":"E","cat":"emit","ts":27,"name":"emitDeclarationFileOrBundle","args":{"declarationFilePath":"/home/src/workspaces/solution/app/app.d.ts"}},
{"pid":1,"tid":467345547,"ph":"E","cat":"emit","ts":28,"name":"emit","args":{"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":467345547,"ph":"B","cat":"emit","ts":29,"name":"emitPrint","args":{"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":467345547,"ph":"E","cat":"emit","ts":30,"name":"emitPrint","args":{"path":"/home/src/workspaces/solution/app/app.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"emit","ts":31,"name":"emit"},
{"pid":1,"tid":1,"ph":"B","cat":"emit","ts":32,"name":"emitBuildInfo"},
{"pid":1,"tid":1,"ph":"E","cat":"emit","ts":33,"name":"emitBuildInfo"}
]

//// [/home/src/workspaces/solution/trace/types.1-1_0.json] *new* 
[{"id":1,"intrinsicName":"any","recursionId":0,"flags":["Any"]},
{"id":2,"intrinsicName":"any","recursionId":1,"flags":["Any"]},
{"id":3,"intrinsicName":"any","recursionId":2,"flags":["Any"]},
{"id":4,"intrinsicName":"any","recursionId":3,"flags":["Any"]},
{"id":5,"intrinsicName":"error","recursionId":4,"flags":["Any"]},
{"id":6,"intrinsicName":"unresolved","recursionId":5,"flags":["Any"]},
{"id":7,"intrinsicName":"any","recursionId":6,"flags":["Any"]},
{"id":8,"intrinsicName":"intrinsic","recursionId":7,"flags":["Any"]},
{"id":9,"intrinsicName":"unknown","recursionId":8,"flags":["Unknown"]},
{"id":10,"intrinsicName":"undefined","recursionId":9,"flags":["Undefined"]},
{"id":11,"intrinsicName":"undefined","recursionId":10,"flags":["Undefined"]},
{"id":12,"intrinsicName":"undefined","recursionId":11,"flags":["Undefined"]},
{"id":13,"intrinsicName":"null","recursionId":12,"flags":["Null"]},
{"id":14,"intrinsicName":"string","recursionId":13,"flags":["String"]},
{"id":15,"intrinsicName":"number","recursionId":14,"flags":["Number"]},
{"id":16,"intrinsicName":"bigint","recursionId":15,"flags":["BigInt"]},
{"id":17,"recursionId":16,"flags":["BooleanLiteral"],"display":"false"},
{"id":18,"recursionId":17,"flags":["BooleanLiteral"],"display":"false"},
{"id":19,"recursionId":18,"flags":["BooleanLiteral"],"display":"true"},
{"id":20,"recursionId":19,"flags":["BooleanLiteral"],"display":"true"},
{"id":21,"recursionId":20,"unionTypes":[17,19],"flags":["Boolean","Union"]},
{"id":22,"intrinsicName":"symbol","recursionId":21,"flags":["ESSymbol"]},
{"id":23,"intrinsicName":"void","recursionId":22,"flags":["Void"]},
{"id":24,"intrinsicName":"never","recursionId":23,"flags":["Never"]},
{"id":25,"intrinsicName":"never","recursionId":24,"flags":["Never"]},
{"id":26,"intrinsicName":"never","recursionId":25,"flags":["Never"]},
{"id":27,"intrinsicName":"never","recursionId":26,"flags":["Never"]},
{"id":28,"intrinsicName":"object","recursionId":27,"flags":["NonPrimitive"]},
{"id":29,"recursionId":28,"unionTypes":[14,15],"flags":["Union"]},
{"id":30,"recursionId":29,"unionTypes":[14,15,22],"flags":["Union"]},
{"id":31,"recursionId":30,"unionTypes":[15,16],"flags":["Union"]},
{"id":32,"recursionId":31,"flags":["TemplateLiteral"]},
{"id":33,"recursionId":32,"unionTypes":[10,13,14,15,16,17,19],"flags":["Union"]},
{"id":34,"intrinsicName":"never","recursionId":33,"flags":["Never"]},
{"id":35,"recursionId":34,"flags":["Object"],"display":"{}"},
{"id":36,"recursionId":35,"flags":["Object"],"display":"{}"},
{"id":37,"recursionId":36,"flags":["Object"],"display":"{}"},
{"id":38,"symbolName":"__type","recursionId":37,"flags":["Object"],"display":"{}"},
{"id":39,"recursionId":38,"flags":["Object"],"display":"{}"},
{"id":40,"recursionId":39,"unionTypes":[10,13,39],"flags":["Union"]},
{"id":41,"recursionId":40,"flags":["Object"],"display":"{}"},
{"id":42,"recursionId":41,"flags":["Object"],"display":"{}"},
{"id":43,"recursionId":42,"flags":["Object"],"display":"{}"},
{"id":44,"recursionId":43,"flags":["Object"],"display":"{}"},
{"id":45,"recursionId":44,"flags":["Object"],"display":"{}"},
{"id":46,"recursionId":45,"flags":["TypeParameter"]},
{"id":47,"recursionId":46,"flags":["TypeParameter"]},
{"id":48,"recursionId":47,"flags":["StringLiteral"],"display":"\"\""},
{"id":49,"recursionId":48,"flags":["NumberLiteral"],"display":"0"},
{"id":50,"recursionId":49,"flags":["BigIntLiteral"],"display":"0n"},
{"id":51,"recursionId":50,"flags":["StringLiteral"],"display":"\"bigint\""},
{"id":52,"recursionId":51,"flags":["StringLiteral"],"display":"\"boolean\""},
{"id":53,"recursionId":52,"flags":["StringLiteral"],"display":"\"function\""},
{"id":54,"recursionId":53,"flags":["StringLiteral"],"display":"\"number\""},
{"id":55,"recursionId":54,"flags":["StringLiteral"],"display":"\"object\""},
{"id":56,"recursionId":55,"flags":["StringLiteral"],"display":"\"string\""},
{"id":57,"recursionId":56,"flags":["StringLiteral"],"display":"\"symbol\""},
{"id":58,"recursionId":57,"flags":["StringLiteral"],"display":"\"undefined\""},
{"id":59,"recursionId":58,"unionTypes":[51,52,53,54,55,56,57,58],"flags":["Union"]},
{"id":60,"symbolName":"IArguments","recursionId":59,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":6,"character":1},"end":{"line":6,"character":24}},"flags":["Object"]},
{"id":61,"symbolName":"globalThis","recursionId":60,"flags":["Object"],"display":"typeof globalThis"},
{"id":62,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[63],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":63,"symbolName":"T","recursionId":62,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":17},"end":{"line":11,"character":18}},"flags":["TypeParameter"]},
{"id":64,"symbolName":"Array","recursionId":61,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["TypeParameter"]},
{"id":65,"symbolName":"Object","recursionId":63,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":8,"character":1},"end":{"line":8,"character":20}},"flags":["Object"]},
{"id":66,"symbolName":"Function","recursionId":64,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":3,"character":1},"end":{"line":3,"character":22}},"flags":["Object"]},
{"id":67,"symbolName":"CallableFunction","recursionId":65,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":4,"character":1},"end":{"line":4,"character":30}},"flags":["Object"]},
{"id":68,"symbolName":"NewableFunction","recursionId":66,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":5,"character":1},"end":{"line":5,"character":29}},"flags":["Object"]},
{"id":69,"symbolName":"String","recursionId":67,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":10,"character":1},"end":{"line":10,"character":34}},"flags":["Object"]},
{"id":70,"symbolName":"Number","recursionId":68,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":7,"character":1},"end":{"line":7,"character":41}},"flags":["Object"]},
{"id":71,"symbolName":"Boolean","recursionId":69,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":2,"character":1},"end":{"line":2,"character":21}},"flags":["Object"]},
{"id":72,"symbolName":"RegExp","recursionId":70,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":9,"character":1},"end":{"line":9,"character":20}},"flags":["Object"]},
{"id":73,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[1],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":74,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[2],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":75,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[76],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":76,"symbolName":"T","recursionId":72,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":25},"end":{"line":12,"character":26}},"flags":["TypeParameter"]},
{"id":77,"symbolName":"ReadonlyArray","recursionId":71,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["TypeParameter"]},
{"id":78,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[1],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":79,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[63,64],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":80,"recursionId":73,"flags":["StringLiteral"],"display":"\"length\""},
{"id":81,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[76,77],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":82,"symbolName":"SymbolConstructor","recursionId":74,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":13,"character":1},"end":{"line":17,"character":2}},"flags":["Object"]},
{"id":83,"recursionId":75,"unionTypes":[10,14,15],"flags":["Union"]},
{"id":84,"symbolName":"toStringTag","recursionId":76,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":16,"character":5},"end":{"line":16,"character":34}},"flags":["UniqueESSymbol"]},
{"id":85,"symbolName":"Symbol","recursionId":77,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":18,"character":13},"end":{"line":18,"character":38}},"flags":["Object"]},
{"id":86,"symbolName":"__type","recursionId":78,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":22,"character":24},"end":{"line":22,"character":48}},"flags":["Object"],"display":"{ log(msg: any): void; }"},
{"id":87,"recursionId":79,"flags":["NumberLiteral"],"display":"1"},
{"id":88,"recursionId":80,"flags":["NumberLiteral"],"display":"1"},
{"id":89,"symbolName":"__object","recursionId":81,"firstDeclaration":{"path":"/home/src/workspaces/solution/lib/lib.ts","start":{"line":1,"character":20},"end":{"line":1,"character":28}},"flags":["Object"],"display":"{ a: number; }"},
{"id":90,"symbolName":"__object","recursionId":82,"firstDeclaration":{"path":"/home/src/workspaces/solution/lib/lib.ts","start":{"line":1,"character":20},"end":{"line":1,"character":28}},"flags":["Object"],"display":"{ a: number; }"}]

//// [/home/src/workspaces/solution/trace/types.1-2_0.json] *new* 
[{"id":1,"intrinsicName":"any","recursionId":0,"flags":["Any"]},
{"id":2,"intrinsicName":"any","recursionId":1,"flags":["Any"]},
{"id":3,"intrinsicName":"any","recursionId":2,"flags":["Any"]},
{"id":4,"intrinsicName":"any","recursionId":3,"flags":["Any"]},
{"id":5,"intrinsicName":"error","recursionId":4,"flags":["Any"]},
{"id":6,"intrinsicName":"unresolved","recursionId":5,"flags":["Any"]},
{"id":7,"intrinsicName":"any","recursionId":6,"flags":["Any"]},
{"id":8,"intrinsicName":"intrinsic","recursionId":7,"flags":["Any"]},
{"id":9,"intrinsicName":"unknown","recursionId":8,"flags":["Unknown"]},
{"id":10,"intrinsicName":"undefined","recursionId":9,"flags":["Undefined"]},
{"id":11,"intrinsicName":"undefined","recursionId":10,"flags":["Undefined"]},
{"id":12,"intrinsicName":"undefined","recursionId":11,"flags":["Undefined"]},
{"id":13,"intrinsicName":"null","recursionId":12,"flags":["Null"]},
{"id":14,"intrinsicName":"string","recursionId":13,"flags":["String"]},
{"id":15,"intrinsicName":"number","recursionId":14,"flags":["Number"]},
{"id":16,"intrinsicName":"bigint","recursionId":15,"flags":["BigInt"]},
{"id":17,"recursionId":16,"flags":["BooleanLiteral"],"display":"false"},
{"id":18,"recursionId":17,"flags":["BooleanLiteral"],"display":"false"},
{"id":19,"recursionId":18,"flags":["BooleanLiteral"],"display":"true"},
{"id":20,"recursionId":19,"flags":["BooleanLiteral"],"display":"true"},
{"id":21,"recursionId":20,"unionTypes":[17,19],"flags":["Boolean","Union"]},
{"id":22,"intrinsicName":"symbol","recursionId":21,"flags":["ESSymbol"]},
{"id":23,"intrinsicName":"void","recursionId":22,"flags":["Void"]},
{"id":24,"intrinsicName":"never","recursionId":23,"flags":["Never"]},
{"id":25,"intrinsicName":"never","recursionId":24,"flags":["Never"]},
{"id":26,"intrinsicName":"never","recursionId":25,"flags":["Never"]},
{"id":27,"intrinsicName":"never","recursionId":26,"flags":["Never"]},
{"id":28,"intrinsicName":"object","recursionId":27,"flags":["NonPrimitive"]},
{"id":29,"recursionId":28,"unionTypes":[14,15],"flags":["Union"]},
{"id":30,"recursionId":29,"unionTypes":[14,15,22],"flags":["Union"]},
{"id":31,"recursionId":30,"unionTypes":[15,16],"flags":["Union"]},
{"id":32,"recursionId":31,"flags":["TemplateLiteral"]},
{"id":33,"recursionId":32,"unionTypes":[10,13,14,15,16,17,19],"flags":["Union"]},
{"id":34,"intrinsicName":"never","recursionId":33,"flags":["Never"]},
{"id":35,"recursionId":34,"flags":["Object"],"display":"{}"},
{"id":36,"recursionId":35,"flags":["Object"],"display":"{}"},
{"id":37,"recursionId":36,"flags":["Object"],"display":"{}"},
{"id":38,"symbolName":"__type","recursionId":37,"flags":["Object"],"display":"{}"},
{"id":39,"recursionId":38,"flags":["Object"],"display":"{}"},
{"id":40,"recursionId":39,"unionTypes":[10,13,39],"flags":["Union"]},
{"id":41,"recursionId":40,"flags":["Object"],"display":"{}"},
{"id":42,"recursionId":41,"flags":["Object"],"display":"{}"},
{"id":43,"recursionId":42,"flags":["Object"],"display":"{}"},
{"id":44,"recursionId":43,"flags":["Object"],"display":"{}"},
{"id":45,"recursionId":44,"flags":["Object"],"display":"{}"},
{"id":46,"recursionId":45,"flags":["TypeParameter"]},
{"id":47,"recursionId":46,"flags":["TypeParameter"]},
{"id":48,"recursionId":47,"flags":["StringLiteral"],"display":"\"\""},
{"id":49,"recursionId":48,"flags":["NumberLiteral"],"display":"0"},
{"id":50,"recursionId":49,"flags":["BigIntLiteral"],"display":"0n"},
{"id":51,"recursionId":50,"flags":["StringLiteral"],"display":"\"bigint\""},
{"id":52,"recursionId":51,"flags":["StringLiteral"],"display":"\"boolean\""},
{"id":53,"recursionId":52,"flags":["StringLiteral"],"display":"\"function\""},
{"id":54,"recursionId":53,"flags":["StringLiteral"],"display":"\"number\""},
{"id":55,"recursionId":54,"flags":["StringLiteral"],"display":"\"object\""},
{"id":56,"recursionId":55,"flags":["StringLiteral"],"display":"\"string\""},
{"id":57,"recursionId":56,"flags":["StringLiteral"],"display":"\"symbol\""},
{"id":58,"recursionId":57,"flags":["StringLiteral"],"display":"\"undefined\""},
{"id":59,"recursionId":58,"unionTypes":[51,52,53,54,55,56,57,58],"flags":["Union"]},
{"id":60,"symbolName":"IArguments","recursionId":59,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":6,"character":1},"end":{"line":6,"character":24}},"flags":["Object"]},
{"id":61,"symbolName":"globalThis","recursionId":60,"flags":["Object"],"display":"typeof globalThis"},
{"id":62,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[63],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":63,"symbolName":"T","recursionId":62,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":17},"end":{"line":11,"character":18}},"flags":["TypeParameter"]},
{"id":64,"symbolName":"Array","recursionId":61,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["TypeParameter"]},
{"id":65,"symbolName":"Object","recursionId":63,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":8,"character":1},"end":{"line":8,"character":20}},"flags":["Object"]},
{"id":66,"symbolName":"Function","recursionId":64,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":3,"character":1},"end":{"line":3,"character":22}},"flags":["Object"]},
{"id":67,"symbolName":"CallableFunction","recursionId":65,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":4,"character":1},"end":{"line":4,"character":30}},"flags":["Object"]},
{"id":68,"symbolName":"NewableFunction","recursionId":66,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":5,"character":1},"end":{"line":5,"character":29}},"flags":["Object"]},
{"id":69,"symbolName":"String","recursionId":67,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":10,"character":1},"end":{"line":10,"character":34}},"flags":["Object"]},
{"id":70,"symbolName":"Number","recursionId":68,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":7,"character":1},"end":{"line":7,"character":41}},"flags":["Object"]},
{"id":71,"symbolName":"Boolean","recursionId":69,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":2,"character":1},"end":{"line":2,"character":21}},"flags":["Object"]},
{"id":72,"symbolName":"RegExp","recursionId":70,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":9,"character":1},"end":{"line":9,"character":20}},"flags":["Object"]},
{"id":73,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[1],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":74,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[2],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":75,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[76],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":76,"symbolName":"T","recursionId":72,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":25},"end":{"line":12,"character":26}},"flags":["TypeParameter"]},
{"id":77,"symbolName":"ReadonlyArray","recursionId":71,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["TypeParameter"]},
{"id":78,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[1],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":79,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[63,64],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":80,"recursionId":73,"flags":["StringLiteral"],"display":"\"length\""},
{"id":81,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[76,77],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":82,"symbolName":"SymbolConstructor","recursionId":74,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":13,"character":1},"end":{"line":17,"character":2}},"flags":["Object"]},
{"id":83,"recursionId":75,"unionTypes":[10,14,15],"flags":["Union"]},
{"id":84,"symbolName":"toStringTag","recursionId":76,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":16,"character":5},"end":{"line":16,"character":34}},"flags":["UniqueESSymbol"]},
{"id":85,"symbolName":"Symbol","recursionId":77,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":18,"character":13},"end":{"line":18,"character":38}},"flags":["Object"]},
{"id":86,"symbolName":"__type","recursionId":78,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":22,"character":24},"end":{"line":22,"character":48}},"flags":["Object"],"display":"{ log(msg: any): void; }"},
{"id":87,"symbolName":"__type","recursionId":79,"firstDeclaration":{"path":"/home/src/workspaces/solution/lib/lib.d.ts","start":{"line":1,"character":27},"end":{"line":3,"character":2}},"flags":["Object"],"display":"{ a: number; }"}]


lib/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/solution/lib/lib.ts
Signatures::
(stored at emit) /home/src/workspaces/solution/lib/lib.ts

app/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/solution/lib/lib.d.ts
*refresh*    /home/src/workspaces/solution/app/app.ts
Signatures::
(stored at emit) /home/src/workspaces/solution/app/app.ts
