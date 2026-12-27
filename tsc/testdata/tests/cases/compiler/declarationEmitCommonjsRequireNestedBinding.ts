// @allowJs: true
// @checkJs: true
// @strict: true
// @declaration: true
// @emitDeclarationOnly: true
// @module: commonjs
// @outDir: out

// @filename: data.js
exports.plain = 1;
exports.object = { value: "first" };
exports.array = [true];

// @filename: main.js
const { plain, object: { value }, array: [head] } = require("./data");
const { object: { value: other } } = require("./data");
exports.plain = plain;
exports.value = value;
exports.head = head;
exports.other = other;
