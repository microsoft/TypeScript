// @strict: true
// @noEmit: true

// Instantiating a generic interface over union constituents produces distinct
// instantiation expression types sharing the source declaration and expression
// node, distinguished by their source types, with each union in both orders.
interface F<T> { <U>(): [T, U] }
declare const f1: F<string> | F<number>;
declare const f2: F<number> | F<string>;
export const g1 = f1<boolean>;
export const g2 = f2<boolean>;

// Constituents that resolve to the same source object type share a single
// instantiation expression type.
export function sameSource<T extends F<string>>(f: T | F<string>, h: F<string> | (F<string> & { a: number })) {
    const a = f<boolean>;
    const b = h<boolean>;
    return { a, b };
}
