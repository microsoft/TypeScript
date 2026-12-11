// @target: es2015, es2017
// @lib: esnext
// @noEmitHelpers: true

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
