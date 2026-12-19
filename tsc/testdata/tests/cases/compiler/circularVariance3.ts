// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/65886

namespace A {
    interface Ok<T, E> { value: T; err(): Err<T, E> }
    interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }

    declare const ok: Ok<number, string | number>
    declare const err: Err<number, string>

    export const wider: Err<number, string | boolean> = err
    export const bad: Ok<number, string | boolean> = ok // Error
}

namespace B {
    interface Ok<T, E> { value: T; err(): Err<T, E> }
    interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }

    declare const ok: Ok<number, string | number>
    declare const err: Err<number, string>

    // export const wider: Err<number, string | boolean> = err
    export const bad: Ok<number, string | boolean> = ok // Error
}

namespace C {
    export interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }
    export interface Ok<T, E> { value: T; err(): Err<T, E> }
    declare const ok: Ok<number, string | number>
    export const bad: Ok<number, string | boolean> = ok
    declare const err: Err<number, string>
    export const wider: Err<number, string | boolean> = err
}

namespace D {
    export interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }
    export interface Ok<T, E> { value: T; err(): Err<T, E> }
    declare const err: Err<number, string>
    export const wider: Err<number, string | boolean> = err
    declare const ok: Ok<number, string | number>
    export const bad: Ok<number, string | boolean> = ok
}
