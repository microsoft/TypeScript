// @strict: true,false
// @noEmit: true

// @filename: values.ts
export const x = 1;
export const s = "a";
export class C {}

// @filename: reexports.ts
export type * from "./values";

// @filename: reexportsChained.ts
export * from "./reexports";

// @filename: reexportsMixed.ts
export type * from "./values";
export const y = 2;

// @filename: reexportsDefault.ts
export default 42;
export type * from "./values";

// @filename: reexportsNamed.ts
export type { x, s, C } from "./values";

// @filename: main.ts
import * as ns from "./reexports";
import * as nsChained from "./reexportsChained";
import * as nsMixed from "./reexportsMixed";
import * as nsDefault from "./reexportsDefault";
import * as nsNamed from "./reexportsNamed";

declare const Base: new () => typeof ns;
class Derived extends Base {}

declare const value: Derived;
const copy = { ...value };
const n: number = value.x;
const d: Derived = ns;

const spreadNs = { ...ns };
type Keys = keyof typeof ns;
type Values = (typeof ns)[keyof typeof ns];
type TypePosX = typeof ns.x;
type TypePosC = ns.C;
const directX = ns.x;

const spreadChained = { ...nsChained };
type ChainedKeys = keyof typeof nsChained;
const chainedX = nsChained.x;
type ChainedTypePosX = typeof nsChained.x;

declare const BaseIntersection: new () => (typeof ns) & {};
class DerivedIntersection extends BaseIntersection {}
declare const valueIntersection: DerivedIntersection;
const copyIntersection = { ...valueIntersection };
const nIntersection = valueIntersection.x;

declare const BaseNamed: new () => typeof nsNamed;
class DerivedNamed extends BaseNamed {}
declare const valueNamed: DerivedNamed;
const copyNamed = { ...valueNamed };
const nNamed = valueNamed.x;
const dNamed: DerivedNamed = nsNamed;

declare const BaseMixed: new () => typeof nsMixed;
class DerivedMixed extends BaseMixed {}
declare const valueMixed: DerivedMixed;
const copyMixed = { ...valueMixed };
const mixedY: number = valueMixed.y;
const mixedX = valueMixed.x;
const dMixed: DerivedMixed = nsMixed;
const recMixed: Record<string, number> = nsMixed;
type MixedKeys = keyof typeof nsMixed;
type MixedValues = (typeof nsMixed)[keyof typeof nsMixed];

const spreadDefault = { ...nsDefault };
type DefaultKeys = keyof typeof nsDefault;
const defaultVal: number = nsDefault.default;
const defaultX = nsDefault.x;
type DefaultTypePosX = typeof nsDefault.x;
type DefaultTypePosC = nsDefault.C;
