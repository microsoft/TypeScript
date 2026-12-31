//// [tests/cases/conformance/importSource/importSource22.ts] ////

//// [index.ts]
import source a from "./a.wasm";
export const a = 1;

import source b from "./b.wasm";
export type b = typeof b;


//// [index.js]
export const a = 1;
