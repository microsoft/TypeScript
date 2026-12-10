//// [tests/cases/compiler/declarationEmitExpandoNonIdentifierMembers.ts] ////

//// [lib.ts]
export const handler = () => 0;
handler.retries = 3;
handler["x-request-id"] = "abc";

//// [use.ts]
import { handler } from "./lib";
const n: number = handler();
const r: number = handler.retries;
const id: string = handler["x-request-id"];

//// [numericKey.ts]
export const numeric = () => 0;
numeric.retries = 3;
numeric[3] = true;

//// [symbolKey.ts]
export const sym: unique symbol = Symbol("s");
export const withSymbol = () => 0;
withSymbol.retries = 3;
withSymbol[sym] = 1;

//// [localSymbolKey.ts]
const localSym: unique symbol = Symbol("local");
export const withLocalSymbol = () => 0;
withLocalSymbol.retries = 3;
withLocalSymbol[localSym] = 1;

//// [importedSymbolKey.ts]
import { sym } from "./symbolKey";
export const withImportedSymbol = () => 0;
withImportedSymbol.retries = 3;
withImportedSymbol[sym] = 1;

//// [spaceKey.ts]
export const withSpace = () => 0;
withSpace.retries = 3;
withSpace["a b"] = 1;

//// [functionExpression.ts]
export const fnExpr = function () { return 0; };
fnExpr.retries = 3;
fnExpr["x-y"] = "a";

//// [nonIdentifierFirst.ts]
export const reversed = () => 0;
reversed["x-y"] = "a";
reversed.retries = 3;

//// [lateVisible.ts]
declare function wrap<T>(component: T): T;

const Arrow = () => 0;
Arrow.retries = 3;
Arrow["x-y"] = "a";

export const Wrapped = wrap(Arrow);

//// [identifierOnly.ts]
export const plain = () => 0;
plain.retries = 3;
plain.label = "a";

//// [mainJs.js]
export const jsHandler = () => 0;
jsHandler.retries = 3;
jsHandler["x-request-id"] = "abc";




//// [lib.d.ts]
export declare const handler: {
    (): number;
    retries: number;
    "x-request-id": string;
};
//// [use.d.ts]
export {};
//// [numericKey.d.ts]
export declare const numeric: {
    (): number;
    retries: number;
    3: boolean;
};
//// [symbolKey.d.ts]
export declare const sym: unique symbol;
export declare const withSymbol: {
    (): number;
    retries: number;
    [sym]: number;
};
//// [localSymbolKey.d.ts]
declare const localSym: unique symbol;
export declare const withLocalSymbol: {
    (): number;
    retries: number;
    [localSym]: number;
};
export {};
//// [importedSymbolKey.d.ts]
import { sym } from "./symbolKey";
export declare const withImportedSymbol: {
    (): number;
    retries: number;
    [sym]: number;
};
//// [spaceKey.d.ts]
export declare const withSpace: {
    (): number;
    retries: number;
    "a b": number;
};
//// [functionExpression.d.ts]
export declare const fnExpr: {
    (): number;
    retries: number;
    "x-y": string;
};
//// [nonIdentifierFirst.d.ts]
export declare const reversed: {
    (): number;
    "x-y": string;
    retries: number;
};
//// [lateVisible.d.ts]
declare const Arrow: {
    (): number;
    retries: number;
    "x-y": string;
};
export declare const Wrapped: typeof Arrow;
export {};
//// [identifierOnly.d.ts]
export declare function plain(): number;
export declare namespace plain {
    var retries: number;
    var label: string;
}
//// [mainJs.d.ts]
export declare const jsHandler: {
    (): number;
    retries: number;
    "x-request-id": string;
};
