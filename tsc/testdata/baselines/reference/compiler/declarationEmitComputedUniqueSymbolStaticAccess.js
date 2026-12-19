//// [tests/cases/compiler/declarationEmitComputedUniqueSymbolStaticAccess.ts] ////

//// [statics.ts]
export declare const key: unique symbol;
export declare class K {
    static readonly [key]: unique symbol;
}

//// [main.ts]
import { K, key } from "./statics";
export const obj = { k: K[key] } as const;

//// [statics.js]
export {};
//// [main.js]
import { K, key } from "./statics";
export const obj = { k: K[key] };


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
