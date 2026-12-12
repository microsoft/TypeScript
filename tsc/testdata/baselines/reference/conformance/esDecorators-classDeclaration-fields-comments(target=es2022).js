//// [tests/cases/conformance/esDecorators/classDeclaration/fields/esDecorators-classDeclaration-fields-comments.ts] ////

//// [esDecorators-classDeclaration-fields-comments.ts]
declare let dec: any;

// The field after a decorated field has a JSDoc comment, and the fields have no
// trailing semicolons. The comment must be emitted once, on the field it belongs to.
class C {
    @dec a = 1
    /** doc b */
    @dec b = 2
    /** doc c */
    c = 3
    @dec d = [
        1,
        2 /* trailing comment inside the array */
    ]
    // line comment e
    e = 5
    @dec f = 6 /* trailing comment of f */
    /** doc g */
    g = 7
    @dec h = 8 /* trailing comment of h */;
    /** doc i */
    i = 9
    @dec static j = 10
    /** doc k */
    static k = 11
    @dec #l = /* leading comment of l */ 12;
    @dec #m = 13
    /** doc n */
    @dec #n = 14
    /** doc o */
    #o = 15
    @dec p =
        /* leading comment of p on its own line */ 16;
    @dec #q =
        /* leading comment of q on its own line */ 17;
    @dec r = 18
        /* comment of r before its semicolon */;
    @dec #s = 19
        /* comment of s before its semicolon */;
    @dec t = 20 /* trailing comment of t */
        /* comment of t before its semicolon */;
    @dec u = 21
        // line comment of u before its semicolon
        ;
}


