// @target: esnext
// @strict: true
// @declaration: true
// @experimentalDecorators: true
// @emitDecoratorMetadata: true

// @filename: basic.ts
export type PosInf = Infinity;
export type NegInf = -Infinity;
export type BothInf = Infinity | -Infinity;

export const pos = Infinity;
export const neg = -Infinity;
export const plusPos = +Infinity;
export const numPos = Number.POSITIVE_INFINITY;
export const numNeg = Number.NEGATIVE_INFINITY;
export const globalPos = globalThis.Infinity;

// Freshness & widening
export let letPos = Infinity;
letPos = 42;
export let letNeg = -Infinity;
letNeg = 42;
export let letNumPos = Number.POSITIVE_INFINITY;
letNumPos = 42;
export let letNumNeg = Number.NEGATIVE_INFINITY;
letNumNeg = 42;
export let letGlobalPos = globalThis.Infinity;
letGlobalPos = 42;

export const arrWidened = [Infinity, -Infinity];
export const arrConst = [Infinity, -Infinity] as const;
export const objWidened = { min: -Infinity, max: Infinity };
export const objConst = { min: -Infinity, max: Infinity } as const;

// Assignability & equivalence with overflowing numeric literals
export const a: Infinity = 1e999;
export const b: -Infinity = -1e999;
export const c: 1e999 = Infinity;
export const d: -1e999 = -Infinity;
export const bad1: Infinity = -Infinity;
export const bad2: -Infinity = Infinity;
export const bad3: Infinity = 0;

// Iterator.range-style union & narrowing
export function range(start: bigint, end: bigint | Infinity) {
    if (end === Infinity) {
        const e: Infinity = end;
        return e;
    } else {
        const b: bigint = end;
        return b;
    }
}

export function checkNumber(x: number) {
    if (x === Infinity) {
        const p: Infinity = x;
        return p;
    }
    if (x === -Infinity) {
        const n: -Infinity = x;
        return n;
    }
    if (x === Number.POSITIVE_INFINITY) {
        const p: Infinity = x;
        return p;
    }
    if (x === Number.NEGATIVE_INFINITY) {
        const n: -Infinity = x;
        return n;
    }
    return x;
}

// Template literal types
export type PosStr = `${Infinity}`;
export type NegStr = `${-Infinity}`;

// Const assertions & computed property names (issue 63831)
export const negConst = -1e500 as const;
export const posConst = 1e500 as const;
export const negBig = -1e999;
export const posBig = 1e999;
export const computedProps = {
    [-1e500]: 1,
    [1e500]: 2,
    [Infinity]: 3,
    [-Infinity]: 4,
};

// Decorator metadata
declare function dec(target: any, key: string): void;
export class WithDecorators {
    @dec pos!: Infinity;
    @dec neg!: -Infinity;
}

export const nestedGenericShadow = {
    f<Infinity>(x: Infinity) {
        return Math.random() > 0.5 ? (1e999 as const) : x;
    },
};

// @filename: typeShadowing.ts
export type Infinity = string;
export const s: Infinity = "shadowed";
export const stillPos = 1e999;
export const stillNeg = -1e999;
export const nonConstPos = Math.random() > 0.5 ? (1e999 as const) : ("a" as const);
export const nonConstNeg = Math.random() > 0.5 ? (-1e999 as const) : ("a" as const);
export const explicitNeg: -Infinity = -1e999;

export function genericShadow<Infinity>(x: Infinity): Infinity {
    return x;
}

export namespace N {
    export type Infinity = boolean;
    export const flag: Infinity = true;
}
export type Qualified = N.Infinity;

// @filename: valueShadowing.ts
export const Infinity = "oops";
export const typedPos: Infinity = 1e999;
export const typedNeg: -Infinity = -1e999;
export enum ShadowedEnum {
    A = 1 / 0,
    B = -1 / 0,
}
export const enum ShadowedConstEnum {
    A = 1 / 0,
    B = -1 / 0,
}
export const inlinedA = ShadowedConstEnum.A;
export const inlinedB = ShadowedConstEnum.B;
