//// [tests/cases/compiler/packageMapBasedModuleResolution1.ts] ////

//// [.package-map.json]
{
  "packages": {
    "app": {
      "url": "./packages/app",
      "dependencies": {
        "@myorg/lib": "lib"
      }
    },
    "lib": {
      "url": "./packages/lib"
    }
  }
}

//// [index.ts]
export const p1 = 0;

//// [foo.ts]
export const p2 = 0;

//// [foo.ts]
export const p3 = 0;

//// [main.ts]
import { p1 } from "@myorg/lib";
import { p2 } from "@myorg/lib/foo";
import { p3 } from "@myorg/lib/nested/foo";

function test(x: string, y: number, z: boolean) {
  return x;
}

test(p1, p2, p3);


//// [index.js]
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.p1 = void 0;
exports.p1 = 0;
//// [foo.js]
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.p2 = void 0;
exports.p2 = 0;
//// [foo.js]
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.p3 = void 0;
exports.p3 = 0;
//// [main.js]
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const lib_1 = require("@myorg/lib");
const foo_1 = require("@myorg/lib/foo");
const foo_2 = require("@myorg/lib/nested/foo");
function test(x, y, z) {
    return x;
}
test(lib_1.p1, foo_1.p2, foo_2.p3);
