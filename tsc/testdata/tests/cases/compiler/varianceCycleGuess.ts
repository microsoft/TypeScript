// @strict: true
// @noEmit: true
// @checkOrder: default, reverse, isolated, typesfirst, editorfirst

// @filename: probe.ts
interface Err<T, E> { f(): Ok<T, E>; g(fn: (e: E) => void): void }
interface Ok<T, E> { f(): Err<T, E> }

declare const o: Ok<number, string>;
declare const e: Err<number, string>;
export const r1: Ok<number, boolean> = o; // Error
export const r2: Err<number, boolean> = e; // Error

type A = { tag: "a" };
type B = { tag: "b" };
type C = { tag: "c" };
declare const issue: Ok<number, A | B>;
export const result: Ok<number, A | C> = issue; // Error

// @filename: probeSwapped.ts
interface Ok<T, E> { f(): Err<T, E> }
interface Err<T, E> { f(): Ok<T, E>; g(fn: (e: E) => void): void }

declare const o: Ok<number, string>;
declare const e: Err<number, string>;
export const r1: Ok<number, boolean> = o; // Error
export const r2: Err<number, boolean> = e; // Error

type A = { tag: "a" };
type B = { tag: "b" };
type C = { tag: "c" };
declare const issue: Ok<number, A | B>;
export const result: Ok<number, A | C> = issue; // Error

// @filename: wider.ts
export namespace OkFirst {
    interface Ok<T, E> { value: T; err(): Err<T, E> }
    interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }

    declare const ok: Ok<number, string | number>;
    declare const err: Err<number, string>;
    export const wider: Err<number, string | boolean> = err;
    export const bad: Ok<number, string | boolean> = ok; // Error
}

export namespace ErrFirst {
    interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }
    interface Ok<T, E> { value: T; err(): Err<T, E> }

    declare const ok: Ok<number, string | number>;
    declare const err: Err<number, string>;
    export const wider: Err<number, string | boolean> = err;
    export const bad: Ok<number, string | boolean> = ok; // Error
}

// @filename: withoutWider.ts
export namespace OkFirst {
    interface Ok<T, E> { value: T; err(): Err<T, E> }
    interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }

    declare const ok: Ok<number, string | number>;
    export const bad: Ok<number, string | boolean> = ok; // Error
}

export namespace ErrFirst {
    interface Err<T, E> { orNull(): Err<T | null, E>; ok(): Ok<T, E>; error: E }
    interface Ok<T, E> { value: T; err(): Err<T, E> }

    declare const ok: Ok<number, string | number>;
    export const bad: Ok<number, string | boolean> = ok; // Error
}
