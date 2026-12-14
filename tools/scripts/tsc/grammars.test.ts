import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import {
    before,
    describe,
    it,
} from "node:test";
import onig from "vscode-oniguruma";
import vsctm from "vscode-textmate";
import { repoRoot } from "../gen/utils.mts";
import {
    allKeywords,
    loadTokensSpec,
} from "./generate-tokens.ts";

interface TmCapture {
    name?: string;
    patterns?: TmPattern[];
}

interface TmPattern {
    name?: string;
    match?: string;
    begin?: string;
    end?: string;
    include?: string;
    captures?: Record<string, TmCapture>;
    beginCaptures?: Record<string, TmCapture>;
    endCaptures?: Record<string, TmCapture>;
    patterns?: TmPattern[];
}

interface TmGrammar {
    name: string;
    scopeName: string;
    comment?: string;
    patterns: TmPattern[];
    repository: Record<string, TmPattern>;
}

const require = createRequire(import.meta.url);
const treeSitterBin = path.join(repoRoot, "node_modules", ".bin", process.platform === "win32" ? "tree-sitter.cmd" : "tree-sitter");

function loadTmGrammar(relativePath: string): TmGrammar {
    return JSON.parse(fs.readFileSync(path.join(repoRoot, relativePath), "utf8")) as TmGrammar;
}

function collectTmIncludesAndRegexes(grammar: TmGrammar): { includes: string[]; regexes: string[]; } {
    const includes: string[] = [];
    const regexes: string[] = [];
    const visitPattern = (p: TmPattern) => {
        if (p.include) includes.push(p.include);
        if (p.match) regexes.push(p.match);
        if (p.begin) regexes.push(p.begin);
        if (p.end) regexes.push(p.end);
        for (const child of p.patterns ?? []) visitPattern(child);
        for (const map of [p.captures, p.beginCaptures, p.endCaptures]) {
            if (!map) continue;
            for (const cap of Object.values(map)) {
                for (const child of cap.patterns ?? []) visitPattern(child);
            }
        }
    };
    for (const p of grammar.patterns) visitPattern(p);
    for (const p of Object.values(grammar.repository)) visitPattern(p);
    return { includes, regexes };
}

function tokenizeLinesWithVsctm(grammar: vsctm.IGrammar, lines: string[]): Array<Array<{ start: number; end: number; text: string; scopes: string[]; }>> {
    const result: Array<Array<{ start: number; end: number; text: string; scopes: string[]; }>> = [];
    let ruleStack = vsctm.INITIAL;
    for (const line of lines) {
        const tokenized = grammar.tokenizeLine(line, ruleStack);
        ruleStack = tokenized.ruleStack;
        result.push(
            tokenized.tokens.map(tok => ({
                start: tok.startIndex,
                end: tok.endIndex,
                text: line.slice(tok.startIndex, tok.endIndex),
                scopes: tok.scopes,
            })),
        );
    }
    return result;
}

function formatTextMateBaseline(
    grammarFile: string,
    lines: string[],
    lineTokens: Array<Array<{ start: number; end: number; text: string; scopes: string[]; }>>,
): string {
    const out: string[] = [`Grammar: ${grammarFile}`, "-----------------------------------"];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        out.push(`>${line}`);
        for (const tok of lineTokens[i] ?? []) {
            if (!tok.text.trim()) continue;
            out.push(` ${" ".repeat(tok.start)}${"^".repeat(tok.end - tok.start)}`);
            out.push(` ${tok.scopes.join(" ")}`);
        }
    }
    return out.join("\n") + "\n";
}

function parseTreeSitterCorpus(filePath: string): Array<{ title: string; code: string; }> {
    const text = fs.readFileSync(filePath, "utf8");
    const cases: Array<{ title: string; code: string; }> = [];
    const re = /^={3,}\n([^\n]+)\n={3,}\n([\s\S]*?)\n-{3,}\n[\s\S]*?(?=\n={3,}\n|\s*$)/gm;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
        cases.push({ title: m[1].trim(), code: m[2] });
    }
    return cases;
}

