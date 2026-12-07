// @target: esnext
// @module: preserve
// @noEmit: true
// @noTypesAndSymbols: true

// @filename: /statements.ts
declare module "*.css"
with (obj) {}

declare module "*.less";
with (obj) {}

declare module "*.scss"
with /* comment */ (obj) {}

declare var obj: any;
let after: number = "s";

// @filename: /attributes.d.ts
declare module "*.md"
    with { type: "md" } {
        export const value: number;
    }

declare module "*.txt" with
    { type: "text" } {
        export const value: string;
    }

declare module "*.empty"
    with { type: "empty" };

// @filename: /imports.ts
import { value as markdown } from "file.md" with { type: "md" };
import { value as text } from "file.txt" with { type: "text" };

markdown.toFixed();
text.toUpperCase();
