// @strict: true
// @target: es2022
// @noEmit: true

// Contravariant parameter positions and invariant variance checks alternate
// source and target types while expanding nested type references.
namespace ContravariantInvariant {
    interface G1<in out T, in out U> {
        extra: G0<G1<T, T>, U>;
    }
    interface G0<in out T, in out U> {
        next: (x: G1<G1<G1<U, T>, U>, U>) => void;
    }
    declare const x1: G1<number, string>;
    export const y1: G1<number, boolean> = x1;
    declare const x2: G1<number, string>;
    export const y2: G1<symbol, boolean> = x2;
}

// Evaluating concrete template literal type arguments produces fresh string
// literal types at each step of a branching structural comparison.
namespace TemplateLiteralRelation {
    interface A<T extends string> {
        x: A<`a${T}`>;
        y: A<`b${T}`>;
    }
    interface B<T extends string> {
        x: B<`a${T}`>;
        y: B<`b${T}`>;
    }
    declare const a: A<"x">;
    export const b: B<"y"> = a;

    interface Inv<in out T extends string> {
        x: Inv<`a${T}`>;
        y: Inv<`b${T}`>;
    }
    declare const i1: Inv<"x">;
    export const i2: Inv<"y"> = i1;
}

// Inferring through a type reference whose argument grows via concrete
// template literal evaluation expands into fresh string literals.
namespace TemplateLiteralInference {
    interface A<T extends string> {
        x: A<`a${T}`>;
    }
    interface B<T extends string> {
        x: B<`a${T}`>;
    }
    declare function f<T extends string>(b: B<T>): T;
    declare const a: A<"x">;
    export const r = f(a);
}

// Conditional type aliases extract an inner property via infer and rewrap
// it, expanding type arguments built from parts of the previous argument.
namespace InferExtractedRelation {
    type Step1<T> = T extends { a: infer U } ? { a: [U] } : never;
    type Step2<T> = T extends { a: infer U } ? { a: U[] } : never;
    interface A<T> {
        x: A<Step1<T>>;
        y: A<Step2<T>>;
    }
    interface B<T> {
        x: B<Step1<T>>;
        y: B<Step2<T>>;
    }
    declare const a: A<{ a: string }>;
    export const b: B<{ a: number }> = a;

    interface Inv<in out T> {
        x: Inv<Step1<T>>;
        y: Inv<Step2<T>>;
    }
    declare const i1: Inv<{ a: string }>;
    export const i2: Inv<{ a: number }> = i1;
}

// Inferring through a type reference whose argument rewraps an
// infer-extracted property expands without reusing the outer argument.
namespace InferExtractedInference {
    type Step<T> = T extends { a: infer U } ? { a: [U] } : never;
    interface A<T> {
        x: A<Step<T>>;
    }
    interface B<T> {
        x: B<Step<T>>;
    }
    declare function f<T>(b: B<T>): T;
    declare const a: A<{ a: string }>;
    export const r = f(a);
}
