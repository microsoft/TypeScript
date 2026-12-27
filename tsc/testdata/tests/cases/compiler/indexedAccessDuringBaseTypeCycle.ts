// @strict: true
// @noEmit: true

// @filename: index.ts
interface FromA { fromA: number; }
interface FromB { fromB: string; }
interface FromIdx { fromIdx: boolean; }
interface Box<T> { v: T; }
type ForceEval<T, K extends keyof T> = T[K] extends never ? Box<1> : Box<2>;
type ReadB<T, K extends keyof T> = T[K] & {};

declare const _pre: FromA | FromB | FromIdx;

// @ts-expect-error
interface C extends B, ForceEval<B, "a" | "b"> {}
// @ts-expect-error
interface A extends B { a: FromA; }
// @ts-expect-error
interface B extends A { b: FromB; [k: string]: FromIdx | FromA | FromB; }

declare const after: ReadB<B, "a" | "b">;
export const check: FromA | FromB = after;
