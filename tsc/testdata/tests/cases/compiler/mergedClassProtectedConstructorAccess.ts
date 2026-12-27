// @strict: true
// @noEmit: true

// @filename: a.ts
class A { protected constructor() {} }

// @filename: b.ts
interface A { x: number }

// @filename: c.ts
class B extends A { f() { return new A(); } }
