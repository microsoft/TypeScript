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
export declare function handler(): number;
export declare namespace handler {
    var retries: number;
}
//// [use.d.ts]
export {};
//// [numericKey.d.ts]
export declare function numeric(): number;
export declare namespace numeric {
    var retries: number;
}
//// [symbolKey.d.ts]
export declare const sym: unique symbol;
export declare function withSymbol(): number;
export declare namespace withSymbol {
    var retries: number;
}
//// [spaceKey.d.ts]
export declare function withSpace(): number;
export declare namespace withSpace {
    var retries: number;
}
//// [functionExpression.d.ts]
export declare function fnExpr(): number;
export declare namespace fnExpr {
    var retries: number;
}
//// [nonIdentifierFirst.d.ts]
export declare function reversed(): number;
export declare namespace reversed {
    var retries: number;
}
//// [lateVisible.d.ts]
declare function Arrow(): number;
declare namespace Arrow {
    var retries: number;
}
export declare const Wrapped: typeof Arrow;
export {};
//// [identifierOnly.d.ts]
export declare function plain(): number;
export declare namespace plain {
    var retries: number;
    var label: string;
}
//// [mainJs.d.ts]
export declare function jsHandler(): number;
export declare namespace jsHandler {
    var retries: number;
}
