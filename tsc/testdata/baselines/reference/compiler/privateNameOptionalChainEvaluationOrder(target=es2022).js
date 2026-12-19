//// [tests/cases/compiler/privateNameOptionalChainEvaluationOrder.ts] ////

//// [privateNameOptionalChainEvaluationOrder.ts]
// The assertions document the expected runtime behavior of the emitted JavaScript.
export {};

function assert(value: boolean) {
    if (!value) throw new Error("assertion failed");
}

function assertTypeError(action: () => void) {
    try { action(); } catch (e) {
        assert(e instanceof TypeError);
        return;
    }
    throw new Error("expected TypeError");
}

const object = { method() { return this; } };
assert((object.method!)?.() === object);

class C {
    #value = 1;
    #fn: any;
    changeReceiver() {}
    get #getter() {
        this.changeReceiver();
        const fn = function<T>(this: C, ...args: (T | TemplateStringsArray)[]) { return this; };
        fn.call = fn.bind = undefined!;
        return fn;
    }

    #run(o: C, value = o?.#getter()) {
        return value;
    }

    static test() {
        let receiver: C | undefined = new C();
        const original = receiver;
        const other = new C();
        other.#value = 2;

        let publicReceiver = {
            value: original,
            get method() {
                publicReceiver = otherReceiver;
                return function(this: { value: C }) { return this.value; };
            },
        };
        const originalReceiver = publicReceiver;
        const otherReceiver: typeof publicReceiver = { value: other, method() { return this.value; } };
        assert(publicReceiver.method?.().#value === 1);
        publicReceiver = originalReceiver;
        assert(publicReceiver[(publicReceiver = otherReceiver, "method")]?.().#value === 1);

        receiver.changeReceiver = () => { receiver = other; };
        assert(receiver?.#getter() === original);
        receiver = original;
        assert(receiver?.#getter?.() === original);
        receiver = original;
        assert((receiver?.#getter)?.() === original);
        receiver = original;
        assert((receiver?.#getter)!(1) === original);
        receiver = original;
        assert((receiver?.#getter<number>)!(1) === original);
        receiver = original;
        assert((receiver?.#getter<number>)!`x${1}` === original);

        original.changeReceiver = () => { other.#run(other); };
        assert(original.#run(original) === original);

        let effects = 0;
        function effect() { effects++; return 1; }
        const missing = [undefined as C | undefined][0];
        assertTypeError(() => (missing?.#getter)!(effect()));
        assertTypeError(() => (missing?.#getter<number>)!(effect()));
        assertTypeError(() => (missing?.#getter<number>)!`x${effect()}`);
        assert(effects === 3);

        assertTypeError(() => original?.#fn(effect()));
        assert(effects === 4);
        assert(original?.#fn?.(effect()).missing === undefined);
        assert(effects === 4);

        original.#fn = { call() { return 1; }, bind() { return () => 1; } };
        assertTypeError(() => original?.#fn(effect()));
        assertTypeError(() => original?.#fn?.(effect()));
        assertTypeError(() => (original?.#fn)(effect()));
        assertTypeError(() => (original?.#fn)`x${effect()}`);
        assert(effects === 8);

        try {
            eval?.("new C()").#value;
            throw new Error("eval was direct");
        } catch (e) {
            assert(e instanceof ReferenceError);
        }
    }
}
C.test();


//// [privateNameOptionalChainEvaluationOrder.js]
function assert(value) {
    if (!value)
        throw new Error("assertion failed");
}
function assertTypeError(action) {
    try {
        action();
    }
    catch (e) {
        assert(e instanceof TypeError);
        return;
    }
    throw new Error("expected TypeError");
}
const object = { method() { return this; } };
assert((object.method)?.() === object);
class C {
    #value = 1;
    #fn;
    changeReceiver() { }
    get #getter() {
        this.changeReceiver();
        const fn = function (...args) { return this; };
        fn.call = fn.bind = undefined;
        return fn;
    }
    #run(o, value = o?.#getter()) {
        return value;
    }
    static test() {
        let receiver = new C();
        const original = receiver;
        const other = new C();
        other.#value = 2;
        let publicReceiver = {
            value: original,
            get method() {
                publicReceiver = otherReceiver;
                return function () { return this.value; };
            },
        };
        const originalReceiver = publicReceiver;
        const otherReceiver = { value: other, method() { return this.value; } };
        assert(publicReceiver.method?.().#value === 1);
        publicReceiver = originalReceiver;
        assert(publicReceiver[(publicReceiver = otherReceiver, "method")]?.().#value === 1);
        receiver.changeReceiver = () => { receiver = other; };
        assert(receiver?.#getter() === original);
        receiver = original;
        assert(receiver?.#getter?.() === original);
        receiver = original;
        assert((receiver?.#getter)?.() === original);
        receiver = original;
        assert((receiver?.#getter)(1) === original);
        receiver = original;
        assert(((receiver?.#getter))(1) === original);
        receiver = original;
        assert(((receiver?.#getter)) `x${1}` === original);
        original.changeReceiver = () => { other.#run(other); };
        assert(original.#run(original) === original);
        let effects = 0;
        function effect() { effects++; return 1; }
        const missing = [undefined][0];
        assertTypeError(() => (missing?.#getter)(effect()));
        assertTypeError(() => ((missing?.#getter))(effect()));
        assertTypeError(() => ((missing?.#getter)) `x${effect()}`);
        assert(effects === 3);
        assertTypeError(() => original?.#fn(effect()));
        assert(effects === 4);
        assert(original?.#fn?.(effect()).missing === undefined);
        assert(effects === 4);
        original.#fn = { call() { return 1; }, bind() { return () => 1; } };
        assertTypeError(() => original?.#fn(effect()));
        assertTypeError(() => original?.#fn?.(effect()));
        assertTypeError(() => (original?.#fn)(effect()));
        assertTypeError(() => (original?.#fn) `x${effect()}`);
        assert(effects === 8);
        try {
            eval?.("new C()").#value;
            throw new Error("eval was direct");
        }
        catch (e) {
            assert(e instanceof ReferenceError);
        }
    }
}
C.test();
export {};
