//// [tests/cases/compiler/privateNameOptionalChainCall.ts] ////

//// [privateNameOptionalChainCall.ts]
declare function f<T>(x: T): T;

class A {
    #fn?: (...args: number[]) => void;
    #o?: A;
    #m(...args: unknown[]) { return this; }
    static #sm() { return this; }

    test(a?: A, b?: { x?: A }, g?: () => A | undefined) {
        a?.#m();
        a?.#m(1, 2);
        f(a)?.#m(f(1));
        a?.#m().#m();
        a?.#m()?.#m();
        a?.#o?.#m();
        a?.#o!.#m();
        b?.x?.#m();
        b?.x!.#m();
        g?.()?.#m();
        a?.#m?.();
        f(a)?.#m?.(1);
        a?.#fn?.(1);
        a?.#fn?.call(undefined, 1);
        a?.#o?.#m?.();
        a?.#m?.().#o?.#m();
        (a?.#m)!();
        (a?.#m)?.();
        (b?.x!.#m)?.(1);
        (f(b)?.x!.#m)?.(1);
        (a?.#m)!`x${1}`;
        A?.#sm();
        f(A)?.#sm();
        this?.#m();
        a?.#m(a?.#m(), b?.x?.#m());
    }
}

class B {
    m() { return this; }
    get self() { return this; }
}

class C extends B {
    #p = 1;
    #m() { return this; }
    test() {
        super.m?.().#p;
        super.self?.#p;
        super.self?.#m();
        (super.self?.#m)?.();
    }
}


//// [privateNameOptionalChainCall.js]
"use strict";
class A {
    #fn;
    #o;
    #m(...args) { return this; }
    static #sm() { return this; }
    test(a, b, g) {
        a?.#m();
        a?.#m(1, 2);
        f(a)?.#m(f(1));
        a?.#m().#m();
        a?.#m()?.#m();
        a?.#o?.#m();
        a?.#o.#m();
        b?.x?.#m();
        b?.x.#m();
        g?.()?.#m();
        a?.#m?.();
        f(a)?.#m?.(1);
        a?.#fn?.(1);
        a?.#fn?.call(undefined, 1);
        a?.#o?.#m?.();
        a?.#m?.().#o?.#m();
        (a?.#m)();
        (a?.#m)?.();
        (b?.x.#m)?.(1);
        (f(b)?.x.#m)?.(1);
        (a?.#m) `x${1}`;
        A?.#sm();
        f(A)?.#sm();
        this?.#m();
        a?.#m(a?.#m(), b?.x?.#m());
    }
}
class B {
    m() { return this; }
    get self() { return this; }
}
class C extends B {
    #p = 1;
    #m() { return this; }
    test() {
        super.m?.().#p;
        super.self?.#p;
        super.self?.#m();
        (super.self?.#m)?.();
    }
}
