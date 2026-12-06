//// [tests/cases/compiler/asyncArrowSuperIndexBeforeAssignment.ts] ////

//// [asyncArrowSuperIndexBeforeAssignment.ts]
class Base {
    get value() { return 1; }
    set value(v: number) {}
    method() { return this.value; }
}

class Derived extends Base {
    async readAndCall() {
        const read = async (value = super["value"]) => value;
        const call = async () => (async () => super["method"]())();
        super.value = 2;
        return [await read(), await call()];
    }

    readAfterArrowAssignment() {
        const read = async () => super["value"];
        const write = async () => { super["value"] = 2; };
        return write().then(read);
    }

    async withDefault(read = async () => super["value"]) {
        super.value = 2;
        return read();
    }

    async readOnly() {
        const read = async () => super["value"];
        return read();
    }
}


//// [asyncArrowSuperIndexBeforeAssignment.js]
"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
class Base {
    get value() { return 1; }
    set value(v) { }
    method() { return this.value; }
}
class Derived extends Base {
    readAndCall() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            value: { get: () => super.value, set: v => super.value = v }
        });
        return __awaiter(this, void 0, void 0, function* () {
            const read = (...args_1) => __awaiter(this, [...args_1], void 0, function* (value = _superIndex("value").value) { return value; });
            const call = () => __awaiter(this, void 0, void 0, function* () { return (() => __awaiter(this, void 0, void 0, function* () { return _superIndex("method").value.call(this); }))(); });
            _super.value = 2;
            return [yield read(), yield call()];
        });
    }
    readAfterArrowAssignment() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const read = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("value").value; });
        const write = () => __awaiter(this, void 0, void 0, function* () { _superIndex("value").value = 2; });
        return write().then(read);
    }
    withDefault() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            value: { get: () => super.value, set: v => super.value = v }
        });
        return __awaiter(this, arguments, void 0, function* (read = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("value").value; })) {
            _super.value = 2;
            return read();
        });
    }
    readOnly() {
        const _superIndex = name => super[name];
        return __awaiter(this, void 0, void 0, function* () {
            const read = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("value"); });
            return read();
        });
    }
}
