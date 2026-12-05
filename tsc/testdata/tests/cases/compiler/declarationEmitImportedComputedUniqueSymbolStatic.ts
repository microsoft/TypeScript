// @declaration: true
// @module: esnext
// @strict: true
// @noTypesAndSymbols: true

// @filename: statics.ts
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}

// @filename: main.ts
import { K, key } from "./statics";
export const obj = { k: K[key] } as const;

// @filename: aliased.ts
import { K, key as importedKey } from "./statics";
const key = "unrelated";
export const obj = { k: K[importedKey], key } as const;

// @filename: qualified-statics.ts
export declare namespace keys {
    const key: unique symbol;
}
export declare class Qualified {
    static readonly [keys.key]: unique symbol;
}

// @filename: qualified.ts
import { Qualified, keys as importedKeys } from "./qualified-statics";
export const obj = { k: Qualified[importedKeys.key] } as const;

// @filename: indexer.ts
import { key } from "./statics";
export declare function getKey(): typeof key;

// @filename: import-type.ts
import { K } from "./statics";
import { getKey } from "./indexer";
export const obj = { k: K[getKey()] } as const;
