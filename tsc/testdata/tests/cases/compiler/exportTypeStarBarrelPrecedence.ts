// @strict: true
// @noEmit: true
// @isolatedModules: true
// @module: esnext
// @moduleResolution: bundler

// @filename: values.ts
export const alpha = 1;
export class Gamma {}

// @filename: values2.ts
export const omega = 3;
export class Psi {}

// @filename: re-a.ts
export { alpha, Gamma } from "./values";

// @filename: re-b.ts
export { alpha, Gamma } from "./values";

// @filename: re-c.ts
export { alpha } from "./values";

// @filename: big.ts
export type * from "./re-b";
export type * from "./values2";

// @filename: order.ts
export type * from "./re-a";
import { alpha as w1 } from "./w1";
import { alpha as w2 } from "./w2";
import { alpha as w3 } from "./w3";
import { alpha as w4 } from "./w4";
import { alpha as w5 } from "./w5";
export { w1, w2, w3, w4, w5 };

// @filename: w1.ts
export * from "./order";
export * from "./big";

// @filename: w2.ts
export * from "./big";
export * from "./order";

// @filename: w3.ts
export * from "./order";
export type * from "./re-c";

// @filename: w4.ts
export type * from "./re-c";
export * from "./order";

// @filename: w5.ts
export type * from "./re-a";
export * from "./order";
