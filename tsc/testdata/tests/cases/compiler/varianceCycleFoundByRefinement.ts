// @strict: true
// @noEmit: true
// @checkOrder: default, reverse, isolated, typesfirst

// Measuring G1 while G0 is in progress compares no instantiations of G2, as
// G0<G2<T>> relates as unknown, so G2 and G3 are found to be in the
// circularity only once the variances of G0 are known. Every assignment is
// an error, whichever type is measured first.

// @filename: types.ts
export interface G1<T> { a: G0<G2<T>> }
export interface G0<T> { b: G1<T>; v: T }
export interface G3<T> { x: G2<T>; a: G0<T>; w: (x: T) => void }
export interface G2<T> { y: G3<T> }

export namespace G2First {
    export interface G2<T> { y: G3<T> }
    export interface G1<T> { a: G0<G2<T>> }
    export interface G0<T> { b: G1<T>; v: T }
    export interface G3<T> { x: G2<T>; a: G0<T>; w: (x: T) => void }
}

// @filename: g2.ts
import { G2, G2First } from "./types";

declare const g2: G2<string>;
export const w: G2<string | boolean> = g2; // Error
declare const h2: G2First.G2<string>;
export const x: G2First.G2<string | boolean> = h2; // Error

// @filename: g0.ts
import { G0, G1, G2First } from "./types";

declare const g0: G0<string>;
export const a: G0<string | number> = g0; // Error
declare const g1: G1<string>;
export const b: G1<boolean> = g1; // Error
declare const h0: G2First.G0<string>;
export const c: G2First.G0<string | number> = h0; // Error
declare const h1: G2First.G1<string>;
export const d: G2First.G1<boolean> = h1; // Error
