// @strict: true
// @target: es2022
// @noEmit: true
// @skipLibCheck: true

// @filename: a.ts
function keepMethod<This, Value extends (this: This, ...args: any[]) => any>(
    value: Value,
    _context: ClassMethodDecoratorContext<This, Value>,
): Value {
    return value;
}

class Guards {
    @keepMethod
    isString(value: unknown): value is string {
        return typeof value === "string";
    }

    @keepMethod
    assertString(value: unknown): asserts value is string {
        if (typeof value !== "string") throw new Error("Expected string");
    }
}

const guards: Guards = new Guards();
declare let value: unknown;

if (guards.isString(value)) {
    value.toUpperCase();
    const bad: number = value;
}
guards.assertString(value);
value.toUpperCase();
const bad: number = value;

class Invalid {
    @keepMethod
    constructor() {}
}
