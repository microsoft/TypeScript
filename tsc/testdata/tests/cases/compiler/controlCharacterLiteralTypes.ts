// @strict: true
// @noEmit: true
// @target: es2020
// @skipLibCheck: true

// @filename: parser.ts
declare function parse(chunks: string[]): string[];

const cases = [
	{chunks: ['\u{8}']},
	{chunks: ['\u{8}\u{8}\u{8}']},
	{chunks: ['\u{8}\u{1B}[A\u{8}']},
	{chunks: ['\ttest']},
	{chunks: ['\rtest']},
	{chunks: ['\u{1B}[A\u{7F}\u{1B}[B']},
	{chunks: ['\u{1B}[A\u{7F}\u{7F}']},
	{chunks: ['abc\u{7F}']},
	{chunks: ['abc\u{7F}\u{7F}\u{7F}']},
	{chunks: ['ab\u{7F}cd']},
	{chunks: ['\u{7F}']},
	{chunks: ['\u{7F}\u{8}\u{7F}']},
	{chunks: ['\u{7F}\u{7F}\u{1B}[A']},
	{chunks: ['\u{7F}\u{7F}\u{7F}']},
] as const;

for (const testCase of cases) {
	parse(testCase.chunks);
}

// @filename: literals.ts
declare const leading: "\u{7F}x" | "\u{7F}\u{0}1" | "\u{7F}\u{85}\u{2028}" | "\u{7F}é" | "\u{7F}😀" | "😀\u{7F}" | "\u{7F}\u{FFFD}";
const one: "z" = leading;

declare const keys: {"b\u{7F}": 2; "😀": 3};
const two: "z" = keys;

// @filename: enums.ts
const enum Keys { "\u007f" = 127, "\t" = 9 }
const three: "z" = Keys["\u007f"];
enum Open { "\u007f" = "del", other = "o" }
const four: "z" = Open["\u007f"];
declare const ns: { "\u007f": { inner: 1 } };
const five: "z" = ns;
