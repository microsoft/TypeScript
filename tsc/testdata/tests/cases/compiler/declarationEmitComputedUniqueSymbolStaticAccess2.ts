// @declaration: true
// @target: esnext
// @module: esnext

// @filename: statics.ts
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}

// @filename: helper.ts
import { K, key } from "./statics";
export const v = { k: K[key] } as const;

// @filename: main.ts
import { v } from "./helper";
export const obj = { k: v.k } as const;