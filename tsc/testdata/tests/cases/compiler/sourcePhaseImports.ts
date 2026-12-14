// @target: esnext
// @module: preserve
// @noTypesAndSymbols: true

// @filename: mod.ts
export default 0;
export const value = 0;

// @filename: staticSource.ts
import source sourceImport from "./mod";
import source attributedImport from "./mod" with { type: "webassembly" };
import source from from "./mod";

// @filename: sourceBinding.ts
import source from "./mod";
import { value } from "./mod";
source;
value;

// @filename: escapedBindings.ts
import s\u006furce from "./mod";
import d\u0065fer = require("./mod");
s\u006furce;
d\u0065fer;

// @filename: invalidStatic.ts
import source "./mod";
import source * as namespaceImport from "./mod";
import source { value } from "./mod";
import source defaultImport, { value as renamedValue } from "./mod";

// @filename: dynamic.ts
import.source("./mod", { with: { type: "webassembly" } });
import.d\u0065fer("./mod");
import.s\u006furce("./mod");
