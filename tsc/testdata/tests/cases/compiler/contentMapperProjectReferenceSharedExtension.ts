// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true
// The root and the referenced project both register ".foo", but the root's mapper doesn't include
// the referenced project's source. That source still resolves and redirects to its (unbuilt) output.

// @Filename: /tsconfig.json
{
    "compilerOptions": { "module": "preserve", "moduleResolution": "bundler", "types": [] },
    "contentMappers": [{ "package": "mapper", "extensions": [".foo"], "include": ["src/**/*.foo"] }],
    "files": ["main.ts"],
    "references": [{ "path": "./lib" }]
}

// @Filename: /main.ts
import { greeting } from "./lib/greet.foo";
export const message: string = greeting;

// @Filename: /lib/tsconfig.json
{
    "compilerOptions": { "composite": true, "module": "preserve", "moduleResolution": "bundler", "outDir": "./dist" },
    "contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
    "include": ["*.foo"]
}

// @Filename: /lib/greet.foo
export const greeting = "hello";

// @Filename: /node_modules/mapper/package.json
{ "name": "mapper", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["mapper"] } } }
