// @strict: true
// @noEmit: true
// @module: esnext
// @moduleResolution: bundler

// @filename: values.ts
export const alpha = 1;
export function beta(): number {
  return 2;
}
export class Gamma {}
export interface Delta {
  d: number;
}

// @filename: values2.ts
export const omega = 3;
export class Psi {}

// @filename: extra.ts
export const extraValue = 4;

// @filename: other.ts
export const otherValue = 5;

// @filename: re-a.ts
export { alpha, Gamma } from "./values";

// @filename: re-b.ts
export { alpha, Gamma } from "./values";

// @filename: consumer1.ts
import { alpha, beta, Gamma, extraValue, own1 } from "./importer1";
import type { Delta } from "./importer1";
import * as ns1 from "./importer1";
export const a1 = alpha;
export const b1 = beta();
export const g1 = new Gamma();
export const e1 = extraValue + own1;
export const d1: Delta = { d: 1 };
export const n1 = ns1.alpha;
export const n1b = ns1.extraValue;

// @filename: consumer2.ts
import { alpha, beta, Gamma, extraValue, otherValue } from "./importer2";
import * as ns2 from "./importer2";
export const a2 = alpha;
export const b2 = beta;
export const g2 = Gamma;
export const e2 = extraValue + otherValue;
export const n2 = ns2.beta;

// @filename: consumer3.ts
import { alpha, beta } from "./importer3";
import { omega, Psi, Gamma } from "./importer4";
import { omega as omega2, Psi as Psi2, alpha as alpha2, extraValue } from "./both";
export const a3 = alpha;
export const b3 = beta();
export const o3 = omega;
export const p3 = new Psi();
export const g3 = Gamma;
export const o4 = omega2 + alpha2 + extraValue;
export const p4 = new Psi2();

// @filename: consumer4.ts
import { alpha, Gamma } from "./dup";
import { alpha as alpha2, Gamma as Gamma2 } from "./dup-outer";
import { fromA, fromB } from "./cyc-b";
import { fromA as fromA2, fromB as fromB2 } from "./cyc-a";
import { legacyValue, extraValue } from "./legacy-hub";
import type { LegacyOptions } from "./legacy-hub";
export const a4 = alpha + alpha2;
export const g4 = new Gamma();
export const g5 = Gamma2;
export const c4 = fromA + fromB + fromA2 + fromB2;
export const l4 = legacyValue + extraValue;
export const o5: LegacyOptions = { on: true };

// @filename: consumer5.ts
import { extraValue as e5 } from "./hub-cancels";
import { alpha as ca, Gamma as cg } from "./cancelled-a";
import { alpha as cba, Gamma as cbg } from "./cancelled-b";
import { extraValue as tw, Delta as TwDelta } from "./type-wrapper";
import { extraValue as dv } from "./diamond";
import { deepValue as dm, omega as dmo } from "./diamond-mid";
import { alpha as saa, beta as sab } from "./sibling-after";
import { alpha as sba, beta as sbb } from "./sibling-before";
export const v5 = e5 + ca + cba + dv;
export const g5 = [new cg(), new cbg()];
export const t5 = tw;
export const td5: TwDelta = { d: 5 };
export const m5 = dm + dmo;
export const s5 = saa + sab() + sba + sbb();

// @filename: hub.ts
export type * from "./values";
export * from "./extra";

// @filename: hub2.ts
export type * from "./values2";

// @filename: importer1.ts
export * from "./hub";
export const own1 = 1;

// @filename: importer2.ts
export * from "./hub";
export * from "./other";

// @filename: importer3.ts
export * from "./hub";
export { beta } from "./values";

// @filename: importer4.ts
export * from "./hub";
export * from "./hub2";

// @filename: both.ts
export type * from "./values2";
export * from "./importer2";
export * from "./values2";

// @filename: dup.ts
export type * from "./re-a";
export type * from "./re-b";

// @filename: dup-outer.ts
export * from "./dup";
export type * from "./re-a";

// @filename: cyc-a.ts
export * from "./cyc-b";
export const fromA = 1;

// @filename: cyc-b.ts
export type * from "./cyc-a";
export const fromB = 2;

// @filename: legacy.d.ts
declare namespace legacy {
  const legacyValue: number;
  interface LegacyOptions {
    on: boolean;
  }
}
export = legacy;

// @filename: legacy-hub.ts
export type * from "./legacy";
export * from "./extra";

// @filename: re-extra.ts
export { extraValue } from "./extra";

// @filename: hub-cancels.ts
export type * from "./re-extra";
export * from "./hub";

// @filename: cancelled.ts
export type * from "./values";
export * from "./values";

// @filename: cancelled-a.ts
export * from "./cancelled";
export type * from "./re-b";

// @filename: cancelled-b.ts
export type * from "./re-a";
export * from "./cancelled";

// @filename: type-wrapper.ts
export type * from "./hub";

// @filename: diamond.ts
export type * from "./extra";
export * from "./hub";

// @filename: deep.ts
export const deepValue = 6;

// @filename: mid.ts
export * from "./deep";

// @filename: hub-mid.ts
export type * from "./values2";
export * from "./mid";

// @filename: diamond-mid.ts
export type * from "./mid";
export * from "./hub-mid";

// @filename: re-beta.ts
export { beta } from "./values";

// @filename: beta-barrel.ts
export * from "./re-beta";

// @filename: sibling-after.ts
export * from "./hub";
export * from "./beta-barrel";

// @filename: sibling-before.ts
export * from "./beta-barrel";
export * from "./hub";
