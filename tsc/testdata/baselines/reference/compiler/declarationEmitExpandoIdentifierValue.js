//// [tests/cases/compiler/declarationEmitExpandoIdentifierValue.ts] ////

//// [globals.d.ts]
declare let scriptValue: string;

//// [values.ts]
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

//// [lib.ts]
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

//// [enclosingNamespace.ts]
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

//// [mergedFunction.ts]
let x = "";
export function f() {}
export namespace f { export let x = 1; }
f.outer = x;

export function fSelf() {}
export namespace fSelf { export let fSelf = 1; }
fSelf.self = fSelf;

//// [mergedArrow.ts]
function x() {}
export const f = () => {};
export namespace f { export interface x {} }
f.outer = x;

//// [mergedDefault.ts]
let x = "";
function f() {}
namespace f { export let x = 1; }
f.outer = x;
export default f;

//// [exportedTargets.ts]
export function exportedHelper() {}
export default function defaultHelper() {}
export function f() {}
f.named = exportedHelper;
f.other = defaultHelper;

//// [consumer.d.ts]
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




//// [values.d.ts]
export declare let importedLet: string;
export declare const importedConst = "1.2.3";
export declare namespace N {
    let s: string;
    const n = 1;
    function f(): void;
    namespace f {
        export { s as other };
        var _a: number;
        export { _a as s };
    }
    function g(): void;
    namespace g {
        var _b: number;
        export { _b as s };
        export { s as other };
    }
}
//// [lib.d.ts]
import { importedLet } from "./values";
export declare function f(): void;
export declare namespace f {
    export var last: string;
    export var shadowedValue: string;
    export var narrowed: string;
    export var version: string;
    export var importedVersion: string;
    export var n: number;
    var _a: number;
    export { _a as s };
    export var errorCtor: ErrorConstructor;
    export var missing: undefined;
    export var fromScript: string;
    export { initial as mutable };
    var _b: number;
    export { _b as default };
    export { importedLet as importedMutable };
    export { C as cls };
    export { fn };
    export { E as enumObject };
    export { annotated };
}
export declare const shadowed = 1;
declare let initial: number;
declare class C {
}
declare function fn(): void;
declare enum E {
    A = 0
}
declare const annotated: string;
export {};
//// [enclosingNamespace.d.ts]
declare function helper(): void;
declare function helperNs(): void;
declare function helperType(): void;
declare function helperImport(): void;
export declare namespace N {
    interface helper {
    }
    namespace helperNs {
        type T = number;
    }
    type helperType = number;
    export import helperImport = helperNs.T;
    function f(): void;
    namespace f {
        var fromInterface: typeof helper;
        var fromNamespace: typeof helperNs;
        var fromType: typeof helperType;
        var fromImport: typeof helperImport;
    }
}
export {};
//// [mergedFunction.d.ts]
export declare function f(): void;
export declare namespace f {
    var outer: string;
}
export declare namespace f {
    let x: number;
}
export declare function fSelf(): void;
export declare namespace fSelf {
    var _a: typeof import("./mergedFunction").fSelf;
    export { _a as self };
}
export declare namespace fSelf {
    let fSelf: number;
}
//// [mergedArrow.d.ts]
declare function x(): void;
export declare function f(): void;
export declare namespace f {
    var outer: typeof x;
}
export declare namespace f {
    interface x {
    }
}
export {};
//// [mergedDefault.d.ts]
declare function f(): void;
declare namespace f {
    var outer: string;
}
declare namespace f {
    let x: number;
}
export default f;
//// [exportedTargets.d.ts]
export declare function exportedHelper(): void;
export default function defaultHelper(): void;
export declare function f(): void;
export declare namespace f {
    export { exportedHelper as named };
    export { defaultHelper as other };
}
