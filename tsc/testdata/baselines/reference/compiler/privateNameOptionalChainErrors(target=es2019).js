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
var __classPrivateFieldSet = (this && this.__classPrivateFieldSet) || function (receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return (kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value)), value;
};
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _A_instances, _A_p, _A_m, _A_arr;
class A {
    constructor() {
        _A_instances.add(this);
        _A_p.set(this, 1);
        _A_arr.set(this, [1]);
    }
    test(a, obj) {
        var _a, _b, _c, _d, _e;
        __classPrivateFieldSet(a, _A_p, 1, "f");
        __classPrivateFieldSet(_a = a, _A_p, __classPrivateFieldGet(_a, _A_p, "f") + 1, "f");
        __classPrivateFieldSet(_b = a, _A_p, (_c = __classPrivateFieldGet(_b, _A_p, "f"), _c++, _c), "f");
        a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _A_p, "f");
        a === null || a === void 0 ? true : delete __classPrivateFieldGet(a, _A_instances, "m", _A_m);
        a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_arr, "f")[0] = 1;
        __classPrivateFieldSet(a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_d = a, _A_instances, "m", _A_m), _d), _A_p, 2, "f");
        ({ x: ({ set value(_a) { __classPrivateFieldSet(a, _A_p, _a, "f"); } }).value } = obj);
        [({ set value(_a) { __classPrivateFieldSet(a, _A_p, _a, "f"); } }).value] = obj;
        for (a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_p, "f") of []) { }
        (() => { }).call.bind(a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_e = a, _A_instances, "m", _A_m), _e) `x`;
        a === null || a === void 0 ? void 0 : a.;
        a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_p, "f").;
        new (a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_instances, "m", _A_m))();
    }
}
_A_p = new WeakMap(), _A_arr = new WeakMap(), _A_instances = new WeakSet(), _A_m = function _A_m() { return this; };
