// @target: es2019,es2020,es2022
// @strict: true

declare function f<T>(x: T): T;

class A {
    #o?: { x?: number };
    #arr = [1];
    #a?: A;

    test(a?: A) {
        delete a?.#o!.x;
        delete (a?.#o!.x);
        delete a?.#o?.x;
        delete a?.#arr[0];
        delete f(a)?.#a?.#o!.x;
        const r: boolean = delete a?.#o!.x;
    }
}
