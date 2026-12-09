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
        export { n as s };
    }
    function g(): void;
    namespace g {
        export { n as s };
        export { s as other };
    }
}
//// [lib.d.ts]
import { importedLet, importedConst } from "./values";
export declare function f(): void;
export declare namespace f {
    export { k as last };
    export { shadowed as shadowedValue };
    export { wide as narrowed };
    export { VERSION as version };
    export { importedConst as importedVersion };
    export { initial as n };
    export var n: number;
    export { initial as s };
    var _a: number;
    export { _a as s };
    export { Error as errorCtor };
    export { undefined as missing };
    export { scriptValue as fromScript };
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
declare let wide: string | number;
declare const VERSION = "1.2.3";
declare let initial: number;
declare class C {
}
declare function fn(): void;
declare enum E {
    A = 0
}
declare const annotated: string;
export {};


//// [DtsFileErrors]


consumer.d.ts(5,22): error TS2344: Type 'typeof f' does not satisfy the constraint '{ last: string; shadowedValue: string; narrowed: string; default: number; errorCtor: ErrorConstructor; missing: undefined; fromScript: string; }'.
  Types of property 'shadowedValue' are incompatible.
    Type 'number' is not assignable to type 'string'.
consumer.d.ts(14,22): error TS2344: Type '"2.0.0"' does not satisfy the constraint '"1.2.3"'.
lib.d.ts(--,--): error TS2304: Cannot find name 'k'.
lib.d.ts(--,--): error TS2484: Export declaration conflicts with exported declaration of 'n'.
lib.d.ts(--,--): error TS2300: Duplicate identifier 's'.
lib.d.ts(--,--): error TS2300: Duplicate identifier 's'.
lib.d.ts(--,--): error TS2661: Cannot export 'Error'. Only local declarations can be exported from a module.
lib.d.ts(--,--): error TS2661: Cannot export 'undefined'. Only local declarations can be exported from a module.
lib.d.ts(--,--): error TS2661: Cannot export 'scriptValue'. Only local declarations can be exported from a module.


==== globals.d.ts (0 errors) ====
    declare let scriptValue: string;
    
==== values.d.ts (0 errors) ====
    export declare let importedLet: string;
    export declare const importedConst = "1.2.3";
    export declare namespace N {
        let s: string;
        const n = 1;
        function f(): void;
        namespace f {
            export { s as other };
            export { n as s };
        }
        function g(): void;
        namespace g {
            export { n as s };
            export { s as other };
        }
    }
    
==== lib.d.ts (7 errors) ====
    import { importedLet, importedConst } from "./values";
    export declare function f(): void;
    export declare namespace f {
        export { k as last };
                 ~
!!! error TS2304: Cannot find name 'k'.
        export { shadowed as shadowedValue };
        export { wide as narrowed };
        export { VERSION as version };
        export { importedConst as importedVersion };
        export { initial as n };
                 ~~~~~~~~~~~~
!!! error TS2484: Export declaration conflicts with exported declaration of 'n'.
        export var n: number;
        export { initial as s };
                            ~
!!! error TS2300: Duplicate identifier 's'.
        var _a: number;
        export { _a as s };
                       ~
!!! error TS2300: Duplicate identifier 's'.
        export { Error as errorCtor };
                 ~~~~~
!!! error TS2661: Cannot export 'Error'. Only local declarations can be exported from a module.
        export { undefined as missing };
                 ~~~~~~~~~
!!! error TS2661: Cannot export 'undefined'. Only local declarations can be exported from a module.
        export { scriptValue as fromScript };
                 ~~~~~~~~~~~
!!! error TS2661: Cannot export 'scriptValue'. Only local declarations can be exported from a module.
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
    declare let wide: string | number;
    declare const VERSION = "1.2.3";
    declare let initial: number;
    declare class C {
    }
    declare function fn(): void;
    declare enum E {
        A = 0
    }
    declare const annotated: string;
    export {};
    
==== consumer.d.ts (2 errors) ====
    import { f } from "./lib";
    import { N } from "./values";
    
    type Check<T extends U, U> = T;
    type Members = Check<typeof f, {
                         ~~~~~~~~
!!! error TS2344: Type 'typeof f' does not satisfy the constraint '{ last: string; shadowedValue: string; narrowed: string; default: number; errorCtor: ErrorConstructor; missing: undefined; fromScript: string; }'.
!!! error TS2344:   Types of property 'shadowedValue' are incompatible.
!!! error TS2344:     Type 'number' is not assignable to type 'string'.
        last: string;
        shadowedValue: string;
        narrowed: string;
        default: number;
        errorCtor: ErrorConstructor;
        missing: undefined;
        fromScript: string;
    }>;
    type Widened = Check<"2.0.0", typeof f.version & typeof f.importedVersion>;
                         ~~~~~~~
!!! error TS2344: Type '"2.0.0"' does not satisfy the constraint '"1.2.3"'.
    type Reassigned = Check<number, typeof f.n & typeof f.s>;
    type Namespaced = Check<typeof N, {
        f: { other: string; s: number };
        g: { other: string; s: number };
    }>;
    