// @strict: true
// @exactOptionalPropertyTypes: true
// @noEmit: true
// @target: es2020
// @noErrorTruncation: false

// @filename: a.ts
const mixed1: ("b" | "d" | number) & (string | 1 | 2) = "zzz";
const mixed2: (1 | 3 | string) & (number | "a" | "c") = "zzz";
const mixed3: (2n | 1 | "x" | boolean) & (bigint | number | true) = "zzz";
const three: ("a" | "b" | "c" | 1 | 2) & (string | 1 | 2 | 3) & ("c" | "b" | number) = "zzz";

const disjoint: ("a" | "b") & (1 | 2) = "zzz";

enum E { A, B, C }
enum S { X = "x", Y = "y" }
const enums1: (E.C | E.A | string) & (number | "q") = "zzz";
const enums2: (S.Y | S.X | 1) & (string | number) = "zzz";
const enums3: (E.B | "k") & (E | "k" | "m") = "zzz";

declare const s1: unique symbol;
declare const s2: unique symbol;
const symbols: (typeof s2 | typeof s1 | "k") & (symbol | "k" | "q") = "zzz";

type P = { a?: "x" | "y"; b?: "x" | "z" };
declare const p: P;
type M = typeof p.a;
declare function id<T>(x: T): T;
const missing1 = id<M & ("x" | undefined)>(undefined);
const missing2: { a?: "x" } = { a: missing1 };
const missing3: { a?: "x" } = { a: undefined as ("x" | undefined) & M };
const missing4: { a?: "x" } = { a: undefined as M & typeof p.b };
const missing5: { a?: "x" } = { a: undefined as M & ("x" | undefined) & ("x" | "y" | undefined) };
const missing6: (undefined | 1) & (number | null) = "zzz";
declare const left: { a: "x" | "y"; b: "x" | "y" };
declare const right: { a?: M & ("x" | undefined); b?: ("x" | undefined) & M };
const spread = { ...left, ...right };
const spreadA: number = spread.a;
const spreadB: number = spread.b;

type D = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type K3 = `${D}${D}${D}`;
type K3Five = `${D}${D}5`;
type K3Odd = `${D}${D}${"1" | "3" | "5" | "7" | "9"}`;
const large1: K3 & (K3Five | 7 | "x") = "zzz";
const large2: (K3 | 1) & (K3Odd | number) & (`${"1" | "2"}${D}${D}` | 2) = "zzz";
const large3: (K3 | 1) & (string | 2) & (`9${D}${D}` | number) = "zzz";
type BigOk = K3 & K3Odd extends K3Odd ? (K3Odd extends K3 & K3Odd ? true : false) : false;
const bigOk: BigOk = false;
