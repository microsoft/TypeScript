//// [tests/cases/compiler/betterErrorForAccidentalCallUnicodeLineBreak.ts] ////

//// [betterErrorForAccidentalCallUnicodeLineBreak.ts]
const a = (x: number) => x (1)


//// [betterErrorForAccidentalCallUnicodeLineBreak.js]
"use strict";
const a = (x) => x(1);
