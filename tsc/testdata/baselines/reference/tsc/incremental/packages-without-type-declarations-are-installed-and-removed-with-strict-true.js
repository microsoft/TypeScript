currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/index.ts] *new* 
import { a } from "a";
import { b } from "b";
export const x = a() + b();
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{"compilerOptions": {"strict": true, "noEmit": true, "module": "esnext", "moduleResolution": "bundler", "incremental": true}}

tsc 
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.

[7m1[0m import { a } from "a";
[7m [0m [91m                  ~~~[0m

[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.

[7m2[0m import { b } from "b";
[7m [0m [91m                  ~~~[0m


Found 2 errors in the same file, starting at: index.ts[90m:1[0m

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
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","./index.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();"],"options":{"module":99,"moduleResolution":100,"strict":true},"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":21,"code":2307,"category":1,"messageKey":"Cannot_find_module_0_or_its_corresponding_type_declarations_2307","messageArgs":["a"]},{"pos":41,"end":44,"code":2307,"category":1,"messageKey":"Cannot_find_module_0_or_its_corresponding_type_declarations_2307","messageArgs":["b"]}]]],"affectedFilesPendingEmit":[2]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./index.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./index.ts"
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
      "fileName": "./index.ts",
      "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "signature": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "impliedNodeFormat": "CommonJS"
    }
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "semanticDiagnosticsPerFile": [
    [
      "./index.ts",
      [
        {
          "pos": 18,
          "end": 21,
          "code": 2307,
          "category": 1,
          "messageKey": "Cannot_find_module_0_or_its_corresponding_type_declarations_2307",
          "messageArgs": [
            "a"
          ]
        },
        {
          "pos": 41,
          "end": 44,
          "code": 2307,
          "category": 1,
          "messageKey": "Cannot_find_module_0_or_its_corresponding_type_declarations_2307",
          "messageArgs": [
            "b"
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./index.ts",
      "Js",
      2
    ]
  ],
  "size": 1406
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/index.ts
Signatures::


Edit [0]:: install packages without type declarations
//// [/home/src/workspaces/project/node_modules/a/index.js] *new* 
export function a() { return 1; }
//// [/home/src/workspaces/project/node_modules/a/package.json] *new* 
{ "name": "a", "version": "1.0.0", "main": "./index.js" }
//// [/home/src/workspaces/project/node_modules/b/index.js] *new* 
export function b() { return 1; }
//// [/home/src/workspaces/project/node_modules/b/package.json] *new* 
{ "name": "b", "version": "1.0.0", "main": "./index.js" }

tsc 
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.

[7m1[0m import { a } from "a";
[7m [0m [91m                  ~~~[0m

[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.

[7m2[0m import { b } from "b";
[7m [0m [91m                  ~~~[0m


Found 2 errors in the same file, starting at: index.ts[90m:1[0m

//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"packageJsons":["./node_modules/a/package.json","./node_modules/b/package.json"],"fileNames":["lib.es2026.full.d.ts","./index.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();"],"options":{"module":99,"moduleResolution":100,"strict":true},"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":21,"code":2307,"category":1,"messageKey":"Cannot_find_module_0_or_its_corresponding_type_declarations_2307","messageArgs":["a"]},{"pos":41,"end":44,"code":2307,"category":1,"messageKey":"Cannot_find_module_0_or_its_corresponding_type_declarations_2307","messageArgs":["b"]}]]],"affectedFilesPendingEmit":[2]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./index.ts"
      ],
      "original": 2
    }
  ],
  "packageJsons": [
    "./node_modules/a/package.json",
    "./node_modules/b/package.json"
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./index.ts"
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
      "fileName": "./index.ts",
      "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "signature": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "impliedNodeFormat": "CommonJS"
    }
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "semanticDiagnosticsPerFile": [
    [
      "./index.ts",
      [
        {
          "pos": 18,
          "end": 21,
          "code": 2307,
          "category": 1,
          "messageKey": "Cannot_find_module_0_or_its_corresponding_type_declarations_2307",
          "messageArgs": [
            "a"
          ]
        },
        {
          "pos": 41,
          "end": 44,
          "code": 2307,
          "category": 1,
          "messageKey": "Cannot_find_module_0_or_its_corresponding_type_declarations_2307",
          "messageArgs": [
            "b"
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./index.ts",
      "Js",
      2
    ]
  ],
  "size": 1487
}

tsconfig.json::
SemanticDiagnostics::
Signatures::


Diff:: !!! Unexpected diff, please review and either fix or write explanation as expectedDiff !!!
--- nonIncremental.output.txt
+++ incremental.output.txt
@@ -1,11 +1,9 @@
-[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'a'. '/home/src/workspaces/project/node_modules/a/index.js' implicitly has an 'any' type.
-  Try `npm i --save-dev @types/a` if it exists or add a new declaration (.d.ts) file containing `declare module 'a';`
+[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.

 [7m1[0m import { a } from "a";
 [7m [0m [91m                  ~~~[0m

-[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'b'. '/home/src/workspaces/project/node_modules/b/index.js' implicitly has an 'any' type.
-  Try `npm i --save-dev @types/b` if it exists or add a new declaration (.d.ts) file containing `declare module 'b';`
+[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.

 [7m2[0m import { b } from "b";
 [7m [0m [91m                  ~~~[0m

Edit [1]:: no change

tsc 
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.

[7m1[0m import { a } from "a";
[7m [0m [91m                  ~~~[0m

[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.

[7m2[0m import { b } from "b";
[7m [0m [91m                  ~~~[0m


Found 2 errors in the same file, starting at: index.ts[90m:1[0m


tsconfig.json::
SemanticDiagnostics::
Signatures::


Diff:: !!! Unexpected diff, please review and either fix or write explanation as expectedDiff !!!
--- nonIncremental.output.txt
+++ incremental.output.txt
@@ -1,11 +1,9 @@
-[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'a'. '/home/src/workspaces/project/node_modules/a/index.js' implicitly has an 'any' type.
-  Try `npm i --save-dev @types/a` if it exists or add a new declaration (.d.ts) file containing `declare module 'a';`
+[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.

 [7m1[0m import { a } from "a";
 [7m [0m [91m                  ~~~[0m

-[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'b'. '/home/src/workspaces/project/node_modules/b/index.js' implicitly has an 'any' type.
-  Try `npm i --save-dev @types/b` if it exists or add a new declaration (.d.ts) file containing `declare module 'b';`
+[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.

 [7m2[0m import { b } from "b";
 [7m [0m [91m                  ~~~[0m

Edit [2]:: remove packages
//// [/home/src/workspaces/project/node_modules/a/index.js] *deleted*
//// [/home/src/workspaces/project/node_modules/a/package.json] *deleted*
//// [/home/src/workspaces/project/node_modules/b/index.js] *deleted*
//// [/home/src/workspaces/project/node_modules/b/package.json] *deleted*

tsc 
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.

[7m1[0m import { a } from "a";
[7m [0m [91m                  ~~~[0m

[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.

[7m2[0m import { b } from "b";
[7m [0m [91m                  ~~~[0m


Found 2 errors in the same file, starting at: index.ts[90m:1[0m

//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","./index.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();"],"options":{"module":99,"moduleResolution":100,"strict":true},"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":21,"code":2307,"category":1,"messageKey":"Cannot_find_module_0_or_its_corresponding_type_declarations_2307","messageArgs":["a"]},{"pos":41,"end":44,"code":2307,"category":1,"messageKey":"Cannot_find_module_0_or_its_corresponding_type_declarations_2307","messageArgs":["b"]}]]],"affectedFilesPendingEmit":[2]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./index.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./index.ts"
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
      "fileName": "./index.ts",
      "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "signature": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "impliedNodeFormat": "CommonJS"
    }
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "semanticDiagnosticsPerFile": [
    [
      "./index.ts",
      [
        {
          "pos": 18,
          "end": 21,
          "code": 2307,
          "category": 1,
          "messageKey": "Cannot_find_module_0_or_its_corresponding_type_declarations_2307",
          "messageArgs": [
            "a"
          ]
        },
        {
          "pos": 41,
          "end": 44,
          "code": 2307,
          "category": 1,
          "messageKey": "Cannot_find_module_0_or_its_corresponding_type_declarations_2307",
          "messageArgs": [
            "b"
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./index.ts",
      "Js",
      2
    ]
  ],
  "size": 1406
}

tsconfig.json::
SemanticDiagnostics::
Signatures::


Edit [3]:: install packages with type declarations
//// [/home/src/workspaces/project/node_modules/a/index.d.ts] *new* 
export declare function a(): number;
//// [/home/src/workspaces/project/node_modules/a/index.js] *new* 
export function a() { return 1; }
//// [/home/src/workspaces/project/node_modules/a/package.json] *new* 
{ "name": "a", "version": "1.0.0", "main": "./index.js" }
//// [/home/src/workspaces/project/node_modules/b/index.d.ts] *new* 
export declare function b(): number;
//// [/home/src/workspaces/project/node_modules/b/index.js] *new* 
export function b() { return 1; }
//// [/home/src/workspaces/project/node_modules/b/package.json] *new* 
{ "name": "b", "version": "1.0.0", "main": "./index.js" }

tsc 
ExitStatus:: Success
Output::
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[4],"packageJsons":["./node_modules/a/package.json","./node_modules/b/package.json"],"fileNames":["lib.es2026.full.d.ts","./node_modules/a/index.d.ts","./node_modules/b/index.d.ts","./index.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"948d64b32c737ea29d1094159894cad3-export declare function a(): number;","c688704aa153dd40a051142cd2661120-export declare function b(): number;",{"version":"eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();","signature":"58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n","impliedNodeFormat":1}],"fileIdsList":[[2,3]],"options":{"module":99,"moduleResolution":100,"strict":true},"referencedMap":[[4,1]],"affectedFilesPendingEmit":[4]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./index.ts"
      ],
      "original": 4
    }
  ],
  "packageJsons": [
    "./node_modules/a/package.json",
    "./node_modules/b/package.json"
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./node_modules/a/index.d.ts",
    "./node_modules/b/index.d.ts",
    "./index.ts"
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
      "fileName": "./node_modules/a/index.d.ts",
      "version": "948d64b32c737ea29d1094159894cad3-export declare function a(): number;",
      "signature": "948d64b32c737ea29d1094159894cad3-export declare function a(): number;",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./node_modules/b/index.d.ts",
      "version": "c688704aa153dd40a051142cd2661120-export declare function b(): number;",
      "signature": "c688704aa153dd40a051142cd2661120-export declare function b(): number;",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./index.ts",
      "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
        "signature": "58344e3b6b8ebcbf6e8ba677973f58ac-export declare const x: number;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "./node_modules/a/index.d.ts",
      "./node_modules/b/index.d.ts"
    ]
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "referencedMap": {
    "./index.ts": [
      "./node_modules/a/index.d.ts",
      "./node_modules/b/index.d.ts"
    ]
  },
  "affectedFilesPendingEmit": [
    [
      "./index.ts",
      "Js",
      4
    ]
  ],
  "size": 1525
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/node_modules/a/index.d.ts
*refresh*    /home/src/workspaces/project/node_modules/b/index.d.ts
*refresh*    /home/src/workspaces/project/index.ts
Signatures::
(used version)   /home/src/workspaces/project/node_modules/a/index.d.ts
(used version)   /home/src/workspaces/project/node_modules/b/index.d.ts
(computed .d.ts) /home/src/workspaces/project/index.ts


Edit [4]:: remove type declarations
//// [/home/src/workspaces/project/node_modules/a/index.d.ts] *deleted*
//// [/home/src/workspaces/project/node_modules/b/index.d.ts] *deleted*

tsc 
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'a'. '/home/src/workspaces/project/node_modules/a/index.js' implicitly has an 'any' type.
  Try `npm i --save-dev @types/a` if it exists or add a new declaration (.d.ts) file containing `declare module 'a';`

[7m1[0m import { a } from "a";
[7m [0m [91m                  ~~~[0m

[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'b'. '/home/src/workspaces/project/node_modules/b/index.js' implicitly has an 'any' type.
  Try `npm i --save-dev @types/b` if it exists or add a new declaration (.d.ts) file containing `declare module 'b';`

[7m2[0m import { b } from "b";
[7m [0m [91m                  ~~~[0m


Found 2 errors in the same file, starting at: index.ts[90m:1[0m

//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"packageJsons":["./node_modules/a/package.json","./node_modules/b/package.json"],"fileNames":["lib.es2026.full.d.ts","./index.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();","signature":"62cc5b03bb972be7f0bf19f8f4f89bb5-export declare const x: any;\n","impliedNodeFormat":1}],"options":{"module":99,"moduleResolution":100,"strict":true},"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":21,"code":7016,"category":1,"messageKey":"Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016","messageArgs":["a","/home/src/workspaces/project/node_modules/a/index.js"],"messageChain":[{"pos":18,"end":21,"code":7035,"category":1,"messageKey":"Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035","messageArgs":["a","a"],"repopulateInfo":{"kind":2,"moduleReference":"a","mode":99}}]},{"pos":41,"end":44,"code":7016,"category":1,"messageKey":"Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016","messageArgs":["b","/home/src/workspaces/project/node_modules/b/index.js"],"messageChain":[{"pos":41,"end":44,"code":7035,"category":1,"messageKey":"Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035","messageArgs":["b","b"],"repopulateInfo":{"kind":2,"moduleReference":"b","mode":99}}]}]]],"affectedFilesPendingEmit":[2]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./index.ts"
      ],
      "original": 2
    }
  ],
  "packageJsons": [
    "./node_modules/a/package.json",
    "./node_modules/b/package.json"
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./index.ts"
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
      "fileName": "./index.ts",
      "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "signature": "62cc5b03bb972be7f0bf19f8f4f89bb5-export declare const x: any;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
        "signature": "62cc5b03bb972be7f0bf19f8f4f89bb5-export declare const x: any;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "semanticDiagnosticsPerFile": [
    [
      "./index.ts",
      [
        {
          "pos": 18,
          "end": 21,
          "code": 7016,
          "category": 1,
          "messageKey": "Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016",
          "messageArgs": [
            "a",
            "/home/src/workspaces/project/node_modules/a/index.js"
          ],
          "messageChain": [
            {
              "pos": 18,
              "end": 21,
              "code": 7035,
              "category": 1,
              "messageKey": "Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035",
              "messageArgs": [
                "a",
                "a"
              ],
              "repopulateInfo": {
                "kind": 2,
                "moduleReference": "a",
                "mode": 99
              }
            }
          ]
        },
        {
          "pos": 41,
          "end": 44,
          "code": 7016,
          "category": 1,
          "messageKey": "Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016",
          "messageArgs": [
            "b",
            "/home/src/workspaces/project/node_modules/b/index.js"
          ],
          "messageChain": [
            {
              "pos": 41,
              "end": 44,
              "code": 7035,
              "category": 1,
              "messageKey": "Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035",
              "messageArgs": [
                "b",
                "b"
              ],
              "repopulateInfo": {
                "kind": 2,
                "moduleReference": "b",
                "mode": 99
              }
            }
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./index.ts",
      "Js",
      2
    ]
  ],
  "size": 2275
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/index.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/index.ts


Edit [5]:: remove packages that had no type declarations
//// [/home/src/workspaces/project/node_modules/a/index.js] *deleted*
//// [/home/src/workspaces/project/node_modules/a/package.json] *deleted*
//// [/home/src/workspaces/project/node_modules/b/index.js] *deleted*
//// [/home/src/workspaces/project/node_modules/b/package.json] *deleted*

tsc 
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'a'. '/home/src/workspaces/project/node_modules/a/index.js' implicitly has an 'any' type.
  Try `npm i --save-dev @types/a` if it exists or add a new declaration (.d.ts) file containing `declare module 'a';`

[7m1[0m import { a } from "a";
[7m [0m [91m                  ~~~[0m

[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'b'. '/home/src/workspaces/project/node_modules/b/index.js' implicitly has an 'any' type.
  Try `npm i --save-dev @types/b` if it exists or add a new declaration (.d.ts) file containing `declare module 'b';`

[7m2[0m import { b } from "b";
[7m [0m [91m                  ~~~[0m


Found 2 errors in the same file, starting at: index.ts[90m:1[0m

//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","./index.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();","signature":"62cc5b03bb972be7f0bf19f8f4f89bb5-export declare const x: any;\n","impliedNodeFormat":1}],"options":{"module":99,"moduleResolution":100,"strict":true},"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":21,"code":7016,"category":1,"messageKey":"Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016","messageArgs":["a","/home/src/workspaces/project/node_modules/a/index.js"],"messageChain":[{"pos":18,"end":21,"code":7035,"category":1,"messageKey":"Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035","messageArgs":["a","a"]}]},{"pos":41,"end":44,"code":7016,"category":1,"messageKey":"Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016","messageArgs":["b","/home/src/workspaces/project/node_modules/b/index.js"],"messageChain":[{"pos":41,"end":44,"code":7035,"category":1,"messageKey":"Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035","messageArgs":["b","b"]}]}]]],"affectedFilesPendingEmit":[2]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./index.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./index.ts"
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
      "fileName": "./index.ts",
      "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
      "signature": "62cc5b03bb972be7f0bf19f8f4f89bb5-export declare const x: any;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "eda43bef567235330db0a6a58cabae39-import { a } from \"a\";\nimport { b } from \"b\";\nexport const x = a() + b();",
        "signature": "62cc5b03bb972be7f0bf19f8f4f89bb5-export declare const x: any;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "semanticDiagnosticsPerFile": [
    [
      "./index.ts",
      [
        {
          "pos": 18,
          "end": 21,
          "code": 7016,
          "category": 1,
          "messageKey": "Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016",
          "messageArgs": [
            "a",
            "/home/src/workspaces/project/node_modules/a/index.js"
          ],
          "messageChain": [
            {
              "pos": 18,
              "end": 21,
              "code": 7035,
              "category": 1,
              "messageKey": "Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035",
              "messageArgs": [
                "a",
                "a"
              ]
            }
          ]
        },
        {
          "pos": 41,
          "end": 44,
          "code": 7016,
          "category": 1,
          "messageKey": "Could_not_find_a_declaration_file_for_module_0_1_implicitly_has_an_any_type_7016",
          "messageArgs": [
            "b",
            "/home/src/workspaces/project/node_modules/b/index.js"
          ],
          "messageChain": [
            {
              "pos": 41,
              "end": 44,
              "code": 7035,
              "category": 1,
              "messageKey": "Try_npm_i_save_dev_types_Slash_1_if_it_exists_or_add_a_new_declaration_d_ts_file_containing_declare__7035",
              "messageArgs": [
                "b",
                "b"
              ]
            }
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./index.ts",
      "Js",
      2
    ]
  ],
  "size": 2074
}

tsconfig.json::
SemanticDiagnostics::
Signatures::


Diff:: !!! Unexpected diff, please review and either fix or write explanation as expectedDiff !!!
--- nonIncremental.output.txt
+++ incremental.output.txt
@@ -1,9 +1,11 @@
-[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'a' or its corresponding type declarations.
+[96mindex.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'a'. '/home/src/workspaces/project/node_modules/a/index.js' implicitly has an 'any' type.
+  Try `npm i --save-dev @types/a` if it exists or add a new declaration (.d.ts) file containing `declare module 'a';`

 [7m1[0m import { a } from "a";
 [7m [0m [91m                  ~~~[0m

-[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS2307: [0mCannot find module 'b' or its corresponding type declarations.
+[96mindex.ts[0m:[93m2[0m:[93m19[0m - [91merror[0m[90m TS7016: [0mCould not find a declaration file for module 'b'. '/home/src/workspaces/project/node_modules/b/index.js' implicitly has an 'any' type.
+  Try `npm i --save-dev @types/b` if it exists or add a new declaration (.d.ts) file containing `declare module 'b';`

 [7m2[0m import { b } from "b";
 [7m [0m [91m                  ~~~[0m