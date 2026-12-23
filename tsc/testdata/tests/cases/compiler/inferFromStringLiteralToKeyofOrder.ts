// @strict: true
// @noEmit: true
// @checkOrder: default, typesfirst, editorfirst, reverse, isolated

// Inferring from a string literal or `string` to `keyof T` synthesizes an
// anonymous object type for `T` and interns it by the key type, so repeated
// inferences from the same key type produce the same type and union ordering
// proceeds to subsequent type arguments in every check order.

interface Pair<A, B> { a: A; b: B }
declare function f<T, const U>(k: keyof T, u: U): Pair<T, U>;
declare const cond: boolean;

const x = f("a", 1);
const y = f("a", 2);
const z = cond ? x : y;

const u = f("" as string, 1);
const v = f("" as string, 2);
const w = cond ? u : v;

// Distinct sets of literals infer distinct types, even when a literal
// contains the characters that separate them in the interning key.
declare function g<T>(k: keyof T): T;
const p = g("a\0\0b");
const q = g("a" as "a" | "b");
const r: { a: any; b: any } = q;

// Literals with the same value from different enums make one property.
enum E { A = "a" }
enum F { A = "a" }
const s = g(null! as E.A | F.A);
const t = g(F.A);
const st = cond ? s : t;

// Inferred object types with overlapping string literal keys share the member
// symbol for the common key when destructured from a union.
declare const k1: "a" | "b";
declare const k2: "a" | "c";
const ab = g(k1);
const ac = g(k2);
declare const input: (typeof ab | typeof ac) & { b?: any; c?: any };
const { b, c, ...rest } = input;
