// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true,false
// The root has no content mapper, but importing the referenced project's mapped source still resolves
// to that source and is redirected to its (unbuilt) output, reporting TS6305. A mapped-extension file
// outside the referenced project stays unresolved.

// @Filename: /tsconfig.json
{
    "compilerOptions": {
        "module": "preserve",
        "moduleResolution": "bundler",
        "allowArbitraryExtensions": true,
        "types": []
    },
    "files": ["main.ts"],
    "references": [{ "path": "./lib" }]
}

// @Filename: /main.ts
import { greeting } from "./lib/greet.foo";
import { other } from "./other.foo";
export const message: string = greeting;

// @Filename: /other.foo
export const other = 1;

// @Filename: /lib/tsconfig.json
{
    "compilerOptions": {
        "composite": true,
        "module": "preserve",
        "moduleResolution": "bundler",
        "outDir": "./dist"
    },
    "contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
    "include": ["*.foo"]
}

// @Filename: /lib/greet.foo
export const greeting = "hello";

// @Filename: /node_modules/mapper/package.json
{
    "name": "mapper",
    "version": "1.0.0",
    "typescript": { "contentMapper": { "exec": ["mapper"] } }
}
