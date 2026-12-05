// @declaration: true
// @target: esnext
// @module: esnext

// @filename: statics.ts
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}

// @filename: main.ts
import { K, key } from "./statics";
export const obj = { k: K[key] } as const;