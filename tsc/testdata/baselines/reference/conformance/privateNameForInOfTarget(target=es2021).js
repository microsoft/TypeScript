//// [tests/cases/conformance/classes/members/privateNames/privateNameForInOfTarget.ts] ////

//// [privateNameForInOfTarget.ts]
class A {
    #x: any = 0;
    #y: any = 0;
    set #accessor(value: any) { this.#y = value; }
    get #accessor() { return this.#y; }

    run(o: object) {
        for (this.#x of [11]) {}
        for (this.#x in o) {}
        for ((this.#x) of [12]) {}
        return this.#x;
    }

    receiver(o: A) {
        let calls = 0;
        const get = () => { calls++; return o; };
        for (get().#x of [10, 20]) {}
        for (o.#x in { k: 1 }) {}
        return { calls, value: o.#x };
    }

    accessor() {
        for (this.#accessor of [1, 2, 3]) {}
        return this.#accessor;
    }

    pattern() {
        for ([this.#x, this.#y] of [[1, 2]]) {}
        for ({ x: this.#x, y: this.#y } of [{ x: 3, y: 4 }]) {}
        let y: any;
        for ([y = this.#x] of [[]]) {}
        return [this.#x, this.#y, y];
    }

    async asyncTargets() {
        for await (this.#x of [1, 2]) {}
        for await ([this.#x, this.#y] of [[3, 4]]) {}
        for await ({ x: this.#x } of [{ x: 5 }]) {}
        return [this.#x, this.#y];
    }

    shadow(o: A) {
        for (o.#x of [5]) {
            let o: A;
        }
        return o.#x;
    }
}

class B {
    static #x: any = 0;

    static run() {
        for (B.#x of [1, 2]) {}
        return B.#x;
    }
}

class Ordering {
    #x = 0;

    static test(a: Ordering, b: Ordering) {
        let o = a;
        const get = () => o;
        [o, get().#x] = [b, 7];
        for ([o, get().#x] of [[b, 7] as [Ordering, number]]) {}
        for ({ o, x: get().#x } of [{ o: b, x: 7 }]) {}
        return [a.#x, b.#x];
    }
}


//// [privateNameForInOfTarget.js]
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
var _A_instances, _A_x, _A_y, _A_accessor_set, _A_accessor_get, _a, _B_x, _Ordering_x;
class A {
    constructor() {
        _A_instances.add(this);
        _A_x.set(this, 0);
        _A_y.set(this, 0);
    }
    run(o) {
        var _b, _c, _d;
        for ((_b = this, ({ set value(_e) { __classPrivateFieldSet(_b, _A_x, _e, "f"); } })).value of [11]) { }
        for ((_c = this, ({ set value(_e) { __classPrivateFieldSet(_c, _A_x, _e, "f"); } })).value in o) { }
        for (((_d = this, ({ set value(_e) { __classPrivateFieldSet(_d, _A_x, _e, "f"); } })).value) of [12]) { }
        return __classPrivateFieldGet(this, _A_x, "f");
    }
    receiver(o) {
        var _b;
        let calls = 0;
        const get = () => { calls++; return o; };
        for ((_b = get(), ({ set value(_c) { __classPrivateFieldSet(_b, _A_x, _c, "f"); } })).value of [10, 20]) { }
        for (({ set value(_c) { __classPrivateFieldSet(o, _A_x, _c, "f"); } }).value in { k: 1 }) { }
        return { calls, value: __classPrivateFieldGet(o, _A_x, "f") };
    }
    accessor() {
        var _b;
        for ((_b = this, ({ set value(_c) { __classPrivateFieldSet(_b, _A_instances, _c, "a", _A_accessor_set); } })).value of [1, 2, 3]) { }
        return __classPrivateFieldGet(this, _A_instances, "a", _A_accessor_get);
    }
    pattern() {
        var _b, _c, _d, _e;
        for ([(_b = this, ({ set value(_f) { __classPrivateFieldSet(_b, _A_x, _f, "f"); } })).value, (_c = this, ({ set value(_f) { __classPrivateFieldSet(_c, _A_y, _f, "f"); } })).value] of [[1, 2]]) { }
        for ({ x: (_d = this, ({ set value(_f) { __classPrivateFieldSet(_d, _A_x, _f, "f"); } })).value, y: (_e = this, ({ set value(_f) { __classPrivateFieldSet(_e, _A_y, _f, "f"); } })).value } of [{ x: 3, y: 4 }]) { }
        let y;
        for ([y = __classPrivateFieldGet(this, _A_x, "f")] of [[]]) { }
        return [__classPrivateFieldGet(this, _A_x, "f"), __classPrivateFieldGet(this, _A_y, "f"), y];
    }
    async asyncTargets() {
        var _b, _c, _d, _e;
        for await ((_b = this, ({ set value(_f) { __classPrivateFieldSet(_b, _A_x, _f, "f"); } })).value of [1, 2]) { }
        for await ([(_c = this, ({ set value(_f) { __classPrivateFieldSet(_c, _A_x, _f, "f"); } })).value, (_d = this, ({ set value(_f) { __classPrivateFieldSet(_d, _A_y, _f, "f"); } })).value] of [[3, 4]]) { }
        for await ({ x: (_e = this, ({ set value(_f) { __classPrivateFieldSet(_e, _A_x, _f, "f"); } })).value } of [{ x: 5 }]) { }
        return [__classPrivateFieldGet(this, _A_x, "f"), __classPrivateFieldGet(this, _A_y, "f")];
    }
    shadow(o) {
        for (({ set value(_b) { __classPrivateFieldSet(o, _A_x, _b, "f"); } }).value of [5]) {
            let o;
        }
        return __classPrivateFieldGet(o, _A_x, "f");
    }
}
_A_x = new WeakMap(), _A_y = new WeakMap(), _A_instances = new WeakSet(), _A_accessor_set = function _A_accessor_set(value) { __classPrivateFieldSet(this, _A_y, value, "f"); }, _A_accessor_get = function _A_accessor_get() { return __classPrivateFieldGet(this, _A_y, "f"); };
class B {
    static run() {
        for (({ set value(_b) { __classPrivateFieldSet(_a, _a, _b, "f", _B_x); } }).value of [1, 2]) { }
        return __classPrivateFieldGet(_a, _a, "f", _B_x);
    }
}
_a = B;
_B_x = { value: 0 };
class Ordering {
    constructor() {
        _Ordering_x.set(this, 0);
    }
    static test(a, b) {
        var _b, _c, _d;
        let o = a;
        const get = () => o;
        [o, (_b = get(), ({ set value(_e) { __classPrivateFieldSet(_b, _Ordering_x, _e, "f"); } })).value] = [b, 7];
        for ([o, (_c = get(), ({ set value(_e) { __classPrivateFieldSet(_c, _Ordering_x, _e, "f"); } })).value] of [[b, 7]]) { }
        for ({ o, x: (_d = get(), ({ set value(_e) { __classPrivateFieldSet(_d, _Ordering_x, _e, "f"); } })).value } of [{ o: b, x: 7 }]) { }
        return [__classPrivateFieldGet(a, _Ordering_x, "f"), __classPrivateFieldGet(b, _Ordering_x, "f")];
    }
}
_Ordering_x = new WeakMap();
