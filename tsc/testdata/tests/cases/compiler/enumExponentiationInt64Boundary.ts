// @declaration: true

enum Pow {
    TwoTo63Pow1 = (2 ** 63) ** 1,
    TwoTo63Pow2 = (2 ** 63) ** 2,
    TwoTo63Pow3 = (2 ** 63) ** 3,
    NegativeTwoTo63Pow3 = (-(2 ** 63)) ** 3,
    BelowTwoTo63 = (2 ** 63 - 1024) ** 1,
}
