//// [tests/cases/compiler/enumExponentiationInt64Boundary.ts] ////

//// [enumExponentiationInt64Boundary.ts]
enum Pow {
    TwoTo63Pow1 = (2 ** 63) ** 1,
    TwoTo63Pow2 = (2 ** 63) ** 2,
    TwoTo63Pow3 = (2 ** 63) ** 3,
    NegativeTwoTo63Pow3 = (-(2 ** 63)) ** 3,
    BelowTwoTo63 = (2 ** 63 - 1024) ** 1,
}


//// [enumExponentiationInt64Boundary.js]
"use strict";
var Pow;
(function (Pow) {
    Pow[Pow["TwoTo63Pow1"] = 9223372036854776000] = "TwoTo63Pow1";
    Pow[Pow["TwoTo63Pow2"] = 8.507059173023462e+37] = "TwoTo63Pow2";
    Pow[Pow["TwoTo63Pow3"] = 7.846377169233351e+56] = "TwoTo63Pow3";
    Pow[Pow["NegativeTwoTo63Pow3"] = -7.846377169233351e+56] = "NegativeTwoTo63Pow3";
    Pow[Pow["BelowTwoTo63"] = 9223372036854775000] = "BelowTwoTo63";
})(Pow || (Pow = {}));


//// [enumExponentiationInt64Boundary.d.ts]
declare enum Pow {
    TwoTo63Pow1 = 9223372036854776000,
    TwoTo63Pow2 = 8.507059173023462e+37,
    TwoTo63Pow3 = 7.846377169233351e+56,
    NegativeTwoTo63Pow3 = -7.846377169233351e+56,
    BelowTwoTo63 = 9223372036854775000
}
