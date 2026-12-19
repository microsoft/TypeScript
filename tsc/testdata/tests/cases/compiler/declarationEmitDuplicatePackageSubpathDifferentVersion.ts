// @module: preserve
// @strict: true
// @declaration: true
// @emitDeclarationOnly: true
// @noTypesAndSymbols: true
// @noImplicitReferences: true
// @rootDir: /

// @filename: /app/node_modules/pkg/package.json
{ "name": "pkg", "version": "1.0.0", "exports": { "./value": "./value.d.ts" } }
// @filename: /app/node_modules/pkg/value.d.ts
export declare class Value { private brand: void; }
export declare function getValue(): Value;
// @filename: /app/index.ts
export { getValue } from "pkg/value";

// @filename: /lib/node_modules/pkg/package.json
{ "name": "pkg", "version": "2.0.0", "exports": { "./value": "./value.d.ts" } }
// @filename: /lib/node_modules/pkg/value.d.ts
export declare class Value { private brand: void; }
// @filename: /lib/index.ts
import { getValue } from "../app";
export const result = getValue();
