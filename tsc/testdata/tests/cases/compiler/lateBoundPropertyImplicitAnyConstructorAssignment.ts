// @strict: true
// @noEmit: true
declare const k: "foo";
class C {
  [k];
  constructor() { this.foo = "x"; }
}
const c = new C();
const s: number = c.foo;
const s2: number = c[k];
