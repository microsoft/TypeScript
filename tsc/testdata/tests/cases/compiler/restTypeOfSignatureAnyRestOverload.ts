// @strict: true
// @noEmit: true
declare function f(x: string, ...r: any): void;
declare function f(x: number, ...r: ((a: string) => void)[]): void;
f(true as any as boolean, (a) => { const n: number = a; });
