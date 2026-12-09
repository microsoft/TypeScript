//// [tests/cases/compiler/infinityLiteralTypesGlobalShadowing.ts] ////

//// [infinityLiteralTypesGlobalShadowing.ts]
type Infinity = string;

const s: Infinity = "shadowed";
const pos = Infinity;
const neg = -Infinity;
const numPos = Number.POSITIVE_INFINITY;
const numNeg = Number.NEGATIVE_INFINITY;
const unionVal = Math.random() > 0.5 ? (1e999 as const) : ("a" as const);
const checkPos: 1e999 = pos;
const checkNumPos: 1e999 = numPos;
const checkNeg: -Infinity = neg;
const checkNumNeg: -Infinity = numNeg;


//// [infinityLiteralTypesGlobalShadowing.js]
"use strict";
const s = "shadowed";
const pos = Infinity;
const neg = -Infinity;
const numPos = Number.POSITIVE_INFINITY;
const numNeg = Number.NEGATIVE_INFINITY;
const unionVal = Math.random() > 0.5 ? 1e999 : "a";
const checkPos = pos;
const checkNumPos = numPos;
const checkNeg;
-Infinity;
neg;
const checkNumNeg;
-Infinity;
numNeg;


//// [infinityLiteralTypesGlobalShadowing.d.ts]
type Infinity = string;
declare const s: Infinity;
declare const pos: number;
declare const neg: number;
declare const numPos: number;
declare const numNeg: number;
declare const unionVal: "a" | Infinity;
declare const checkPos: 1e999;
declare const checkNumPos: 1e999;
declare const checkNeg: ;
declare const checkNumNeg: ;
