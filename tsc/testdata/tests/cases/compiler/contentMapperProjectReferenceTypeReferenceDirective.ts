// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true

// @Filename: /tsconfig.json
{
    "compilerOptions": {
        "module": "preserve",
        "moduleResolution": "bundler",
        "types": []
    },
    "files": ["main.ts"],
    "references": [{ "path": "./lib" }]
}

// @Filename: /main.ts
/// <reference types="./lib/greet.foo" />
const message: string = greeting;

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
const greeting = "hello";

// @Filename: /lib/greet.d.foo.ts
declare const greeting: string;

// @Filename: /node_modules/mapper/package.json
{
    "name": "mapper",
    "version": "1.0.0",
    "typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } }
}
