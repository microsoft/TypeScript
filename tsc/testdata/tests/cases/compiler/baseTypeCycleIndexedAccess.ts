// @strict: true
// @noEmit: true

// @filename: types.ts
interface FromA { fromA: number; }
interface FromB { fromB: string; }
interface FromIdx { fromIdx: boolean; }
interface Box<T> { v: T; }
type ForceEval<T, K extends keyof T> = T[K] extends never ? Box<1> : Box<2>;
type ReadB<T, K extends keyof T> = T[K] & {};

// @filename: use.ts
declare const fromA: A["b"];
declare const fromB: ReadB<B, "a" | "b">;
const check: FromA | FromB = fromB;

// @filename: cycle.ts
// @ts-expect-error
interface C extends B, ForceEval<B, "a" | "b"> {}
// @ts-expect-error
interface A extends B { a: FromA; }
// @ts-expect-error
interface B extends A { b: FromB; [k: string]: FromIdx | FromA | FromB; }
