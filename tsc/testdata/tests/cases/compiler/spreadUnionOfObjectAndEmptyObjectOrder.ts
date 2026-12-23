// @strict: true
// @noEmit: true
// @checkOrder: default, typesfirst, editorfirst, reverse, isolated

// Spreading a union of an object type and `undefined` synthesizes an anonymous
// object type with optional properties and interns it by the object type and
// readonly flag, so checking the same spread expression in context-free and
// normal modes yields the same type in every check order.

interface Pair<A, B> { a: A; b: B }
declare const u: { a: number } | undefined;
declare const cond: boolean;

let x;
const arr = [];
arr.push(x = { ...u });

declare const a: Pair<(typeof arr)[number], 1>;
declare const b: Pair<typeof x, 2>;
const z = cond ? a : b;

// Optional properties synthesized from the same inherited member across
// spreads of different possibly-undefined interfaces share one symbol.
interface Base { p: number }
interface Derived extends Base {}
declare const baseOrUndef: Base | undefined;
declare const derivedOrUndef: Derived | undefined;
const spreadBase = { ...baseOrUndef };
const spreadDerived = { ...derivedOrUndef };
declare const spreadUnion: typeof spreadBase | typeof spreadDerived;
const mergedSpread = { ...spreadUnion };

// A readonly optional property spread directly and through a union with
// `undefined` shares one non-readonly optional symbol.
interface ReadonlyOpt { readonly p?: number }
declare const roOpt: ReadonlyOpt;
declare const roOptOrUndef: ReadonlyOpt | undefined;
const spreadRoOpt = { ...roOpt };
const spreadRoOptOrUndef = { ...roOptOrUndef };
declare const roOptUnion: typeof spreadRoOpt | typeof spreadRoOptOrUndef;
const mergedRoOpt = { ...roOptUnion };

// Required and optional non-readonly spread copies of the same readonly
// property stay ordered when wrapped in further optional spreads.
interface ReadonlyReq { readonly p: number }
declare const roReq: ReadonlyReq;
declare const roReqOrUndef: ReadonlyReq | undefined;
const spreadRoReq = { ...roReq };
const spreadRoReqOrUndef = { ...roReqOrUndef };
declare const roReqNested1: typeof spreadRoReq | undefined;
declare const roReqNested2: typeof spreadRoReqOrUndef | undefined;
const spreadRoReqNested1 = { ...roReqNested1 };
const spreadRoReqNested2 = { ...roReqNested2 };
declare const roReqNestedUnion: typeof spreadRoReqNested1 | typeof spreadRoReqNested2;
const mergedRoReqNested = { ...roReqNestedUnion };
