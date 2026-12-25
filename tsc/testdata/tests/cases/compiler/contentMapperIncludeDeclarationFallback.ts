// @runExternalCode: true
// @module: preserve, nodenext
// @allowArbitraryExtensions: true, false
// @noEmit: true

// @Filename: /tsconfig.json
{
    "compilerOptions": {
        "strict": true
    },
    "include": ["src"],
    "contentMappers": [{
        "package": "mapper",
        "extensions": [".svelte"],
        "include": ["src/**/*"]
    }]
}

// @Filename: /node_modules/mapper/package.json
{
    "name": "mapper",
    "version": "1.0.0",
    "typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } }
}

// @Filename: /node_modules/pkg/package.json
{ "name": "pkg", "types": "index.d.ts" }

// @Filename: /node_modules/pkg/index.d.ts
export { default as Foo } from "./Foo.svelte";
export { default as Bar } from "./Bar.svelte";

// @Filename: /node_modules/pkg/Foo.svelte
not TypeScript

// @Filename: /node_modules/pkg/Foo.d.svelte.ts
declare const value: "declaration";
export default value;

// @Filename: /node_modules/pkg/Bar.svelte
not TypeScript

// @Filename: /node_modules/pkg/Bar.svelte.d.ts
declare const value: "legacy declaration";
export default value;

// @Filename: /shared/Baz.svelte
not TypeScript

// @Filename: /shared/Baz.d.svelte.ts
declare const value: "shared declaration";
export default value;

// @Filename: /shared/NoDeclaration.svelte
not TypeScript

// @Filename: /src/local.svelte
export default "mapped" as const;

// @Filename: /src/local.d.svelte.ts
declare const value: "not mapped";
export default value;

// @Filename: /src/main.ts
import { Foo, Bar } from "pkg";
import local from "./local.svelte";
import Baz from "../shared/Baz.svelte";
import NoDeclaration from "../shared/NoDeclaration.svelte";
const foo: "declaration" = Foo;
const bar: "legacy declaration" = Bar;
const mapped: "mapped" = local;
const baz: "shared declaration" = Baz;
