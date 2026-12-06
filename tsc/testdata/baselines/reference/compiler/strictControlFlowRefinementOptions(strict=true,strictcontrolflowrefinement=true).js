//// [tests/cases/compiler/strictControlFlowRefinementOptions.ts] ////

//// [strictControlFlowRefinementOptions.ts]
export function infer(value: unknown) {
    if (typeof value === "string") throw new Error();
    const constant = value;
    let variable = value;
    return { constant, variable, value };
}

export function literals(value: number) {
    if (value === 0) throw new Error();
    const constant = value;
    let variable = value;
    variable = 0;
    return { constant, variable };
}

export function generic<T>(value: T) {
    if (typeof value === "string") throw new Error();
    return value;
}

export const notString = (value: unknown) => typeof value !== "string";
export const notZero = (value: number) => value !== 0;

export function explicit(value: number) {
    let variable = value as number & not 0;
    // @ts-expect-error An explicit exclusion is retained even on a mutable variable.
    variable = 0;
    let nonNull = (value as number & not 0)!;
    // @ts-expect-error Wrapping an assertion does not discard its exclusion.
    nonNull = 0;
    let satisfies = (value as number & not 0) satisfies number;
    // @ts-expect-error A satisfies expression preserves an asserted exclusion.
    satisfies = 0;
    return variable;
}


//// [strictControlFlowRefinementOptions.js]
export function infer(value) {
    if (typeof value === "string")
        throw new Error();
    const constant = value;
    let variable = value;
    return { constant, variable, value };
}
export function literals(value) {
    if (value === 0)
        throw new Error();
    const constant = value;
    let variable = value;
    variable = 0;
    return { constant, variable };
}
export function generic(value) {
    if (typeof value === "string")
        throw new Error();
    return value;
}
export const notString = (value) => typeof value !== "string";
export const notZero = (value) => value !== 0;
export function explicit(value) {
    let variable = value;
    // @ts-expect-error An explicit exclusion is retained even on a mutable variable.
    variable = 0;
    let nonNull = value;
    // @ts-expect-error Wrapping an assertion does not discard its exclusion.
    nonNull = 0;
    let satisfies = value;
    // @ts-expect-error A satisfies expression preserves an asserted exclusion.
    satisfies = 0;
    return variable;
}


//// [strictControlFlowRefinementOptions.d.ts]
export declare function infer(value: unknown): {
    constant: not string;
    variable: not string;
    value: not string;
};
export declare function literals(value: number): {
    constant: number & not 0;
    variable: number;
};
export declare function generic<T>(value: T): T & not string;
export declare const notString: (value: unknown) => value is not string;
export declare const notZero: (value: number) => boolean;
export declare function explicit(value: number): number & not 0;
