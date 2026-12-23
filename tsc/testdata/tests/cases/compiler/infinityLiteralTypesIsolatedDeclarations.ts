// @target: esnext
// @strict: true
// @declaration: true
// @isolatedDeclarations: true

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
