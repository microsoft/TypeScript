// @module: esnext
// @target: esnext
// @strict: true

// @filename: index.ts
import source a from "./a.wasm";
export const a = 1;

import source b from "./b.wasm";
export type b = typeof b;
