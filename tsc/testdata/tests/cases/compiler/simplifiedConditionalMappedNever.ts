// @strict: true
// @noEmit: true
// @target: es2022

// @filename: a.ts
type Pass<T, U> = any extends U ? { [K in keyof T]: T[K] } : any;

function f<U>() {
  const x: Pass<never, U> = "str";
  return x;
}

type Wrap<T, U> = U[] extends U ? { [K in keyof T]: T[K] } : U[];

function g<U>() {
  const y: Wrap<never, U> = "str";
  return y;
}
