//// [tests/cases/compiler/fileWithNextLine2.ts] ////

//// [fileWithNextLine2.ts]
// Note: there is a nextline (0x85) char between the = and the 0.
// NEL is not ECMAScript whitespace, so it should be reported as an invalid character
var v =0;

//// [fileWithNextLine2.js]
"use strict";
// Note: there is a nextline (0x85) char between the = and the 0.
// NEL is not ECMAScript whitespace, so it should be reported as an invalid character
var v = ;
0;
