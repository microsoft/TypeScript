// @allowJs: true
// @checkJs: true,false
// @target: es2022
// @strict: false
// @outDir: out

// @filename: a.js
class C {
    accessor get
    m() { return 42; }

    accessor set
    n() { return 42; }
}

const c = new C();
/** @type {() => number} */
const m = c.m;
/** @type {() => number} */
const n = c.n;
