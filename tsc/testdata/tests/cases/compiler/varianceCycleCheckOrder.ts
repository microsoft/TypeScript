// @strict: true
// @target: esnext
// @noEmit: true
// @checkOrder: default,reverse,isolated,typesfirst

// In each namespace the generic types form a variance cycle. The assignment
// to `check` is an error, which must be reported whichever type in the cycle
// has its variance measured first: `trigger` measures G0's, `u` measures G1's.

namespace CovariantProperty {
    interface G0<T, U> { next(): G1<T>; value: U; }
    interface G1<T> { next: G0<T, T>; }

    declare const x0: G0<number, string>;
    export const trigger: G0<number, string | boolean> = x0;

    declare const cond: boolean;
    declare const x1: G1<string | number>;
    declare const y1: G1<string>;
    export const check: G1<string> = x1;
    export const u = cond ? x1 : y1;
}

namespace ContravariantFunction {
    interface G0<T, U> { next(): G1<T>; accept: (x: U) => void; }
    interface G1<T> { next(): G0<T, T>; }

    declare const x0: G0<never, string | boolean>;
    export const trigger: G0<never, string> = x0;

    declare const cond: boolean;
    declare const x1: G1<string>;
    declare const y1: G1<string | number>;
    export const check: G1<string | number> = x1;
    export const u = cond ? x1 : y1;
}

namespace CallbackMethod {
    interface G0<T, U> { next(): G1<T>; on(fn: (x: T) => void): void; }
    interface G1<T> { next: G0<T, T>; }

    declare const x0: G0<number, string>;
    export const trigger: G0<number, string | boolean> = x0;

    declare const cond: boolean;
    declare const x1: G1<number>;
    declare const y1: G1<string>;
    export const check: G1<string> = x1;
    export const u = cond ? x1 : y1;
}

namespace ExplicitIn {
    interface G0<T, in U> { next(): G1<T>; value(x: U): void; }
    interface G1<T> { next(): G0<T, T>; }

    declare const x0: G0<string, string | boolean>;
    export const trigger: G0<string, string> = x0;

    declare const cond: boolean;
    declare const x1: G1<string>;
    declare const y1: G1<string | number>;
    export const check: G1<string | number> = x1;
    export const u = cond ? x1 : y1;
}

namespace SwappedSelfReference {
    interface G0<T> { next(): G1<T | null, T>; readonly value: T; }
    interface G1<T, U> { readonly next: G0<U | null>; extra(x: G1<U, T>): void; }

    declare const x0: G0<string>;
    export const trigger: G0<string | boolean> = x0;

    declare const cond: boolean;
    declare const x1: G1<string | number, string | number>;
    declare const y1: G1<string | number, string>;
    export const check: G1<string | number, string> = x1;
    export const u = cond ? x1 : y1;
}

namespace UnionProperty {
    type G0<T, U> = { next(): G1<U>; value: T | U; };
    interface G1<T> { next: G0<T, T | null>; }

    declare const x0: G0<string, boolean>;
    export const trigger: G0<string | boolean, boolean> = x0;

    declare const cond: boolean;
    declare const x1: G1<string | number>;
    declare const y1: G1<string>;
    export const check: G1<string> = x1;
    export const u = cond ? x1 : y1;
}

namespace ThreeTypes {
    interface G0<T> { next(): G1<T>; value(): T; }
    type G1<T> = { next(): G2<T>; };
    type G2<T> = { next(fn: (x: G0<T | null>) => void): void; };

    declare const x0: G0<string>;
    export const trigger: G0<string | boolean> = x0;

    declare const cond: boolean;
    declare const x1: G1<string>;
    declare const y1: G1<boolean>;
    export const check: G1<boolean> = x1;
    export const u = cond ? x1 : y1;
}

namespace TypeAliases {
    type G0<T, U> = { next: (x: G1<T>) => void; readonly value: U; };
    type G1<T> = { next(): G0<T | null, T>; };

    declare const x0: G0<string, string>;
    export const trigger: G0<string, string | boolean> = x0;

    declare const cond: boolean;
    declare const x1: G1<number>;
    declare const y1: G1<string>;
    export const check: G1<string> = x1;
    export const u = cond ? x1 : y1;
}
