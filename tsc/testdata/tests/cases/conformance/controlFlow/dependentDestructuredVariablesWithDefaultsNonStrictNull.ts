// @strictNullChecks: false
// @target: es2015
// @noEmit: true

type Props =
    | { isText: true; children: string }
    | { isText: false; children: number };

function f1({ isText = true, children = "" }: Props) {
    if (isText === true) {
        const bad: string = children;
    }
}

function f2({ isText, children = "" }: Props) {
    if (isText === true) {
        const s: string = children;
    } else {
        const bad: number = children;
    }
}

type LiteralProps =
    | { kind: "a"; x: "foo" }
    | { kind: "b"; x: "bar" };

function f3({ kind, x = "bar" }: LiteralProps) {
    if (kind === "a") {
        const ok: "foo" | "bar" = x;
        const bad: "foo" = x;
    }
}
