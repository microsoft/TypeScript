// @strict: true
// @noEmit: true
// @target: es2022
// @noTypesAndSymbols: true

// @filename: a.ts
type D = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
type U = `${D}${D}${D}${D}`;
type Chain<T, N extends unknown[] = []> = N["length"] extends 100 ? { value: T } : T extends string ? Chain<T, [...N, 0]> : never;
declare function make<T>(f: (x: T) => void): Chain<T>;
const big = make((x: U) => {});

// @filename: b.ts
declare function id<T>(x: T): T;
const y = id(big);
