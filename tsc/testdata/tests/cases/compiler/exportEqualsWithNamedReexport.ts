// @strict: true
// @module: commonjs
// @moduleResolution: bundler
// @skipLibCheck: true
// @noEmit: true

// @filename: /node_modules/lib-a/package.json
{ "name": "lib-a", "exports": { ".": { "require": { "types": "./index.d.cts" } } } }

// @filename: /node_modules/lib-a/index.d.cts
declare function centerOfMass(): number;
// @ts-ignore
export = centerOfMass;
export { centerOfMass };

// @filename: /node_modules/lib-b/package.json
{ "name": "lib-b", "exports": { ".": { "require": { "types": "./index.d.cts" } } } }

// @filename: /node_modules/lib-b/index.d.cts
export { centerOfMass } from 'lib-a';

// @filename: /src/index.ts
import * as b from 'lib-b';
export const value: string = b.centerOfMass();
