// @strict: true
// @noEmit: true
function f<T extends number[]>(t: T) {
    const o: { a: string } = { a: "" };
    let s: string = "";
    [o["a"]] = t;
    [s] = t;
}
function g<T extends [number, ...string[]]>(t: T) {
    const o: { a: string } = { a: "" };
    [, o["a"]] = t;
}
