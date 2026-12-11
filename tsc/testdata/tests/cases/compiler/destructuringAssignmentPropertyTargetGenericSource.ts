// @strict: true
// @noEmit: true
function f<T extends string | number>(obj: (string | number | boolean)[], t: T, a: { b: string | number }) {
    obj[0] = t as T;
    [a.b] = obj;
}

function g<T extends string | number>(obj: (string | number | boolean)[], t: T) {
    obj[0] = t as T;
    let [x] = obj;
    x = true;
}

function h<T extends string | number>(obj: { p: string | number | boolean }, t: T, a: { b: string | number }) {
    obj.p = t as T;
    ({ p: a.b } = obj);
}
