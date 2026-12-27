currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/lib/dist/greet.d.foo.ts] *new* 
export declare function greet(name: string): string;
//// [/home/src/workspaces/project/lib/greet.foo] *new* 
export function greet(name: string): string { return name; }
//// [/home/src/workspaces/project/lib/tsconfig.json] *new* 
{
					"compilerOptions": { "composite": true, "emitDeclarationOnly": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": [] },
					"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
					"include": ["*.foo"]
				}
//// [/home/src/workspaces/project/node_modules/mapper/package.json] *new* 
{
					"name": "mapper", "version": "1.0.0",
					"typescript": { "contentMapper": { "exec": ["verbatim-mapper"] } }
				}
//// [/home/src/workspaces/project/test.ts] *new* 
import { greet } from "./lib/greet.foo"; export const message: string = greet("world");
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
					"compilerOptions": { "composite": true, "emitDeclarationOnly": true, "outDir": "dist", "module": "esnext", "moduleResolution": "bundler", "strict": true, "types": [] },
					"contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
					"files": ["test.ts"],
					"references": [{ "path": "./lib" }]
				}

tsc --build --runExternalCode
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
//// [/home/src/workspaces/project/dist/test.d.ts] *new* 
export declare const message: string;

//// [/home/src/workspaces/project/dist/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[3],"contentMapperIdentities":["mapper@1.0.0:d68ff7b60a8770ec7810eac11d709ced"],"fileNames":["lib.es2026.full.d.ts","../lib/dist/greet.d.foo.ts","../test.ts"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},"bac8ffa27742700972667af00775dd44-export declare function greet(name: string): string;\n",{"version":"c623bd80ecf0a94c60560ad98c2ad949-import { greet } from \"./lib/greet.foo\"; export const message: string = greet(\"world\");","signature":"62230bd755b106e316420041014346ca-export declare const message: string;\n","impliedNodeFormat":1}],"fileIdsList":[[2]],"options":{"composite":true,"emitDeclarationOnly":true,"module":99,"moduleResolution":100,"outDir":"./","strict":true,"types":[]},"referencedMap":[[3,1]],"latestChangedDtsFile":"./test.d.ts"}
//// [/home/src/workspaces/project/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../test.ts"
      ],
      "original": 3
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../lib/dist/greet.d.foo.ts",
    "../test.ts"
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
      "fileName": "../lib/dist/greet.d.foo.ts",
      "version": "bac8ffa27742700972667af00775dd44-export declare function greet(name: string): string;\n",
      "signature": "bac8ffa27742700972667af00775dd44-export declare function greet(name: string): string;\n",
      "impliedNodeFormat": "CommonJS"
    },
    {
      "fileName": "../test.ts",
      "version": "c623bd80ecf0a94c60560ad98c2ad949-import { greet } from \"./lib/greet.foo\"; export const message: string = greet(\"world\");",
      "signature": "62230bd755b106e316420041014346ca-export declare const message: string;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "c623bd80ecf0a94c60560ad98c2ad949-import { greet } from \"./lib/greet.foo\"; export const message: string = greet(\"world\");",
        "signature": "62230bd755b106e316420041014346ca-export declare const message: string;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "fileIdsList": [
    [
      "../lib/dist/greet.d.foo.ts"
    ]
  ],
  "options": {
    "composite": true,
    "emitDeclarationOnly": true,
    "module": 99,
    "moduleResolution": 100,
    "outDir": "./",
    "strict": true,
    "types": []
  },
  "referencedMap": {
    "../test.ts": [
      "../lib/dist/greet.d.foo.ts"
    ]
  },
  "latestChangedDtsFile": "./test.d.ts",
  "size": 1526
}
//// [/home/src/workspaces/project/lib/dist/greet.d.foo.ts] *modified* 
export declare function greet(name: string): string;

//// [/home/src/workspaces/project/lib/dist/tsconfig.tsbuildinfo] *new* 
{"version":"FakeTSVersion","root":[2],"contentMapperIdentities":["mapper@1.0.0:d68ff7b60a8770ec7810eac11d709ced"],"fileNames":["lib.es2026.full.d.ts","../greet.foo"],"fileInfos":[{"version":"8859c12c614ce56ba9a18e58384a198f-/// <reference no-default-lib=\"true\"/>\ninterface Boolean {}\ninterface Function {}\ninterface CallableFunction {}\ninterface NewableFunction {}\ninterface IArguments {}\ninterface Number { toExponential: any; }\ninterface Object {}\ninterface RegExp {}\ninterface String { charAt: any; }\ninterface Array<T> { length: number; [n: number]: T; }\ninterface ReadonlyArray<T> {}\ninterface SymbolConstructor {\n    (desc?: string | number): symbol;\n    for(name: string): symbol;\n    readonly toStringTag: symbol;\n}\ndeclare var Symbol: SymbolConstructor;\ninterface Symbol {\n    readonly [Symbol.toStringTag]: string;\n}\ndeclare const console: { log(msg: any): void; };","affectsGlobalScope":true,"impliedNodeFormat":1},{"version":"55f896fc2445e4d6f65fd93f0c31d79c-export function greet(name: string): string { return name; }\u0000mapper@1.0.0:d68ff7b60a8770ec7810eac11d709ced","signature":"bac8ffa27742700972667af00775dd44-export declare function greet(name: string): string;\n","impliedNodeFormat":1}],"options":{"composite":true,"emitDeclarationOnly":true,"module":99,"moduleResolution":100,"outDir":"./","strict":true,"types":[]},"latestChangedDtsFile":"./greet.d.foo.ts"}
//// [/home/src/workspaces/project/lib/dist/tsconfig.tsbuildinfo.readable.baseline.txt] *new* 
{
  "version": "FakeTSVersion",
  "root": [
    {
      "files": [
        "../greet.foo"
      ],
      "original": 2
    }
  ],
  "fileNames": [
    "lib.es2026.full.d.ts",
    "../greet.foo"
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
      "fileName": "../greet.foo",
      "version": "55f896fc2445e4d6f65fd93f0c31d79c-export function greet(name: string): string { return name; }\u0000mapper@1.0.0:d68ff7b60a8770ec7810eac11d709ced",
      "signature": "bac8ffa27742700972667af00775dd44-export declare function greet(name: string): string;\n",
      "impliedNodeFormat": "CommonJS",
      "original": {
        "version": "55f896fc2445e4d6f65fd93f0c31d79c-export function greet(name: string): string { return name; }\u0000mapper@1.0.0:d68ff7b60a8770ec7810eac11d709ced",
        "signature": "bac8ffa27742700972667af00775dd44-export declare function greet(name: string): string;\n",
        "impliedNodeFormat": 1
      }
    }
  ],
  "options": {
    "composite": true,
    "emitDeclarationOnly": true,
    "module": 99,
    "moduleResolution": 100,
    "outDir": "./",
    "strict": true,
    "types": []
  },
  "latestChangedDtsFile": "./greet.d.foo.ts",
  "size": 1405
}

lib/tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/lib/greet.foo
Signatures::
(stored at emit) /home/src/workspaces/project/lib/greet.foo

tsconfig.json::
SemanticDiagnostics::
*refresh*    /home/src/tslibs/TS/Lib/lib.es2026.full.d.ts
*refresh*    /home/src/workspaces/project/lib/dist/greet.d.foo.ts
*refresh*    /home/src/workspaces/project/test.ts
Signatures::
(stored at emit) /home/src/workspaces/project/test.ts
