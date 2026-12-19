//// [tests/cases/compiler/privateNameOptionalChainDecorators.ts] ////

//// [privateNameOptionalChainDecorators.ts]
declare function dec(target: any, ctx: any): void;
declare function f<T>(x: T): T;

@dec
class E {
    static #s = 1;
    static #inst?: E;
    static #sm() { return this; }
    #p = 2;
    #m() { return this; }

    static test(o?: typeof E, e?: E) {
        o?.#s;
        o?.#sm();
        (o?.#sm)?.();
        e?.#p;
        e?.#m();
        o?.#inst?.#p;
        o?.#inst!.#p;
        o?.#inst!.#m();
        f(o)?.#inst!.#m();
        (o?.#inst!.#m)?.();
        o?.#inst?.#m?.();
    }
}


//// [privateNameOptionalChainDecorators.js]
"use strict";
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var __setFunctionName = (this && this.__setFunctionName) || function (f, name, prefix) {
    if (typeof name === "symbol") name = name.description ? "[".concat(name.description, "]") : "";
    return Object.defineProperty(f, "name", { configurable: true, value: prefix ? "".concat(prefix, " ", name) : name });
};
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
let E = (() => {
    var _E_instances, _E_s, _E_inst, _E_sm, _E_p, _E_m;
    let _classDecorators = [dec];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var E = _classThis = class {
        constructor() {
            _E_instances.add(this);
            _E_p.set(this, 2);
        }
        static test(o, e) {
            var _a, _b, _c;
            var _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q;
            o === null || o === void 0 ? void 0 : __classPrivateFieldGet(o, _classThis, "f", _E_s);
            o === null || o === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_d = o, _classThis, "m", _E_sm), _d);
            (_a = (_f = (o === null || o === void 0 ? void 0 : __classPrivateFieldGet(_e = o, _classThis, "m", _E_sm))) === null || _f === void 0 ? void 0 : (() => { }).call.bind(_f, _e)) === null || _a === void 0 ? void 0 : _a();
            e === null || e === void 0 ? void 0 : __classPrivateFieldGet(e, _E_p, "f");
            e === null || e === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_g = e, _E_instances, "m", _E_m), _g);
            (_h = o === null || o === void 0 ? void 0 : __classPrivateFieldGet(o, _classThis, "f", _E_inst)) === null || _h === void 0 ? void 0 : __classPrivateFieldGet(_h, _E_p, "f");
            o === null || o === void 0 ? void 0 : __classPrivateFieldGet(__classPrivateFieldGet(o, _classThis, "f", _E_inst), _E_p, "f");
            o === null || o === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_j = __classPrivateFieldGet(o, _classThis, "f", _E_inst), _E_instances, "m", _E_m), _j);
            (_k = f(o)) === null || _k === void 0 ? void 0 : (() => { }).call.call(__classPrivateFieldGet(_l = __classPrivateFieldGet(_k, _classThis, "f", _E_inst), _E_instances, "m", _E_m), _l);
            (_b = (_o = (o === null || o === void 0 ? void 0 : __classPrivateFieldGet(_m = __classPrivateFieldGet(o, _classThis, "f", _E_inst), _E_instances, "m", _E_m))) === null || _o === void 0 ? void 0 : (() => { }).call.bind(_o, _m)) === null || _b === void 0 ? void 0 : _b();
            (_c = (_q = (_p = o === null || o === void 0 ? void 0 : __classPrivateFieldGet(o, _classThis, "f", _E_inst)) === null || _p === void 0 ? void 0 : __classPrivateFieldGet(_p, _E_instances, "m", _E_m)) === null || _q === void 0 ? void 0 : (() => { }).call.bind(_q, _p)) === null || _c === void 0 ? void 0 : _c();
        }
    };
    _E_p = new WeakMap();
    _E_instances = new WeakSet();
    _E_sm = function _E_sm() { return this; };
    _E_m = function _E_m() { return this; };
    __setFunctionName(_classThis, "E");
    (() => {
        const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
        __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
        E = _classThis = _classDescriptor.value;
        if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
    })();
    _E_s = { value: 1 };
    _E_inst = { value: void 0 };
    (() => {
        __runInitializers(_classThis, _classExtraInitializers);
    })();
    return E = _classThis;
})();
