// @strict: true
// @noEmit: true
// @checkOrder: default, typesfirst, editorfirst, reverse, isolated

// 'Box' and 'Other' contain each other, so their variances are measured
// together. The return type of 'm' is a union reduced by relating
// instantiations of 'Box', and 'Other' picks an overload by that return
// type. Either type may be measured first, and their variances are tested
// in each order.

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

declare function pick<U>(x: Box<string>): { nope: true };
declare function pick<U>(x: Box<string> | Box<number>): (x: U) => void;

class Other<U> {
    box!: Box<U>;
    f = pick<U>(new Box<boolean>().m());
}

declare let b1: Box<string>;
declare let b2: Box<string | number>;
b2 = b1;

declare const checkOther: Other<string> extends Other<number> ? 1 : 0;
