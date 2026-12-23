//// [tests/cases/compiler/declarationEmitComputedUniqueSymbolStaticAccess2.ts] ////

//// [statics.ts]
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}

//// [helper.ts]
import { K, key } from "./statics";
export const v = { k: K[key] } as const;

//// [main.ts]
import { v } from "./helper";
export const obj = { k: v.k } as const;

//// [statics.js]
export {};
//// [helper.js]
import { K, key } from "./statics";
export const v = { k: K[key] };
//// [main.js]
import { v } from "./helper";
export const obj = { k: v.k };


//// [statics.d.ts]
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}
//// [helper.d.ts]
import { K, key } from "./statics";
export declare const v: {
    readonly k: (typeof K)[typeof key];
};
//// [main.d.ts]
export declare const obj: {
    readonly k: typeof import("./statics").K[typeof import("./statics").key];
};
