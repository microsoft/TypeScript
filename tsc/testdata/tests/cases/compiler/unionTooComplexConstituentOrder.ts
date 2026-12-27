// @strict: true
// @noEmit: true
// @skipLibCheck: true
// @target: es2022

// @filename: lib.d.ts
declare class B { kind: string }
declare class S<K> { s: K }
declare class R<K> extends B { r: K }
type D = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type Ss = { [K in `${D}${D}`]: S<K> }[`${D}${D}`];
type Rs = { [K in `${D}${D}${D}`]: R<K> }[`${D}${D}${D}`];

// @filename: b.ts
export {};
declare const all: B | Ss | Rs;
export const arr = [all, all];

// @filename: a.ts
export {};
declare let w: B | Rs | Ss;
w;
