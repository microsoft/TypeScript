// @strict: true
// @noEmit: true
// @target: es2022

// @filename: m.ts
type D = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
export type M = { [K in D as `${K}${K}${K}${K}${K}`]: number };

// @filename: a.ts
import type { M } from "./m";
export const a: `x_${M}` = "" as any;

// @filename: b.ts
import type { M } from "./m";
export const b: `x_${M}` = "" as any;
