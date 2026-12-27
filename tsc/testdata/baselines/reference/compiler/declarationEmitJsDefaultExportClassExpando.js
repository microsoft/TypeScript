//// [tests/cases/compiler/declarationEmitJsDefaultExportClassExpando.ts] ////

//// [holidays.js]
export default class Holidays {
  constructor(country) {
    this.country = Holidays.normalize(country)
  }
}

Holidays.normalize = function (country) {
  return country.toUpperCase()
}

//// [alias.js]
function helper() {}

export default class Aliased {}

Aliased.helper = helper

//// [base.js]
function mixin(Base) {
  return class extends Base {}
}

class Root {}

export default class Derived extends mixin(Root) {}

Derived.version = 1

//// [main.js]
import Holidays from "./holidays.js"
import Aliased from "./alias.js"
import Derived from "./base.js"

Holidays.normalize("us")
Aliased.helper()
Derived.version




//// [holidays.d.ts]
declare class Holidays {
    country: any;
    constructor(country: any);
}
export default Holidays;
declare namespace Holidays {
    var normalize: (country: any) => any;
}
//// [alias.d.ts]
declare function helper(): void;
declare class Aliased {
}
export default Aliased;
declare namespace Aliased {
    export { helper };
}
//// [base.d.ts]
declare const Derived_base: {
    new (): {
        [x: string]: any;
    };
    [x: string]: any;
};
declare class Derived extends Derived_base {
}
export default Derived;
declare namespace Derived {
    var version: number;
}
//// [main.d.ts]
export {};
