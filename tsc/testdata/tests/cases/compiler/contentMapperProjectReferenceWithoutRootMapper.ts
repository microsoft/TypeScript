// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true,false
// Resolving "dep-for-child" requires recognizing greet.d.foo.ts as an output of the referenced project,
// which depends on its content mapper's registered extensions. The mapper is never run, so this works
// with or without --runExternalCode.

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
export const message: string = greeting;

// @Filename: /lib/tsconfig.json
{
    "compilerOptions": {
        "composite": true,
        "module": "preserve",
        "moduleResolution": "bundler",
        "paths": { "dep-for-child": ["./dep"] }
    },
    "contentMappers": [{ "package": "mapper", "extensions": [".foo"] }],
    "include": ["*.foo"]
}

// @Filename: /lib/greet.foo
export { greeting } from "dep-for-child";

// @Filename: /lib/greet.d.foo.ts
export { greeting } from "dep-for-child";

// @Filename: /lib/dep.d.ts
export declare const greeting: string;

// @Filename: /node_modules/mapper/package.json
{
    "name": "mapper",
    "version": "1.0.0",
    "typescript": { "contentMapper": { "exec": ["mapper"] } }
}
