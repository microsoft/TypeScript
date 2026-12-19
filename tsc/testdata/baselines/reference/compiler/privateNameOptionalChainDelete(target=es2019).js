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
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _A_o, _A_arr, _A_a;
class A {
    constructor() {
        _A_o.set(this, void 0);
        _A_arr.set(this, [1]);
        _A_a.set(this, void 0);
    }
    test(a) {
        var _a;
        var _b, _c;
        a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _A_o, "f").x;
        (a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _A_o, "f").x);
        (_a = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_o, "f")) === null || _a === void 0 ? true : delete _a.x;
        a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _A_arr, "f")[0];
        (_c = (_b = f(a)) === null || _b === void 0 ? void 0 : __classPrivateFieldGet(_b, _A_a, "f")) === null || _c === void 0 ? true : delete __classPrivateFieldGet(_c, _A_o, "f").x;
        const r = a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _A_o, "f").x;
    }
}
_A_o = new WeakMap(), _A_arr = new WeakMap(), _A_a = new WeakMap();
