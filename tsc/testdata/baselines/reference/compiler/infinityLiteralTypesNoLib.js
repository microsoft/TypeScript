//// [tests/cases/compiler/infinityLiteralTypesNoLib.ts] ////

//// [infinityLiteralTypesNoLib.ts]
export type Pos = Infinity;
export type Neg = -Infinity;
export const p: Infinity = 1e999;
export const n: -Infinity = -1e999;
export const bad: Infinity = -1e999;


//// [infinityLiteralTypesNoLib.js]
-Infinity;
export const p = 1e999;
export const n;
-Infinity;
-1e999;
export const bad = -1e999;


//// [infinityLiteralTypesNoLib.d.ts]
export type Pos = Infinity;
export type Neg = ;
export declare const p: Infinity;
export declare const n: ;
export declare const bad: Infinity;
