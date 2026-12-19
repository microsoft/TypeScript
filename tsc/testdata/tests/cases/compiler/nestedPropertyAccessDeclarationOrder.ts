// @strict: true
// @noEmit: true
// @target: es2022

// @filename: a.ts
class C {
  static self: typeof C = C;
  static value = (C.self.later = 1);
  static readonly later = C.value;
}
class F {
  static nested = F.self.second;
  static self: typeof F = F;
  static second = 1;
}
