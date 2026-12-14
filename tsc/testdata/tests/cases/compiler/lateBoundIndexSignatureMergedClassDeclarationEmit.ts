// @strict: true
// @declaration: true
// @emitDeclarationOnly: true
// @target: esnext

// @filename: a.ts
declare const x: string;
declare const z: string;
class C { [x]: number = 1; static [z]: boolean = true; }

// @filename: b.ts
declare const y: string;
declare const w: string;
interface C { [y]: string }
declare namespace C { const q: number; }
