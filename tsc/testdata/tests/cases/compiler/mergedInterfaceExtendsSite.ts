// @strict: true
// @noEmit: true
// @target: es2020
// @skipDefaultLibCheck: true

// @filename: base.ts
interface Base { onerror: (ev: string) => void }

// @filename: a.ts
interface Merged extends Base {
    [key: string]: ((ev: number) => void) | number;
    onerror: (ev: number) => void;
    a0: number;
    a1: number;
    a2: number;
    a3: number;
    a4: number;
    a5: number;
    a6: number;
    a7: number;
    a8: number;
    a9: number;
    a10: number;
    a11: number;
    a12: number;
    a13: number;
    a14: number;
    a15: number;
    a16: number;
    a17: number;
    a18: number;
    a19: number;
    a20: number;
    a21: number;
    a22: number;
    a23: number;
    a24: number;
    a25: number;
    a26: number;
    a27: number;
    a28: number;
    a29: number;
    a30: number;
    a31: number;
    a32: number;
    a33: number;
    a34: number;
    a35: number;
    a36: number;
    a37: number;
    a38: number;
    a39: number;
    a40: number;
}

// @filename: b.ts
interface Merged {
    b0: number;
    b1: number;
    b2: number;
    b3: number;
    b4: number;
    b5: number;
    b6: number;
    b7: number;
    b8: number;
    b9: number;
    b10: number;
    b11: number;
    b12: number;
    b13: number;
    b14: number;
    b15: number;
    b16: number;
    b17: number;
    b18: number;
    b19: number;
    b20: number;
    b21: number;
    b22: number;
    b23: number;
    b24: number;
    b25: number;
    b26: number;
    b27: number;
    b28: number;
    b29: number;
    b30: number;
    b31: number;
    b32: number;
    b33: number;
    b34: number;
    b35: number;
    b36: number;
    b37: number;
    b38: number;
    b39: number;
    b40: number;
    bBad: string;
}

// @filename: c.ts
interface Merged {
    c0: number;
    c1: number;
    c2: number;
    c3: number;
    c4: number;
    c5: number;
    c6: number;
    c7: number;
    c8: number;
    c9: number;
    c10: number;
    c11: number;
    c12: number;
    c13: number;
    c14: number;
    c15: number;
    c16: number;
    c17: number;
    c18: number;
    c19: number;
    c20: number;
    c21: number;
    c22: number;
    c23: number;
    c24: number;
    c25: number;
    c26: number;
    c27: number;
    c28: number;
    c29: number;
    c30: number;
    c31: number;
    c32: number;
    c33: number;
    c34: number;
    c35: number;
    c36: number;
    c37: number;
    c38: number;
    c39: number;
    c40: number;
    cBad: string;
}

// @filename: d.ts
interface Merged {
    d0: number;
    d1: number;
    d2: number;
    d3: number;
    d4: number;
    d5: number;
    d6: number;
    d7: number;
    d8: number;
    d9: number;
    d10: number;
    d11: number;
    d12: number;
    d13: number;
    d14: number;
    d15: number;
    d16: number;
    d17: number;
    d18: number;
    d19: number;
    d20: number;
    d21: number;
    d22: number;
    d23: number;
    d24: number;
    d25: number;
    d26: number;
    d27: number;
    d28: number;
    d29: number;
    d30: number;
    d31: number;
    d32: number;
    d33: number;
    d34: number;
    d35: number;
    d36: number;
    d37: number;
    d38: number;
    d39: number;
    d40: number;
    dBad: string;
}
