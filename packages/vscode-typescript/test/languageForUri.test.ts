import assert from "node:assert/strict";
import test, { describe } from "node:test";
import type * as vscode from "vscode";
import { getLanguageForUri } from "../src/languageForUri";

const languageForPath = (path: string) => getLanguageForUri({ path } as vscode.Uri);

describe("language for URI", () => {
    test("maps JS and TS extensions to their language", () => {
        for (const extension of [".ts", ".mts", ".cts", ".d.ts"]) {
            assert.equal(languageForPath(`/a${extension}`), "typescript");
        }
        for (const extension of [".js", ".mjs", ".cjs"]) {
            assert.equal(languageForPath(`/a${extension}`), "javascript");
        }
        assert.equal(languageForPath("/a.tsx"), "typescriptreact");
        assert.equal(languageForPath("/a.jsx"), "javascriptreact");
    });

    test("returns undefined for other files", () => {
        for (const path of ["/a.json", "/a", "/dir.ts/a", ""]) {
            assert.equal(languageForPath(path), undefined);
        }
    });
});
