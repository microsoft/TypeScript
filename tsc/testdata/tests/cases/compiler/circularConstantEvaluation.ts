// @strict: true
// @noEmit: true

// @filename: a.ts
import { b } from "./b";
export const a = `${b}`;

// @filename: b.ts
import { a } from "./a";
export const b = `${a}`;

// @filename: c.ts
import { E } from "./d";
export const c = E.X;

// @filename: d.ts
import { c } from "./c";
export enum E {
    X = c,
}

// @filename: base.ts
export const base = "x";

// @filename: use.ts
import { base } from "./base";
export const repeated = `${base}_${base}`;
