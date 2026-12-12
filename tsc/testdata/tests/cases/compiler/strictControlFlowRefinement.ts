// @strict: true
// @target: esnext
// @declaration: true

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
