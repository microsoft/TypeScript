//// [tests/cases/conformance/async/es6/asyncMethodWithSuperForInOf_es6.ts] ////

//// [asyncMethodWithSuperForInOf_es6.ts]
class A {
    get x(): any {
        return 1;
    }
    set x(v: any) {
    }
}

class B extends A {
    async propertyAccessAssignment() {
        for (super.x of [1]) {
        }
    }

    async propertyAccessAssignmentIn() {
        for (super.x in { k: 0 }) {
        }
    }

    async elementAccessAssignment() {
        for (super["x"] of [1]) {
        }
    }

    async nestedArrowReadBeforeForOfAssignment() {
        const read = async () => super["x"];
        for (super.x of []) {
        }
        return read();
    }

    async nestedArrowReadBeforeForInAssignment() {
        const read = async () => super["x"];
        for (super.x in {}) {
        }
        return read();
    }

    async readOnly() {
        const a = super.x;
    }
}

//// [asyncMethodWithSuperForInOf_es6.js]
"use strict";
class A {
    get x() {
        return 1;
    }
    set x(v) {
    }
}
class B extends A {
    propertyAccessAssignment() {
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () {
            for (_super.x of [1]) {
            }
        });
    }
    propertyAccessAssignmentIn() {
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () {
            for (_super.x in { k: 0 }) {
            }
        });
    }
    elementAccessAssignment() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        return __awaiter(this, void 0, void 0, function* () {
            for (_superIndex("x").value of [1]) {
            }
        });
    }
    nestedArrowReadBeforeForOfAssignment() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () {
            const read = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; });
            for (_super.x of []) {
            }
            return read();
        });
    }
    nestedArrowReadBeforeForInAssignment() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () {
            const read = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; });
            for (_super.x in {}) {
            }
            return read();
        });
    }
    readOnly() {
        const _super = Object.create(null, {
            x: { get: () => super.x }
        });
        return __awaiter(this, void 0, void 0, function* () {
            const a = _super.x;
        });
    }
}
