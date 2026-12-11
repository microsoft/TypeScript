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

// @filename: /workspace/node_modules/pkg/package.json
{ "name": "pkg", "version": "1.0.0", "exports": { "./value": "./value.d.ts" } }
// @filename: /workspace/node_modules/pkg/value.d.ts
export declare class Value { private brand: void; }
export declare function getValue(): Value;
// @filename: /workspace/lib/node_modules/pkg/package.json
{ "name": "pkg", "version": "2.0.0", "exports": { ".": "./index.d.ts" } }
// @filename: /workspace/lib/node_modules/pkg/index.d.ts
export {};
// @filename: /workspace/lib/index.ts
import { getValue } from "../../app";
export const result = getValue();
