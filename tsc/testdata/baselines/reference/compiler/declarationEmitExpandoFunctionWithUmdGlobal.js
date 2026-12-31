//// [tests/cases/compiler/declarationEmitExpandoFunctionWithUmdGlobal.ts] ////

//// [types.d.ts]
export {};
export as namespace foo;

//// [foo.ts]
function foo() {}
foo.extra = 1;


//// [foo.js]
"use strict";
function foo() { }
foo.extra = 1;


//// [foo.d.ts]
declare function foo(): void;
declare namespace foo {
    var extra: number;
}
