// @strict: true
// @noEmit: true

// @filename: index.ts
type Force<T, K extends keyof T> = T[K] extends never ? 1 : 2;
type Read<T, K extends keyof T> = T[K] & {};
type B = { a: 1; b: 2; [k: string]: Force<B, "a" | "b"> | 1 | 2 };
declare const value: Read<B, "a" | "b">;
export const check: 1 | 2 = value;
