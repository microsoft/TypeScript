/** 
 * @typedef {(s: string) => boolean}
 * Type1
 */

/**
 * Tries to use a type whose name is on a different
 * line than the typedef tag.
 * @param {Type1} func The function to call.
 * @param {string} arg The argument to call it with.
 * @returns {boolean} The return.
 */
function callIt(func, arg) {
  return func(arg);
}


/** 
 * @typedef {{
 *   num: number,
 *   str: string,
 *   boo: boolean
 * }} Type2
 */

/**
 * Makes use of a type with a multiline type expression.
 * @param {Type2} obj The object.
 * @returns {string|number} The return.
 */
function check(obj) {
  return obj.boo ? obj.num : obj.str;
}


/**
 * A function whose signature is very long.
 *
 * @typedef {(b: boolean, s: string, n: number) =>
 *     (string|number)} StringOrNumber1
 */

/**
 * Makes use of a function type with a long signature.
 * @param {StringOrNumber1} func The function.
 * @param {boolean} bool The condition.
 * @param {string} str The string.
 * @param {number} num The number.
 * @returns {string|number} The return.
 */
function use1(func, bool, str, num) {
  return func(bool, str, num)
}


/**
 * A function whose signature is very long.
 *
 * @typedef {(b: boolean, s: string,
 *    n: number) =>
 *    (string|number)} StringOrNumber2
 */

/**
 * Makes use of a function type with a long signature.
 * @param {StringOrNumber2} func The function.
 * @param {boolean} bool The condition.
 * @param {string} str The string.
 * @param {number} num The number.
 * @returns {string|number} The return.
 */
function use2(func, bool, str, num) {
  return func(bool, str, num)
}


/** 
 * @typedef {{
 *   num:
 *   number,
 *   str:
 *   string,
 *   boo:
 *   boolean
 * }} Type5
 */

/**
 * Makes use of a type with a multiline type expression.
 * @param {Type5} obj The object.
 * @returns {string|number} The return.
 */
function check5(obj) {
  return obj.boo ? obj.num : obj.str;
}


/** 
 * @typedef {{
 *   foo:
 *   *,
 *   bar:
 *   *
 * }} Type6
 */

/**
 * Makes use of a type with a multiline type expression.
 * @param {Type6} obj The object.
 * @returns {*} The return.
 */
function check6(obj) {
  return obj.foo;
}



/** 
   Multiline type expressions in comments without leading * are not supported.
   @typedef {{
     foo:
     *,
     bar:
     *
   }} Type7
 */

/** @import { Stats } from "fs" */
/** @import * as path from "path" */

/**
 * @typedef {Object} Options
 * @property {string} name The display name.
 * @property {number} [retries=3] How many times to retry.
 * @property {{ verbose?: boolean, level: "info" | "warn" }} log Logging settings.
 * @property {Array.<string>} tags
 * @property {Object<string, number>} weights
 */

/**
 * @callback Reducer
 * @template T, U
 * @param {U} accumulator
 * @param {T} value
 * @param {number} [index]
 * @returns {U}
 */

/**
 * @template {string | number} [K=string]
 * @template V
 * @param {Map<K, V>} map
 * @param {K} key
 * @param {V=} fallback
 * @param {...?string} rest
 * @returns {V | undefined}
 */
export function lookup(map, key, fallback, ...rest) {
    return map.has(key) ? map.get(key) : fallback;
}

/**
 * Configures the thing. See {@link lookup} and {@linkcode Options}.
 * @param {Object} options
 * @param {string} options.name
 * @param {!Array<?number>} options.values
 * @param {new (n: number) => Date} options.factory
 * @param {Stats} [stats]
 * @returns {Promise<void>}
 * @deprecated Use {@link configure2} instead.
 * @see {@link https://example.com/docs|the docs}
 * @example
 * configure({ name: "x", values: [1, null], factory: Date });
 */
export async function configure(options, stats) {}

/**
 * @overload
 * @param {string} value
 * @returns {string}
 */
/**
 * @overload
 * @param {number} value
 * @returns {number}
 */
/**
 * @param {string | number} value
 */
export function identity(value) {
    return value;
}

/** @typedef {0 | 1} Level */

/** @type {Record<string, Level>} */
export const Levels = {
    Low: 0,
    High: 1,
};

/** @satisfies {Partial<Options>} */
const defaults = { retries: 3 };

const element = /** @type {HTMLElement} */ (document.body);
const count = /** @type {const} */ (/** @type {unknown} */ (defaults).retries);

/**
 * @template T
 * @extends {Array<T>}
 */
class List extends Array {
    /** @private @readonly @type {number} */
    #limit = 10;

    /**
     * @this {List<T>}
     * @param {Reducer<T, number>} reducer
     * @returns {number}
     */
    sum(reducer) {
        return this.reduce(reducer, 0);
    }

    /** @type {(path.ParsedPath | undefined)[]} */
    paths = [];
}

/** @type {import("./mod1").Type1 | Level} */
let value;

/** @type {string} */
