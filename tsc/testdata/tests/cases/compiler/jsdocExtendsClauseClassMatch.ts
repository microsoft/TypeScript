// @allowJs: true
// @checkJs: true
// @noEmit: true

// @filename: a.js
class EmptyA {}
class EmptyB {}

/** @extends {EmptyA} */
class SubEmpty extends EmptyB {}

class SameA {
    x = 1;
}
class SameB {
    x = 1;
}

/** @extends {SameA} */
class SubSame extends SameB {}

/** @extends {Array<{ n: number }>} */
class Items extends Array {}

/** @template T */
class GenA {
    /** @param {T} v */
    constructor(v) {
        this.v = v;
    }
}

/** @template T */
class GenB {
    /** @param {T} v */
    constructor(v) {
        this.v = v;
    }
}

/** @extends {GenA<{ n: number }>} */
class OkGen extends GenA {}

/** @extends {GenA<string>} */
class BadGen extends GenB {}

/** @extends {Missing} */
class SubMissing extends EmptyA {}
