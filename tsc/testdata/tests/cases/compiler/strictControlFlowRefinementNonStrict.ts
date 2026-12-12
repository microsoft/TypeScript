// @strict: false
// @strictNullChecks: true
// @declaration: true

export function nonString(value: unknown) {
    if (typeof value === "string") throw new Error();
    const copy = value;
    return copy;
}

export const notString = (value: unknown) => typeof value !== "string";
