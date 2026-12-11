//// [tests/cases/conformance/classes/members/privateNames/privateNameForInOfTarget.ts] ////

//// [privateNameForInOfTarget.ts]
class A {
    #x: any = 0;
    #y: any = 0;
    set #accessor(value: any) { this.#y = value; }
    get #accessor() { return this.#y; }

    run(o: object) {
        for (this.#x of [11]) {}
        for (this.#x in o) {}
        for ((this.#x) of [12]) {}
        return this.#x;
    }

    receiver(o: A) {
        let calls = 0;
        const get = () => { calls++; return o; };
        for (get().#x of [10, 20]) {}
        for (o.#x in { k: 1 }) {}
        return { calls, value: o.#x };
    }

    accessor() {
        for (this.#accessor of [1, 2, 3]) {}
        return this.#accessor;
    }

    pattern() {
        for ([this.#x, this.#y] of [[1, 2]]) {}
        for ({ x: this.#x, y: this.#y } of [{ x: 3, y: 4 }]) {}
        let y: any;
        for ([y = this.#x] of [[]]) {}
        return [this.#x, this.#y, y];
    }

    async asyncTargets() {
        for await (this.#x of [1, 2]) {}
        for await ([this.#x, this.#y] of [[3, 4]]) {}
        for await ({ x: this.#x } of [{ x: 5 }]) {}
        return [this.#x, this.#y];
    }

    shadow(o: A) {
        for (o.#x of [5]) {
            let o: A;
        }
        return o.#x;
    }
}

class B {
    static #x: any = 0;

    static run() {
        for (B.#x of [1, 2]) {}
        return B.#x;
    }
}

class Ordering {
    #x = 0;

    static test(a: Ordering, b: Ordering) {
        let o = a;
        const get = () => o;
        [o, get().#x] = [b, 7];
        for ([o, get().#x] of [[b, 7] as [Ordering, number]]) {}
        for ({ o, x: get().#x } of [{ o: b, x: 7 }]) {}
        return [a.#x, b.#x];
    }
}


//// [privateNameForInOfTarget.js]
"use strict";
class A {
    #x = 0;
    #y = 0;
    set #accessor(value) { this.#y = value; }
    get #accessor() { return this.#y; }
    run(o) {
        for (this.#x of [11]) { }
        for (this.#x in o) { }
        for ((this.#x) of [12]) { }
        return this.#x;
    }
    receiver(o) {
        let calls = 0;
        const get = () => { calls++; return o; };
        for (get().#x of [10, 20]) { }
        for (o.#x in { k: 1 }) { }
        return { calls, value: o.#x };
    }
    accessor() {
        for (this.#accessor of [1, 2, 3]) { }
        return this.#accessor;
    }
    pattern() {
        for ([this.#x, this.#y] of [[1, 2]]) { }
        for ({ x: this.#x, y: this.#y } of [{ x: 3, y: 4 }]) { }
        let y;
        for ([y = this.#x] of [[]]) { }
        return [this.#x, this.#y, y];
    }
    async asyncTargets() {
        for await (this.#x of [1, 2]) { }
        for await ([this.#x, this.#y] of [[3, 4]]) { }
        for await ({ x: this.#x } of [{ x: 5 }]) { }
        return [this.#x, this.#y];
    }
    shadow(o) {
        for (o.#x of [5]) {
            let o;
        }
        return o.#x;
    }
}
class B {
    static #x = 0;
    static run() {
        for (B.#x of [1, 2]) { }
        return B.#x;
    }
}
class Ordering {
    #x = 0;
    static test(a, b) {
        let o = a;
        const get = () => o;
        [o, get().#x] = [b, 7];
        for ([o, get().#x] of [[b, 7]]) { }
        for ({ o, x: get().#x } of [{ o: b, x: 7 }]) { }
        return [a.#x, b.#x];
    }
}
