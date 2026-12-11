// @strict: true
// @noEmit: true
// @target: es2020
// @skipLibCheck: true

// @filename: excess.ts
declare let t: { [n: number]: number };
t = { "\uD800": 1 };
t = { "1\uD800": 1 };
t = { "\uDC00": 1 };
t = { " \uD800 ": 1 };
const r: Record<number, 1> = { "\uD800": 1, 0: 1 };
const s: { [k: `${number}`]: 1 } = { "\uDBFF": 1 };
declare const n: { [k: number]: number };
const xs = [n, { "\uD800": 1 }];
const y: "z" = xs;
export {};

// @filename: union.ts
declare const u: { [n: number]: 1; [k: string]: 0 | 1 } | { "\uD800": 2 };
const a: "z" = u["\uD800"];
declare const w: { [n: number]: 1; [k: string]: 0 | 1 } | { "1\uDBFF": 2 };
const b: "z" = w["1\uDBFF"];
export {};

// @filename: template.ts
type A = "\uD800" extends `${number}` ? 1 : 0;
type B = "1\uD800" extends `${number}` ? 1 : 0;
const a: [A, B] = [2, 2];
type N<S> = S extends `${infer X extends number}` ? X : never;
const n: [N<"\uD800">, N<"\uDC00 ">] = 1;
export {};

// @filename: members.ts
enum E { "\uD800" = 1, "a\uDC00" = 2 }
const e: "z" = E["\uD800"];
interface I { [n: number]: string; "\uD800": string }
interface J extends I { "5\uDBFF": string }
const j: "z" = null! as J;
declare const arr: number[];
const x: "z" = arr["\uD800"];
export {};