//// [esDecorators-classDeclaration-fields-comments.js]
"use strict";
// The field after a decorated field has a JSDoc comment, and the fields have no
// trailing semicolons. The comment must be emitted once, on the field it belongs to.
let C = (() => {
    let _static_j_decorators;
    let _static_j_initializers = [];
    let _static_j_extraInitializers = [];
    let _a_decorators;
    let _a_initializers = [];
    let _a_extraInitializers = [];
    let _b_decorators;
    let _b_initializers = [];
    let _b_extraInitializers = [];
    let _d_decorators;
    let _d_initializers = [];
    let _d_extraInitializers = [];
    let _f_decorators;
    let _f_initializers = [];
    let _f_extraInitializers = [];
    let _h_decorators;
    let _h_initializers = [];
    let _h_extraInitializers = [];
    let _private_l_decorators;
    let _private_l_initializers = [];
    let _private_l_extraInitializers = [];
    let _private_m_decorators;
    let _private_m_initializers = [];
    let _private_m_extraInitializers = [];
    let _private_n_decorators;
    let _private_n_initializers = [];
    let _private_n_extraInitializers = [];
    let _p_decorators;
    let _p_initializers = [];
    let _p_extraInitializers = [];
    let _private_q_decorators;
    let _private_q_initializers = [];
    let _private_q_extraInitializers = [];
    let _r_decorators;
    let _r_initializers = [];
    let _r_extraInitializers = [];
    let _private_s_decorators;
    let _private_s_initializers = [];
    let _private_s_extraInitializers = [];
    let _t_decorators;
    let _t_initializers = [];
    let _t_extraInitializers = [];
    let _u_decorators;
    let _u_initializers = [];
    let _u_extraInitializers = [];
    return class C {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _a_decorators = [dec];
            _b_decorators = [dec];
            _d_decorators = [dec];
            _f_decorators = [dec];
            _h_decorators = [dec];
            _static_j_decorators = [dec];
            _private_l_decorators = [dec];
            _private_m_decorators = [dec];
            _private_n_decorators = [dec];
            _p_decorators = [dec];
            _private_q_decorators = [dec];
            _r_decorators = [dec];
            _private_s_decorators = [dec];
            _t_decorators = [dec];
            _u_decorators = [dec];
            __esDecorate(null, null, _static_j_decorators, { kind: "field", name: "j", static: true, private: false, access: { has: obj => "j" in obj, get: obj => obj.j, set: (obj, value) => { obj.j = value; } }, metadata: _metadata }, _static_j_initializers, _static_j_extraInitializers);
            __esDecorate(null, null, _a_decorators, { kind: "field", name: "a", static: false, private: false, access: { has: obj => "a" in obj, get: obj => obj.a, set: (obj, value) => { obj.a = value; } }, metadata: _metadata }, _a_initializers, _a_extraInitializers);
            __esDecorate(null, null, _b_decorators, { kind: "field", name: "b", static: false, private: false, access: { has: obj => "b" in obj, get: obj => obj.b, set: (obj, value) => { obj.b = value; } }, metadata: _metadata }, _b_initializers, _b_extraInitializers);
            __esDecorate(null, null, _d_decorators, { kind: "field", name: "d", static: false, private: false, access: { has: obj => "d" in obj, get: obj => obj.d, set: (obj, value) => { obj.d = value; } }, metadata: _metadata }, _d_initializers, _d_extraInitializers);
            __esDecorate(null, null, _f_decorators, { kind: "field", name: "f", static: false, private: false, access: { has: obj => "f" in obj, get: obj => obj.f, set: (obj, value) => { obj.f = value; } }, metadata: _metadata }, _f_initializers, _f_extraInitializers);
            __esDecorate(null, null, _h_decorators, { kind: "field", name: "h", static: false, private: false, access: { has: obj => "h" in obj, get: obj => obj.h, set: (obj, value) => { obj.h = value; } }, metadata: _metadata }, _h_initializers, _h_extraInitializers);
            __esDecorate(null, null, _private_l_decorators, { kind: "field", name: "#l", static: false, private: true, access: { has: obj => #l in obj, get: obj => obj.#l, set: (obj, value) => { obj.#l = value; } }, metadata: _metadata }, _private_l_initializers, _private_l_extraInitializers);
            __esDecorate(null, null, _private_m_decorators, { kind: "field", name: "#m", static: false, private: true, access: { has: obj => #m in obj, get: obj => obj.#m, set: (obj, value) => { obj.#m = value; } }, metadata: _metadata }, _private_m_initializers, _private_m_extraInitializers);
            __esDecorate(null, null, _private_n_decorators, { kind: "field", name: "#n", static: false, private: true, access: { has: obj => #n in obj, get: obj => obj.#n, set: (obj, value) => { obj.#n = value; } }, metadata: _metadata }, _private_n_initializers, _private_n_extraInitializers);
            __esDecorate(null, null, _p_decorators, { kind: "field", name: "p", static: false, private: false, access: { has: obj => "p" in obj, get: obj => obj.p, set: (obj, value) => { obj.p = value; } }, metadata: _metadata }, _p_initializers, _p_extraInitializers);
            __esDecorate(null, null, _private_q_decorators, { kind: "field", name: "#q", static: false, private: true, access: { has: obj => #q in obj, get: obj => obj.#q, set: (obj, value) => { obj.#q = value; } }, metadata: _metadata }, _private_q_initializers, _private_q_extraInitializers);
            __esDecorate(null, null, _r_decorators, { kind: "field", name: "r", static: false, private: false, access: { has: obj => "r" in obj, get: obj => obj.r, set: (obj, value) => { obj.r = value; } }, metadata: _metadata }, _r_initializers, _r_extraInitializers);
            __esDecorate(null, null, _private_s_decorators, { kind: "field", name: "#s", static: false, private: true, access: { has: obj => #s in obj, get: obj => obj.#s, set: (obj, value) => { obj.#s = value; } }, metadata: _metadata }, _private_s_initializers, _private_s_extraInitializers);
            __esDecorate(null, null, _t_decorators, { kind: "field", name: "t", static: false, private: false, access: { has: obj => "t" in obj, get: obj => obj.t, set: (obj, value) => { obj.t = value; } }, metadata: _metadata }, _t_initializers, _t_extraInitializers);
            __esDecorate(null, null, _u_decorators, { kind: "field", name: "u", static: false, private: false, access: { has: obj => "u" in obj, get: obj => obj.u, set: (obj, value) => { obj.u = value; } }, metadata: _metadata }, _u_initializers, _u_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        a = __runInitializers(this, _a_initializers, 1);
        /** doc b */
        b = (__runInitializers(this, _a_extraInitializers), __runInitializers(this, _b_initializers, 2));
        /** doc c */
        c = (__runInitializers(this, _b_extraInitializers), 3);
        d = __runInitializers(this, _d_initializers, [
            1,
            2 /* trailing comment inside the array */
        ]);
        // line comment e
        e = (__runInitializers(this, _d_extraInitializers), 5);
        f = __runInitializers(this, _f_initializers, 6); /* trailing comment of f */
        /** doc g */
        g = (__runInitializers(this, _f_extraInitializers), 7);
        h = __runInitializers(this, _h_initializers, 8 /* trailing comment of h */);
        /** doc i */
        i = (__runInitializers(this, _h_extraInitializers), 9);
        static j = __runInitializers(this, _static_j_initializers, 10);
        /** doc k */
        static k = (__runInitializers(this, _static_j_extraInitializers), 11);
        #l = /* leading comment of l */ __runInitializers(this, _private_l_initializers, /* leading comment of l */ 12);
        #m = (__runInitializers(this, _private_l_extraInitializers), __runInitializers(this, _private_m_initializers, 13));
        /** doc n */
        #n = (__runInitializers(this, _private_m_extraInitializers), __runInitializers(this, _private_n_initializers, 14));
        /** doc o */
        #o = (__runInitializers(this, _private_n_extraInitializers), 15);
        p = __runInitializers(this, _p_initializers, 
        /* leading comment of p on its own line */ 16);
        #q = (__runInitializers(this, _p_extraInitializers), __runInitializers(this, _private_q_initializers, 
        /* leading comment of q on its own line */ 17));
        r = (__runInitializers(this, _private_q_extraInitializers), __runInitializers(this, _r_initializers, 18
        /* comment of r before its semicolon */ ));
        #s = (__runInitializers(this, _r_extraInitializers), __runInitializers(this, _private_s_initializers, 19
        /* comment of s before its semicolon */ ));
        t = (__runInitializers(this, _private_s_extraInitializers), __runInitializers(this, _t_initializers, 20 /* trailing comment of t */
        /* comment of t before its semicolon */ ));
        u = (__runInitializers(this, _t_extraInitializers), __runInitializers(this, _u_initializers, 21
        // line comment of u before its semicolon
        ));
        constructor() {
            __runInitializers(this, _u_extraInitializers);
        }
    };
})();
