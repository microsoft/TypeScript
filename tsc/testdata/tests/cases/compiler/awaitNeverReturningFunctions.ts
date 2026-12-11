// @target: esnext
// @strict: true
// @allowUnreachableCode: false
// @noEmit: true

declare function fail(message?: string): never;
declare function failAsync(message?: string): Promise<never>;
declare function succeedAsync(): Promise<void>;
declare function failIf(condition: true): Promise<never>;
declare function failIf(condition: false): Promise<void>;
declare function fetchString(): Promise<string>;
declare function failLike(): PromiseLike<never>;
declare function assertIsString(value: unknown): asserts value is string;
declare const failOrSucceed: (() => Promise<never>) | (() => Promise<void>);

async function logErrorAsync(error: unknown): Promise<never> {
    await succeedAsync();
    throw new Error(String(error));
}

const failAsyncNoAnnotation = async (): Promise<never> => {
    throw new Error();
};

declare const helpers: {
    failAsync(): Promise<never>;
};

declare const maybeHelpers: typeof helpers | undefined;

interface Ready {
    then(onReady: () => void): void;
}

declare const db: {
    ready(): Ready;
};

async function f01(x: string | undefined) {
    if (x === undefined) await failAsync("undefined argument");
    x.length;  // string
}

async function f02(x: number): Promise<number> {
    if (x >= 0) return x;
    await failAsync("negative number");
    x;  // Unreachable
}

async function f03() {
    await fail();
    succeedAsync();  // Unreachable
}

async function f04() {
    await helpers.failAsync();
    succeedAsync();  // Unreachable
}

async function f05() {
    await failIf(true);
    succeedAsync();  // Unreachable
}

async function f06() {
    await failIf(false);
    succeedAsync();
}

async function f07() {
    await succeedAsync();
    succeedAsync();
}

async function f08() {
    await failAsyncNoAnnotation();
    succeedAsync();  // Reachable, as the callee has no explicit type annotation
}

async function f09() {
    let s: string;
    try {
        s = await fetchString();
    }
    catch (error) {
        await logErrorAsync(error);
    }
    s.toUpperCase();
}

async function f10(): Promise<number> {
    await failAsync();
}

const f11 = async () => {
    await failAsync();
};

async function f12() {
    (await failAsync(), succeedAsync());
    succeedAsync();  // Unreachable
}

async function f13(x: string | undefined) {
    await db.ready();
    if (x === undefined) return;
    x.length;  // Reachable, as only a Promise or PromiseLike of never ends the control flow
}

async function f14() {
    await maybeHelpers?.failAsync();
    succeedAsync();  // Reachable, as the optional call can short-circuit
}

async function f15() {
    (await maybeHelpers?.failAsync(), succeedAsync());
    succeedAsync();  // Reachable
}

async function f16() {
    (succeedAsync(), await failAsync());
    succeedAsync();  // Unreachable
}

async function f17(x: unknown) {
    await assertIsString(x);
    x;  // unknown, as awaited calls aren't assertions
}

async function f18() {
    await failLike();
    succeedAsync();  // Unreachable
}

async function f19() {
    await failOrSucceed();
    succeedAsync();
}

namespace Shadowed {
    interface Promise<T> {
        then(onfulfilled: (value: T) => void): void;
    }

    declare function failAsync(): Promise<never>;

    async function f20() {
        await failAsync();
        succeedAsync();  // Reachable, as this isn't the global Promise
    }
}

async function f21() {
    const o = { p: (await failAsync(), 0) };
    succeedAsync();  // Unreachable
}

declare const failWithCode: ((message?: string) => Promise<never>) & { code: number };

async function f22() {
    await failWithCode();
    succeedAsync();  // Reachable, as awaited calls through union and intersection types have no effect
}
