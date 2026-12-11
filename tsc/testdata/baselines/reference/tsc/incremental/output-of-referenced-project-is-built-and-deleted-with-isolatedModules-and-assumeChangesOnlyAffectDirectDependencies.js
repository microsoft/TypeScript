currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/alpha/a.ts] *new* 
export const a: number = 1;
//// [/home/src/workspaces/project/alpha/tsconfig.json] *new* 
{"compilerOptions": {"composite": true, "outDir": "bin"}}
//// [/home/src/workspaces/project/beta/b.ts] *new* 
import { a } from "../alpha/a";
export const b: string = a;
//// [/home/src/workspaces/project/beta/tsconfig.json] *new* 
{"compilerOptions": {"composite": true, "outDir": "bin", "isolatedModules": true, "assumeChangesOnlyAffectDirectDependencies": true}, "references": [{"path": "../alpha"}]}

tsc -p beta
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mbeta/b.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS6305: [0mOutput file '/home/src/workspaces/project/alpha/bin/a.d.ts' has not been built from source file '/home/src/workspaces/project/alpha/a.ts'.

[7m1[0m import { a } from "../alpha/a";
[7m [0m [91m                  ~~~~~~~~~~~~[0m


Found 1 error in beta/b.ts[90m:1[0m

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
//// [/home/src/workspaces/project/beta/bin/b.d.ts] *new* 
export declare const b: string;

//// [/home/src/workspaces/project/beta/bin/b.js] *new* 
import { a } from "../alpha/a";
export const b = a;

//// [/home/src/workspaces/project/beta/bin/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","../b.ts","../../alpha/bin/a.d.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;","signature":"b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n","impliedNodeFormat":1}],"fileIdsList":[[3]],"options":{"assumeChangesOnlyAffectDirectDependencies":true,"composite":true,"isolatedModules":true,"outDir":"./"},"referencedMap":[[2,1]],"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":30,"code":6305,"category":1,"messageKey":"Output_file_0_has_not_been_built_from_source_file_1_6305","messageArgs":["/home/src/workspaces/project/alpha/bin/a.d.ts","/home/src/workspaces/project/alpha/a.ts"]}]]],"latestChangedDtsFile":"./b.d.ts"}
//// [/home/src/workspaces/project/beta/bin/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../b.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../b.ts",
    "../../alpha/bin/a.d.ts"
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
      "fileName": "../b.ts",
      "version": "c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;",
      "signature": "b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;",
        "signature": "b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../alpha/bin/a.d.ts"
    ]
  ],
  "options": {
    "assumeChangesOnlyAffectDirectDependencies": true,
    "composite": true,
    "isolatedModules": true,
    "outDir": "./"
  },
  "referencedMap": {
    "../b.ts": [
      "../../alpha/bin/a.d.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "../b.ts",
      [
        {
          "pos": 18,
          "end": 30,
          "code": 6305,
          "category": 1,
          "messageKey": "Output_file_0_has_not_been_built_from_source_file_1_6305",
          "messageArgs": [
            "/home/src/workspaces/project/alpha/bin/a.d.ts",
            "/home/src/workspaces/project/alpha/a.ts"
          ]
        }
      ]
    ]
  ],
  "latestChangedDtsFile": "./b.d.ts",
  "size": 1560
}

beta/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/beta/b.ts
Signatures::
(stored at emit) /home/src/workspaces/project/beta/b.ts


Edit [0]:: build alpha
//// [/home/src/workspaces/project/alpha/bin/a.d.ts] *new* 
export declare const a: number;

tsc -p beta
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mbeta/b.ts[0m:[93m2[0m:[93m14[0m - [91merror[0m[90m TS2322: [0mType 'number' is not assignable to type 'string'.

[7m2[0m export const b: string = a;
[7m [0m [91m             ~[0m


Found 1 error in beta/b.ts[90m:2[0m

//// [/home/src/workspaces/project/beta/bin/b.js] *rewrite with same content*
//// [/home/src/workspaces/project/beta/bin/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[3],"fileNames":["lib.es2026.full.d.ts","../../alpha/bin/a.d.ts","../b.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"db6376322bdb3fd6468d7cb581871f83-export declare const a: number;",{"version":"c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;","signature":"b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n","impliedNodeFormat":1}],"fileIdsList":[[2]],"options":{"assumeChangesOnlyAffectDirectDependencies":true,"composite":true,"isolatedModules":true,"outDir":"./"},"referencedMap":[[3,1]],"semanticDiagnosticsPerFile":[[3,[{"pos":45,"end":46,"code":2322,"category":1,"messageKey":"Type_0_is_not_assignable_to_type_1_2322","messageArgs":["number","string"]}]]],"latestChangedDtsFile":"./b.d.ts"}
//// [/home/src/workspaces/project/beta/bin/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../b.ts"
      ],
      "original": 3
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../../alpha/bin/a.d.ts",
    "../b.ts"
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
      "fileName": "../../alpha/bin/a.d.ts",
      "version": "db6376322bdb3fd6468d7cb581871f83-export declare const a: number;",
      "signature": "db6376322bdb3fd6468d7cb581871f83-export declare const a: number;",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../b.ts",
      "version": "c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;",
      "signature": "b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;",
        "signature": "b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../alpha/bin/a.d.ts"
    ]
  ],
  "options": {
    "assumeChangesOnlyAffectDirectDependencies": true,
    "composite": true,
    "isolatedModules": true,
    "outDir": "./"
  },
  "referencedMap": {
    "../b.ts": [
      "../../alpha/bin/a.d.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "../b.ts",
      [
        {
          "pos": 45,
          "end": 46,
          "code": 2322,
          "category": 1,
          "messageKey": "Type_0_is_not_assignable_to_type_1_2322",
          "messageArgs": [
            "number",
            "string"
          ]
        }
      ]
    ]
  ],
  "latestChangedDtsFile": "./b.d.ts",
  "size": 1538
}

beta/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/alpha/bin/a.d.ts
*refresh*    /home/src/workspaces/project/beta/b.ts
Signatures::
(used version)   /home/src/workspaces/project/alpha/bin/a.d.ts
(computed .d.ts) /home/src/workspaces/project/beta/b.ts


Edit [1]:: delete output of alpha
//// [/home/src/workspaces/project/alpha/bin/a.d.ts] *deleted*

tsc -p beta
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mbeta/b.ts[0m:[93m1[0m:[93m19[0m - [91merror[0m[90m TS6305: [0mOutput file '/home/src/workspaces/project/alpha/bin/a.d.ts' has not been built from source file '/home/src/workspaces/project/alpha/a.ts'.

[7m1[0m import { a } from "../alpha/a";
[7m [0m [91m                  ~~~~~~~~~~~~[0m


Found 1 error in beta/b.ts[90m:1[0m

//// [/home/src/workspaces/project/beta/bin/b.js] *rewrite with same content*
//// [/home/src/workspaces/project/beta/bin/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[2],"fileNames":["lib.es2026.full.d.ts","../b.ts","../../alpha/bin/a.d.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;","signature":"b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n","impliedNodeFormat":1}],"fileIdsList":[[3]],"options":{"assumeChangesOnlyAffectDirectDependencies":true,"composite":true,"isolatedModules":true,"outDir":"./"},"referencedMap":[[2,1]],"semanticDiagnosticsPerFile":[[2,[{"pos":18,"end":30,"code":6305,"category":1,"messageKey":"Output_file_0_has_not_been_built_from_source_file_1_6305","messageArgs":["/home/src/workspaces/project/alpha/bin/a.d.ts","/home/src/workspaces/project/alpha/a.ts"]}]]],"latestChangedDtsFile":"./b.d.ts"}
//// [/home/src/workspaces/project/beta/bin/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../b.ts"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../b.ts",
    "../../alpha/bin/a.d.ts"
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
      "fileName": "../b.ts",
      "version": "c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;",
      "signature": "b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "c55c37c93f1cef27351c06eb240e9243-import { a } from \"../alpha/a\";\nexport const b: string = a;",
        "signature": "b9dd207cca22183dade38bf73fc60850-export declare const b: string;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../../alpha/bin/a.d.ts"
    ]
  ],
  "options": {
    "assumeChangesOnlyAffectDirectDependencies": true,
    "composite": true,
    "isolatedModules": true,
    "outDir": "./"
  },
  "referencedMap": {
    "../b.ts": [
      "../../alpha/bin/a.d.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "../b.ts",
      [
        {
          "pos": 18,
          "end": 30,
          "code": 6305,
          "category": 1,
          "messageKey": "Output_file_0_has_not_been_built_from_source_file_1_6305",
          "messageArgs": [
            "/home/src/workspaces/project/alpha/bin/a.d.ts",
            "/home/src/workspaces/project/alpha/a.ts"
          ]
        }
      ]
    ]
  ],
  "latestChangedDtsFile": "./b.d.ts",
  "size": 1560
}

beta/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/beta/b.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/beta/b.ts
