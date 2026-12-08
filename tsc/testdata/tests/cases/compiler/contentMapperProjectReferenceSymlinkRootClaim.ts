// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true
// The root mapper claims a package file by realpath. Its extension is also registered by a
// referenced project, but the file is not one of that project's sources.

// @Filename: /tsconfig.json
{
    "compilerOptions": { "module": "preserve", "moduleResolution": "bundler", "types": [] },
    "contentMappers": [{ "package": "mapper", "extensions": [".toml"], "include": ["packages/**/*.toml"] }],
    "files": ["main.ts"],
    "references": [{ "path": "./lib" }]
}

// @Filename: /main.ts
import { value } from "pkg/data.part.toml";
export const n: string = value;

// @Filename: /packages/pkg/package.json
{ "name": "pkg", "version": "1.0.0" }

// @Filename: /packages/pkg/data.part.toml
export const value = "x";

// @Filename: /lib/tsconfig.json
{
    "compilerOptions": { "composite": true, "module": "preserve", "moduleResolution": "bundler", "outDir": "./dist" },
    "contentMappers": [{ "package": "mapper", "extensions": [".part.toml"] }],
    "include": ["*.part.toml"]
}

// @Filename: /lib/a.part.toml
export const a = 1;

// @Filename: /node_modules/mapper/package.json
{ "name": "mapper", "version": "1.0.0", "typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } } }

// @link: /packages/pkg -> /node_modules/pkg
