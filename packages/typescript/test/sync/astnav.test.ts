//
// !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
// !!! THIS FILE IS AUTO-GENERATED - DO NOT EDIT !!!
// !!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
//
// Source: test/async/astnav.test.ts
// Regenerate: npm run generate (from packages/typescript)
//
import type {
    Node,
    SourceFile,
} from "@typescript/typescript/ast";
import {
    findNextToken,
    findPrecedingToken,
    formatSyntaxKind,
    getTokenAtPosition,
    getTouchingPropertyName,
} from "@typescript/typescript/ast";
import { API } from "@typescript/typescript/sync";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
    after,
    before,
    describe,
    test,
} from "node:test";
import { fileURLToPath } from "node:url";
import {
    areTestsFiltered,
    createVirtualFileSystem,
} from "../testUtils.ts";

// ---------------------------------------------------------------------------
// Go JSON baseline format
// ---------------------------------------------------------------------------

interface TokenRun {
    startPos: number;
    endPos: number;
    kind: string;
    nodePos: number;
    nodeEnd: number;
}

/**
 * Expand run-length encoded Go baseline into a per-position map.
 */
function expandBaseline(runs: TokenRun[]): Map<number, { kind: string; pos: number; end: number; }> {
    const map = new Map<number, { kind: string; pos: number; end: number; }>();
    for (const run of runs) {
        const entry = { kind: run.kind, pos: run.nodePos, end: run.nodeEnd };
        for (let p = run.startPos; p <= run.endPos; p++) {
            map.set(p, entry);
        }
    }
    return map;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert an astnav result node to a string-based token info for comparison. */
function toTokenInfo(node: Node): { kind: string; pos: number; end: number; } {
    return {
        kind: formatSyntaxKind(node.kind),
        pos: node.pos,
        end: node.end,
    };
}

// ---------------------------------------------------------------------------
// Test configuration
// ---------------------------------------------------------------------------

const repoRoot = resolve(import.meta.dirname, "..", "..", "..", "..");
const fixtureDir = resolve(repoRoot, "tsc/testdata/fixtures/services");
const fixtureFiles = ["mapCode.ts", "jsxReactTestSuite.tsx", "jsdocInJs.js"];
const baselineDir = resolve(repoRoot, "tsc/testdata/baselines/reference/astnav");

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("astnav", { concurrency: areTestsFiltered() }, () => {
    for (const fixtureFile of fixtureFiles) {
        describe(fixtureFile, () => {
            let fileText: string;

            try {
                fileText = readFileSync(resolve(fixtureDir, fixtureFile), "utf-8");
            }
            catch {
                console.log("Skipping astnav tests: compiler fixtures not available");
                fileText = "";
            }

            if (!fileText) return;

            // Use the Go API to parse the file — the resulting SourceFile is already
            // in our SyntaxKind/NodeFlags enum space with correct JSDoc structure.
            const sourcePath = `/src/${fixtureFile}`;
            let api: API;
            let sourceFile: SourceFile;

            before(() => {
                api = new API({
                    cwd: fileURLToPath(new URL("../../../../", import.meta.url).toString()),
                    fs: createVirtualFileSystem({
                        "/tsconfig.json": JSON.stringify({ compilerOptions: { allowJs: true }, files: [sourcePath] }),
                        [sourcePath]: fileText,
                    }),
                });

                const snapshot = api.createSnapshot({ openProjects: ["/tsconfig.json"] });
                const project = snapshot.getConfiguredProject("/tsconfig.json")!;
                const sf = project.program.getSourceFile(sourcePath);
                assert.ok(sf, "Failed to get source file from API");
                sourceFile = sf;
            });

            after(() => {
                api.close();
            });

            const testCases = [
                {
                    name: "getTokenAtPosition",
                    baselineFile: `GetTokenAtPosition.${fixtureFile}.baseline.json`,
                    fn: (sf: SourceFile, pos: number) => getTokenAtPosition(sf, pos) as Node | undefined,
                },
                {
                    name: "getTouchingPropertyName",
                    baselineFile: `GetTouchingPropertyName.${fixtureFile}.baseline.json`,
                    fn: (sf: SourceFile, pos: number) => getTouchingPropertyName(sf, pos) as Node | undefined,
                },
                {
                    name: "findPrecedingToken",
                    baselineFile: `FindPrecedingToken.${fixtureFile}.baseline.json`,
                    fn: (sf: SourceFile, pos: number) => findPrecedingToken(sf, pos),
                },
                {
                    name: "findNextToken",
                    baselineFile: `FindNextToken.${fixtureFile}.baseline.json`,
                    fn: (sf: SourceFile, pos: number) => findNextToken(getTokenAtPosition(sf, pos), sf, sf),
                },
            ];

            for (const tc of testCases) {
                test(tc.name, () => {
                    const baselinePath = resolve(baselineDir, tc.baselineFile);
                    const runs: TokenRun[] = JSON.parse(readFileSync(baselinePath, "utf-8"));
                    const expected = expandBaseline(runs);

                    const failures: string[] = [];

                    for (let pos = 0; pos < fileText.length; pos++) {
                        const node = tc.fn(sourceFile, pos);
                        const goExpected = expected.get(pos);

                        if (!goExpected) continue;

                        if (node === undefined) {
                            failures.push(
                                `  pos ${pos}: expected ${goExpected.kind} [${goExpected.pos}, ${goExpected.end}), got undefined`,
                            );
                            if (failures.length >= 50) {
                                failures.push("  ... (truncated, too many failures)");
                                break;
                            }
                            continue;
                        }

                        const result = toTokenInfo(node);
                        if (result.kind !== goExpected.kind || result.pos !== goExpected.pos || result.end !== goExpected.end) {
                            failures.push(
                                `  pos ${pos}: expected ${goExpected.kind} [${goExpected.pos}, ${goExpected.end}), ` +
                                    `got ${result.kind} [${result.pos}, ${result.end})`,
                            );
                            if (failures.length >= 50) {
                                failures.push("  ... (truncated, too many failures)");
                                break;
                            }
                        }
                    }

                    console.log(`  ${tc.name}: checked ${fileText.length} positions`);

                    if (failures.length > 0) {
                        assert.fail(
                            `${tc.name}: ${failures.length} position(s) differ from Go baseline:\n` +
                                failures.join("\n"),
                        );
                    }
                });
            }
        });
    }
});
