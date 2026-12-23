// @strict: true
// @noEmit: true
// @checkOrder: default, reverse, typesfirst

// The variances of G0 to G3 depend on each other, and each position moves up
// the variance lattice only after the positions it depends on did, so
// measuring them takes more passes than there are types. Every assignment
// below is an error: the type argument that changes is witnessed in each type.

interface G0<T, U> { next: (x: G1<T, U>) => void; value0(x: U): void; readonly value1: U; extra: G3<T, T>; }
interface G1<T, U> { next(fn: (x: G2<(T | null), U>) => void): void; }
interface G2<T, U> { next(): G3<T, U>; }
interface G3<T, U> { readonly next: G0<T, U>; }
declare const x_a0: G1<string | number, string | number>;
export const a0: G1<string | number, string | boolean> = x_a0; // Error
declare const x_a1: G2<string, boolean>;
export const a1: G2<boolean, boolean> = x_a1; // Error
declare const x_a2: G3<string, never>;
export const a2: G3<boolean, never> = x_a2; // Error
declare const x_a3: G0<string, boolean>;
export const a3: G0<boolean, boolean> = x_a3; // Error
declare const x_a4: G0<string, string>;
export const a4: G0<boolean, string> = x_a4; // Error
