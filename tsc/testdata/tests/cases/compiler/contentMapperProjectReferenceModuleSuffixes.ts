// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true
// A referenced project's longer .part.toml extension doesn't change how the root's .toml mapper
// splits './blob.part.toml' for moduleSuffixes, so it still resolves to blob.part.native.toml
// rather than the root-claimed blob.part.toml.
// The referenced project's own .part.toml source still resolves and redirects to its unbuilt output.

// @Filename: /tsconfig.json
{
    "compilerOptions": {
        "module": "preserve",
        "moduleResolution": "bundler",
        "moduleSuffixes": [".native", ""],
        "types": []
    },
    "files": ["main.ts"],
    "contentMappers": [{ "package": "mapper", "extensions": [".toml"] }],
    "references": [{ "path": "./lib" }]
}

// @Filename: /main.ts
import { platform } from "./blob.part.toml";
import { data } from "./lib/data.part.toml";
const check: "native" = platform;

// @Filename: /blob.part.native.toml
export const platform = "native";

// @Filename: /blob.part.toml
export const platform = "default";

// @Filename: /lib/tsconfig.json
{
    "compilerOptions": {
        "composite": true,
        "module": "preserve",
        "moduleResolution": "bundler",
        "outDir": "./dist"
    },
    "contentMappers": [{ "package": "mapper", "extensions": [".part.toml"] }],
    "include": ["*.part.toml"]
}

// @Filename: /lib/data.part.toml
export const data = 1;

// @Filename: /node_modules/mapper/package.json
{
    "name": "mapper",
    "version": "1.0.0",
    "typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } }
}
