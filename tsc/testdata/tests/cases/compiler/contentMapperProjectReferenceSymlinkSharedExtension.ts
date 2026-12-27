// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true
// The referenced project is imported through a symlink, and the root also registers ".foo" without
// including the referenced project. Its source is matched by realpath and claimed by its own mapper.

// @Filename: /tsconfig.json
{
    "compilerOptions": { "module": "preserve", "moduleResolution": "bundler", "types": [] },
    "contentMappers": [{ "package": "mapper", "extensions": [".foo"], "include": ["src/**/*.foo"] }],
    "files": ["main.ts"],
    "references": [{ "path": "./lib" }]
}

// @Filename: /main.ts
import { greeting } from "lib/greet.foo";
export const message: string = greeting;

// @Filename: /lib/package.json
{ "name": "lib", "version": "1.0.0" }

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

// @link: /lib -> /node_modules/lib
