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
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var _A_p, _B_instances, _a, _B_p, _B_o, _B_arr, _B_g_get, _B_s;
class A {
    constructor() {
        _A_p.set(this, 1);
    }
    m(a) {
        return a === null || a === void 0 ? void 0 : __classPrivateFieldGet(a, _A_p, "f");
    }
}
_A_p = new WeakMap();
class B {
    constructor() {
        _B_instances.add(this);
        _B_p.set(this, 1);
        _B_o.set(this, void 0);
        _B_arr.set(this, [1, 2]);
    }
    test(b, c, d) {
        var _b;
        var _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p;
        const r1 = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_p, "f");
        const r2 = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_instances, "a", _B_g_get);
        const r3 = (_c = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_o, "f")) === null || _c === void 0 ? void 0 : __classPrivateFieldGet(_c, _B_p, "f");
        const r4 = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(__classPrivateFieldGet(b, _B_o, "f"), _B_p, "f");
        const r5 = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_arr, "f")[0];
        const r6 = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_arr, "f").length;
        const r7 = (_d = c === null || c === void 0 ? void 0 : c.x) === null || _d === void 0 ? void 0 : __classPrivateFieldGet(_d, _B_p, "f");
        const r8 = c === null || c === void 0 ? void 0 : __classPrivateFieldGet(c.x, _B_p, "f");
        const r9 = (_e = d === null || d === void 0 ? void 0 : d["x"]) === null || _e === void 0 ? void 0 : __classPrivateFieldGet(_e, _B_p, "f");
        const r10 = (_f = f(b)) === null || _f === void 0 ? void 0 : __classPrivateFieldGet(_f, _B_p, "f");
        const r11 = (_h = (_g = f(b)) === null || _g === void 0 ? void 0 : __classPrivateFieldGet(_g, _B_o, "f")) === null || _h === void 0 ? void 0 : __classPrivateFieldGet(_h, _B_p, "f");
        const r12 = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_p, "f").toFixed();
        const r13 = _a === null || _a === void 0 ? void 0 : __classPrivateFieldGet(_a, _a, "f", _B_s);
        const r14 = this === null || this === void 0 ? void 0 : __classPrivateFieldGet(this, _B_p, "f");
        const r15 = (_b = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_p, "f")) !== null && _b !== void 0 ? _b : 0;
        const r16 = typeof (b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_p, "f"));
        const r17 = (_j = (b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_o, "f"))) === null || _j === void 0 ? void 0 : __classPrivateFieldGet(_j, _B_p, "f");
        const r18 = (_k = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_o, "f")) === null || _k === void 0 ? void 0 : __classPrivateFieldGet(_k, _B_arr, "f")[f(0)];
        const r19 = (_o = (_m = (_l = b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_o, "f")) === null || _l === void 0 ? void 0 : __classPrivateFieldGet(_l, _B_o, "f")) === null || _m === void 0 ? void 0 : __classPrivateFieldGet(_m, _B_o, "f")) === null || _o === void 0 ? void 0 : __classPrivateFieldGet(_o, _B_p, "f");
        if (b === null || b === void 0 ? void 0 : __classPrivateFieldGet(b, _B_p, "f")) {
            const n = __classPrivateFieldGet(b, _B_p, "f");
        }
        if ((_p = c === null || c === void 0 ? void 0 : c.x) === null || _p === void 0 ? void 0 : __classPrivateFieldGet(_p, _B_o, "f")) {
            const o = __classPrivateFieldGet(c.x, _B_o, "f");
        }
    }
}
_a = B, _B_p = new WeakMap(), _B_o = new WeakMap(), _B_arr = new WeakMap(), _B_instances = new WeakSet(), _B_g_get = function _B_g_get() { return __classPrivateFieldGet(this, _B_p, "f"); };
_B_s = { value: 2 };
