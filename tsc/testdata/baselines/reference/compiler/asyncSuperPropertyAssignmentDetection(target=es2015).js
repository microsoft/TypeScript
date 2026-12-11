//// [tests/cases/compiler/asyncSuperPropertyAssignmentDetection.ts] ////

//// [asyncSuperPropertyAssignmentDetection.ts]
// A write to a super property anywhere in an async function body gives `_super` setters and
// `_superIndex` a `.value` accessor. Every `super` access in the body (including those in nested
// async arrows that come before the write) must be substituted with that final decision.

class Base {
    get x(): any { return 0; }
    set x(v: any) {}
    m() { return 0; }
    static get sx(): any { return 0; }
    static set sx(v: any) {}
}

// Writes in for-in/for-of heads (#65655)
class ForHeads extends Base {
    async forOf() { for (super.x of [1]); return super["x"]; }
    async forIn() { for (super["x"] in { k: 0 }); return super.x; }
    async forOfArray() { for ([super.x] of [[1]]); return super["x"]; }
    async forOfObject() { for ({ a: super.x } of [{ a: 1 }]); return super["x"]; }
    async *forOfGenerator() { for (super.x of [1]); yield super["x"]; }
}

// Wrapped write targets
class Wrapped extends Base {
    async nonNull() { super.x! = 1; return super["x"]; }
    async asAny() { (super.x as any) = 1; return super["x"]; }
    async satisfiesAny() { (super["x"] satisfies any) = 1; return super.x; }
    async typeAssertion() { (<any>super.x) = 1; return super["x"]; }
}

// A nested async arrow reads `super` before the method writes it (#65705)
class Order extends Base {
    async element() { const f = async () => super["x"]; super.x = 1; return f(); }
    async call() { const f = async () => super["m"](); super.x = 1; return f(); }
    async deep() { const f = async () => (async () => super["x"])(); super["x"] = 1; return f(); }
    async forOf() { const f = async () => super["x"]; for (super.x of [1]); return f(); }
    static async staticElement() { const f = async () => super["sx"]; super.sx = 1; return f(); }
    field = async () => { const f = async () => super["x"]; super.x = 1; return f(); };
}

const literal = {
    __proto__: new Base(),
    async element() { const f = async () => super["x"]; super.x = 1; return f(); },
};

// No write: `_super` stays read-only and `_superIndex` returns the value directly
class ReadOnly extends Base {
    async element() { const f = async () => super["x"]; return f() + super.x; }
}


//// [asyncSuperPropertyAssignmentDetection.js]
"use strict";
// A write to a super property anywhere in an async function body gives `_super` setters and
// `_superIndex` a `.value` accessor. Every `super` access in the body (including those in nested
// async arrows that come before the write) must be substituted with that final decision.
class Base {
    get x() { return 0; }
    set x(v) { }
    m() { return 0; }
    static get sx() { return 0; }
    static set sx(v) { }
}
// Writes in for-in/for-of heads (#65655)
class ForHeads extends Base {
    forOf() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { for (_super.x of [1])
            ; return _superIndex("x").value; });
    }
    forIn() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { for (_superIndex("x").value in { k: 0 })
            ; return _super.x; });
    }
    forOfArray() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { for ([_super.x] of [[1]])
            ; return _superIndex("x").value; });
    }
    forOfObject() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { for ({ a: _super.x } of [{ a: 1 }])
            ; return _superIndex("x").value; });
    }
    forOfGenerator() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __asyncGenerator(this, arguments, function* forOfGenerator_1() { for (_super.x of [1])
            ; yield yield __await(_superIndex("x").value); });
    }
}
// Wrapped write targets
class Wrapped extends Base {
    nonNull() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { _super.x = 1; return _superIndex("x").value; });
    }
    asAny() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { _super.x = 1; return _superIndex("x").value; });
    }
    satisfiesAny() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { _superIndex("x").value = 1; return _super.x; });
    }
    typeAssertion() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { _super.x = 1; return _superIndex("x").value; });
    }
}
// A nested async arrow reads `super` before the method writes it (#65705)
class Order extends Base {
    constructor() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        super(...arguments);
        this.field = () => __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; }); _super.x = 1; return f(); });
    }
    element() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; }); _super.x = 1; return f(); });
    }
    call() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("m").value.call(this); }); _super.x = 1; return f(); });
    }
    deep() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return (() => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; }))(); }); _superIndex("x").value = 1; return f(); });
    }
    forOf() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; }); for (_super.x of [1])
            ; return f(); });
    }
    static staticElement() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            sx: { get: () => super.sx, set: v => super.sx = v }
        });
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("sx").value; }); _super.sx = 1; return f(); });
    }
}
const literal = {
    __proto__: new Base(),
    element() {
        const _superIndex = (function (geti, seti) {
            const cache = Object.create(null);
            return name => cache[name] || (cache[name] = { get value() { return geti(name); }, set value(v) { seti(name, v); } });
        })(name => super[name], (name, value) => super[name] = value);
        const _super = Object.create(null, {
            x: { get: () => super.x, set: v => super.x = v }
        });
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x").value; }); _super.x = 1; return f(); });
    },
};
// No write: `_super` stays read-only and `_superIndex` returns the value directly
class ReadOnly extends Base {
    element() {
        const _superIndex = name => super[name];
        const _super = Object.create(null, {
            x: { get: () => super.x }
        });
        return __awaiter(this, void 0, void 0, function* () { const f = () => __awaiter(this, void 0, void 0, function* () { return _superIndex("x"); }); return f() + _super.x; });
    }
}
