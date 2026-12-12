// @target: es2019,es2022
// @strict: true

declare function dec(target: any, ctx: any): void;
declare function f<T>(x: T): T;

@dec
class E {
    static #s = 1;
    static #inst?: E;
    static #sm() { return this; }
    #p = 2;
    #m() { return this; }

    static test(o?: typeof E, e?: E) {
        o?.#s;
        o?.#sm();
        (o?.#sm)?.();
        e?.#p;
        e?.#m();
        o?.#inst?.#p;
        o?.#inst!.#p;
        o?.#inst!.#m();
        f(o)?.#inst!.#m();
        (o?.#inst!.#m)?.();
        o?.#inst?.#m?.();
    }
}
