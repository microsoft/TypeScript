// @strict: true
// @exactOptionalPropertyTypes: true
// @target: es2015
// @noEmit: true

// Repro from #50139
type Props =
    | { isText: true; children: string }
    | { isText: false; children: number };

function f1({ isText = true, children = "" }: Props) {
    if (isText === true) {
        const s: string = children;
    } else if (isText === false) {
        const n: number = children;
    }
}

function f2(props: Props) {
    const { isText = true, children = "" } = props;
    if (isText === true) {
        const s: string = children;
    } else {
        const n: number = children;
    }
}

function f3(props: Props) {
    const { isText = true } = props;
    if (isText === true) {
        const s: string = props.children;
    } else {
        const n: number = props.children;
    }
}

function f3b(props: Props | undefined) {
    if (props) {
        const { isText = true } = props;
        if (isText === true) {
            const s: string = props.children;
        } else {
            const n: number = props.children;
        }
    }
}

function f4<T extends Props>({ isText = true, children = "" }: T) {
    if (isText === true) {
        const s: string = children;
    } else {
        const n: number = children;
    }
}

function f4b<T extends string>(
    { isText = true, children = 0 }:
        | { isText: true; children: `prefix_${T}` }
        | { isText: false; children: number }
) {
    if (isText === true) {
        const s: `prefix_${T}` = children;
    } else {
        const n: number = children;
    }
}

type OptionalPayloadProps =
    | { isText: true; children?: string }
    | { isText: false; children?: number };

function f5({ isText = false, children = 0 }: OptionalPayloadProps) {
    if (isText === true) {
        children;
        const bad: string = children;
    } else {
        const n: number = children;
    }
}

function f5b({ isText = false, children = undefined }: OptionalPayloadProps) {
    if (isText === true) {
        const bad: string = children;
    }
}

type OptionalDiscriminantProps =
    | { isText?: true; children: string }
    | { isText?: false; children: number };

function f6({ isText = false, children = "" }: OptionalDiscriminantProps) {
    if (isText === false) {
        children;
        const bad: number = children;
    }
}

type AsymmetricOptionalDiscriminantProps =
    | { isText?: true; children: string }
    | { isText: false; children: number };

function f6b({ isText = false, children = "" }: AsymmetricOptionalDiscriminantProps) {
    if (isText === false) {
        const bad: number = children;
    }
}

type UndefDiscriminantProps =
    | { isText: true | undefined; children: string }
    | { isText: false; children: number };

function f7({ isText = false, children = "" }: UndefDiscriminantProps) {
    if (isText === false) {
        children;
        const bad: number = children;
    }
}

type SpecialPayloadProps =
    | { kind: "v"; payload: void }
    | { kind: "u"; payload: unknown }
    | { kind: "i"; [k: string]: string };

function f7b({ kind = "v", payload = 0 }: SpecialPayloadProps) {
    if (kind === "v") {
        const bad: void = payload;
        payload.toFixed();
    } else if (kind === "u") {
        const u: unknown = payload;
    } else {
        const bad: string = payload;
    }
}

const returnsVoid: () => void = () => "not a number";
f7b({ kind: "v", payload: returnsVoid() });

type GenericVoidPayloadProps<T> =
    | { kind: "v"; payload: T }
    | { kind: "u"; payload: unknown };

function f7c<T extends void>({ kind = "v", payload = 0 }: GenericVoidPayloadProps<T>) {
    if (kind === "v") {
        payload.toFixed();
    }
}

f7c({ kind: "v", payload: returnsVoid() });

function f7d(props: SpecialPayloadProps) {
    const { kind = "v", payload = 0 } = props;
    if (kind === "v") {
        payload.toFixed();
    }
}

f7d({ kind: "v", payload: returnsVoid() });

type MissingPayloadProps =
    | { isText: true; children?: undefined }
    | { isText: false; children: number };

function f8(props: MissingPayloadProps) {
    const { isText = true, children = "" } = props;
    if (isText === true) {
        const s: string = children;
    } else {
        const n: number = children;
    }
}

type TupleAction =
    | ["A", number]
    | ["B", string];

function f9([kind = "A", payload = 0]: TupleAction) {
    if (kind === "A") {
        const n: number = payload;
    } else {
        const s: string = payload;
    }
}

function f9b(action: TupleAction) {
    const [kind = "A"] = action;
    if (kind === "A") {
        const n: number = action[1];
    } else {
        const s: string = action[1];
    }
}

type OptionalTupleAction =
    | ["A", number?]
    | ["B", string];

function f10([kind = "A", payload = ""]: OptionalTupleAction) {
    if (kind === "A") {
        payload;
        const bad: number = payload;
    } else {
        const s: string = payload;
    }
}

function f11({ isText = true, children = "" }: Props) {
    isText = false;
    if (isText === true) {
        const bad: string = children;
    }
}

function f12({ isText = true, children = children }: Props) {
    if (isText === true) {
        children;
    }
}

type LiteralOptionalProps =
    | { kind: "a"; x?: "foo" | "bar" }
    | { kind: "b"; x?: "baz" };

function f13({ kind = "a", x = "baz" }: LiteralOptionalProps) {
    if (kind === "a") {
        const ok: "foo" | "bar" | "baz" = x;
        const bad: "foo" | "bar" = x;
    } else {
        const ok: "baz" = x;
    }
}

function f14<U>(
    { isText = true, children = 0 }:
        | { isText: true; children: U }
        | { isText: false; children: number }
) {
    if (isText === true) {
        const bad: U = children;
    }
}

function f15<U extends {}>(
    { isText = true, children = 0 }:
        | { isText: true; children: U }
        | { isText: false; children: number }
) {
    if (isText === true) {
        const ok: U = children;
    }
}

type ReadonlyTupleAction = readonly ["A", number] | readonly ["B", string];
function f16([kind = "A", payload = 0]: ReadonlyTupleAction) {
    if (kind === "A") {
        const n: number = payload;
    } else {
        const s: string = payload;
    }
}

type VariadicTupleAction = ["A", ...number[]] | ["B", string];
function f17([kind = "A", payload = ""]: VariadicTupleAction) {
    if (kind === "A") {
        const bad: number = payload;
    } else {
        const s: string = payload;
    }
}
