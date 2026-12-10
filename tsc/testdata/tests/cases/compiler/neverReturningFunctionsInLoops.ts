// @target: esnext
// @strict: true
// @allowUnreachableCode: false
// @noEmit: true

declare function failIf(condition: true): never;
declare function failIf(condition: boolean): void;
declare function failIfAsync(condition: true): Promise<never>;
declare function failIfAsync(condition: boolean): Promise<void>;
declare function ensure(value: undefined): never;
declare function ensure(value: string | undefined): void;
declare function ensureAsync(value: undefined): Promise<never>;
declare function ensureAsync(value: string | undefined): Promise<void>;
declare function cond(): boolean;

function f1() {
    let shouldFail: boolean = true;
    let result: string | undefined;
    while (cond()) {
        if (cond()) {
            failIf(shouldFail);
            result = "ok";
        }
        else {
            shouldFail = false;
        }
    }
    if (result !== undefined) {
        result.length;
    }
}

async function f2() {
    let shouldFail: boolean = true;
    let result: string | undefined;
    while (cond()) {
        if (cond()) {
            await failIfAsync(shouldFail);
            result = "ok";
        }
        else {
            shouldFail = false;
        }
    }
    if (result !== undefined) {
        result.length;
    }
}

function f3() {
    let value;
    value = undefined;
    while (cond()) {
        let x: string | number = 0;
        if (cond()) {
            x = "text";
            ensure(value);
        }
        x.toFixed();  // Error
        value = "text";
    }
}

async function f4() {
    let value;
    value = undefined;
    while (cond()) {
        let x: string | number = 0;
        if (cond()) {
            x = "text";
            await ensureAsync(value);
        }
        x.toFixed();  // Error
        value = "text";
    }
}
