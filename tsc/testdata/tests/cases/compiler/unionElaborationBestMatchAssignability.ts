// @strict: true
// @noEmit: true
declare const s: string;
type A = { kind: "a"; v: number; q: number };
type B = { kind: "b"; w: number };
type C = { kind: string; v: string };
const x: A | B | C = { kind: s, v: 1, q: 1 };
