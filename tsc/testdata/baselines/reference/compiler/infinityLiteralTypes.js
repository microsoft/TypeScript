//// [tests/cases/compiler/infinityLiteralTypes.ts] ////

//// [basic.ts]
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

//// [typeShadowing.ts]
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

//// [valueShadowing.ts]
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


//// [basic.js]
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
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
export const arrConst = [Infinity, -Infinity];
export const objWidened = { min: -Infinity, max: Infinity };
export const objConst = { min: -Infinity, max: Infinity };
// Assignability & equivalence with overflowing numeric literals
export const a = 1e999;
export const b = -1e999;
export const c = Infinity;
export const d = -Infinity;
export const bad1 = -Infinity;
export const bad2 = Infinity;
export const bad3 = 0;
// Iterator.range-style union & narrowing
export function range(start, end) {
    if (end === Infinity) {
        const e = end;
        return e;
    }
    else {
        const b = end;
        return b;
    }
}
export function checkNumber(x) {
    if (x === Infinity) {
        const p = x;
        return p;
    }
    if (x === -Infinity) {
        const n = x;
        return n;
    }
    if (x === Number.POSITIVE_INFINITY) {
        const p = x;
        return p;
    }
    if (x === Number.NEGATIVE_INFINITY) {
        const n = x;
        return n;
    }
    return x;
}
// Const assertions & computed property names (issue 63831)
export const negConst = -1e500;
export const posConst = 1e500;
export const negBig = -1e999;
export const posBig = 1e999;
export const computedProps = {
    [-1e500]: 1,
    [1e500]: 2,
    [Infinity]: 3,
    [-Infinity]: 4,
};
export class WithDecorators {
    pos;
    neg;
}
__decorate([
    dec,
    __metadata("design:type", Number)
], WithDecorators.prototype, "pos", void 0);
__decorate([
    dec,
    __metadata("design:type", Number)
], WithDecorators.prototype, "neg", void 0);
export const nestedGenericShadow = {
    f(x) {
        return Math.random() > 0.5 ? 1e999 : x;
    },
};
//// [typeShadowing.js]
export const s = "shadowed";
export const stillPos = 1e999;
export const stillNeg = -1e999;
export const nonConstPos = Math.random() > 0.5 ? 1e999 : "a";
export const nonConstNeg = Math.random() > 0.5 ? -1e999 : "a";
export const explicitNeg = -1e999;
export function genericShadow(x) {
    return x;
}
export var N;
(function (N) {
    N.flag = true;
})(N || (N = {}));
//// [valueShadowing.js]
export const Infinity = "oops";
export const typedPos = 1e999;
export const typedNeg = -1e999;
export var ShadowedEnum;
(function (ShadowedEnum) {
    ShadowedEnum[ShadowedEnum["A"] = Infinity] = "A";
    ShadowedEnum[ShadowedEnum["B"] = -Infinity] = "B";
})(ShadowedEnum || (ShadowedEnum = {}));
export const inlinedA = Infinity /* ShadowedConstEnum.A */;
export const inlinedB = -Infinity /* ShadowedConstEnum.B */;


//// [basic.d.ts]
export type PosInf = Infinity;
export type NegInf = -Infinity;
export type BothInf = Infinity | -Infinity;
export declare const pos: number;
export declare const neg: number;
export declare const plusPos: number;
export declare const numPos: number;
export declare const numNeg: number;
export declare const globalPos: number;
export declare let letPos: number;
export declare let letNeg: number;
export declare let letNumPos: number;
export declare let letNumNeg: number;
export declare let letGlobalPos: number;
export declare const arrWidened: number[];
export declare const arrConst: readonly [number, number];
export declare const objWidened: {
    min: number;
    max: number;
};
export declare const objConst: {
    readonly min: number;
    readonly max: number;
};
export declare const a: Infinity;
export declare const b: -Infinity;
export declare const c: 1e999;
export declare const d: -1e999;
export declare const bad1: Infinity;
export declare const bad2: -Infinity;
export declare const bad3: Infinity;
export declare function range(start: bigint, end: bigint | Infinity): bigint | 1e999;
export declare function checkNumber(x: number): number;
export type PosStr = `${Infinity}`;
export type NegStr = `${-Infinity}`;
export declare const negConst: -1e999;
export declare const posConst: 1e999;
export declare const negBig = -1e999;
export declare const posBig = 1e999;
export declare const computedProps: {
    [x: number]: number;
    [-1e999]: number;
    Infinity: number;
};
export declare class WithDecorators {
    pos: Infinity;
    neg: -Infinity;
}
export declare const nestedGenericShadow: {
    f<Infinity>(x: Infinity): 1e999 | Infinity;
};
//// [typeShadowing.d.ts]
export type Infinity = string;
export declare const s: Infinity;
export declare const stillPos = 1e999;
export declare const stillNeg = -1e999;
export declare const nonConstPos: "a" | 1e999;
export declare const nonConstNeg: "a" | -1e999;
export declare const explicitNeg: -Infinity;
export declare function genericShadow<Infinity>(x: Infinity): Infinity;
export declare namespace N {
    type Infinity = boolean;
    const flag: Infinity;
}
export type Qualified = N.Infinity;
//// [valueShadowing.d.ts]
export declare const Infinity = "oops";
export declare const typedPos: Infinity;
export declare const typedNeg: -Infinity;
export declare enum ShadowedEnum {
    A = Infinity,
    B = -Infinity
}
export declare const enum ShadowedConstEnum {
    A = Infinity,
    B = -Infinity
}
export declare const inlinedA = ShadowedConstEnum.A;
export declare const inlinedB = ShadowedConstEnum.B;
