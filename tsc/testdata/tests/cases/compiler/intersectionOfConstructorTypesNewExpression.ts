// @strict: true
// @noEmit: true
class A { a = 1; }
class B { b = 2; constructor() {} }
declare const X: typeof A & typeof B;
const x = new X();
x.a;
x.b;
