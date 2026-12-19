//// [tests/cases/compiler/autoAccessorNamedGetOrSetWithNewlineJs.ts] ////

//// [a.js]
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


//// [a.js]
"use strict";
class C {
    #get_accessor_storage;
    get get() { return this.#get_accessor_storage; }
    set get(value) { this.#get_accessor_storage = value; }
    m() { return 42; }
    #set_accessor_storage;
    get set() { return this.#set_accessor_storage; }
    set set(value) { this.#set_accessor_storage = value; }
    n() { return 42; }
}
const c = new C();
/** @type {() => number} */
const m = c.m;
/** @type {() => number} */
const n = c.n;
