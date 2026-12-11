//// [tests/cases/compiler/disallowUnerasableAssertion.ts] ////

//// [disallowUnerasableAssertion.ts]
// https://github.com/microsoft/TypeScript/issues/63527

// Expressions of the form 'a ## b as T $$ c' are errors when $$ would bind before ## after
// erasing 'as T', changing the meaning of the expression.

export const x01 = 1 as number * 2;
export const x02 = 1 as any as number * 2;

export const x03 = 1 + 1 as number * 2;  // Error
export const x04 = 1 + 1 as any as number * 2;  // Error
export const x05 = 1 as number + 1 * 2;
export const x06 = 1 as any as number + 1 * 2;

export const x07 = 1 * 1 as number + 2;
export const x08 = 1 * 1 as any as number + 2;
export const x09 = 1 as number * 1 + 2;
export const x10 = 1 as any as number * 1 + 2;

export const x11 = (1 + 1 as number) * 2;
export const x12 = (1 + 1 as any as number) * 2;
export const x13 = (1 as number + 1) * 2;
export const x14 = (1 as any as number + 1) * 2;

export const x15 = 1 + 1 as number === 2;
export const x16 = 1 + 1 as any as number === 2;
export const x17 = 1 + 1 as number > 2;
export const x18 = 1 + 1 as any as number > 2;
export const x19 = 1 + 1 as number >= 2;
export const x20 = 1 + 1 as any as number >= 2;

export const x21 = 1 + 1 as number >> 2;
export const x22 = 1 + 1 as any as number >> 2;
export const x23 = 1 >> 1 as number + 2;  // Error
export const x24 = 1 >> 1 as any as number + 2;  // Error

// Equal-precedence left-associative operators preserve their grouping when assertions are erased.
export const x25 = 2 * 3 as number * 2;
export const x26 = 2 * 3 as any as number * 2;

// Equal-precedence right-associative operators do not.
export const x27 = 2 ** 3 as number ** 2;  // Error
export const x28 = 2 ** 3 as any as number ** 2;  // Error

export const y01 = 1 satisfies number * 2;
export const y02 = 1 satisfies any satisfies number * 2;

export const y03 = 1 + 1 satisfies number * 2;  // Error
export const y04 = 1 + 1 satisfies any satisfies number * 2;  // Error
export const y05 = 1 satisfies number + 1 * 2;
export const y06 = 1 satisfies any satisfies number + 1 * 2;

export const y07 = 1 * 1 satisfies number + 2;
export const y08 = 1 * 1 satisfies any satisfies number + 2;
export const y09 = 1 satisfies number * 1 + 2;
export const y10 = 1 satisfies any satisfies number * 1 + 2;

export const y11 = (1 + 1 satisfies number) * 2;
export const y12 = (1 + 1 satisfies any satisfies number) * 2;
export const y13 = (1 satisfies number + 1) * 2;
export const y14 = (1 satisfies any satisfies number + 1) * 2;

export const y15 = 1 + 1 satisfies number === 2;
export const y16 = 1 + 1 satisfies any satisfies number === 2;
export const y17 = 1 + 1 satisfies number > 2;
export const y18 = 1 + 1 satisfies any satisfies number > 2;
export const y19 = 1 + 1 satisfies number >= 2;
export const y20 = 1 + 1 satisfies any satisfies number >= 2;

export const y21 = 1 + 1 satisfies number >> 2;
export const y22 = 1 + 1 satisfies any satisfies number >> 2;
export const y23 = 1 >> 1 satisfies number + 2;  // Error
export const y24 = 1 >> 1 satisfies any satisfies number + 2;  // Error

// Equal-precedence left-associative operators preserve their grouping when assertions are erased.
export const y25 = 2 * 3 satisfies number * 2;
export const y26 = 2 * 3 satisfies any satisfies number * 2;

// Equal-precedence right-associative operators do not.
export const y27 = 2 ** 3 satisfies number ** 2;  // Error
export const y28 = 2 ** 3 satisfies any satisfies number ** 2;  // Error

declare const a: number;
declare const b: number;
declare const g: number;

export const x29 = a ?? (1 + 1 as number) * 2;
export const x30 = a ?? 1 + 1 as number * 2;

export const x31 = 1 >> 0 as number;
+1;
export const x32 = 1 >> 0 as number
    + 1;

export const x33 = (a || 1 >> 0 as number)
    + 1;
export const x34 = a || 1 >> 0 as number
    + 1;

