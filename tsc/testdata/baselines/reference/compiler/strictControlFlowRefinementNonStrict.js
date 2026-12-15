//// [tests/cases/compiler/strictControlFlowRefinementNonStrict.ts] ////

//// [strictControlFlowRefinementNonStrict.ts]
export function nonString(value: unknown) {
    if (typeof value === "string") throw new Error();
    const copy = value;
    return copy;
}

export const notString = (value: unknown) => typeof value !== "string";


//// [strictControlFlowRefinementNonStrict.js]
export function nonString(value) {
    if (typeof value === "string")
        throw new Error();
    const copy = value;
    return copy;
}
export const notString = (value) => typeof value !== "string";


//// [strictControlFlowRefinementNonStrict.d.ts]
export declare function nonString(value: unknown): unknown;
export declare const notString: (value: unknown) => boolean;
