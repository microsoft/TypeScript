// @declaration: true
// @emitDeclarationOnly: true
// @strict: true
// @skipLibCheck: false
// @module: preserve

// @filename: globals.d.ts
declare let scriptValue: string;

// @filename: values.ts
export let importedLet = "";
export const importedConst = "1.2.3";

export namespace N {
    export let s = "";
    export const n = 1;
    export function f() {}
    f.other = s;
    f.s = n;
    export const g = () => {};
    g.s = n;
    g.other = s;
}

// @filename: lib.ts
import { importedLet, importedConst } from "./values";

export function f() {}
for (const k of ["a", "b"]) {
    f.last = k;
}
export const shadowed = 1;
{
    const shadowed = "inner";
    f.shadowedValue = shadowed;
}
declare let wide: string | number;
if (typeof wide === "string") {
    f.narrowed = wide;
}
const VERSION = "1.2.3";
f.version = VERSION;
f.importedVersion = importedConst;

let initial = 0;
f.n = initial;
f.n = 5;
const s = "";
f.s = initial;
f.s = 2;

f.errorCtor = Error;
f.missing = undefined;
f.fromScript = scriptValue;

class C {}
function fn() {}
enum E { A }
const annotated: string = "";
f.mutable = initial;
f.default = 2;
f.importedMutable = importedLet;
f.cls = C;
f.fn = fn;
f.enumObject = E;
f.annotated = annotated;

// @filename: enclosingNamespace.ts
function helper() {}
function helperNs() {}
function helperType() {}
function helperImport() {}
export namespace N {
    export interface helper {}
    export namespace helperNs { export type T = number; }
    export type helperType = number;
    export import helperImport = helperNs.T;
    export function f() {}
    f.fromInterface = helper;
    f.fromNamespace = helperNs;
    f.fromType = helperType;
    f.fromImport = helperImport;
}

// @filename: mergedFunction.ts
let x = "";
export function f() {}
export namespace f { export let x = 1; }
f.outer = x;

export function fSelf() {}
export namespace fSelf { export let fSelf = 1; }
fSelf.self = fSelf;

// @filename: mergedArrow.ts
function x() {}
export const f = () => {};
export namespace f { export interface x {} }
f.outer = x;

// @filename: mergedDefault.ts
let x = "";
function f() {}
namespace f { export let x = 1; }
f.outer = x;
export default f;

// @filename: exportedTargets.ts
export function exportedHelper() {}
export default function defaultHelper() {}
export function f() {}
f.named = exportedHelper;
f.other = defaultHelper;

// @filename: consumer.d.ts
import { f } from "./lib";
import { N } from "./values";

type Check<T extends U, U> = T;
type Members = Check<typeof f, {
    last: string;
    shadowedValue: string;
    narrowed: string;
    default: number;
    errorCtor: ErrorConstructor;
    missing: undefined;
    fromScript: string;
}>;
type Widened = Check<"2.0.0", typeof f.version & typeof f.importedVersion>;
type Reassigned = Check<number, typeof f.n & typeof f.s>;
type Namespaced = Check<typeof N, {
    f: { other: string; s: number };
    g: { other: string; s: number };
}>;
