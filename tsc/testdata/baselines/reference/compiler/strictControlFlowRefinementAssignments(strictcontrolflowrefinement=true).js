//// [tests/cases/compiler/strictControlFlowRefinementAssignments.ts] ////

//// [strictControlFlowRefinementAssignments.ts]
export function numeric(value: number | string) {
    if (typeof value === "number" && value !== 0) {
        const result: string = value += "suffix";
        return { result, value };
    }
}

export function nullable(value: number | null | undefined) {
    if (value != null) {
        value -= 1;
        value++;
        const result: number = value;
        return result;
    }
}

export function partiallyNullable(value: number | null | undefined) {
    if (value !== null) {
        // @ts-expect-error The value might still be undefined.
        value -= 1;
        const result = value;
        return result;
    }
}

export function unionResult(value: string | number | null) {
    if (typeof value === "string") {
        value += "suffix";
        const result = value;
        return result;
    }
}

export function unionResultChangesKind(value: string | number | bigint) {
    if (typeof value === "number") {
        value += "suffix";
        const concatenated = value;
        value = 1;
        value++;
        const incremented = value;
        value = 1n;
        value *= 2n;
        const multiplied = value;
        return { concatenated, incremented, multiplied };
    }
}

export function unionResultProperty(holder: { value: string | number | null }) {
    if (typeof holder.value === "number" && holder.value !== 0) {
        holder.value -= 1;
        const result = holder.value;
        return result;
    }
}

export function unionResultLoop(value: string | number) {
    if (typeof value === "number") {
        while (value > 0) {
            value -= 1;
        }
        const result = value;
        return result;
    }
}

export function inferredConcatenation() {
    let value;
    value = 1;
    value += "suffix";
    const result = value;
    return result;
}

export function properties(holder: { value?: number | null }) {
    if (holder.value != null) {
        holder.value -= 1;
        holder["value"]++;
        const result: number = holder.value;
        return result;
    }
}

export function bigint(value: bigint | null | undefined) {
    if (value != null) {
        value *= 2n;
        value++;
        const result: bigint = value;
        return result;
    }
}

export function accessors(holder: { get value(): number; set value(value: number | string) }) {
    holder.value += "suffix";
    holder["value"] += "suffix";
    (holder.value) -= 1;
    (holder["value"]) -= 1;
}

export function constrained(value: number & not 0, holder: { value: number & not 0 }) {
    value -= 1;
    holder.value -= 1;
    holder["value"] -= 1;
}

export function constrainedSetter(holder: { get value(): number; set value(value: number & not 0) }) {
    // @ts-expect-error The setter requires a nonzero value.
    holder.value -= 1;
    // @ts-expect-error The same write constraint applies through an index.
    holder["value"] -= 1;
}

export function constrainedGeneric<T extends number>(value: T) {
    if (value !== 0) {
        // @ts-expect-error A number is not necessarily assignable to T.
        value -= 1;
    }
}

export function unionKey(holder: { a: number & not 0; b: number }, key: "a" | "b") {
    holder[key] -= 1;
}

export function wrapped(value: number | undefined) {
    if (value !== undefined && value !== 0) {
        (value) -= 1;
        value! *= 2;
        (value satisfies number) += 1;
    }
}

export function inferred() {
    let value;
    value = 1;
    if (value !== 0) {
        value -= 1;
        // @ts-expect-error The assignment can produce the previously excluded value.
        const nonzero: number & not 0 = value;
    }
    return value;
}

export function inferredString() {
    let value;
    value = "a";
    if (value !== "ab") {
        value += "b";
        // @ts-expect-error The assignment can produce the previously excluded value.
        const notAb: string & not "ab" = value;
    }
    return value;
}

export function invalidOperands(value: number | string) {
    if (typeof value === "string" && value !== "") {
        // @ts-expect-error The read type is still string.
        value -= 1;
    }
}

export function readonlyTargets(holder: { readonly value: number }) {
    const value = 1;
    // @ts-expect-error A constant cannot be assigned.
    value -= 1;
    // @ts-expect-error A readonly property cannot be assigned.
    holder.value -= 1;
    // @ts-expect-error A readonly property cannot be assigned through an index.
    holder["value"] -= 1;
}

export function loop(value: number) {
    while (value !== 0) {
        value -= 1;
    }
    const zero: 0 = value;
    return zero;
}

export function logicalAssignments(value: 0 | 1 | undefined) {
    let or = value;
    or ||= 1;
    const orResult: 1 = or;
    let nullish = value;
    nullish ??= 1;
    const nullishResult: 0 | 1 = nullish;
    let and = value;
    and &&= 0;
    const andResult: 0 | undefined = and;
    return { orResult, nullishResult, andResult };
}


