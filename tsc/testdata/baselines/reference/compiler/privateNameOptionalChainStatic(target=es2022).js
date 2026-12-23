//// [tests/cases/compiler/privateNameOptionalChainStatic.ts] ////

//// [privateNameOptionalChainStatic.ts]
declare function f<T>(x: T): T;

class A {
    #p = 1;
    #m() { return this; }
    static #s = 1;
    static #sm() { return this; }

    p1 = f(this as A | undefined)?.#p;
    p2 = f(this as A | undefined)?.#m();
    p3 = (f(this as A | undefined)?.#m)?.();
    static s1 = this?.#s;
    static s2 = f(this as typeof A | undefined)?.#sm();
    static s3 = (this as typeof A | undefined)?.#sm?.();
    static s4 = A?.#s;
    static {
        A?.#s;
        this?.#sm();
        (this?.#sm)?.();
        f(this)?.#s;
    }
    m() {
        return () => A?.#sm();
    }
}

const C = class {
    #p = 1;
    static #s = 1;
    static s1 = this?.#s;
    static s2 = f(this as any)?.#s;
    static get(c?: InstanceType<typeof C>) { return c?.#p; }
};


//// [privateNameOptionalChainStatic.js]
"use strict";
class A {
    #p = 1;
    #m() { return this; }
    static #s = 1;
    static #sm() { return this; }
    p1 = f(this)?.#p;
    p2 = f(this)?.#m();
    p3 = (f(this)?.#m)?.();
    static s1 = this?.#s;
    static s2 = f(this)?.#sm();
    static s3 = this?.#sm?.();
    static s4 = A?.#s;
    static {
        A?.#s;
        this?.#sm();
        (this?.#sm)?.();
        f(this)?.#s;
    }
    m() {
        return () => A?.#sm();
    }
}
const C = class {
    #p = 1;
    static #s = 1;
    static s1 = this?.#s;
    static s2 = f(this)?.#s;
    static get(c) { return c?.#p; }
};
