/**
 * Generates shared lexical token tables and binary operator precedence from tools/scripts/tsc/tokens.json.
 * Usage: npx hereby generate:tokens [--force]
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GeneratedFile } from "../gen/generatedFile.mts";
import {
    formatFilesSync,
    parseGeneratorArgs,
    repoRoot,
} from "../gen/utils.mts";

export interface KeywordToken {
    kind: string;
    text: string;
    scope?: string;
}

export interface KeywordGroup {
    scope: string;
    tokens: KeywordToken[];
}

export interface BinaryOperatorSpec {
    kind: string;
    text: string;
    scope: string;
    rhsIsType?: boolean;
}

export interface BinaryPrecedenceLevel {
    name: string;
    associativity: "left" | "right";
    sameLevelAs?: string;
    operators: BinaryOperatorSpec[];
}

export interface LiteralSpec {
    pattern: string;
    scope: string;
}

export interface TokensSpec {
    $schema?: string;
    keywords: {
        control: KeywordGroup;
        declaration: KeywordGroup;
        modifier: KeywordGroup;
        operator: KeywordGroup;
        primitiveType: KeywordGroup;
        literal: KeywordGroup;
        variable: KeywordGroup;
        contextual: KeywordGroup;
    };
    punctuation: Record<string, string>;
    binaryPrecedence: BinaryPrecedenceLevel[];
    literals: Record<string, LiteralSpec>;
    comments: {
        line: string;
        blockStart: string;
        blockEnd: string;
        jsdocStart: string;
        tripleSlashAttributes: string[];
    };
    regexFlags: string[];
    escapes: string[];
}

const tokensFile = "tools/scripts/tsc/tokens.json";
const astFile = "tools/scripts/tsc/ast.json";
const tmBaseFile = "packages/typescript/grammars/textmate/TypeScript.tmLanguage.base.json";
const tmOverlayFile = "packages/typescript/grammars/textmate/TypeScriptReact.tmLanguage.overlay.json";
const tokensPath = path.join(repoRoot, tokensFile);
const astPath = path.join(repoRoot, astFile);
const tmBasePath = path.join(repoRoot, tmBaseFile);
const tmOverlayPath = path.join(repoRoot, tmOverlayFile);

export const outputs = [
    "tsc/internal/scanner/tokens_generated.go",
    "tsc/internal/ast/precedence_generated.go",
    "packages/typescript/src/ast/tokens.generated.ts",
    "packages/typescript/grammars/tree-sitter/common/tokens_generated.js",
    "packages/typescript/grammars/tree-sitter/queries/highlights.scm",
    "packages/typescript/grammars/textmate/TypeScript.tmLanguage.json",
    "packages/typescript/grammars/textmate/TypeScriptReact.tmLanguage.json",
] as const;

export function loadTokensSpec(): TokensSpec {
    const spec = JSON.parse(fs.readFileSync(tokensPath, "utf8")) as TokensSpec;
    validateTokensAgainstAST(spec);
    return spec;
}

export function validateTokensAgainstAST(spec: TokensSpec): void {
    const ast = JSON.parse(fs.readFileSync(astPath, "utf8")) as {
        kinds: { elements: Array<string | { name?: string; comment?: string; }>; };
    };
    const astKinds = new Set(
        ast.kinds.elements
            .map(e => typeof e === "string" ? e : e.name)
            .filter((name): name is string => Boolean(name)),
    );

    const seenKeywordKinds = new Set<string>();
    const seenKeywordTexts = new Set<string>();
    for (const [groupName, group] of Object.entries(spec.keywords)) {
        for (const tok of group.tokens) {
            assert.ok(astKinds.has(tok.kind), `Keyword ${groupName}.${tok.kind} not found in ${astFile}`);
            assert.ok(!seenKeywordKinds.has(tok.kind), `Duplicate keyword kind ${tok.kind} in ${tokensFile}`);
            assert.ok(!seenKeywordTexts.has(tok.text), `Duplicate keyword text ${JSON.stringify(tok.text)} in ${tokensFile}`);
            assert.ok(/^[a-z]{2,}$/.test(tok.text), `Keyword ${tok.text} must be at least 2 lowercase ASCII letters`);
            seenKeywordKinds.add(tok.kind);
            seenKeywordTexts.add(tok.text);
        }
    }

    const astKeywords = [...astKinds].filter(k => k.endsWith("Keyword"));
    const missingKeywords = astKeywords.filter(k => !seenKeywordKinds.has(k));
    assert.deepEqual(missingKeywords, [], `Keywords present in ${astFile} but missing from ${tokensFile}`);

    const seenPunctTexts = new Set<string>();
    for (const [kind, text] of Object.entries(spec.punctuation)) {
        assert.ok(astKinds.has(kind), `Punctuation kind ${kind} not found in ${astFile}`);
        assert.ok(!seenPunctTexts.has(text), `Duplicate punctuation text ${JSON.stringify(text)} in ${tokensFile}`);
        seenPunctTexts.add(text);
    }

    const seenPrecKinds = new Set<string>();
    for (const level of spec.binaryPrecedence) {
        for (const op of level.operators) {
            assert.ok(astKinds.has(op.kind), `Binary operator kind ${op.kind} not found in ${astFile}`);
            assert.ok(!seenPrecKinds.has(op.kind), `Duplicate binary operator kind ${op.kind} in ${tokensFile}`);
            const expectedText = spec.punctuation[op.kind] ?? allKeywords(spec).find(k => k.kind === op.kind)?.text;
            assert.equal(op.text, expectedText, `Binary operator ${op.kind} text mismatch`);
            seenPrecKinds.add(op.kind);
        }
    }
}

export function allKeywords(spec: TokensSpec): KeywordToken[] {
    return Object.values(spec.keywords).flatMap(group => group.tokens);
}

function keywordHash(text: string, multiplier: number): number {
    const x = (text.length | (text.charCodeAt(0) << 8) | (text.charCodeAt(1) << 16) | (text.charCodeAt(text.length - 1) << 24)) >>> 0;
    return Math.imul(x, multiplier) >>> 24;
}

function findKeywordHashMultiplier(keywords: KeywordToken[]): number {
    for (let mult = 0x9E3779B1;; mult = (mult + 2) >>> 0) {
        const seen = new Uint8Array(256);
        let ok = true;
        for (const kw of keywords) {
            const hash = keywordHash(kw.text, mult);
            if (seen[hash]) {
                ok = false;
                break;
            }
            seen[hash] = 1;
        }
        if (ok) return mult;
    }
}

function generateGoScannerTokens(spec: TokensSpec): string {
    const keywords = [...allKeywords(spec)].sort((a, b) => a.text < b.text ? -1 : a.text > b.text ? 1 : 0);
    const minLen = Math.min(...keywords.map(k => k.text.length));
    const maxLen = Math.max(...keywords.map(k => k.text.length));
    const multiplier = findKeywordHashMultiplier(keywords);

    const lines: string[] = [
        `// Code generated by tools/scripts/tsc/generate-tokens.ts from ${tokensFile}; DO NOT EDIT.`,
        "",
        "package scanner",
        "",
        "import (",
        '\t"maps"',
        "",
        '\t"github.com/microsoft/TypeScript/tsc/internal/ast"',
        ")",
        "",
        "var textToKeyword = map[string]ast.Kind{",
    ];
    for (const kw of keywords) {
        lines.push(`\t${JSON.stringify(kw.text)}: ast.Kind${kw.kind},`);
    }
    lines.push("}", "");
    lines.push("const (");
    lines.push(`\tminKeywordLength = ${minLen}`);
    lines.push(`\tmaxKeywordLength = ${maxLen}`);
    lines.push(")", "");
    lines.push("// keywordHashMultiplier gives keywordHash no collisions over textToKeyword.");
    lines.push(`const keywordHashMultiplier = 0x${multiplier.toString(16).toUpperCase()}`);
    lines.push("");
    lines.push("var textToToken = func() map[string]ast.Kind {");
    lines.push("\tm := map[string]ast.Kind{");
    for (const [kind, text] of Object.entries(spec.punctuation)) {
        lines.push(`\t\t${JSON.stringify(text)}: ast.Kind${kind},`);
    }
    lines.push("\t}");
    lines.push("\tmaps.Copy(m, textToKeyword)");
    lines.push("\treturn m");
    lines.push("}()", "");
    return lines.join("\n");
}

function generateGoPrecedence(spec: TokensSpec): string {
    const lines: string[] = [
        `// Code generated by tools/scripts/tsc/generate-tokens.ts from ${tokensFile}; DO NOT EDIT.`,
        "",
        "package ast",
        "",
        "// Gets the precedence of a binary operator",
        "func GetBinaryOperatorPrecedence(operatorKind Kind) OperatorPrecedence {",
        "\tswitch operatorKind {",
    ];
    for (const level of spec.binaryPrecedence) {
        const cases = level.operators.map(op => `Kind${op.kind}`).join(", ");
        lines.push(`\tcase ${cases}:`);
        lines.push(`\t\treturn OperatorPrecedence${level.name}`);
    }
    lines.push("\t}");
    lines.push("\t// -1 is lower than all other precedences.  Returning it will cause binary expression");
    lines.push("\t// parsing to stop.");
    lines.push("\treturn OperatorPrecedenceInvalid");
    lines.push("}", "");
    return lines.join("\n");
}

function generateTSAPITokens(spec: TokensSpec): string {
    const keywords = [...allKeywords(spec)].sort((a, b) => a.text < b.text ? -1 : a.text > b.text ? 1 : 0);
    const lines: string[] = [
        `// Code generated by tools/scripts/tsc/generate-tokens.ts from ${tokensFile}; DO NOT EDIT.`,
        "",
        'import { SyntaxKind } from "../../enums/syntaxKind.js";',
        'import type { KeywordSyntaxKind } from "./ast.ts";',
        "",
        "export const textToKeywordObj: Record<string, KeywordSyntaxKind> = {",
    ];
    for (const kw of keywords) {
        const key = kw.text === "constructor" ? '["" + "constructor"]' : kw.text;
        lines.push(`    ${key}: SyntaxKind.${kw.kind},`);
    }
    lines.push("};", "");
    lines.push("export const textToTokenObj: Record<string, SyntaxKind> = {");
    lines.push("    ...textToKeywordObj,");
    for (const [kind, text] of Object.entries(spec.punctuation)) {
        lines.push(`    ${JSON.stringify(text)}: SyntaxKind.${kind},`);
    }
    lines.push("};", "");
    return lines.join("\n");
}

function generateTreeSitterTokens(spec: TokensSpec): string {
    const assignmentOperators = Object.entries(spec.punctuation)
        .filter(([kind]) => kind.endsWith("EqualsToken") && !kind.startsWith("Equals") && !kind.startsWith("Exclamation") && !kind.startsWith("LessThanEquals") && !kind.startsWith("GreaterThanEquals"))
        .map(([, text]) => text);

    const binaryLevels = spec.binaryPrecedence.map(level => ({
        name: level.name,
        precKey: level.name.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase(),
        associativity: level.associativity,
        sameLevelAs: level.sameLevelAs,
        operators: level.operators.filter(op => !op.rhsIsType).map(op => op.text),
    }));

    const keywordsByGroup = Object.fromEntries(
        Object.entries(spec.keywords).map(([groupName, group]) => [
            groupName,
            group.tokens.map(t => t.text),
        ]),
    );

    const allKeywordTexts = [...allKeywords(spec)].map(t => t.text).sort();

    const data = {
        binaryPrecedence: binaryLevels,
        assignmentOperators,
        keywords: keywordsByGroup,
        allKeywords: allKeywordTexts,
        punctuation: spec.punctuation,
        literals: Object.fromEntries(
            Object.entries(spec.literals).map(([k, v]) => [k, v.pattern]),
        ),
        comments: spec.comments,
        regexFlags: spec.regexFlags.join(""),
    };

    return [
        `// Code generated by tools/scripts/tsc/generate-tokens.ts from ${tokensFile}; DO NOT EDIT.`,
        "",
        `"use strict";`,
        "",
        `module.exports = ${JSON.stringify(data, undefined, 4)};`,
        "",
    ].join("\n");
}

function generateTreeSitterHighlights(spec: TokensSpec): string {
    const quoteList = (items: string[]) => items.map(s => `  ${JSON.stringify(s)}`).join("\n");
    const controlKeywords = spec.keywords.control.tokens.map(t => t.text).filter(t => t !== "await");
    const declKeywords = spec.keywords.declaration.tokens.map(t => t.text);
    const modifierKeywords = spec.keywords.modifier.tokens.map(t => t.text);
    const operatorKeywords = spec.keywords.operator.tokens.map(t => t.text);
    const contextualKeywords = spec.keywords.contextual.tokens.map(t => t.text).filter(t => t !== "extends" && t !== "package");
    const literalKeywords = spec.keywords.literal.tokens.map(t => t.text);
    const variableKeywords = spec.keywords.variable.tokens.map(t => t.text);
    const binarySymbols = spec.binaryPrecedence
        .flatMap(l => l.operators.filter(o => !o.rhsIsType && o.text !== "<<" && !/^[a-z]+$/.test(o.text)).map(o => o.text));
    const assignmentSymbols = Object.entries(spec.punctuation)
        .filter(([k]) => k.endsWith("EqualsToken") && !k.startsWith("Equals") && !k.startsWith("Exclamation") && !k.startsWith("LessThanEquals") && !k.startsWith("GreaterThanEquals"))
        .map(([, text]) => text);
    const operators = [...new Set(["=", "!", "~", "++", "--", "?", ":", "=>", "...", "?.", ...binarySymbols, ...assignmentSymbols])];

    const primitiveKeywords = spec.keywords.primitiveType.tokens.map(t => t.text);

    return [
        `; Code generated by tools/scripts/tsc/generate-tokens.ts from ${tokensFile}; DO NOT EDIT.`,
        "",
        "; Comments",
        "(comment) @comment",
        "(hash_bang_line) @comment",
        "",
        "; Literals",
        "(string_literal) @string",
        "(template_expression) @string",
        "(template_literal_type) @string",
        "(regular_expression_literal) @string.special.regex",
        "(numeric_literal) @number",
        "",
        "[",
        quoteList(literalKeywords),
        "] @constant.builtin",
        "",
        "; Variables & Properties",
        "(identifier) @variable",
        "(property_access_expression property: (identifier) @property)",
        "(property_declaration name: (identifier) @property)",
        "(property_signature name: (identifier) @property)",
        "(property_assignment key: (identifier) @property)",
        "(private_identifier) @property",
        "",
        "[",
        quoteList(variableKeywords),
        "] @variable.builtin",
        "",
        "; Types",
        "(type_reference name: (identifier) @type)",
        "(type_parameter name: (identifier) @type)",
        "",
        "[",
        quoteList(primitiveKeywords),
        "] @type.builtin",
        "",
        "; Functions & Methods",
        "(function_declaration name: (identifier) @function)",
        "(method_declaration name: (identifier) @function.method)",
        "(method_signature name: (identifier) @function.method)",
        "(call_expression function: (identifier) @function.call)",
        "(call_expression function: (property_access_expression property: (identifier) @function.method.call))",
        "",
        "; Declarations",
        "(class_declaration name: (identifier) @type)",
        "(interface_declaration name: (identifier) @type)",
        "(type_alias_declaration name: (identifier) @type)",
        "(enum_declaration name: (identifier) @type)",
        "",
        "; Keywords",
        "[",
        quoteList(controlKeywords),
        "] @keyword.control",
        "",
        "[",
        quoteList(declKeywords),
        "] @keyword.type",
        "",
        "[",
        quoteList(modifierKeywords),
        "] @keyword.modifier",
        "",
        "[",
        quoteList(operatorKeywords),
        "] @keyword.operator",
        "",
        "[",
        quoteList(contextualKeywords),
        "] @keyword",
        "",
        "; Operators",
        "[",
        quoteList(operators),
        "] @operator",
        "",
        "; Punctuation",
        "[",
        '  "("',
        '  ")"',
        '  "["',
        '  "]"',
        '  "{"',
        '  "}"',
        "] @punctuation.bracket",
        "",
        "[",
        '  ","',
        '  ";"',
        '  "."',
        "] @punctuation.delimiter",
        "",
    ].join("\n");
}

function expandTextMateVariables(value: unknown, vars: Record<string, string>): unknown {
    if (typeof value === "string") {
        return value.replace(/\{\{(\w+)\}\}/g, (match, key: string) => vars[key] ?? match);
    }
    if (Array.isArray(value)) {
        return value.map(item => expandTextMateVariables(item, vars));
    }
    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [k, expandTextMateVariables(v, vars)]),
        );
    }
    return value;
}

function rewriteTextMateScopesToTSX(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(rewriteTextMateScopesToTSX);
    }
    if (value && typeof value === "object") {
        const result: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value)) {
            if ((k === "name" || k === "contentName") && typeof v === "string") {
                result[k] = v.replace(/\.ts\b/g, ".tsx");
            }
            else {
                result[k] = rewriteTextMateScopesToTSX(v);
            }
        }
        return result;
    }
    return value;
}

function buildTextMateVars(spec: TokensSpec): Record<string, string> {
    return {
        numericHex: spec.literals.numericHex.pattern,
        numericBinary: spec.literals.numericBinary.pattern,
        numericOctal: spec.literals.numericOctal.pattern,
        numericDecimal: spec.literals.numericDecimal.pattern,
        regexFlags: spec.regexFlags.join(""),
        tripleSlashAttributes: spec.comments.tripleSlashAttributes.join("|"),
    };
}

function generateTextMateTS(spec: TokensSpec): string {
    const base = JSON.parse(fs.readFileSync(tmBasePath, "utf8")) as Record<string, unknown>;
    const expanded = expandTextMateVariables(base, buildTextMateVars(spec)) as Record<string, unknown>;
    expanded.comment = `Generated from ${tmBaseFile} and ${tokensFile}; DO NOT EDIT.`;
    return JSON.stringify(expanded, undefined, 4) + "\n";
}

function generateTextMateTSX(spec: TokensSpec): string {
    const base = JSON.parse(fs.readFileSync(tmBasePath, "utf8")) as { repository: Record<string, unknown>; [key: string]: unknown; };
    const overlay = JSON.parse(fs.readFileSync(tmOverlayPath, "utf8")) as {
        name: string;
        scopeName: string;
        fileTypes?: string[];
        repository: Record<string, unknown>;
    };
    const vars = buildTextMateVars(spec);
    const expandedBase = rewriteTextMateScopesToTSX(expandTextMateVariables(base, vars)) as {
        repository: Record<string, unknown>;
        [key: string]: unknown;
    };
    const expandedOverlay = expandTextMateVariables(overlay.repository, vars) as Record<string, unknown>;
    expandedBase.name = overlay.name;
    expandedBase.scopeName = overlay.scopeName;
    if (overlay.fileTypes) expandedBase.fileTypes = overlay.fileTypes;
    expandedBase.comment = `Generated from ${tmBaseFile}, ${tmOverlayFile}, and ${tokensFile}; DO NOT EDIT.`;
    for (const [key, rule] of Object.entries(expandedOverlay)) {
        expandedBase.repository[key] = rule;
    }
    return JSON.stringify(expandedBase, undefined, 4) + "\n";
}

export default function generate(force = false): void {
    const spec = loadTokensSpec();
    const tasks: Array<{ file: string; inputs: string[]; build: (s: TokensSpec) => string; format: boolean; }> = [
        { file: outputs[0], inputs: [import.meta.filename, tokensPath, astPath], build: generateGoScannerTokens, format: true },
        { file: outputs[1], inputs: [import.meta.filename, tokensPath, astPath], build: generateGoPrecedence, format: true },
        { file: outputs[2], inputs: [import.meta.filename, tokensPath, astPath], build: generateTSAPITokens, format: true },
        { file: outputs[3], inputs: [import.meta.filename, tokensPath, astPath], build: generateTreeSitterTokens, format: true },
        { file: outputs[4], inputs: [import.meta.filename, tokensPath, astPath], build: generateTreeSitterHighlights, format: false },
        { file: outputs[5], inputs: [import.meta.filename, tokensPath, tmBasePath], build: generateTextMateTS, format: true },
        { file: outputs[6], inputs: [import.meta.filename, tokensPath, tmBasePath, tmOverlayPath], build: generateTextMateTSX, format: true },
    ];
    const formatTargets: string[] = [];
    for (const task of tasks) {
        const output = new GeneratedFile(path.join(repoRoot, task.file), task.inputs);
        if (output.isCurrent(force)) continue;
        output.write(task.build(spec));
        if (task.format) {
            formatTargets.push(output.fileName);
        }
        output.markCurrent();
        console.log(`Wrote ${output.fileName}`);
    }
    if (formatTargets.length > 0) {
        formatFilesSync(formatTargets);
    }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    generate(parseGeneratorArgs({}).force);
}
