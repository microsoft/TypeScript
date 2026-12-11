// @strict: true
// @exactOptionalPropertyTypes: true, false
// @noEmit: true

// Direct algebraic reductions of U & (U | undefined | null)
type A = { a: number };
type B = { b: string };
type C = { c: boolean };
type AB = A | B;

declare const r1: (A | B) & (A | B | undefined);
declare const r2: (A | B) & (A | B | null);
declare const r3: (A | B) & (A | B | null | undefined);
declare const r4: (A | B | null) & (A | B | null | undefined);
declare const r5: (A | B | undefined) & (A | B | null);
declare const r6: (A | B | undefined) & (A | B | null | undefined);
declare const r7: AB & (A | B | undefined);
declare const r8: (A | B | undefined) & AB;
declare const r9: (A | B | null) & (A | B | undefined) & (C | null | undefined);
declare const r10: (C | null | undefined) & (A | B | undefined) & (A | B | null);

export const check1 = r1;
export const check2 = r2;
export const check3 = r3;
export const check4 = r4;
export const check5 = r5;
export const check6 = r6;
export const check7 = r7;
export const check8 = r8;
export const check9 = r9;
export const check10 = r10;

// Unconstrained type parameters and void must not drop undefined
export function preserveGenericUndefined<T>(x: (T | A) & (T | A | undefined)) {
    return x;
}
export function preserveVoidUndefined(x: (A | void) & (A | undefined)) {
    return x;
}
export function preserveVoidUnion(x: (A | B) & (A | B | void)) {
    return x;
}

// Non-nullable extra union members must preserve narrowing
export function preserveObjectUnionNarrowing(x: (A | B) & (A | B | C)) {
    if ("c" in x) {
        const c: boolean = x.c;
        return c;
    }
    return false;
}

// https://github.com/microsoft/TypeScript/issues/65817
interface Ref<T> {
    unwrap(): T;
}
type Loose<T> = T | Ref<T> | EntityData<T>;
type DataProp<T> = T extends Ref<infer U> ? Loose<U> : T;
type EntityData<T> = {
    [K in keyof T]?: DataProp<NonNullable<T[K]>> | Extract<T[K], null | undefined>;
};
type RequiredData<T> =
    & { [K in keyof T as undefined extends T[K] ? never : K]:
        DataProp<NonNullable<T[K]>> | Extract<T[K], null>; }
    & EntityData<T>;

// Aliased optional property type variant
type OptProp<V> = DataProp<NonNullable<V>> | Extract<V, null | undefined>;
type EntityDataAliased<T> = {
    [K in keyof T]?: OptProp<T[K]>;
};
type RequiredDataAliased<T> =
    & { [K in keyof T as undefined extends T[K] ? never : K]:
        DataProp<NonNullable<T[K]>> | Extract<T[K], null>; }
    & EntityDataAliased<T>;

type IsSubsetCond<T, U> =
    keyof U extends keyof T
        ? {}
        : { [K in keyof U as K extends keyof T ? never : K]: never };

type IsSubsetIndexed<T, U> = {
    ok: {};
    bad: { [K in keyof U as K extends keyof T ? never : K]: never };
}[keyof U extends keyof T ? "ok" : "bad"];

type IsSubsetMapped<T, U> = {
    [K in keyof U]: K extends keyof T ? U[K] : never;
};

declare function createCond<E extends object, D extends RequiredData<E> = RequiredData<E>>(
    type: new () => E,
    data: D & IsSubsetCond<RequiredData<E>, D>,
): E;

declare function createIndexed<E extends object, D extends RequiredData<E> = RequiredData<E>>(
    type: new () => E,
    data: D & IsSubsetIndexed<RequiredData<E>, D>,
): E;

declare function createIndexedAliased<E extends object, D extends RequiredDataAliased<E> = RequiredDataAliased<E>>(
    type: new () => E,
    data: D & IsSubsetIndexed<RequiredDataAliased<E>, D>,
): E;

declare function createMapped<E extends object, D extends RequiredData<E> = RequiredData<E>>(
    type: new () => E,
    data: D & IsSubsetMapped<RequiredData<E>, D>,
): E;

class Item0 { id!: number; title0!: string; owner!: Ref<User> | null; }
class Item1 { id!: number; title1!: string; owner!: Ref<User> | null; }
class Item2 { id!: number; title2!: string; owner!: Ref<User> | null; }
class Item3 { id!: number; title3!: string; owner!: Ref<User> | null; }
class Item4 { id!: number; title4!: string; owner!: Ref<User> | null; }
class Item5 { id!: number; title5!: string; owner!: Ref<User> | null; }
class User { id!: string; name!: string; }
class Bookmark {
    id!: number;
    target!: Ref<Item0> | Ref<Item1> | Ref<Item2> | Ref<Item3> | Ref<Item4> | Ref<Item5> | null;
}
class BookmarkNonNull {
    id!: number;
    target!: Ref<Item0> | Ref<Item1> | Ref<Item2> | Ref<Item3> | Ref<Item4> | Ref<Item5>;
}

createCond(Bookmark, {
    id: 1,
    target: createCond(Item0, { id: 1, title0: "a", owner: null }),
});

// Previously failed with TS2590 even before #65617
createCond(BookmarkNonNull, {
    id: 1,
    target: createCond(Item0, { id: 1, title0: "a", owner: null }),
});

createIndexed(Bookmark, {
    id: 1,
    target: createIndexed(Item0, { id: 1, title0: "a", owner: null }),
});

createIndexed(BookmarkNonNull, {
    id: 1,
    target: createIndexed(Item0, { id: 1, title0: "a", owner: null }),
});

createIndexedAliased(Bookmark, {
    id: 1,
    target: createIndexedAliased(Item0, { id: 1, title0: "a", owner: null }),
});

createMapped(Bookmark, {
    id: 1,
    target: createMapped(Item0, { id: 1, title0: "a", owner: null }),
});
