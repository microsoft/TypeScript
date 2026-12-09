//// [tests/cases/compiler/infinityLiteralTypesIsolatedDeclarations.ts] ////

//// [infinityLiteralTypesIsolatedDeclarations.ts]
export const negConst = -1e500 as const;
export const posConst = 1e500 as const;
export const negBig = -1e999;
export const posBig = 1e999;
export const obj = {
    [-1e500]: 1,
    [1e500]: 2,
};
export type Pos = Infinity;
export type Neg = -Infinity;
export const typed: Infinity | -Infinity = -1e999;


//// [infinityLiteralTypesIsolatedDeclarations.js]
export const negConst = -1e500;
export const posConst = 1e500;
export const negBig = -1e999;
export const posBig = 1e999;
export const obj = {
    [-1e500]: 1,
    [1e500]: 2,
};
-Infinity;
export const typed;
-Infinity;
-1e999;


//// [infinityLiteralTypesIsolatedDeclarations.d.ts]
export declare const negConst: -Infinity;
export declare const posConst: Infinity;
export declare const negBig = -Infinity;
export declare const posBig = Infinity;
export declare const obj: {
    [-Infinity]: number;
    Infinity: number;
};
export type Pos = Infinity;
export type Neg = ;
export declare const typed: Infinity | ;
