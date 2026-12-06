// @declaration: true
// @Filename: /dep.ts
interface A { x: number }
interface C { y: number }
export { A as "a b", C as "a c", C as Ok };

// @Filename: /mid.ts
import { "a b" as B, "a c" as C } from "./dep";
export declare function f(): B;
export declare function g(): C;

// @Filename: /main1.ts
import * as dep from "./dep";
import { f } from "./mid";
export const v = f();

// @Filename: /main2.ts
import * as dep from "./dep";
import { g } from "./mid";
export const w = g();

// @Filename: /inner.ts
export declare function foo(): void;

// @Filename: /values.ts
declare const sym: unique symbol;
declare function fn(): void;
declare enum E { A }
declare namespace N { const z: number; }
export { sym as "s t", fn as "f g", E as "c d", N as "n m" };
export * as "x y" from "./inner";

// @Filename: /valuesMid.ts
import { "f g" as F, "c d" as E, "n m" as N, "x y" as X } from "./values";
export declare const fnRef: typeof F;
export declare const enumMember: E.A;
export declare const nested: typeof N.z;
export declare const viaNamespace: typeof X.foo;

// @Filename: /main3.ts
import * as values from "./values";
export const k = { [values["s t"]]: 1 };
export const a = values["c d"].A;

// @Filename: /main4.ts
import * as values from "./values";
import { fnRef, nested, viaNamespace } from "./valuesMid";
export const f = fnRef;
export const n = nested;
export const x = viaNamespace;

// @Filename: /main5.ts
import * as values from "./values";
import { enumMember } from "./valuesMid";
export const e = enumMember;

// @Filename: /statics.ts
export declare class S { static readonly "a b": unique symbol; }
export declare namespace M {
    class D { static readonly "c d": unique symbol; }
}

// @Filename: /staticsMid.ts
import { S, M } from "./statics";
export const obj = { s: S["a b"], d: M.D["c d"] } as const;

// @Filename: /main6.ts
import { obj } from "./staticsMid";
export const o = obj;
