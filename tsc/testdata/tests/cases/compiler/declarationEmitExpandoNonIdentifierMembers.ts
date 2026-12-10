// @declaration: true
// @emitDeclarationOnly: true
// @strict: true
// @allowJs: true
// @checkJs: true

// @filename: lib.ts
export const handler = () => 0;
handler.retries = 3;
handler["x-request-id"] = "abc";

// @filename: use.ts
import { handler } from "./lib";
const n: number = handler();
const r: number = handler.retries;
const id: string = handler["x-request-id"];

// @filename: numericKey.ts
export const numeric = () => 0;
numeric.retries = 3;
numeric[3] = true;

// @filename: symbolKey.ts
export const sym: unique symbol = Symbol("s");
export const withSymbol = () => 0;
withSymbol.retries = 3;
withSymbol[sym] = 1;

// @filename: localSymbolKey.ts
const localSym: unique symbol = Symbol("local");
export const withLocalSymbol = () => 0;
withLocalSymbol.retries = 3;
withLocalSymbol[localSym] = 1;

// @filename: importedSymbolKey.ts
import { sym } from "./symbolKey";
export const withImportedSymbol = () => 0;
withImportedSymbol.retries = 3;
withImportedSymbol[sym] = 1;

// @filename: spaceKey.ts
export const withSpace = () => 0;
withSpace.retries = 3;
withSpace["a b"] = 1;

// @filename: functionExpression.ts
export const fnExpr = function () { return 0; };
fnExpr.retries = 3;
fnExpr["x-y"] = "a";

// @filename: nonIdentifierFirst.ts
export const reversed = () => 0;
reversed["x-y"] = "a";
reversed.retries = 3;

// @filename: lateVisible.ts
declare function wrap<T>(component: T): T;

const Arrow = () => 0;
Arrow.retries = 3;
Arrow["x-y"] = "a";

export const Wrapped = wrap(Arrow);

// @filename: identifierOnly.ts
export const plain = () => 0;
plain.retries = 3;
plain.label = "a";

// @filename: mainJs.js
export const jsHandler = () => 0;
jsHandler.retries = 3;
jsHandler["x-request-id"] = "abc";
