// @strict: true
// @noEmit: true
// @target: esnext
interface MyIter {
    next(): IteratorYieldResult<string>;
    return(): IteratorReturnResult<number>;
}
declare const it: { [Symbol.iterator](): MyIter };
for (const x of it) {
    const n: number = x;
}
interface MyIter2 {
    next(): IteratorYieldResult<string>;
}
declare const it2: { [Symbol.iterator](): MyIter2 };
function* g() {
    const r = yield* it2;
    r.foo;
}