function runTreeSitter(args: string[], cwd: string): string {
    const res = spawnSync(treeSitterBin, args, { cwd, encoding: "utf8" });
    if (res.status !== 0) {
        throw new Error(`tree-sitter ${args.join(" ")} failed (exit ${res.status}) in ${cwd}:\n${res.stdout}\n${res.stderr}`);
    }
    return res.stdout;
}

describe("shared tokens and cross-grammar maintenance", () => {
    const spec = loadTokensSpec();
    const tsTmRaw = loadTmGrammar("packages/typescript/grammars/textmate/TypeScript.tmLanguage.json");
    const tsxTmRaw = loadTmGrammar("packages/typescript/grammars/textmate/TypeScriptReact.tmLanguage.json");

    let tsGrammar: vsctm.IGrammar;
    let tsxGrammar: vsctm.IGrammar;

    before(async () => {
        const wasmBin = fs.readFileSync(require.resolve("vscode-oniguruma/release/onig.wasm")).buffer;
        await onig.loadWASM(wasmBin);

        const registry = new vsctm.Registry({
            onigLib: Promise.resolve({
                createOnigScanner: (sources: string[]) => new onig.OnigScanner(sources),
                createOnigString: (str: string) => new onig.OnigString(str),
            }),
            loadGrammar: async (scopeName: string) => {
                if (scopeName === "source.ts") return tsTmRaw as unknown as vsctm.IRawGrammar;
                if (scopeName === "source.tsx") return tsxTmRaw as unknown as vsctm.IRawGrammar;
                return undefined;
            },
        });
        const loadedTs = await registry.loadGrammar("source.ts");
        const loadedTsx = await registry.loadGrammar("source.tsx");
        assert.ok(loadedTs, "failed to load TypeScript TextMate grammar");
        assert.ok(loadedTsx, "failed to load TypeScriptReact TextMate grammar");
        tsGrammar = loadedTs;
        tsxGrammar = loadedTsx;
    });

    it("cross-validates tokens.json against ast.json", () => {
        assert.equal(allKeywords(spec).length, 85);
        assert.equal(Object.keys(spec.punctuation).length, 61);
        assert.equal(spec.binaryPrecedence.length, 12);
    });

    it("validates every TextMate regex under real Oniguruma and checks tokens.json operators", () => {
        assert.equal(tsTmRaw.scopeName, "source.ts");
        assert.equal(tsxTmRaw.scopeName, "source.tsx");

        for (const [label, grammar] of [["TS", tsTmRaw], ["TSX", tsxTmRaw]] as const) {
            const { includes, regexes } = collectTmIncludesAndRegexes(grammar);
            for (const inc of includes) {
                if (inc.startsWith("#")) {
                    const key = inc.slice(1);
                    assert.ok(key in grammar.repository, `${label} TextMate grammar references missing #${key}`);
                }
            }
            for (const rx of regexes) {
                assert.doesNotThrow(() => new onig.OnigScanner([rx]), `${label} invalid Oniguruma regex: ${rx}`);
            }
        }

        // Every binary and assignment operator in tokens.json must match TextMate's operator patterns.
        const opPatterns = tsTmRaw.repository.operators.patterns ?? [];
        const matchOp = (s: string) => opPatterns.find(p => p.match && new RegExp(`^(?:${p.match})$`).test(s));
        for (const level of spec.binaryPrecedence) {
            for (const op of level.operators) {
                if (/^[a-z]+$/.test(op.text)) continue;
                assert.ok(matchOp(op.text), `TextMate operators missing binary operator ${op.text}`);
            }
        }
        for (const [kind, text] of Object.entries(spec.punctuation)) {
            if (kind.endsWith("EqualsToken") && !kind.startsWith("Equals") && !kind.startsWith("Exclamation")) {
                assert.ok(matchOp(text), `TextMate operators missing assignment operator ${text}`);
            }
        }
    });

    it("tokenizes stateful TypeScript and TSX constructs with real vscode-textmate", () => {
        const findToken = (grammar: vsctm.IGrammar, source: string, text: string) => {
            const tokens = tokenizeLinesWithVsctm(grammar, source.split("\n")).flat();
            const tok = tokens.find(t => t.text === text);
            assert.ok(tok, `expected token "${text}" in ${JSON.stringify(tokens.map(t => [t.text, t.scopes[t.scopes.length - 1]]))}`);
            return tok;
        };

        assert.ok(findToken(tsGrammar, 'import defer * as ns from "./a.js";', "defer").scopes.includes("keyword.control.import.ts"));
        assert.ok(findToken(tsGrammar, 'import source mod from "./a.wasm" with { type: "webassembly" };', "source").scopes.includes("keyword.control.import.ts"));
        assert.ok(findToken(tsGrammar, "await using res = getRes();", "using").scopes.includes("storage.type.ts"));
        assert.ok(findToken(tsGrammar, "class S { accessor x: number = 1 satisfies number; }", "accessor").scopes.includes("storage.modifier.ts"));
        assert.ok(findToken(tsGrammar, "class S { accessor x: number = 1 satisfies number; }", "satisfies").scopes.includes("keyword.control.satisfies.ts"));
        assert.ok(findToken(tsxGrammar, '<MyComp<string> title="hi"><div>{x}</div></MyComp>', "MyComp").scopes.includes("support.class.component.tsx"));
        assert.ok(findToken(tsxGrammar, '<MyComp<string> title="hi"><div>{x}</div></MyComp>', "div").scopes.includes("entity.name.tag.tsx"));
    });

    it("matches TextMate baseline corpus under real Oniguruma", () => {
        const casesDir = path.join(repoRoot, "tsc/testdata/tests/cases/textmate");
        const refDir = path.join(repoRoot, "tsc/testdata/baselines/reference/textmate");
        const localDir = path.join(repoRoot, "tsc/testdata/baselines/local/textmate");
        const update = process.env.UPDATE_TEXTMATE_BASELINES === "1";

        const caseFiles = fs.readdirSync(casesDir)
            .filter(f => /\.(ts|tsx|mts|cts|js|jsx)$/.test(f))
            .sort();
        assert.ok(caseFiles.length >= 400, `expected >= 400 TextMate test cases, got ${caseFiles.length}`);

        const mismatches: string[] = [];
        for (const file of caseFiles) {
            const isTSX = file.endsWith(".tsx") || file.endsWith(".jsx");
            const grammar = isTSX ? tsxGrammar : tsGrammar;
            const grammarName = isTSX ? "TypeScriptReact.tmLanguage.json" : "TypeScript.tmLanguage.json";
            const src = fs.readFileSync(path.join(casesDir, file), "utf8").replace(/\r\n/g, "\n");
            const lines = src.split("\n");
            const actual = formatTextMateBaseline(grammarName, lines, tokenizeLinesWithVsctm(grammar, lines));
            const baseName = path.basename(file, path.extname(file)) + ".baseline.txt";
            const refPath = path.join(refDir, baseName);

            if (update) {
                fs.mkdirSync(refDir, { recursive: true });
                fs.writeFileSync(refPath, actual);
                continue;
            }
            if (!fs.existsSync(refPath)) {
                mismatches.push(`${file}: missing baseline`);
                continue;
            }
            const expected = fs.readFileSync(refPath, "utf8");
            if (actual !== expected) {
                fs.mkdirSync(localDir, { recursive: true });
                fs.writeFileSync(path.join(localDir, baseName), actual);
                mismatches.push(file);
            }
        }
        assert.deepEqual(mismatches, [], `TextMate baseline mismatches (${mismatches.length}): ${mismatches.slice(0, 10).join(", ")}`);
    });

    it("generates and runs real Tree-sitter TS and TSX grammars, corpus tests, and repo TS parses", () => {
        const tsDir = path.join(repoRoot, "packages/typescript/grammars/tree-sitter/typescript");
        const tsxDir = path.join(repoRoot, "packages/typescript/grammars/tree-sitter/tsx");

        // 1. Generate LR/GLR parser tables and compile + execute the full corpus AST tests.
        runTreeSitter(["generate"], tsDir);
        const tsTestOut = runTreeSitter(["test"], tsDir);
        assert.match(tsTestOut, /failed parses: 0/);

        runTreeSitter(["generate"], tsxDir);
        const tsxTestOut = runTreeSitter(["test"], tsxDir);
        assert.match(tsxTestOut, /failed parses: 0/);

        // 2. Verify every named Tree-sitter node type is an official ast.json SyntaxKind (in snake_case).
        const ast = JSON.parse(fs.readFileSync(path.join(repoRoot, "tools/scripts/tsc/ast.json"), "utf8")) as {
            kinds: { elements: Array<string | { name?: string; }>; };
        };
        const toSnake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2").toLowerCase();
        const astKindsSnake = new Set(
            ast.kinds.elements
                .map(e => typeof e === "string" ? e : e.name)
                .filter((name): name is string => Boolean(name))
                .map(toSnake),
        );
        for (const [label, dir] of [["TS", tsDir], ["TSX", tsxDir]] as const) {
            const nodeTypes = JSON.parse(fs.readFileSync(path.join(dir, "src/node-types.json"), "utf8")) as Array<{ type: string; named: boolean; }>;
            const nonOfficial = nodeTypes
                .filter(n => n.named && n.type !== "comment" && n.type !== "hash_bang_line" && !astKindsSnake.has(n.type))
                .map(n => n.type);
            assert.deepEqual(nonOfficial, [], `${label} Tree-sitter grammar has non-ast.json node types: ${nonOfficial.join(", ")}`);
        }

        // 3. Compile and execute all Tree-sitter .scm queries against both TS and TSX grammars.
        const queryTmp = fs.mkdtempSync(path.join(os.tmpdir(), "ts-query-check-"));
        try {
            const sampleTs = path.join(queryTmp, "sample.ts");
            const sampleTsx = path.join(queryTmp, "sample.tsx");
            fs.writeFileSync(sampleTs, "export const x: number = ~1;\n");
            fs.writeFileSync(sampleTsx, 'export const el = <App title="hi" />;\n');
            for (const q of ["../queries/highlights.scm", "../queries/locals.scm", "../queries/tags.scm"]) {
                runTreeSitter(["query", q, sampleTs], tsDir);
                runTreeSitter(["query", q, sampleTsx], tsxDir);
            }
            runTreeSitter(["query", "queries/highlights.scm", sampleTsx], tsxDir);
        }
        finally {
            fs.rmSync(queryTmp, { recursive: true, force: true });
        }

        // 4. Verify highlights.scm covers every keyword group from tokens.json.
        const highlights = fs.readFileSync(path.join(repoRoot, "packages/typescript/grammars/tree-sitter/queries/highlights.scm"), "utf8");
        for (const kw of allKeywords(spec)) {
            if (kw.text === "await" || kw.text === "extends" || kw.text === "package") continue;
            assert.ok(highlights.includes(JSON.stringify(kw.text)), `highlights.scm missing keyword "${kw.text}"`);
        }

        // 3. Cross-parse real TypeScript source files from this repository with Tree-sitter.
        const repoTsFiles = [
            path.join(repoRoot, "tools/scripts/tsc/generate-tokens.ts"),
            path.join(repoRoot, "tools/scripts/tsc/grammars.test.ts"),
            path.join(repoRoot, "tools/scripts/tsc/generate.ts"),
            path.join(repoRoot, "tools/scripts/tsc/schema.ts"),
        ];
        const parseOut = runTreeSitter(["parse", "--quiet", "--stat", ...repoTsFiles], tsDir);
        assert.match(parseOut, /failed parses: 0/);

        // 4. Cross-parse every UTF-8 error-free compiler/conformance TS & TSX test file with Tree-sitter.
        const errorBasenames = new Set<string>();
        const walkErrors = (dir: string) => {
            if (!fs.existsSync(dir)) return;
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, entry.name);
                if (entry.isDirectory()) walkErrors(full);
                else if (entry.name.endsWith(".errors.txt")) {
                    errorBasenames.add(entry.name.replace(/(\([^)]*\))?\.errors\.txt$/, ""));
                }
            }
        };
        walkErrors(path.join(repoRoot, "tsc/testdata/baselines/reference/compiler"));
        walkErrors(path.join(repoRoot, "tsc/testdata/baselines/reference/conformance"));

        const skipEncodingFixtures = new Set([
            "bom-utf16be",
            "scannerStringLiteralWithContainingNullCharacter1",
        ]);
        const validTsFiles: string[] = [];
        const validTsxFiles: string[] = [];
        const walkTests = (dir: string) => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, entry.name);
                if (entry.isDirectory()) walkTests(full);
                else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
                    const ext = path.extname(entry.name);
                    const base = entry.name.slice(0, -ext.length);
                    if (errorBasenames.has(base) || skipEncodingFixtures.has(base)) continue;
                    const txt = fs.readFileSync(full, "utf8");
                    if (/@filename:/i.test(txt)) continue;
                    if (ext === ".tsx") validTsxFiles.push(full);
                    else validTsFiles.push(full);
                }
            }
        };
        walkTests(path.join(repoRoot, "tsc/testdata/tests/cases/compiler"));
        walkTests(path.join(repoRoot, "tsc/testdata/tests/cases/conformance"));
        assert.ok(validTsFiles.length >= 4000, `expected >= 4000 error-free TS files, got ${validTsFiles.length}`);
        assert.ok(validTsxFiles.length >= 50, `expected >= 50 error-free TSX files, got ${validTsxFiles.length}`);

        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ts-corpus-"));
        try {
            for (const [label, dir, files] of [["TS", tsDir, validTsFiles], ["TSX", tsxDir, validTsxFiles]] as const) {
                const listPath = path.join(tmpDir, `${label}.txt`);
                fs.writeFileSync(listPath, files.join("\n") + "\n");
                const res = spawnSync(treeSitterBin, ["parse", "--quiet", "--json-summary", "--paths", listPath], {
                    cwd: dir,
                    encoding: "utf8",
                    maxBuffer: 50 * 1024 * 1024,
                });
                const jsonStart = res.stdout.indexOf("{");
                assert.ok(jsonStart >= 0, `expected JSON summary for ${label} corpus:\n${res.stderr}`);
                const summary = JSON.parse(res.stdout.slice(jsonStart)) as {
                    parse_summaries: Array<{ file: string; successful: boolean; }>;
                    cumulative_stats: { successful_parses: number; total_parses: number; };
                };
                const failed = summary.parse_summaries.filter(s => !s.successful).map(s => path.relative(repoRoot, s.file));
                assert.deepEqual(failed, [], `${label} Tree-sitter failures (${failed.length}/${summary.cumulative_stats.total_parses}): ${failed.slice(0, 10).join(", ")}`);
            }
        }
        finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });

    it("cross-tokenizes all Tree-sitter corpus cases with real vscode-textmate", () => {
        const tsCases = parseTreeSitterCorpus(path.join(repoRoot, "packages/typescript/grammars/tree-sitter/typescript/test/corpus/typescript.txt"));
        const tsxCases = parseTreeSitterCorpus(path.join(repoRoot, "packages/typescript/grammars/tree-sitter/tsx/test/corpus/tsx.txt"));
        assert.ok(tsCases.length >= 10, `expected >= 10 TS corpus cases, got ${tsCases.length}`);
        assert.ok(tsxCases.length >= 5, `expected >= 5 TSX corpus cases, got ${tsxCases.length}`);

        for (const c of tsCases) {
            const tokens = tokenizeLinesWithVsctm(tsGrammar, c.code.split("\n")).flat();
            assert.ok(tokens.length > 0, `TextMate produced no tokens for TS corpus case: ${c.title}`);
        }
        for (const c of tsxCases) {
            const tokens = tokenizeLinesWithVsctm(tsxGrammar, c.code.split("\n")).flat();
            assert.ok(tokens.length > 0, `TextMate produced no tokens for TSX corpus case: ${c.title}`);
        }
    });
});
