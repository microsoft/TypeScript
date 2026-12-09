//// [tests/cases/compiler/fileWithNextLine3.ts] ////

//// [fileWithNextLine3.ts]
// Note: there is a nextline (0x85) between the return and the 
// 0.  NEL is not ECMAScript whitespace, so it should be reported as an invalid character
return0; 

//// [fileWithNextLine3.js]
"use strict";
// Note: there is a nextline (0x85) between the return and the 
// 0.  NEL is not ECMAScript whitespace, so it should be reported as an invalid character
return ;
0;
