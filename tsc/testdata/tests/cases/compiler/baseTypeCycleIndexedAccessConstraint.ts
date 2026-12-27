// @strict: true
// @noEmit: true

// @filename: types.ts
type Dict = { [k: string]: Box<1> };
interface Box<T> { }
type RequireString<T extends string> = T;

// @filename: use.ts
function f<K extends "a" | "b">() {
    interface C extends Box<Dict[B[K]]> {
        check: RequireString<B[K]>;
    }
    let x!: B[K];
    return x.length;
}

// @filename: cycle.ts
// @ts-expect-error
interface A extends B { a: "fromA"; }
// @ts-expect-error
interface B extends A { b: "fromB"; [k: string]: "fromA" | "fromB" | boolean; }
