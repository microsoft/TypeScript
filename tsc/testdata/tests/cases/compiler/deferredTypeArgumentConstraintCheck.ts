// @strict: true
// @noEmit: true

// @filename: a.ts
const made = make();

// @filename: b.ts
type Box<T extends string> = { value: T };
const make = (): Box<number> => ({ value: 1 }) as any;