export const y29 = (a || 1 + 1 satisfies number) / 2;
export const y30 = a || 1 + 1 satisfies number / 2;

export const y31 = a || b && (1 + 1 satisfies number) * 2;
export const y32 = a || b && 1 + 1 satisfies number * 2;

export const y33 = 1 + 1 satisfies number;
/ 2 /g;
export const y34 = 1 + 1 satisfies number
    / 2 /g;

export const y35 = (a || 1 + 1 satisfies number)
    / 2 /g;
export const y36 = a || 1 + 1 satisfies number
    / 2 /g;


//// [disallowUnerasableAssertion.js]
// https://github.com/microsoft/TypeScript/issues/63527
// Expressions of the form 'a ## b as T $$ c' are errors when $$ would bind before ## after
// erasing 'as T', changing the meaning of the expression.
export const x01 = 1 * 2;
export const x02 = 1 * 2;
export const x03 = 1 + 1;
 * 2; // Error
export const x04 = 1 + 1;
 * 2; // Error
export const x05 = 1 + 1 * 2;
export const x06 = 1 + 1 * 2;
export const x07 = 1 * 1 + 2;
export const x08 = 1 * 1 + 2;
export const x09 = 1 * 1 + 2;
export const x10 = 1 * 1 + 2;
export const x11 = (1 + 1) * 2;
export const x12 = (1 + 1) * 2;
export const x13 = (1 + 1) * 2;
export const x14 = (1 + 1) * 2;
export const x15 = 1 + 1 === 2;
export const x16 = 1 + 1 === 2;
export const x17 = 1 + 1 > 2;
export const x18 = 1 + 1 > 2;
export const x19 = 1 + 1 >= 2;
export const x20 = 1 + 1 >= 2;
export const x21 = 1 + 1 >> 2;
export const x22 = 1 + 1 >> 2;
export const x23 = 1 >> 1;
+2; // Error
export const x24 = 1 >> 1;
+2; // Error
// Equal-precedence left-associative operators preserve their grouping when assertions are erased.
export const x25 = 2 * 3 * 2;
export const x26 = 2 * 3 * 2;
// Equal-precedence right-associative operators do not.
export const x27 = 2 ** 3;
 ** 2; // Error
export const x28 = 2 ** 3;
 ** 2; // Error
export const y01 = 1 * 2;
export const y02 = 1 * 2;
export const y03 = 1 + 1;
 * 2; // Error
export const y04 = 1 + 1;
 * 2; // Error
export const y05 = 1 + 1 * 2;
export const y06 = 1 + 1 * 2;
export const y07 = 1 * 1 + 2;
export const y08 = 1 * 1 + 2;
export const y09 = 1 * 1 + 2;
export const y10 = 1 * 1 + 2;
export const y11 = (1 + 1) * 2;
export const y12 = (1 + 1) * 2;
export const y13 = (1 + 1) * 2;
export const y14 = (1 + 1) * 2;
export const y15 = 1 + 1 === 2;
export const y16 = 1 + 1 === 2;
export const y17 = 1 + 1 > 2;
export const y18 = 1 + 1 > 2;
export const y19 = 1 + 1 >= 2;
export const y20 = 1 + 1 >= 2;
export const y21 = 1 + 1 >> 2;
export const y22 = 1 + 1 >> 2;
export const y23 = 1 >> 1;
+2; // Error
export const y24 = 1 >> 1;
+2; // Error
// Equal-precedence left-associative operators preserve their grouping when assertions are erased.
export const y25 = 2 * 3 * 2;
export const y26 = 2 * 3 * 2;
// Equal-precedence right-associative operators do not.
export const y27 = 2 ** 3;
 ** 2; // Error
export const y28 = 2 ** 3;
 ** 2; // Error
export const x29 = a ?? (1 + 1) * 2;
export const x30 = (a ?? 1 + 1) * 2;
export const x31 = 1 >> 0;
+1;
export const x32 = 1 >> 0;
+1;
export const x33 = (a || 1 >> 0)
    + 1;
export const x34 = (a || 1 >> 0)
    + 1;
export const y29 = (a || 1 + 1) / 2;
export const y30 = (a || 1 + 1) / 2;
export const y31 = a || b && (1 + 1) * 2;
export const y32 = a || (b && 1 + 1) * 2;
export const y33 = 1 + 1;
/ 2 /g;
export const y34 = 1 + 1;
/ 2 /g;
export const y35 = (a || 1 + 1)
    / 2 / g;
export const y36 = (a || 1 + 1)
    / 2 / g;
