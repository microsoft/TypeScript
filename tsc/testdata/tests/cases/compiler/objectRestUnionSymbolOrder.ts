// @strict: true
// @noEmit: true

// Object rest and spread of unions whose members are synthetic or
// instantiated symbols sharing their declarations and origins, with each
// union written in both orders.

// Padded binding pattern properties share name and flags and differ only in
// the type assigned when each padded property is created.
function padNum({ a = 1 } = {}) {}
function padStr({ a = "" } = {}) {}
declare const padded1: NonNullable<Parameters<typeof padNum>[0] | Parameters<typeof padStr>[0]>;
declare const padded2: NonNullable<Parameters<typeof padStr>[0] | Parameters<typeof padNum>[0]>;
export const { ...restPadded1 } = padded1;
export const { ...restPadded2 } = padded2;

// Widened copies of the same nested object literal property created via
// getSymbolWithType share the source property symbol and differ only in their
// eagerly assigned property type.
declare const cond: boolean;
let nested;
nested = { a: { b: 1 } };
const widened1 = cond ? nested : { a: { c: 2 } };
const widened2 = cond ? nested : { a: { d: 3 } };
declare const widenedUnion1: typeof widened1 | typeof widened2;
declare const widenedUnion2: typeof widened2 | typeof widened1;
export const { ...restWidened1 } = widenedUnion1;
export const { ...restWidened2 } = widenedUnion2;

// Alias-specific instantiations of a generic anonymous type allocate distinct
// member symbols with equal target symbols and mappers, distinguished by the
// instantiated anonymous types that own them.
type Box<T> = { p: T };
type A = Box<string>;
type B = Box<string>;
declare const aliased1: A | B;
declare const aliased2: B | A;
export const { ...restAliased1 } = aliased1;
export const { ...restAliased2 } = aliased2;
export const spreadAliased1 = { ...aliased1 };
export const spreadAliased2 = { ...aliased2 };

// Assigning an object rest to a union that contains the source type compares
// the rest type against its source, which shares its symbol and members.
let restSrcLit = { a: [] };
declare let restTargetLit: typeof restSrcLit | number;
({ ...restTargetLit } = restSrcLit);

declare const restSrcTypeLit: { a: number };
declare let restTargetTypeLit: typeof restSrcTypeLit | number;
({ ...restTargetTypeLit } = restSrcTypeLit);

// Class prototype symbols have no declarations and share the name "prototype",
// distinguished by their declaring classes.
class ProtoA {}
class ProtoB {}
declare const protoUnion1: typeof ProtoA | typeof ProtoB;
declare const protoUnion2: typeof ProtoB | typeof ProtoA;
export const { ...restProto1 } = protoUnion1;
export const { ...restProto2 } = protoUnion2;
