currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/B.ts] *new* 
export function compute(a: number): number[] { return [a]; }
//// [/home/src/workspaces/project/D.ts] *new* 
import { g } from "./M";
g();
//// [/home/src/workspaces/project/M.ts] *new* 
import { compute } from "./B";
export const g: typeof compute = compute;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "strict": true,
        "noEmit": true,
        "module": "esnext",
        "moduleResolution": "bundler",
        "incremental": true
    }
}

tsc -p . --pretty false
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
D.ts(2,1): error TS2554: Expected 1 arguments, but got 0.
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
{"version":"FakeTSVersion","root":[[2,4]],"fileNames":["lib.es2026.full.d.ts","./B.ts","./M.ts","./D.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }","c394cae0494ce63fb17a3f1b2675ff9c-import { compute } from \"./B\";\nexport const g: typeof compute = compute;","2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();"],"fileIdsList":[[3],[2]],"options":{"module":99,"moduleResolution":100,"strict":true},"referencedMap":[[4,1],[3,2]],"semanticDiagnosticsPerFile":[[4,[{"pos":25,"end":26,"code":2554,"category":1,"messageKey":"Expected_0_arguments_but_got_1_2554","messageArgs":["1","0"],"relatedInformation":[{"file":2,"pos":24,"end":33,"code":6210,"category":3,"messageKey":"An_argument_for_0_was_not_provided_6210","messageArgs":["a"]}]}]]],"affectedFilesPendingEmit":[2,4,3]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./B.ts",
        "./M.ts",
        "./D.ts"
      ],
      "original": [
        2,
        4
      ]
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./B.ts",
    "./M.ts",
    "./D.ts"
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
      "fileName": "./B.ts",
      "version": "f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",
      "signature": "f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./M.ts",
      "version": "c394cae0494ce63fb17a3f1b2675ff9c-import { compute } from \"./B\";\nexport const g: typeof compute = compute;",
      "signature": "c394cae0494ce63fb17a3f1b2675ff9c-import { compute } from \"./B\";\nexport const g: typeof compute = compute;",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./D.ts",
      "version": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
      "signature": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
      "impliedNodeFormat": "CommonJS"
    }
  ],
  "fileIdsList": [
    [
      "./M.ts"
    ],
    [
      "./B.ts"
    ]
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "referencedMap": {
    "./D.ts": [
      "./M.ts"
    ],
    "./M.ts": [
      "./B.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "./D.ts",
      [
        {
          "pos": 25,
          "end": 26,
          "code": 2554,
          "category": 1,
          "messageKey": "Expected_0_arguments_but_got_1_2554",
          "messageArgs": [
            "1",
            "0"
          ],
          "relatedInformation": [
            {
              "file": "./B.ts",
              "pos": 24,
              "end": 33,
              "code": 6210,
              "category": 3,
              "messageKey": "An_argument_for_0_was_not_provided_6210",
              "messageArgs": [
                "a"
              ]
            }
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./B.ts",
      "Js",
      2
    ],
    [
      "./D.ts",
      "Js",
      4
    ],
    [
      "./M.ts",
      "Js",
      3
    ]
  ],
  "size": 1624
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/B.ts
*refresh*    /home/src/workspaces/project/M.ts
*refresh*    /home/src/workspaces/project/D.ts
Signatures::


Edit [0]:: add a comment to M.ts
//// [/home/src/workspaces/project/M.ts] *modified* 
import { compute } from "./B";
export const g: typeof compute = compute;// comment


tsc -p . --pretty false
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
D.ts(2,1): error TS2554: Expected 1 arguments, but got 0.
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[[2,4]],"fileNames":["lib.es2026.full.d.ts","./B.ts","./M.ts","./D.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",{"version":"7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n","signature":"6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n","impliedNodeFormat":1},{"version":"2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();","signature":"abe7d9981d6018efb6b2b794f40a1607-export {};\n","impliedNodeFormat":1}],"fileIdsList":[[3],[2]],"options":{"module":99,"moduleResolution":100,"strict":true},"referencedMap":[[4,1],[3,2]],"semanticDiagnosticsPerFile":[[4,[{"pos":25,"end":26,"code":2554,"category":1,"messageKey":"Expected_0_arguments_but_got_1_2554","messageArgs":["1","0"],"relatedInformation":[{"file":2,"pos":24,"end":33,"code":6210,"category":3,"messageKey":"An_argument_for_0_was_not_provided_6210","messageArgs":["a"]}]}]]],"affectedFilesPendingEmit":[2,4,3]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./B.ts",
        "./M.ts",
        "./D.ts"
      ],
      "original": [
        2,
        4
      ]
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./B.ts",
    "./M.ts",
    "./D.ts"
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
      "fileName": "./B.ts",
      "version": "f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",
      "signature": "f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./M.ts",
      "version": "7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n",
      "signature": "6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n",
        "signature": "6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n",
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "./D.ts",
      "version": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
      "signature": "abe7d9981d6018efb6b2b794f40a1607-export {};\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
        "signature": "abe7d9981d6018efb6b2b794f40a1607-export {};\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "./M.ts"
    ],
    [
      "./B.ts"
    ]
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "referencedMap": {
    "./D.ts": [
      "./M.ts"
    ],
    "./M.ts": [
      "./B.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "./D.ts",
      [
        {
          "pos": 25,
          "end": 26,
          "code": 2554,
          "category": 1,
          "messageKey": "Expected_0_arguments_but_got_1_2554",
          "messageArgs": [
            "1",
            "0"
          ],
          "relatedInformation": [
            {
              "file": "./B.ts",
              "pos": 24,
              "end": 33,
              "code": 6210,
              "category": 3,
              "messageKey": "An_argument_for_0_was_not_provided_6210",
              "messageArgs": [
                "a"
              ]
            }
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./B.ts",
      "Js",
      2
    ],
    [
      "./D.ts",
      "Js",
      4
    ],
    [
      "./M.ts",
      "Js",
      3
    ]
  ],
  "size": 1887
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/M.ts
*refresh*    /home/src/workspaces/project/D.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/M.ts
(computed .d.ts) /home/src/workspaces/project/D.ts


Edit [1]:: empty B.ts
//// [/home/src/workspaces/project/B.ts] *modified* 


tsc -p . --pretty false
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
D.ts(2,1): error TS2554: Expected 1 arguments, but got 0.
M.ts(1,25): error TS2306: File '/home/src/workspaces/project/B.ts' is not a module.
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[[2,4]],"fileNames":["lib.es2026.full.d.ts","./B.ts","./M.ts","./D.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"99aa06d3014798d86001c324468d497f-",{"version":"7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n","signature":"6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n","impliedNodeFormat":1},{"version":"2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();","signature":"abe7d9981d6018efb6b2b794f40a1607-export {};\n","impliedNodeFormat":1}],"fileIdsList":[[3]],"options":{"module":99,"moduleResolution":100,"strict":true},"referencedMap":[[4,1]],"semanticDiagnosticsPerFile":[[3,[{"pos":24,"end":29,"code":2306,"category":1,"messageKey":"File_0_is_not_a_module_2306","messageArgs":["/home/src/workspaces/project/B.ts"]}]],[4,[{"pos":25,"end":26,"code":2554,"category":1,"messageKey":"Expected_0_arguments_but_got_1_2554","messageArgs":["1","0"],"relatedInformation":[{"file":2,"pos":24,"end":33,"code":6210,"category":3,"messageKey":"An_argument_for_0_was_not_provided_6210","messageArgs":["a"]}]}]]],"affectedFilesPendingEmit":[2,4,3]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./B.ts",
        "./M.ts",
        "./D.ts"
      ],
      "original": [
        2,
        4
      ]
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./B.ts",
    "./M.ts",
    "./D.ts"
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
      "fileName": "./B.ts",
      "version": "99aa06d3014798d86001c324468d497f-",
      "signature": "99aa06d3014798d86001c324468d497f-",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "./M.ts",
      "version": "7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n",
      "signature": "6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n",
        "signature": "6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n",
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "./D.ts",
      "version": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
      "signature": "abe7d9981d6018efb6b2b794f40a1607-export {};\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
        "signature": "abe7d9981d6018efb6b2b794f40a1607-export {};\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "./M.ts"
    ]
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "referencedMap": {
    "./D.ts": [
      "./M.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "./M.ts",
      [
        {
          "pos": 24,
          "end": 29,
          "code": 2306,
          "category": 1,
          "messageKey": "File_0_is_not_a_module_2306",
          "messageArgs": [
            "/home/src/workspaces/project/B.ts"
          ]
        }
      ]
    ],
    [
      "./D.ts",
      [
        {
          "pos": 25,
          "end": 26,
          "code": 2554,
          "category": 1,
          "messageKey": "Expected_0_arguments_but_got_1_2554",
          "messageArgs": [
            "1",
            "0"
          ],
          "relatedInformation": [
            {
              "file": "./B.ts",
              "pos": 24,
              "end": 33,
              "code": 6210,
              "category": 3,
              "messageKey": "An_argument_for_0_was_not_provided_6210",
              "messageArgs": [
                "a"
              ]
            }
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./B.ts",
      "Js",
      2
    ],
    [
      "./D.ts",
      "Js",
      4
    ],
    [
      "./M.ts",
      "Js",
      3
    ]
  ],
  "size": 1963
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/B.ts
*refresh*    /home/src/workspaces/project/M.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/B.ts
(computed .d.ts) /home/src/workspaces/project/M.ts


Diff:: !!! Unexpected diff, please review and either fix or write explanation as expectedDiff !!!
--- nonIncremental.output.txt
+++ incremental.output.txt
@@ -1,1 +1,2 @@
+D.ts(2,1): error TS2554: Expected 1 arguments, but got 0.
 M.ts(1,25): error TS2306: File '/home/src/workspaces/project/B.ts' is not a module.

Edit [2]:: restore B.ts
//// [/home/src/workspaces/project/B.ts] *modified* 
export function compute(a: number): number[] { return [a]; }

tsc -p . --pretty false
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
D.ts(2,1): error TS2554: Expected 1 arguments, but got 0.
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo] *modified* 
{"version":"FakeTSVersion","root":[[2,4]],"fileNames":["lib.es2026.full.d.ts","./B.ts","./M.ts","./D.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }","signature":"800f674abea6d94b83b61ca3a2c9ee33-export declare function compute(a: number): number[];\n","impliedNodeFormat":1},{"version":"7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n","signature":"6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n","impliedNodeFormat":1},"2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();"],"fileIdsList":[[3],[2]],"options":{"module":99,"moduleResolution":100,"strict":true},"referencedMap":[[4,1],[3,2]],"semanticDiagnosticsPerFile":[[4,[{"pos":25,"end":26,"code":2554,"category":1,"messageKey":"Expected_0_arguments_but_got_1_2554","messageArgs":["1","0"],"relatedInformation":[{"file":2,"pos":24,"end":33,"code":6210,"category":3,"messageKey":"An_argument_for_0_was_not_provided_6210","messageArgs":["a"]}]}]]],"affectedFilesPendingEmit":[2,4,3]}
//// [/home/src/workspaces/project/tsconfig.tsbuildinfo.readable.baseline.txt] *modified* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "./B.ts",
        "./M.ts",
        "./D.ts"
      ],
      "original": [
        2,
        4
      ]
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "./B.ts",
    "./M.ts",
    "./D.ts"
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
      "fileName": "./B.ts",
      "version": "f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",
      "signature": "800f674abea6d94b83b61ca3a2c9ee33-export declare function compute(a: number): number[];\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "f8f2a348df2492e4fc59806a4f26471a-export function compute(a: number): number[] { return [a]; }",
        "signature": "800f674abea6d94b83b61ca3a2c9ee33-export declare function compute(a: number): number[];\n",
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "./M.ts",
      "version": "7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n",
      "signature": "6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "7941823d2ad15aaf8513b2f9b7363a3a-import { compute } from \"./B\";\nexport const g: typeof compute = compute;// comment\n",
        "signature": "6efbdf2d27f801a983484660e086790b-import { compute } from \"./B\";\nexport declare const g: typeof compute;\n",
        "impliedNodeFormat": 1
      }
    },
    {
      "fileName": "./D.ts",
      "version": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
      "signature": "2cb08487d7a368fed6fd0766a80e5a4c-import { g } from \"./M\";\ng();",
      "impliedNodeFormat": "CommonJS"
    }
  ],
  "fileIdsList": [
    [
      "./M.ts"
    ],
    [
      "./B.ts"
    ]
  ],
  "options": {
    "module": 99,
    "moduleResolution": 100,
    "strict": true
  },
  "referencedMap": {
    "./D.ts": [
      "./M.ts"
    ],
    "./M.ts": [
      "./B.ts"
    ]
  },
  "semanticDiagnosticsPerFile": [
    [
      "./D.ts",
      [
        {
          "pos": 25,
          "end": 26,
          "code": 2554,
          "category": 1,
          "messageKey": "Expected_0_arguments_but_got_1_2554",
          "messageArgs": [
            "1",
            "0"
          ],
          "relatedInformation": [
            {
              "file": "./B.ts",
              "pos": 24,
              "end": 33,
              "code": 6210,
              "category": 3,
              "messageKey": "An_argument_for_0_was_not_provided_6210",
              "messageArgs": [
                "a"
              ]
            }
          ]
        }
      ]
    ]
  ],
  "affectedFilesPendingEmit": [
    [
      "./B.ts",
      "Js",
      2
    ],
    [
      "./D.ts",
      "Js",
      4
    ],
    [
      "./M.ts",
      "Js",
      3
    ]
  ],
  "size": 1930
}

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/workspaces/project/B.ts
*refresh*    /home/src/workspaces/project/M.ts
*refresh*    /home/src/workspaces/project/D.ts
Signatures::
(computed .d.ts) /home/src/workspaces/project/B.ts
(computed .d.ts) /home/src/workspaces/project/M.ts
(used version)   /home/src/workspaces/project/D.ts
