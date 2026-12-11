// @target: esnext
// @module: preserve
// @strict: true
// @declaration: true
// @emitDeclarationOnly: true
// @noTypesAndSymbols: true
// @noImplicitReferences: true
// @rootDir: /

// @filename: /app/node_modules/pkg/package.json
{ "name": "pkg", "version": "1.0.0", "exports": { ".": "./index.d.ts", "./utils/arrayable": "./utils/arrayable.d.ts" } }
// @filename: /app/node_modules/pkg/index.d.ts
import type { Arrayable } from "./utils/arrayable";
export type Rules = Record<string, Arrayable<number>>;
// @filename: /app/node_modules/pkg/utils/arrayable.d.ts
export type Arrayable<T> = T | T[];

// @filename: /lib/node_modules/pkg/package.json
{ "name": "pkg", "version": "1.0.0", "exports": { ".": "./index.d.ts", "./utils/arrayable": "./utils/arrayable.d.ts" } }
// @filename: /lib/node_modules/pkg/index.d.ts
import type { Arrayable } from "./utils/arrayable";
export type Rules = Record<string, Arrayable<number>>;
// @filename: /lib/node_modules/pkg/utils/arrayable.d.ts
export type Arrayable<T> = T | T[];

// @filename: /lib/first.ts
import type { Rules } from "pkg";
export function first(rules: Rules) {
    return Object.values(rules)[0];
}

// @filename: /app/index.ts
export type { Rules } from "pkg";
export { first } from "../lib/first";
