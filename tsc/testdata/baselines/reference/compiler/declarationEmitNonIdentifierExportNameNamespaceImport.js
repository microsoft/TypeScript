//// [tests/cases/compiler/declarationEmitNonIdentifierExportNameNamespaceImport.ts] ////

//// [dep.ts]
interface A { x: number }
interface C { y: number }
export { A as "a b", C as "a c", C as Ok };

//// [mid.ts]
import { "a b" as B, "a c" as C } from "./dep";
export declare function f(): B;
export declare function g(): C;

//// [main1.ts]
import * as dep from "./dep";
import { f } from "./mid";
export const v = f();

//// [main2.ts]
import * as dep from "./dep";
import { g } from "./mid";
export const w = g();

//// [inner.ts]
export declare function foo(): void;

//// [values.ts]
declare const sym: unique symbol;
declare function fn(): void;
declare enum E { A }
declare namespace N { const z: number; }
export { sym as "s t", fn as "f g", E as "c d", N as "n m" };
export * as "x y" from "./inner";

//// [valuesMid.ts]
import { "f g" as F, "c d" as E, "n m" as N, "x y" as X } from "./values";
export declare const fnRef: typeof F;
export declare const enumMember: E.A;
export declare const nested: typeof N.z;
export declare const viaNamespace: typeof X.foo;

//// [main3.ts]
import * as values from "./values";
export const k = { [values["s t"]]: 1 };
export const a = values["c d"].A;

//// [main4.ts]
import * as values from "./values";
import { fnRef, nested, viaNamespace } from "./valuesMid";
export const f = fnRef;
export const n = nested;
export const x = viaNamespace;

//// [main5.ts]
import * as values from "./values";
import { enumMember } from "./valuesMid";
export const e = enumMember;

//// [statics.ts]
export declare class S { static readonly "a b": unique symbol; }
export declare namespace M {
    class D { static readonly "c d": unique symbol; }
}

//// [staticsMid.ts]
import { S, M } from "./statics";
export const obj = { s: S["a b"], d: M.D["c d"] } as const;

//// [main6.ts]
import { obj } from "./staticsMid";
export const o = obj;


//// [dep.js]
export {};
//// [mid.js]
export {};
//// [main1.js]
import { f } from "./mid";
export const v = f();
//// [main2.js]
import { g } from "./mid";
export const w = g();
//// [inner.js]
export {};
//// [values.js]
export { sym as "s t", fn as "f g", E as "c d", N as "n m" };
import * as _a from "./inner";
export { _a as "x y" };
//// [valuesMid.js]
export {};
//// [main3.js]
import * as values from "./values";
export const k = { [values["s t"]]: 1 };
export const a = values["c d"].A;
//// [main4.js]
import { fnRef, nested, viaNamespace } from "./valuesMid";
export const f = fnRef;
export const n = nested;
export const x = viaNamespace;
//// [main5.js]
import { enumMember } from "./valuesMid";
export const e = enumMember;
//// [statics.js]
export {};
//// [staticsMid.js]
import { S, M } from "./statics";
export const obj = { s: S["a b"], d: M.D["c d"] };
//// [main6.js]
import { obj } from "./staticsMid";
export const o = obj;


//// [dep.d.ts]
interface A {
    x: number;
}
interface C {
    y: number;
}
export { A as "a b", C as "a c", C as Ok };
//// [mid.d.ts]
import { "a b" as B, "a c" as C } from "./dep";
export declare function f(): B;
export declare function g(): C;
//// [main2.d.ts]
import * as dep from "./dep";
export declare const w: dep.Ok;
//// [inner.d.ts]
export declare function foo(): void;
//// [values.d.ts]
declare const sym: unique symbol;
declare function fn(): void;
declare enum E {
    A
}
declare namespace N {
    const z: number;
}
export { sym as "s t", fn as "f g", E as "c d", N as "n m" };
export * as "x y" from "./inner";
//// [valuesMid.d.ts]
import { "f g" as F, "c d" as E, "n m" as N, "x y" as X } from "./values";
export declare const fnRef: typeof F;
export declare const enumMember: E.A;
export declare const nested: typeof N.z;
export declare const viaNamespace: typeof X.foo;
//// [main3.d.ts]
import * as values from "./values";
export declare const k: {
    [values["s t"]]: number;
};
export declare const a = values["c d"].A;
//// [main4.d.ts]
import * as values from "./values";
export declare const f: (typeof values)["f g"];
export declare const n: number;
export declare const x: (typeof values)["x y"]["foo"];
//// [statics.d.ts]
export declare class S {
    static readonly "a b": unique symbol;
}
export declare namespace M {
    class D {
        static readonly "c d": unique symbol;
    }
}
//// [staticsMid.d.ts]
import { S, M } from "./statics";
export declare const obj: {
    readonly s: (typeof S)["a b"];
    readonly d: (typeof M.D)["c d"];
};
//// [main6.d.ts]
export declare const o: {
    readonly s: typeof import("./statics").S["a b"];
    readonly d: typeof import("./statics").M.D["c d"];
};
