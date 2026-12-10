// @strict: true
// @target: esnext
// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/65742

declare function getOr<T>(value: T, fallback: () => NoInfer<T>): T;
declare const value: number | PromiseLike<number>;

export const r1 = getOr(value, async () => Promise.reject(new Error("x")));
export const r2 = getOr(value, async () => 1);

declare function make<T>(): NoInfer<T>;

function syncWrap<T>() {
  return make<T>();
}

async function asyncWrap<T>() {
  return make<T>();
}

const r3: string = syncWrap(); // error
const r4: Promise<string> = asyncWrap(); // error

interface BadPromise {
  then(cb: (value: BadPromise) => void): void;
}

interface BadNoInferPromise {
  then(cb: (value: NoInfer<BadNoInferPromise>) => void): void;
}

async function awaitInvalidPromises() {
  await make<{ then(): void }>(); // error
  await make<BadPromise>(); // error
  await make<BadNoInferPromise>(); // error
}
