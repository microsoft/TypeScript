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
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _A_instances, _a, _A_fn, _A_o, _A_m, _A_sm, _C_instances, _C_p, _C_m;
class A {
    constructor() {
        _A_instances.add(this);
        _A_fn.set(this, void 0);
        _A_o.set(this, void 0);
    }
    test(a, b, g) {
        var _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12;
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_b = a, _A_instances, "m", _A_m), _b);
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_c = a, _A_instances, "m", _A_m), _c, 1, 2);
        (_d = f(a)) === null || _d === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_d, _A_instances, "m", _A_m), _d, f(1));
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_f = (() => { }).call.call(__classPrivateFieldGet(_e = a, _A_instances, "m", _A_m), _e), _A_instances, "m", _A_m), _f);
        (_h = a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_g = a, _A_instances, "m", _A_m), _g)) === null || _h === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_h, _A_instances, "m", _A_m), _h);
        (_j = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_o, "f")) === null || _j === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_j, _A_instances, "m", _A_m), _j);
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_k = __classPrivateFieldGet(a, _A_o, "f"), _A_instances, "m", _A_m), _k);
        (_l = b?.x) === null || _l === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_l, _A_instances, "m", _A_m), _l);
        b === null || b === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_m = b.x, _A_instances, "m", _A_m), _m);
        (_o = g?.()) === null || _o === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_o, _A_instances, "m", _A_m), _o);
        ((_q = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_p = a, _A_instances, "m", _A_m)) === null || _q === void 0 ? void 0 : (() => { }).call.bind(_q, _p))?.();
        ((_s = (_r = f(a)) === null || _r === void 0 ? void 0 : __classPrivateFieldGet(_r, _A_instances, "m", _A_m)) === null || _s === void 0 ? void 0 : (() => { }).call.bind(_s, _r))?.(1);
        ((_u = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_t = a, _A_fn, "f")) === null || _u === void 0 ? void 0 : (() => { }).call.bind(_u, _t))?.(1);
        (a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_fn, "f"))?.call(undefined, 1);
        ((_w = (_v = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_o, "f")) === null || _v === void 0 ? void 0 : __classPrivateFieldGet(_v, _A_instances, "m", _A_m)) === null || _w === void 0 ? void 0 : (() => { }).call.bind(_w, _v))?.();
        (_z = (_y = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_x = a, _A_instances, "m", _A_m)) === null || _y === void 0 ? void 0 : __classPrivateFieldGet((() => { }).call.call(_y, _x), _A_o, "f")) === null || _z === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_z, _A_instances, "m", _A_m), _z);
        (() => { }).call.call((a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_0 = a, _A_instances, "m", _A_m)), _0);
        ((_2 = (a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_1 = a, _A_instances, "m", _A_m))) === null || _2 === void 0 ? void 0 : (() => { }).call.bind(_2, _1))?.();
        ((_4 = (b === null || b === void 0 ? void 0 : __classPrivateFieldGet(_3 = b.x, _A_instances, "m", _A_m))) === null || _4 === void 0 ? void 0 : (() => { }).call.bind(_4, _3))?.(1);
        ((_7 = ((_5 = f(b)) === null || _5 === void 0 ? void 0 : __classPrivateFieldGet(_6 = _5.x, _A_instances, "m", _A_m))) === null || _7 === void 0 ? void 0 : (() => { }).call.bind(_7, _6))?.(1);
        (() => { }).call.bind((a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_8 = a, _A_instances, "m", _A_m)), _8) `x${1}`;
        _a === null || _a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_a, _a, "m", _A_sm), _a);
        (_9 = f(_a)) === null || _9 === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_9, _a, "m", _A_sm), _9);
        this === null || this === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(this, _A_instances, "m", _A_m), this);
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_10 = a, _A_instances, "m", _A_m), _10, a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_11 = a, _A_instances, "m", _A_m), _11), (_12 = b?.x) === null || _12 === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_12, _A_instances, "m", _A_m), _12));
    }
}
_a = A, _A_fn = new WeakMap(), _A_o = new WeakMap(), _A_instances = new WeakSet(), _A_m = function _A_m(...args) { return this; }, _A_sm = function _A_sm() { return this; };
class B {
    m() { return this; }
    get self() { return this; }
}
class C extends B {
    constructor() {
        super(...arguments);
        _C_instances.add(this);
        _C_p.set(this, 1);
    }
    test() {
        var _b, _c, _d, _e, _f;
        (_b = super.m) === null || _b === void 0 ? void 0 : __classPrivateFieldGet((() => { }).call.call(_b, this), _C_p, "f");
        (_c = super.self) === null || _c === void 0 ? void 0 : __classPrivateFieldGet(_c, _C_p, "f");
        (_d = super.self) === null || _d === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_d, _C_instances, "m", _C_m), _d);
        ((_f = ((_e = super.self) === null || _e === void 0 ? void 0 : __classPrivateFieldGet(_e, _C_instances, "m", _C_m))) === null || _f === void 0 ? void 0 : (() => { }).call.bind(_f, _e))?.();
    }
}
_C_p = new WeakMap(), _C_instances = new WeakSet(), _C_m = function _C_m() { return this; };
