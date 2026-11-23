// @strict: true
// @noEmit: true

// Tuples with the same elements but separately declared labels are distinct
// types, and so are their element properties.

declare const u: [x: string] | [x: string];
const { ...rest } = u;

declare const v: [string, y: number] | [string, y: number];
const { ...rest2 } = v;

// Destructuring all element properties from a union of tuples leaves their
// synthetic length properties, ordered by their tuple targets.
const { "0": firstSame, ...restSame } = u;

declare const w: [x: string] | [y: string];
const { "0": firstDiff, ...restDiff } = w;

// Destructuring an element from a union of tuples of different arities leaves
// element and length properties from distinct tuple targets.
declare const z: [string] | [string, string];
const { "1": second, ...restArity } = z;
