// @strict: true
// @noEmit: true

type Box<T> = { value: T };
declare function define<T extends { kind: string }>(value: T): Box<T>;

export function getValue(): Box<{ kind: "ready" } | null> {
    return define({ kind: "ready" });
}

export function getValueUnion(): Box<{ kind: "ready" } | { kind: "done" } | null> {
    return define({ kind: "ready" });
}

// Constrained variant of #64690
type Ok<T> = { ok: true; value: T };
type Err<E> = { ok: false; value: E };
declare function ok<const T extends object>(value: T): Ok<T>;

export function f(): Ok<string[]> | Err<string> {
    return ok([]);
}

export function g(): Ok<string[]> | Ok<number[]> | Err<string> {
    return ok([]);
}
