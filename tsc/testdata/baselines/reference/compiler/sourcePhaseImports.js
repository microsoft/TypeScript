//// [tests/cases/compiler/sourcePhaseImports.ts] ////

//// [mod.ts]
export default 0;
export const value = 0;

//// [staticSource.ts]
import source sourceImport from "./mod";
import source attributedImport from "./mod" with { type: "webassembly" };
import source from from "./mod";

//// [sourceBinding.ts]
import source from "./mod";
import { value } from "./mod";
source;
value;

//// [escapedBindings.ts]
import s\u006furce from "./mod";
import d\u0065fer = require("./mod");
s\u006furce;
d\u0065fer;

//// [invalidStatic.ts]
import source "./mod";
import source * as namespaceImport from "./mod";
import source { value } from "./mod";
import source defaultImport, { value as renamedValue } from "./mod";

//// [dynamic.ts]
import.source("./mod", { with: { type: "webassembly" } });
import.d\u0065fer("./mod");
import.s\u006furce("./mod");


//// [mod.js]
export default 0;
export const value = 0;
//// [staticSource.js]
//// [sourceBinding.js]
import source from "./mod";
import { value } from "./mod";
source;
value;
//// [escapedBindings.js]
import s\u006furce from "./mod";
const defer = require("./mod");
s\u006furce;
d\u0065fer;
//// [invalidStatic.js]
//// [dynamic.js]
"use strict";
import.source("./mod", { with: { type: "webassembly" } });
import.d\u0065fer("./mod");
import.s\u006furce("./mod");
