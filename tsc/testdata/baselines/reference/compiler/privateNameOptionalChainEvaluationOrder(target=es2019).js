//// [tests/cases/compiler/privateNameOptionalChainEvaluationOrder.ts] ////

//// [privateNameOptionalChainEvaluationOrder.ts]
// The assertions document the expected runtime behavior of the emitted JavaScript.
export {};

function assert(value: boolean) {
    if (!value) throw new Error("assertion failed");
}

function assertTypeError(action: () => void) {
    try { action(); } catch (e) {
        assert(e instanceof TypeError);
        return;
    }
    throw new Error("expected TypeError");
}

const object = { method() { return this; } };
assert((object.method!)?.() === object);

class C {
    #value = 1;
    #fn: any;
    changeReceiver() {}
    get #getter() {
        this.changeReceiver();
        const fn = function<T>(this: C, ...args: (T | TemplateStringsArray)[]) { return this; };
        fn.call = fn.bind = undefined!;
        return fn;
    }

    #run(o: C, value = o?.#getter()) {
        return value;
    }

    static test() {
        let receiver: C | undefined = new C();
        const original = receiver;
        const other = new C();
        other.#value = 2;

        let publicReceiver = {
            value: original,
            get method() {
                publicReceiver = otherReceiver;
                return function(this: { value: C }) { return this.value; };
            },
        };
        const originalReceiver = publicReceiver;
        const otherReceiver: typeof publicReceiver = { value: other, method() { return this.value; } };
        assert(publicReceiver.method?.().#value === 1);
        publicReceiver = originalReceiver;
        assert(publicReceiver[(publicReceiver = otherReceiver, "method")]?.().#value === 1);

        receiver.changeReceiver = () => { receiver = other; };
        assert(receiver?.#getter() === original);
        receiver = original;
        assert(receiver?.#getter?.() === original);
        receiver = original;
        assert((receiver?.#getter)?.() === original);
        receiver = original;
        assert((receiver?.#getter)!(1) === original);
        receiver = original;
        assert((receiver?.#getter<number>)!(1) === original);
        receiver = original;
        assert((receiver?.#getter<number>)!`x${1}` === original);

        original.changeReceiver = () => { other.#run(other); };
        assert(original.#run(original) === original);

        let effects = 0;
        function effect() { effects++; return 1; }
        const missing = [undefined as C | undefined][0];
        assertTypeError(() => (missing?.#getter)!(effect()));
        assertTypeError(() => (missing?.#getter<number>)!(effect()));
        assertTypeError(() => (missing?.#getter<number>)!`x${effect()}`);
        assert(effects === 3);

        assertTypeError(() => original?.#fn(effect()));
        assert(effects === 4);
        assert(original?.#fn?.(effect()).missing === undefined);
        assert(effects === 4);

        original.#fn = { call() { return 1; }, bind() { return () => 1; } };
        assertTypeError(() => original?.#fn(effect()));
        assertTypeError(() => original?.#fn?.(effect()));
        assertTypeError(() => (original?.#fn)(effect()));
        assertTypeError(() => (original?.#fn)`x${effect()}`);
        assert(effects === 8);

        try {
            eval?.("new C()").#value;
            throw new Error("eval was direct");
        } catch (e) {
            assert(e instanceof ReferenceError);
        }
    }
}
C.test();


//// [privateNameOptionalChainEvaluationOrder.js]
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var __classPrivateFieldSet = (this && this.__classPrivateFieldSet) || function (receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return (kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value)), value;
};
var _a;
var _C_instances, _C_value, _C_fn, _C_getter_get, _C_run;
function assert(value) {
    if (!value)
        throw new Error("assertion failed");
}
function assertTypeError(action) {
    try {
        action();
    }
    catch (e) {
        assert(e instanceof TypeError);
        return;
    }
    throw new Error("expected TypeError");
}
const object = { method() { return this; } };
assert(((_a = (object.method)) === null || _a === void 0 ? void 0 : _a.call(object)) === object);
class C {
    constructor() {
        _C_instances.add(this);
        _C_value.set(this, 1);
        _C_fn.set(this, void 0);
    }
    changeReceiver() { }
    static test() {
        var _a, _b, _c;
        var _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s;
        let receiver = new C();
        const original = receiver;
        const other = new C();
        __classPrivateFieldSet(other, _C_value, 2, "f");
        let publicReceiver = {
            value: original,
            get method() {
                publicReceiver = otherReceiver;
                return function () { return this.value; };
            },
        };
        const originalReceiver = publicReceiver;
        const otherReceiver = { value: other, method() { return this.value; } };
        assert(((_e = (_d = publicReceiver).method) === null || _e === void 0 ? void 0 : __classPrivateFieldGet((() => { }).call.call(_e, _d), _C_value, "f")) === 1);
        publicReceiver = originalReceiver;
        assert(((_g = (_f = publicReceiver)[(publicReceiver = otherReceiver, "method")]) === null || _g === void 0 ? void 0 : __classPrivateFieldGet((() => { }).call.call(_g, _f), _C_value, "f")) === 1);
        receiver.changeReceiver = () => { receiver = other; };
        assert((receiver === null || receiver === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_h = receiver, _C_instances, "a", _C_getter_get), _h)) === original);
        receiver = original;
        assert(((_a = (_k = receiver === null || receiver === void 0 ? void 0 : __classPrivateFieldGet(_j = receiver, _C_instances, "a", _C_getter_get)) === null || _k === void 0 ? void 0 : (() => { }).call.bind(_k, _j)) === null || _a === void 0 ? void 0 : _a()) === original);
        receiver = original;
        assert(((_b = (_m = (receiver === null || receiver === void 0 ? void 0 : __classPrivateFieldGet(_l = receiver, _C_instances, "a", _C_getter_get))) === null || _m === void 0 ? void 0 : (() => { }).call.bind(_m, _l)) === null || _b === void 0 ? void 0 : _b()) === original);
        receiver = original;
        assert((() => { }).call.call((receiver === null || receiver === void 0 ? void 0 : __classPrivateFieldGet(_o = receiver, _C_instances, "a", _C_getter_get)), _o, 1) === original);
        receiver = original;
        assert((() => { }).call.call(((receiver === null || receiver === void 0 ? void 0 : __classPrivateFieldGet(_p = receiver, _C_instances, "a", _C_getter_get))), _p, 1) === original);
        receiver = original;
        assert((() => { }).call.bind(((receiver === null || receiver === void 0 ? void 0 : __classPrivateFieldGet(_q = receiver, _C_instances, "a", _C_getter_get))), _q) `x${1}` === original);
        original.changeReceiver = () => { __classPrivateFieldGet(other, _C_instances, "m", _C_run).call(other, other); };
        assert(__classPrivateFieldGet(original, _C_instances, "m", _C_run).call(original, original) === original);
        let effects = 0;
        function effect() { effects++; return 1; }
        const missing = [undefined][0];
        assertTypeError(() => { var _a; return (() => { }).call.call((missing === null || missing === void 0 ? void 0 : __classPrivateFieldGet(_a = missing, _C_instances, "a", _C_getter_get)), _a, effect()); });
        assertTypeError(() => { var _a; return (() => { }).call.call(((missing === null || missing === void 0 ? void 0 : __classPrivateFieldGet(_a = missing, _C_instances, "a", _C_getter_get))), _a, effect()); });
        assertTypeError(() => { var _a; return (() => { }).call.bind(((missing === null || missing === void 0 ? void 0 : __classPrivateFieldGet(_a = missing, _C_instances, "a", _C_getter_get))), _a) `x${effect()}`; });
        assert(effects === 3);
        assertTypeError(() => { var _a; return original === null || original === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_a = original, _C_fn, "f"), _a, effect()); });
        assert(effects === 4);
        assert(((_c = (_s = original === null || original === void 0 ? void 0 : __classPrivateFieldGet(_r = original, _C_fn, "f")) === null || _s === void 0 ? void 0 : (() => { }).call.bind(_s, _r)) === null || _c === void 0 ? void 0 : _c(effect()).missing) === undefined);
        assert(effects === 4);
        __classPrivateFieldSet(original, _C_fn, { call() { return 1; }, bind() { return () => 1; } }, "f");
        assertTypeError(() => { var _a; return original === null || original === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_a = original, _C_fn, "f"), _a, effect()); });
        assertTypeError(() => { var _a; var _b, _c; return (_a = (_c = original === null || original === void 0 ? void 0 : __classPrivateFieldGet(_b = original, _C_fn, "f")) === null || _c === void 0 ? void 0 : (() => { }).call.bind(_c, _b)) === null || _a === void 0 ? void 0 : _a(effect()); });
        assertTypeError(() => { var _a; return (() => { }).call.call((original === null || original === void 0 ? void 0 : __classPrivateFieldGet(_a = original, _C_fn, "f")), _a, effect()); });
        assertTypeError(() => { var _a; return (() => { }).call.bind((original === null || original === void 0 ? void 0 : __classPrivateFieldGet(_a = original, _C_fn, "f")), _a) `x${effect()}`; });
        assert(effects === 8);
        try {
            eval === null || eval === void 0 ? void 0 : __classPrivateFieldGet((0, eval)("new C()"), _C_value, "f");
            throw new Error("eval was direct");
        }
        catch (e) {
            assert(e instanceof ReferenceError);
        }
    }
}
_C_value = new WeakMap(), _C_fn = new WeakMap(), _C_instances = new WeakSet(), _C_getter_get = function _C_getter_get() {
    this.changeReceiver();
    const fn = function (...args) { return this; };
    fn.call = fn.bind = undefined;
    return fn;
}, _C_run = function _C_run(o, value) {
    var _a;
    if (value === void 0) { value = o === null || o === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_a = o, _C_instances, "a", _C_getter_get), _a); }
    return value;
};
C.test();
export {};
