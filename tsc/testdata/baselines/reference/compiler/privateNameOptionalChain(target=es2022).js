//// [tests/cases/compiler/privateNameOptionalChain.ts] ////

//// [privateNameOptionalChain.ts]
// https://github.com/microsoft/TypeScript/issues/42734

class A {
    #p = 1;
    m(a?: A) {
        return a?.#p;
    }
}

declare function f<T>(x: T): T;

class B {
    #p = 1;
    #o?: B;
    #arr = [1, 2];
    get #g() { return this.#p; }
    static #s = 2;

    test(b?: B, c?: { x?: B }, d?: { [key: string]: B | undefined }) {
        const r1: number | undefined = b?.#p;
        const r2 = b?.#g;
        const r3 = b?.#o?.#p;
        const r4 = b?.#o!.#p;
        const r5 = b?.#arr[0];
        const r6 = b?.#arr.length;
        const r7 = c?.x?.#p;
        const r8 = c?.x!.#p;
        const r9 = d?.["x"]?.#p;
        const r10 = f(b)?.#p;
        const r11 = f(b)?.#o?.#p;
        const r12 = b?.#p.toFixed();
        const r13 = B?.#s;
        const r14 = this?.#p;
        const r15 = b?.#p ?? 0;
        const r16 = typeof b?.#p;
        const r17 = (b?.#o)?.#p;
        const r18 = b?.#o?.#arr[f(0)];
        const r19 = b?.#o?.#o?.#o?.#p;
        if (b?.#p) {
            const n: number = b.#p;
        }
        if (c?.x?.#o) {
            const o: B = c.x.#o;
        }
    }
}


//// [privateNameOptionalChain.js]
"use strict";
// https://github.com/microsoft/TypeScript/issues/42734
class A {
    #p = 1;
    m(a) {
        return a?.#p;
    }
}
class B {
    #p = 1;
    #o;
    #arr = [1, 2];
    get #g() { return this.#p; }
    static #s = 2;
    test(b, c, d) {
        const r1 = b?.#p;
        const r2 = b?.#g;
        const r3 = b?.#o?.#p;
        const r4 = b?.#o.#p;
        const r5 = b?.#arr[0];
        const r6 = b?.#arr.length;
        const r7 = c?.x?.#p;
        const r8 = c?.x.#p;
        const r9 = d?.["x"]?.#p;
        const r10 = f(b)?.#p;
        const r11 = f(b)?.#o?.#p;
        const r12 = b?.#p.toFixed();
        const r13 = B?.#s;
        const r14 = this?.#p;
        const r15 = b?.#p ?? 0;
        const r16 = typeof b?.#p;
        const r17 = (b?.#o)?.#p;
        const r18 = b?.#o?.#arr[f(0)];
        const r19 = b?.#o?.#o?.#o?.#p;
        if (b?.#p) {
            const n = b.#p;
        }
        if (c?.x?.#o) {
            const o = c.x.#o;
        }
    }
}
