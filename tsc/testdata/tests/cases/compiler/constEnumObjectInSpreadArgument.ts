// @strict: true
// @noEmit: true
const enum E { A }
declare const t: [typeof E];
declare function f(x: unknown): void;
f(...t);
declare function g(...xs: unknown[]): void;
g(...t);
