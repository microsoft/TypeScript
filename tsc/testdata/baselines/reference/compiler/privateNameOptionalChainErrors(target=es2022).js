//// [tests/cases/compiler/privateNameOptionalChainErrors.ts] ////

//// [privateNameOptionalChainErrors.ts]
class A {
    #p = 1;
    #m() { return this; }
    #arr = [1];

    test(a?: A, obj?: any) {
        a?.#p = 1;
        a?.#p += 1;
        a?.#p++;
        delete a?.#p;
        delete a?.#m;
        a?.#arr[0] = 1;
        a?.#m().#p = 2;
        ({ x: a?.#p } = obj);
        [a?.#p] = obj;
        for (a?.#p of []) {}
        a?.#m`x`;
        a?.#unknown;
        a?.#p.#unknown;
        new (a?.#m)();
    }
}


//// [privateNameOptionalChainErrors.js]
"use strict";
class A {
    #p = 1;
    #m() { return this; }
    #arr = [1];
    test(a, obj) {
        a?.#p = 1;
        a?.#p += 1;
        a?.#p++;
        delete a?.#p;
        delete a?.#m;
        a?.#arr[0] = 1;
        a?.#m().#p = 2;
        ({ x: a?.#p } = obj);
        [a?.#p] = obj;
        for (a?.#p of []) { }
        (a?.#m) `x`;
        a?.#unknown;
        a?.#p.#unknown;
        new (a?.#m)();
    }
}