//// [strictControlFlowRefinementAssignments.js]
export function numeric(value) {
    if (typeof value === "number" && value !== 0) {
        const result = value += "suffix";
        return { result, value };
    }
}
export function nullable(value) {
    if (value != null) {
        value -= 1;
        value++;
        const result = value;
        return result;
    }
}
export function partiallyNullable(value) {
    if (value !== null) {
        // @ts-expect-error The value might still be undefined.
        value -= 1;
        const result = value;
        return result;
    }
}
export function unionResult(value) {
    if (typeof value === "string") {
        value += "suffix";
        const result = value;
        return result;
    }
}
export function unionResultChangesKind(value) {
    if (typeof value === "number") {
        value += "suffix";
        const concatenated = value;
        value = 1;
        value++;
        const incremented = value;
        value = 1n;
        value *= 2n;
        const multiplied = value;
        return { concatenated, incremented, multiplied };
    }
}
export function unionResultProperty(holder) {
    if (typeof holder.value === "number" && holder.value !== 0) {
        holder.value -= 1;
        const result = holder.value;
        return result;
    }
}
export function unionResultLoop(value) {
    if (typeof value === "number") {
        while (value > 0) {
            value -= 1;
        }
        const result = value;
        return result;
    }
}
export function inferredConcatenation() {
    let value;
    value = 1;
    value += "suffix";
    const result = value;
    return result;
}
export function properties(holder) {
    if (holder.value != null) {
        holder.value -= 1;
        holder["value"]++;
        const result = holder.value;
        return result;
    }
}
export function bigint(value) {
    if (value != null) {
        value *= 2n;
        value++;
        const result = value;
        return result;
    }
}
export function accessors(holder) {
    holder.value += "suffix";
    holder["value"] += "suffix";
    (holder.value) -= 1;
    (holder["value"]) -= 1;
}
export function constrained(value, holder) {
    value -= 1;
    holder.value -= 1;
    holder["value"] -= 1;
}
export function constrainedSetter(holder) {
    // @ts-expect-error The setter requires a nonzero value.
    holder.value -= 1;
    // @ts-expect-error The same write constraint applies through an index.
    holder["value"] -= 1;
}
export function constrainedGeneric(value) {
    if (value !== 0) {
        // @ts-expect-error A number is not necessarily assignable to T.
        value -= 1;
    }
}
export function unionKey(holder, key) {
    holder[key] -= 1;
}
export function wrapped(value) {
    if (value !== undefined && value !== 0) {
        (value) -= 1;
        value *= 2;
        value += 1;
    }
}
export function inferred() {
    let value;
    value = 1;
    if (value !== 0) {
        value -= 1;
        // @ts-expect-error The assignment can produce the previously excluded value.
        const nonzero = value;
    }
    return value;
}
export function inferredString() {
    let value;
    value = "a";
    if (value !== "ab") {
        value += "b";
        // @ts-expect-error The assignment can produce the previously excluded value.
        const notAb = value;
    }
    return value;
}
export function invalidOperands(value) {
    if (typeof value === "string" && value !== "") {
        // @ts-expect-error The read type is still string.
        value -= 1;
    }
}
export function readonlyTargets(holder) {
    const value = 1;
    // @ts-expect-error A constant cannot be assigned.
    value -= 1;
    // @ts-expect-error A readonly property cannot be assigned.
    holder.value -= 1;
    // @ts-expect-error A readonly property cannot be assigned through an index.
    holder["value"] -= 1;
}
export function loop(value) {
    while (value !== 0) {
        value -= 1;
    }
    const zero = value;
    return zero;
}
export function logicalAssignments(value) {
    let or = value;
    or ||= 1;
    const orResult = or;
    let nullish = value;
    nullish ??= 1;
    const nullishResult = nullish;
    let and = value;
    and &&= 0;
    const andResult = and;
    return { orResult, nullishResult, andResult };
}


//// [strictControlFlowRefinementAssignments.d.ts]
export declare function numeric(value: number | string): {
    result: string;
    value: string;
} | undefined;
export declare function nullable(value: number | null | undefined): number | undefined;
export declare function partiallyNullable(value: number | null | undefined): number | undefined;
export declare function unionResult(value: string | number | null): string | undefined;
export declare function unionResultChangesKind(value: string | number | bigint): {
    concatenated: string;
    incremented: number;
    multiplied: bigint;
} | undefined;
export declare function unionResultProperty(holder: {
    value: string | number | null;
}): number | undefined;
export declare function unionResultLoop(value: string | number): number | undefined;
export declare function inferredConcatenation(): string;
export declare function properties(holder: {
    value?: number | null;
}): number | undefined;
export declare function bigint(value: bigint | null | undefined): bigint | undefined;
export declare function accessors(holder: {
    get value(): number;
    set value(value: number | string);
}): void;
export declare function constrained(value: number & not 0, holder: {
    value: number & not 0;
}): void;
export declare function constrainedSetter(holder: {
    get value(): number;
    set value(value: number & not 0);
}): void;
export declare function constrainedGeneric<T extends number>(value: T): void;
export declare function unionKey(holder: {
    a: number & not 0;
    b: number;
}, key: "a" | "b"): void;
export declare function wrapped(value: number | undefined): void;
export declare function inferred(): number;
export declare function inferredString(): string;
export declare function invalidOperands(value: number | string): void;
export declare function readonlyTargets(holder: {
    readonly value: number;
}): void;
export declare function loop(value: number): 0;
export declare function logicalAssignments(value: 0 | 1 | undefined): {
    orResult: 1;
    nullishResult: 0 | 1;
    andResult: 0 | undefined;
};
