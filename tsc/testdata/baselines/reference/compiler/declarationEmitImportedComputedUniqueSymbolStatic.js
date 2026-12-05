//// [tests/cases/compiler/declarationEmitImportedComputedUniqueSymbolStatic.ts] ////

//// [statics.ts]
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}

//// [main.ts]
import { K, key } from "./statics";
export const obj = { k: K[key] } as const;

//// [aliased.ts]
import { K, key as importedKey } from "./statics";
const key = "unrelated";
export const obj = { k: K[importedKey], key } as const;

//// [qualified-statics.ts]
export declare namespace keys {
    const key: unique symbol;
}
export declare class Qualified {
    static readonly [keys.key]: unique symbol;
}

//// [qualified.ts]
import { Qualified, keys as importedKeys } from "./qualified-statics";
export const obj = { k: Qualified[importedKeys.key] } as const;

//// [indexer.ts]
import { key } from "./statics";
export declare function getKey(): typeof key;

//// [import-type.ts]
import { K } from "./statics";
import { getKey } from "./indexer";
export const obj = { k: K[getKey()] } as const;


//// [statics.js]
export {};
//// [main.js]
import { K, key } from "./statics";
export const obj = { k: K[key] };
//// [aliased.js]
import { K, key as importedKey } from "./statics";
const key = "unrelated";
export const obj = { k: K[importedKey], key };
//// [qualified-statics.js]
export {};
//// [qualified.js]
import { Qualified, keys as importedKeys } from "./qualified-statics";
export const obj = { k: Qualified[importedKeys.key] };
//// [indexer.js]
export {};
//// [import-type.js]
import { K } from "./statics";
import { getKey } from "./indexer";
export const obj = { k: K[getKey()] };


//// [statics.d.ts]
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}
//// [main.d.ts]
import { K, key } from "./statics";
export declare const obj: {
    readonly k: (typeof K)[typeof key];
};
//// [aliased.d.ts]
import { K, key as importedKey } from "./statics";
export declare const obj: {
    readonly k: (typeof K)[typeof importedKey];
    readonly key: "unrelated";
};
//// [qualified-statics.d.ts]
export declare namespace keys {
    const key: unique symbol;
}
export declare class Qualified {
    static readonly [keys.key]: unique symbol;
}
//// [qualified.d.ts]
import { Qualified, keys as importedKeys } from "./qualified-statics";
export declare const obj: {
    readonly k: (typeof Qualified)[typeof importedKeys.key];
};
//// [indexer.d.ts]
import { key } from "./statics";
export declare function getKey(): typeof key;
//// [import-type.d.ts]
import { K } from "./statics";
export declare const obj: {
    readonly k: (typeof K)[typeof import("./statics").key];
};
