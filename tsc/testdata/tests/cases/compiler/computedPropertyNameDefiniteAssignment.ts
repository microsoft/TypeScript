// @strict: true
// @noEmit: true
// @target: esnext
declare function k(): string;
class C {
    [k()]: string;
    constructor() {}
}
declare const sym: unique symbol;
const o = { s: sym } as const;
class E {
    [o.s]: string;
    constructor() {}
}
