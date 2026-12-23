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
const checkNeg = neg;
const checkNumNeg = numNeg;


//// [infinityLiteralTypesGlobalShadowing.d.ts]
type Infinity = string;
declare const s: Infinity;
declare const pos = 1e999;
declare const neg = -1e999;
declare const numPos = 1e999;
declare const numNeg = -1e999;
declare const unionVal: "a" | 1e999;
declare const checkPos: 1e999;
declare const checkNumPos: 1e999;
declare const checkNeg: -Infinity;
declare const checkNumNeg: -Infinity;
