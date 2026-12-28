// @strict: true
// @noEmit: true
// @noTypesAndSymbols: true

// 4608 distinct types and 486 subtypes of the first one. After 100000 checks,
// the estimate is 1002756 checks, just above the limit of 1000000.

type D6 = 0 | 1 | 2 | 3 | 4 | 5;
type D8 = D6 | 6 | 7;
type D9 = D8 | 8;
type A = `${D8}${D8}${D8}${D9}`;
type B = `${D6}${D9}${D9}`;
declare const a: { [K in A]: { k: K } }[A];
declare const b: { [K in B]: { k: "0000"; x: K } }[B];
export const list = [a, b];
