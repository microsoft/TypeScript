//// [tests/cases/compiler/declarationEmitDuplicatePackageSubpath.ts] ////

//// [package.json]
{ "name": "pkg", "version": "1.0.0", "exports": { ".": "./index.d.ts", "./utils/arrayable": "./utils/arrayable.d.ts" } }
//// [index.d.ts]
import type { Arrayable } from "./utils/arrayable";
export type Rules = Record<string, Arrayable<number>>;
//// [arrayable.d.ts]
export type Arrayable<T> = T | T[];

//// [package.json]
{ "name": "pkg", "version": "1.0.0", "exports": { ".": "./index.d.ts", "./utils/arrayable": "./utils/arrayable.d.ts" } }
//// [index.d.ts]
import type { Arrayable } from "./utils/arrayable";
export type Rules = Record<string, Arrayable<number>>;
//// [arrayable.d.ts]
export type Arrayable<T> = T | T[];

//// [first.ts]
import type { Rules } from "pkg";
export function first(rules: Rules) {
    return Object.values(rules)[0];
}

//// [index.ts]
export type { Rules } from "pkg";
export { first } from "../lib/first";




//// [first.d.ts]
import type { Rules } from "pkg";
export declare function first(rules: Rules): import("pkg/utils/arrayable").Arrayable<number>;
//// [index.d.ts]
export type { Rules } from "pkg";
export { first } from "../lib/first";
