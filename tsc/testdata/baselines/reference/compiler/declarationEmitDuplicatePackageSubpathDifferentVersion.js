//// [tests/cases/compiler/declarationEmitDuplicatePackageSubpathDifferentVersion.ts] ////

//// [package.json]
{ "name": "pkg", "version": "1.0.0", "exports": { "./value": "./value.d.ts" } }
//// [value.d.ts]
export declare class Value { private brand: void; }
export declare function getValue(): Value;
//// [index.ts]
export { getValue } from "pkg/value";

//// [package.json]
{ "name": "pkg", "version": "2.0.0", "exports": { "./value": "./value.d.ts" } }
//// [value.d.ts]
export declare class Value { private brand: void; }
//// [index.ts]
import { getValue } from "../app";
export const result = getValue();




//// [index.d.ts]
export { getValue } from "pkg/value";
