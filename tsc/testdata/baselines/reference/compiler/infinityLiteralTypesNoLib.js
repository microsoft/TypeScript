//// [tests/cases/compiler/infinityLiteralTypesNoLib.ts] ////

//// [infinityLiteralTypesNoLib.ts]
export type Pos = Infinity;
export type Neg = -Infinity;
export const p: Infinity = 1e999;
export const n: -Infinity = -1e999;
export const bad: Infinity = -1e999;


//// [infinityLiteralTypesNoLib.js]
export const p = 1e999;
export const n = -1e999;
export const bad = -1e999;


//// [infinityLiteralTypesNoLib.d.ts]
export type Pos = Infinity;
export type Neg = -Infinity;
export declare const p: Infinity;
export declare const n: -Infinity;
export declare const bad: Infinity;
