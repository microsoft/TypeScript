// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/65912

enum Code {
    One = 1,
    Two,
}

type Other =
    | { kind: 2; }
    | { kind: 3; }
    | { kind: 4; }
    | { kind: 5; }
    | { kind: 6; }
    | { kind: 7; }
    | { kind: 8; }
    | { kind: 9; }
    ;

type EventData = { kind: Code.One; "tag": "enum"; } | { kind: 1; "tag": "number"; } | Other;

function readTag(event: EventData) {
    if (event["kind"] === 1) {
        const tag: "number" = event.tag;  // Error
    }
}
