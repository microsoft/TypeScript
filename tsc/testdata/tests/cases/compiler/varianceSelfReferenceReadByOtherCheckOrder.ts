// @strict: true
// @noEmit: true
// @checkOrder: default, typesfirst, editorfirst, reverse, isolated

// The return type of 'm' is a union reduced by relating instantiations of
// 'Box', which measures the variances of 'Box'. 'Other' reads the return type
// of 'm' through 'ReturnType', and 'Box' contains 'Other<T>', so measuring
// either type can reach the other. 'Box' may be measured before or after
// 'Other', and the variances of both and the return type of 'm' are tested in
// each order.

declare const cond: boolean;
declare let a1: Box<string>;
declare let a2: Box<number>;

class Box<T> {
    value!: T;
    m() {
        if (cond) return a1;
        return a2;
    }
    other!: Other<T>;
}

interface Other<U> {
    f: number extends ReturnType<Box<boolean>["m"]>["value"] ? (x: U) => void : { nope: true };
}

declare let b1: Box<string>;
declare let b2: Box<string | number>;
b2 = b1;

declare const r1: ReturnType<Box<boolean>["m"]>;
const r2 = new Box<boolean>().m();

declare const checkOther: Other<string> extends Other<number> ? 1 : 0;
