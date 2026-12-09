// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/65735

interface I { a: string }
class C implements I { a = "" }

function f<T>(x: T | I): T {
    if (x instanceof C) {
        return x;  // Error
    }
    throw Error();
}
