// @allowJs: true
// @declaration: true
// @emitDeclarationOnly: true
// @outDir: ./out

// @filename: holidays.js
export default class Holidays {
  constructor(country) {
    this.country = Holidays.normalize(country)
  }
}

Holidays.normalize = function (country) {
  return country.toUpperCase()
}

// @filename: alias.js
function helper() {}

export default class Aliased {}

Aliased.helper = helper

// @filename: base.js
function mixin(Base) {
  return class extends Base {}
}

class Root {}

export default class Derived extends mixin(Root) {}

Derived.version = 1

// @filename: main.js
import Holidays from "./holidays.js"
import Aliased from "./alias.js"
import Derived from "./base.js"

Holidays.normalize("us")
Aliased.helper()
Derived.version
