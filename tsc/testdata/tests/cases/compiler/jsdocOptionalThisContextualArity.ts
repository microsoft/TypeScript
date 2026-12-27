// @allowJs: true
// @checkJs: true
// @noImplicitAny: true
// @noEmit: true

// @filename: a.js
/** @type {{ m: (x: number) => number }} */
const obj = {
  /**
   * @this {any}
   * @param {any} [this]
   */
  m(...args) { args[1]; return args.length; }
};
