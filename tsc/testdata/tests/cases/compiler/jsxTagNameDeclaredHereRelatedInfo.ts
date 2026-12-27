// @strict: true
// @noEmit: true
// @target: esnext
// @module: esnext
// @moduleResolution: bundler
// @jsx: react

// @filename: comp.ts
export function Comp(a: { x: number }, b: number, c: number, d: number) { return null as any; }
export const ns = { Inner(a: { x: number }, b: number, c: number, d: number) { return null as any; } };

// @filename: a.tsx
/** @jsx h */
import { Comp, ns } from "./comp";
declare function h(fc: (props: any, ctx: any) => any, props: any, ...children: any[]): any;
declare global { namespace JSX { interface Element {} interface IntrinsicElements { [k: string]: any } } }
const a = <Comp x={1} />;
const b = <ns.Inner x={1} />;
export {};
