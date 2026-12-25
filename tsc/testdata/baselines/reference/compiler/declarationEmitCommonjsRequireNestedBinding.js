//// [tests/cases/compiler/declarationEmitCommonjsRequireNestedBinding.ts] ////

//// [data.js]
exports.plain = 1;
exports.object = { value: "first" };
exports.array = [true];

//// [main.js]
const { plain, object: { value }, array: [head] } = require("./data");
const { object: { value: other } } = require("./data");
exports.plain = plain;
exports.value = value;
exports.head = head;
exports.other = other;




//// [data.d.ts]
export declare var plain: 1;
export declare var object: {
    value: string;
};
export declare var array: boolean[];
//// [main.d.ts]
export { plain };
export { value };
export { head };
export { other };
import { plain } from "./data";
declare const value: string, head: boolean;
declare const other: string;
