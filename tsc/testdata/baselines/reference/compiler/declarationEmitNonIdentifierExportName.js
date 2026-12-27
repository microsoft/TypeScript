//// [tests/cases/compiler/declarationEmitNonIdentifierExportName.ts] ////

//// [dep.ts]
interface A { x: number }
interface C { y: number }
export { A as "a b", C as "a c", C as Ok };

//// [mid.ts]
import { "a b" as B, "a c" as C } from "./dep";
export declare function f(): B;
export declare function g(): C;

//// [main.ts]
import { f, g } from "./mid";
export const v = f();
export const w = g();

//// [ns.ts]
namespace Foo {
    export interface I {}
}
class Foo {}
export class Bar {
    method(): Foo.I {
        return {};
    }
}
export { Foo as "f o" };

//// [main2.ts]
import { Bar } from "./ns";
export const x = new Bar().method();


//// [dep.js]
export {};
//// [mid.js]
export {};
//// [main.js]
import { f, g } from "./mid";
export const v = f();
export const w = g();
//// [ns.js]
class Foo {
}
export class Bar {
    method() {
        return {};
    }
}
export { Foo as "f o" };
//// [main2.js]
import { Bar } from "./ns";
export const x = new Bar().method();


//// [dep.d.ts]
interface A {
    x: number;
}
interface C {
    y: number;
}
export { A as "a b", C as "a c", C as Ok };
//// [mid.d.ts]
import { "a b" as B, "a c" as C } from "./dep";
export declare function f(): B;
export declare function g(): C;
//// [ns.d.ts]
declare namespace Foo {
    interface I {
    }
}
declare class Foo {
}
export declare class Bar {
    method(): Foo.I;
}
export { Foo as "f o" };
