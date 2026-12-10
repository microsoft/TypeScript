// @strict: true
// @noEmit: true
// @target: es2020
// @skipLibCheck: true

// @filename: lib.d.ts
export type AllModels<Args, K extends PropertyKey> = Args extends { [P in K]: { $all: infer M; other: string } } ? M : never;

export interface Merged<T> { a: T; a2: T }
export interface Merged<U> { b: U; b2: U }

export declare class Widget { static first: number; static second: string; name: string }
export declare namespace Widget { const third: boolean; }

export interface Config { verbose: boolean; level: number }
export declare const Config: { create(): Config };
export declare namespace Config { const defaults: Config; }

export interface Outer { inner: { deep: { leaf: string } }; fn(arg: { x: number; y: number }): void }

export interface Fluent { self(): this; count: number }
export interface WithImport { mod: typeof import("./other"); n: number }
export interface Computed { [Symbol.iterator](): Iterator<number>; size: number }

// @filename: other.d.ts
export declare const value: number;

// @filename: global.d.ts
interface GlobalThing { fromGlobalA: string }
interface GlobalThing { fromGlobalB: number }

// @filename: main.ts
import { AllModels, Merged, Widget, Config, Outer, Fluent, WithImport, Computed } from "./lib";
const f: number = null as any as AllModels<{ a: { $all: string; other: string } }, "a">;
const m: Merged<number, string> = {};
const w: typeof Widget = { prototype: null as any };
const c: Config = Config.defaults;
const cs: string = Config.create().level;
declare const o: Outer;
const leaf: number = o.inner.deep.leaf;
o.fn({ x: 1 });
declare const fl: Fluent;
const n: string = fl.self().self().count;
declare const wi: WithImport;
const v: string = wi.mod.value;
declare const cp: Computed;
const it: string = cp[Symbol.iterator]().next().value;
const g: GlobalThing = {};
