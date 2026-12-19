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
        var _b, _c, _d, _e, _f, _g, _h, _j;
        var _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16, _17, _18, _19, _20;
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_k = a, _A_instances, "m", _A_m), _k);
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_l = a, _A_instances, "m", _A_m), _l, 1, 2);
        (_m = f(a)) === null || _m === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_m, _A_instances, "m", _A_m), _m, f(1));
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_p = (() => { }).call.call(__classPrivateFieldGet(_o = a, _A_instances, "m", _A_m), _o), _A_instances, "m", _A_m), _p);
        (_r = a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_q = a, _A_instances, "m", _A_m), _q)) === null || _r === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_r, _A_instances, "m", _A_m), _r);
        (_s = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_o, "f")) === null || _s === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_s, _A_instances, "m", _A_m), _s);
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_t = __classPrivateFieldGet(a, _A_o, "f"), _A_instances, "m", _A_m), _t);
        (_u = b === null || b === void 0 ? void 0 : b.x) === null || _u === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_u, _A_instances, "m", _A_m), _u);
        b === null || b === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_v = b.x, _A_instances, "m", _A_m), _v);
        (_w = g === null || g === void 0 ? void 0 : g()) === null || _w === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_w, _A_instances, "m", _A_m), _w);
        (_b = (_y = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_x = a, _A_instances, "m", _A_m)) === null || _y === void 0 ? void 0 : (() => { }).call.bind(_y, _x)) === null || _b === void 0 ? void 0 : _b();
        (_c = (_0 = (_z = f(a)) === null || _z === void 0 ? void 0 : __classPrivateFieldGet(_z, _A_instances, "m", _A_m)) === null || _0 === void 0 ? void 0 : (() => { }).call.bind(_0, _z)) === null || _c === void 0 ? void 0 : _c(1);
        (_d = (_2 = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_1 = a, _A_fn, "f")) === null || _2 === void 0 ? void 0 : (() => { }).call.bind(_2, _1)) === null || _d === void 0 ? void 0 : _d(1);
        (_e = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_fn, "f")) === null || _e === void 0 ? void 0 : _e.call(undefined, 1);
        (_f = (_4 = (_3 = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_o, "f")) === null || _3 === void 0 ? void 0 : __classPrivateFieldGet(_3, _A_instances, "m", _A_m)) === null || _4 === void 0 ? void 0 : (() => { }).call.bind(_4, _3)) === null || _f === void 0 ? void 0 : _f();
        (_7 = (_6 = a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_5 = a, _A_instances, "m", _A_m)) === null || _6 === void 0 ? void 0 : __classPrivateFieldGet((() => { }).call.call(_6, _5), _A_o, "f")) === null || _7 === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_7, _A_instances, "m", _A_m), _7);
        (() => { }).call.call((a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_8 = a, _A_instances, "m", _A_m)), _8);
        (_g = (_10 = (a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_9 = a, _A_instances, "m", _A_m))) === null || _10 === void 0 ? void 0 : (() => { }).call.bind(_10, _9)) === null || _g === void 0 ? void 0 : _g();
        (_h = (_12 = (b === null || b === void 0 ? void 0 : __classPrivateFieldGet(_11 = b.x, _A_instances, "m", _A_m))) === null || _12 === void 0 ? void 0 : (() => { }).call.bind(_12, _11)) === null || _h === void 0 ? void 0 : _h(1);
        (_j = (_15 = ((_13 = f(b)) === null || _13 === void 0 ? void 0 : __classPrivateFieldGet(_14 = _13.x, _A_instances, "m", _A_m))) === null || _15 === void 0 ? void 0 : (() => { }).call.bind(_15, _14)) === null || _j === void 0 ? void 0 : _j(1);
        (() => { }).call.bind((a === null || a === void 0 ? void 0 : __classPrivateFieldGet(_16 = a, _A_instances, "m", _A_m)), _16) `x${1}`;
        _a === null || _a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_a, _a, "m", _A_sm), _a);
        (_17 = f(_a)) === null || _17 === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_17, _a, "m", _A_sm), _17);
        this === null || this === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(this, _A_instances, "m", _A_m), this);
        a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_18 = a, _A_instances, "m", _A_m), _18, a === null || a === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_19 = a, _A_instances, "m", _A_m), _19), (_20 = b === null || b === void 0 ? void 0 : b.x) === null || _20 === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_20, _A_instances, "m", _A_m), _20));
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
        var _b;
        var _c, _d, _e, _f, _g;
        (_c = super.m) === null || _c === void 0 ? void 0 : __classPrivateFieldGet((() => { }).call.call(_c, this), _C_p, "f");
        (_d = super.self) === null || _d === void 0 ? void 0 : __classPrivateFieldGet(_d, _C_p, "f");
        (_e = super.self) === null || _e === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_e, _C_instances, "m", _C_m), _e);
        (_b = (_g = ((_f = super.self) === null || _f === void 0 ? void 0 : __classPrivateFieldGet(_f, _C_instances, "m", _C_m))) === null || _g === void 0 ? void 0 : (() => { }).call.bind(_g, _f)) === null || _b === void 0 ? void 0 : _b();
    }
}
_C_p = new WeakMap(), _C_instances = new WeakSet(), _C_m = function _C_m() { return this; };
