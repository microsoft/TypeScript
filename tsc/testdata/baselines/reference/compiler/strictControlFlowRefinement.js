//// [tests/cases/compiler/strictControlFlowRefinement.ts] ////

//// [strictControlFlowRefinement.ts]
declare function identity<T>(value: T): T;
declare function contextualIdentity<T>(callback: () => T): T;

export function nonString(value: unknown) {
    if (typeof value === "string") throw new Error();
    const constant = value;
    let variable = value;
    const retained: not string = constant;
    const inferred: not string = identity(value);
    const contextual: not string = contextualIdentity(() => value);
    return { constant, variable, retained, inferred, contextual, values: [value] };
}

export function nonZero(value: number) {
    if (value === 0) throw new Error();
    const constant = value;
    let variable = value;
    variable = 0;
    const retained: number & not 0 = constant;
    const inferred: number & not 0 = identity(value);
    const contextual: number & not 0 = contextualIdentity(() => value);
    return { constant, variable, retained, inferred, contextual, values: [value] };
}

export function mutableString(value: string) {
    if (value === "") throw new Error();
    let copy = value;
    copy = "";
    return copy;
}

export function mutableBigInt(value: bigint) {
    if (value === 0n) throw new Error();
    let copy = value;
    copy = 0n;
    return copy;
}

export function inferredProperty(value: unknown) {
    if (typeof value === "string") throw new Error();
    const narrowed = value;
    return new class {
        property = narrowed;
        constructor(public parameter = narrowed) {}
    }();
}

export function explicitlyMerged(value: unknown, explicit: not string, condition: boolean) {
    if (typeof value === "string") throw new Error();
    return condition ? value : explicit;
}

export const notString = (value: unknown) => typeof value !== "string";
export const notZero = (value: number) => value !== 0;
export const notEmpty = (value: string) => value !== "";
export const explicitlyNotEmpty = (value: string): value is string & not "" => value !== "";

export async function asyncNonString(value: unknown) {
    if (typeof value === "string") throw new Error();
    return value;
}

export function* generatorNonString(value: unknown) {
    if (typeof value === "string") throw new Error();
    yield value;
    return value;
}

export function filtered(values: string[]) {
    return values.filter(explicitlyNotEmpty);
}

export function filteredLiterals(values: ("init" | "help" | "other")[]) {
    return values.filter(value => value !== "init" && value !== "help");
}


//// [strictControlFlowRefinement.js]
export function nonString(value) {
    if (typeof value === "string")
        throw new Error();
    const constant = value;
    let variable = value;
    const retained = constant;
    const inferred = identity(value);
    const contextual = contextualIdentity(() => value);
    return { constant, variable, retained, inferred, contextual, values: [value] };
}
export function nonZero(value) {
    if (value === 0)
        throw new Error();
    const constant = value;
    let variable = value;
    variable = 0;
    const retained = constant;
    const inferred = identity(value);
    const contextual = contextualIdentity(() => value);
    return { constant, variable, retained, inferred, contextual, values: [value] };
}
export function mutableString(value) {
    if (value === "")
        throw new Error();
    let copy = value;
    copy = "";
    return copy;
}
export function mutableBigInt(value) {
    if (value === 0n)
        throw new Error();
    let copy = value;
    copy = 0n;
    return copy;
}
export function inferredProperty(value) {
    if (typeof value === "string")
        throw new Error();
    const narrowed = value;
    return new class {
        parameter;
        property = narrowed;
        constructor(parameter = narrowed) {
            this.parameter = parameter;
        }
    }();
}
export function explicitlyMerged(value, explicit, condition) {
    if (typeof value === "string")
        throw new Error();
    return condition ? value : explicit;
}
export const notString = (value) => typeof value !== "string";
export const notZero = (value) => value !== 0;
export const notEmpty = (value) => value !== "";
export const explicitlyNotEmpty = (value) => value !== "";
export async function asyncNonString(value) {
    if (typeof value === "string")
        throw new Error();
    return value;
}
export function* generatorNonString(value) {
    if (typeof value === "string")
        throw new Error();
    yield value;
    return value;
}
export function filtered(values) {
    return values.filter(explicitlyNotEmpty);
}
export function filteredLiterals(values) {
    return values.filter(value => value !== "init" && value !== "help");
}


//// [strictControlFlowRefinement.d.ts]
export declare function nonString(value: unknown): {
    constant: not string;
    variable: not string;
    retained: not string;
    inferred: not string;
    contextual: not string;
    values: (not string)[];
};
export declare function nonZero(value: number): {
    constant: number & not 0;
    variable: number;
    retained: number & not 0;
    inferred: number & not 0;
    contextual: number & not 0;
    values: (number & not 0)[];
};
export declare function mutableString(value: string): string;
export declare function mutableBigInt(value: bigint): bigint;
export declare function inferredProperty(value: unknown): {
    property: not string;
    parameter: not string;
};
export declare function explicitlyMerged(value: unknown, explicit: not string, condition: boolean): not string;
export declare const notString: (value: unknown) => value is not string;
export declare const notZero: (value: number) => boolean;
export declare const notEmpty: (value: string) => boolean;
export declare const explicitlyNotEmpty: (value: string) => value is string & not "";
export declare function asyncNonString(value: unknown): Promise<not string>;
export declare function generatorNonString(value: unknown): Generator<not string, not string, unknown>;
export declare function filtered(values: string[]): (string & not "")[];
export declare function filteredLiterals(values: ("init" | "help" | "other")[]): "other"[];
