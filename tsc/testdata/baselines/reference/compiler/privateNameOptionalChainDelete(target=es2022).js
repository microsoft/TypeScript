//// [tests/cases/compiler/privateNameOptionalChainDelete.ts] ////

//// [privateNameOptionalChainDelete.ts]
declare function f<T>(x: T): T;

class A {
    #o?: { x?: number };
    #arr = [1];
    #a?: A;

    test(a?: A) {
        delete a?.#o!.x;
        delete (a?.#o!.x);
        delete a?.#o?.x;
        delete a?.#arr[0];
        delete f(a)?.#a?.#o!.x;
        const r: boolean = delete a?.#o!.x;
    }
}


//// [privateNameOptionalChainDelete.js]
"use strict";
class A {
    #o;
    #arr = [1];
    #a;
    test(a) {
        delete a?.#o.x;
        delete (a?.#o.x);
        delete a?.#o?.x;
        delete a?.#arr[0];
        delete f(a)?.#a?.#o.x;
        const r = delete a?.#o.x;
    }
}
