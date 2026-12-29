// @module: commonjs

// Regression test for https://github.com/microsoft/TypeScript/issues/66066.
// A method inside an object destructuring assignment has no assignment target,
// and used to crash the CommonJS emit with a nil pointer dereference.

let x = 1;
export { x };
({ x, m() {} } = { x: 2, m() {} });

declare const value: { x: number; y: number; m(): void };
let rest: object;
({ x, m() {}, ...rest } = value);
