// @target: es2015
// @noTypesAndSymbols: true

// @Filename: /project/tsconfig.json
{
  "compilerOptions": {
    "module": "commonjs",
    "packageMap": "./.package-map.json"
  }
}

// @Filename: /project/.package-map.json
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

// @Filename: /project/packages/lib/index.ts
export const p1 = 0;

// @Filename: /project/packages/lib/foo.ts
export const p2 = 0;

// @Filename: /project/packages/lib/nested/foo.ts
export const p3 = 0;

// @Filename: /project/packages/app/main.ts
import { p1 } from "@myorg/lib";
import { p2 } from "@myorg/lib/foo";
import { p3 } from "@myorg/lib/nested/foo";

function test(x: string, y: number, z: boolean) {
  return x;
}

test(p1, p2, p3);
