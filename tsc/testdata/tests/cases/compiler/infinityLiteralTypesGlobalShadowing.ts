// @strict: true
// @declaration: true
// @target: esnext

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
