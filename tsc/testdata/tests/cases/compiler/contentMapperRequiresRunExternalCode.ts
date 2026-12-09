// @noEmit: true
// @noTypesAndSymbols: true
// @runExternalCode: true,false

// @Filename: /tsconfig.json
{
	"compilerOptions": {
		"module": "preserve",
		"moduleResolution": "bundler",
		"strict": true
	},
	"contentMappers": [
		{ "package": "mapper", "extensions": [".box"] }
	]
}

// @Filename: /node_modules/mapper/package.json
{
	"name": "mapper",
	"version": "1.0.0",
	"typescript": { "contentMapper": { "exec": ["compiler-test-mapper"] } }
}

// @Filename: /main.ts
import { count } from "./widget.box";
export const doubled: number = count * 2;

// @Filename: /widget.box
export const count: number = 1;
