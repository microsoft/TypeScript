// @target: esnext
// @strict: true
// @noEmit: true

// @filename: main.ts
enum N { A = 0, B = 1, AliasA = 0, Negative = -2 }
enum M { A = 0, B = 2, Negative = -2 }
enum S { A = "a", B = "b", AliasA = "a" }
enum T { A = "a", B = "c" }
declare const n: N;
declare const m: M;
declare const s: S;
declare const t: T;
declare const na: N.A;
declare const nb: N.B;
declare const sa: S.A;
declare const sb: S.B;
if (na === nb) { const x: never = na; }
if (sa === sb) { const x: never = sa; }
if (n === m) { const x = n; }
if (s === t) { const x = s; }
if (n === N.A || n === N.AliasA) { const x: N.A = n; }
if (s === S.A || s === S.AliasA) { const x: S.A = s; }
const n1: N.A = N.AliasA;
const n2: N.A = N.B;
const s1: S.A = S.AliasA;
const s2: S.A = S.B;
const n3: N.A = M.A;
const s3: S.A = T.A;
namespace L { export enum E { A = 0, B = 1 } }
namespace R { export enum E { A = 0, B = 1, C = 2 } }
namespace W { export enum E { A = 0, B = 3 } }
declare const l: L.E.A;
declare const r: R.E.A;
declare const w: W.E.A;
if (l === r) { const x = l; }
if (l === w) { const x = l; }
const lr: R.E.A = l;
const rl: L.E.A = r;
const lw: W.E.A = l;
declare enum Ambient { A, B }
enum Computed { A = Math.random(), B = Math.random() }
declare const ambient: Ambient;
declare const computed: Computed;
if (ambient === computed) { const x = ambient; }
if (computed === Computed.A) { const x: Computed.A = computed; }
type A = N.A extends N.B ? true : false;
type B = N.A extends N.AliasA ? true : false;
type C = S.A extends S.B ? true : false;
const a: A = false;
const b: B = true;
const c: C = false;
enum Edge { NaNValue = 0 / 0, InfinityValue = 1 / 0, Zero = 0, MinusZero = -0 }
declare const edge: Edge;
declare const nan: Edge.NaNValue;
if (nan === Edge.NaNValue) { const x: Edge.NaNValue = nan; }
if (edge === Edge.NaNValue) { const x: Edge.NaNValue = edge; }
if (edge === Edge.InfinityValue) { const x: Edge.InfinityValue = edge; }
if (edge === Edge.Zero || edge === Edge.MinusZero) { const x: Edge.Zero = edge; }
