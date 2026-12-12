// @allowJs: true
// @checkJs: true
// @module: esnext
// @target: esnext
// @noEmit: true
// @noTypesAndSymbols: true

// @filename: b.d.ts
export interface B {
    b: string;
}

// @filename: index.js
export const value = await /** @type {import("./b").B} */ ({ b: "" });
value.b.toUpperCase();
// @ts-expect-error
value.b.toFixed();
