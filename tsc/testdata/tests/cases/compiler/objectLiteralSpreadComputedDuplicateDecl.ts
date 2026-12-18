// @allowJs: true
// @checkJs: true
// @noEmit: true

// Property groups separated by a spread in an object literal declare distinct
// computed properties with the same name and value type. Accessing the property
// resolves to the later declaration.

// @filename: a.js
const objJs = { [("a")]: 1, ...{}, [("a")]: 2 };
objJs.a;

// @filename: b.ts
const objTs = { [("a")]: 1, ...{}, [("a")]: 2 };
objTs.a;
