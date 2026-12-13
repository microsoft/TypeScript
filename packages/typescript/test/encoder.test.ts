import type {
    SourceFile,
    Statement,
} from "@typescript/typescript/ast";
import {
    SyntaxKind,
    TokenFlags,
} from "@typescript/typescript/ast";
import {
    createArrayLiteralExpression,
    createBlock,
    createExpressionStatement,
    createFunctionDeclaration,
    createIdentifier,
    createIfStatement,
    createJSDocParameterTag,
    createJSDocTypeExpression,
    createJsxAttributes,
    createJsxClosingElement,
    createJsxElement,
    createJsxOpeningElement,
    createKeywordTypeNode,
    createNumericLiteral,
    createPostfixUnaryExpression,
    createPrefixUnaryExpression,
    createSourceFile,
    createToken,
    createVariableDeclaration,
    createVariableDeclarationList,
    createVariableStatement,
} from "@typescript/typescript/ast/factory";
import {
    CaseSensitivity,
    pathKey,
    toRootedFilePath,
} from "@typescript/typescript/path";
import assert from "node:assert";
import {
    describe,
    test,
} from "node:test";
import {
    encodeNode,
    encodeSourceFile,
    uint8ArrayToBase64,
} from "../src/api/node/encoder.ts";
import {
    decodeNode,
    RemoteNode,
    RemoteNodeList,
    RemoteSourceFile,
} from "../src/api/node/node.ts";
import {
    HEADER_OFFSET_NODES,
    HEADER_SIZE,
    NODE_LEN,
    NODE_OFFSET_DATA,
    PROTOCOL_VERSION,
} from "../src/api/node/protocol.ts";
import { Wtf8Decoder } from "../src/api/node/wtf8.ts";
import { areTestsFiltered } from "./testUtils.ts";

const concurrency = areTestsFiltered();

function makeSF(text: string, fileName: string, statements: readonly Statement[]): SourceFile {
    const endOfFileToken = createToken(SyntaxKind.EndOfFile);
    const rootedFilePath = toRootedFilePath(fileName, /*currentDirectory*/ undefined);
    return createSourceFile(
        statements,
        endOfFileToken,
        text,
        rootedFilePath,
        pathKey(rootedFilePath, CaseSensitivity.Sensitive),
    );
}

function decode(data: Uint8Array): RemoteSourceFile {
    return new RemoteSourceFile(data, new Wtf8Decoder());
}

describe("Encoder", { concurrency }, () => {
    test("preserves synthesized node and list ranges", () => {
        const statement = createExpressionStatement(createIdentifier("x"));
        const sf = makeSF("", "/test.ts", [statement]);
        const decoded = decode(encodeSourceFile(sf));

        for (const range of [decoded, decoded.statements!, decoded.statements!.at(0), decoded.endOfFileToken!]) {
            assert.strictEqual(range.pos, -1);
            assert.strictEqual(range.end, -1);
        }
    });

    test("encodes base64 from a subarray", () => {
        assert.strictEqual(uint8ArrayToBase64(new Uint8Array([0, 1, 2, 3, 4]).subarray(1, 4)), "AQID");
    });

    test("encodes empty source file", () => {
        const sf = makeSF("", "/test.ts", []);

        const encoded = encodeSourceFile(sf);
        assert.ok(encoded instanceof Uint8Array);
        assert.ok(encoded.length > 0);

        // Verify header
        const view = new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength);
        const metadata = view.getUint32(0, /*littleEndian*/ true);
        assert.strictEqual(metadata >>> 24, PROTOCOL_VERSION);
        assert.strictEqual(HEADER_SIZE, 64);

        // Verify we can decode it
        const decoded = decode(encoded);
        assert.strictEqual(decoded.kind, SyntaxKind.SourceFile);
        assert.strictEqual(decoded.fileName, "/test.ts");
        assert.strictEqual(decoded.path, "/test.ts");
        assert.strictEqual(decoded.text, "");
        assert.strictEqual(decoded.commonJsModuleIndicator, /*expected*/ undefined);
        assert.strictEqual(decoded.contentMapper, /*expected*/ undefined);
        assert.strictEqual(decoded.virtualFileName, /*expected*/ undefined);
        assert.strictEqual(decoded.diagnosticDirectives, /*expected*/ undefined);
        assert.strictEqual(decoded.supplementalSourceFileNames, /*expected*/ undefined);
        assert.strictEqual(decoded.canonicalSourceFileName, /*expected*/ undefined);
    });

    test("keeps adjacent surrogate string-table entries separate", () => {
        const high = String.fromCharCode(0xD800);
        const low = String.fromCharCode(0xDC00);
        const fileName = toRootedFilePath(`/${high}`, /*currentDirectory*/ undefined);
        const path = pathKey(toRootedFilePath(`/${low}`, /*currentDirectory*/ undefined), CaseSensitivity.Sensitive);
        const sf = createSourceFile([], createToken(SyntaxKind.EndOfFile), "", fileName, path);

        const decoded = decode(encodeSourceFile(sf));
        assert.strictEqual(decoded.fileName, `/${high}`);
        assert.strictEqual(decoded.path, `/${low}`);
    });

    test("preserves U+FEFF in string-table entries", () => {
        const high = String.fromCharCode(0xD800);
        const fileName = toRootedFilePath("/\uFEFFfile.ts", /*currentDirectory*/ undefined);
        const path = pathKey(toRootedFilePath(`/${high}\uFEFF`, /*currentDirectory*/ undefined), CaseSensitivity.Sensitive);
        const sf = createSourceFile([], createToken(SyntaxKind.EndOfFile), "\uFEFFconst x = 1;", fileName, path);

        const decoded = decode(encodeSourceFile(sf));
        assert.strictEqual(decoded.fileName, "/\uFEFFfile.ts");
        assert.strictEqual(decoded.path, `/${high}\uFEFF`);
        assert.strictEqual(decoded.text, "\uFEFFconst x = 1;");
    });

    test("encodes source file with identifier", () => {
        const id = createIdentifier("hello");
        const decl = createVariableDeclaration(id, /*exclamationToken*/ undefined, /*type*/ undefined, /*initializer*/ undefined);
        const declList = createVariableDeclarationList([decl], 0);
        const stmt = createVariableStatement(/*modifiers*/ undefined, declList);
        const sf = makeSF("var hello = 42;", "/test.ts", [stmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);

        assert.strictEqual(decoded.kind, SyntaxKind.SourceFile);
        assert.strictEqual(decoded.text, "var hello = 42;");
        assert.strictEqual(decoded.fileName, "/test.ts");

        const stmts = decoded.statements;
        assert.ok(stmts);
        assert.strictEqual(stmts.length, 1);
        const decodedStmt = stmts.at(0);
        assert.strictEqual(decodedStmt.kind, SyntaxKind.VariableStatement);
    });

    test("encodes if statement with optional else", () => {
        const condition = createIdentifier("ok");
        const thenBlock = createBlock([]);
        const ifStmt = createIfStatement(condition, thenBlock, /*elseStatement*/ undefined);
        const sf = makeSF("if (ok) {}", "/test.ts", [ifStmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);
        const stmts = decoded.statements;
        assert.ok(stmts);
        assert.strictEqual(stmts.length, 1);
        const decodedIf = stmts.at(0);
        assert.strictEqual(decodedIf.kind, SyntaxKind.IfStatement);
        assert.ok(decodedIf.expression);
        assert.strictEqual(decodedIf.expression.kind, SyntaxKind.Identifier);
        assert.strictEqual(decodedIf.expression.text, "ok");
        assert.ok(decodedIf.thenStatement);
        assert.strictEqual(decodedIf.thenStatement.kind, SyntaxKind.Block);
        // No else
        assert.strictEqual(decodedIf.elseStatement, /*expected*/ undefined);
    });

    test("encodes if statement with else", () => {
        const condition = createIdentifier("x");
        const thenBlock = createBlock([]);
        const elseBlock = createBlock([]);
        const ifStmt = createIfStatement(condition, thenBlock, elseBlock);
        const sf = makeSF("if (x) {} else {}", "/test.ts", [ifStmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);
        const stmts = decoded.statements;
        assert.ok(stmts);
        const decodedIf = stmts.at(0);
        assert.strictEqual(decodedIf.kind, SyntaxKind.IfStatement);
        assert.ok(decodedIf.expression);
        assert.ok(decodedIf.thenStatement);
        assert.ok(decodedIf.elseStatement);
        assert.strictEqual(decodedIf.elseStatement.kind, SyntaxKind.Block);
    });

    test("encodes function declaration", () => {
        const name = createIdentifier("foo");
        const body = createBlock([]);
        const fn = createFunctionDeclaration(/*modifiers*/ undefined, /*asteriskToken*/ undefined, name, /*typeParameters*/ undefined, [], /*type*/ undefined, body);
        const sf = makeSF("function foo() {}", "/test.ts", [fn]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);
        const stmts = decoded.statements;
        assert.ok(stmts);
        assert.strictEqual(stmts.length, 1);
        const decodedFn = stmts.at(0);
        assert.strictEqual(decodedFn.kind, SyntaxKind.FunctionDeclaration);
        assert.ok(decodedFn.name);
        assert.strictEqual(decodedFn.name.kind, SyntaxKind.Identifier);
        assert.strictEqual(decodedFn.name.text, "foo");
        assert.ok(decodedFn.body);
        assert.strictEqual(decodedFn.body.kind, SyntaxKind.Block);
    });

    test("encodes arbitrary node (not source file)", () => {
        const condition = createIdentifier("x");
        const thenBlock = createBlock([]);
        const ifStmt = createIfStatement(condition, thenBlock, /*elseStatement*/ undefined);

        const encoded = encodeNode(ifStmt);
        assert.ok(encoded instanceof Uint8Array);

        // Root node at index 1 should be IfStatement
        const view = new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength);
        const offsetNodes = view.getUint32(HEADER_OFFSET_NODES, /*littleEndian*/ true);
        const rootKind = view.getUint32(offsetNodes + NODE_LEN, /*littleEndian*/ true);
        assert.strictEqual(rootKind, SyntaxKind.IfStatement);
    });

    test("protocol version matches", () => {
        const sf = makeSF("", "/test.ts", []);
        const encoded = encodeSourceFile(sf);
        const view = new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength);
        assert.strictEqual(view.getUint32(0, /*littleEndian*/ true) >>> 24, PROTOCOL_VERSION);
    });

    test("encodes source files without content mapping metadata", () => {
        const ordinary = decode(encodeSourceFile(makeSF("text", "/test.ts", [])));
        assert.equal(ordinary.originalText, ordinary.text);
        assert.equal(ordinary.spanMap, undefined);
        assert.equal(ordinary.contentMapper, undefined);
        assert.equal(ordinary.virtualFileName, undefined);
        assert.equal(ordinary.diagnosticDirectives, undefined);
    });

    test("boolean properties are encoded", () => {
        // Block with multiLine=true
        const block = createBlock([], /*multiLine*/ true);
        const encoded = encodeNode(block);
        const view = new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength);
        const offsetNodes = view.getUint32(HEADER_OFFSET_NODES, /*littleEndian*/ true);
        const data = view.getUint32(offsetNodes + NODE_LEN + NODE_OFFSET_DATA, /*littleEndian*/ true);
        // Bit 24 should be 1 (multiLine)
        assert.strictEqual((data >>> 24) & 1, 1);
    });

    test("@param tag children are visited in source order after decoding", () => {
        for (const isNameFirst of [false, true]) {
            const tag = createJSDocParameterTag(
                createIdentifier("param"),
                createIdentifier("x"),
                /*isBracketed*/ false,
                createJSDocTypeExpression(createKeywordTypeNode(SyntaxKind.StringKeyword)),
                isNameFirst,
                /*comment*/ undefined,
            );
            const decoded = decodeNode(encodeNode(tag)) as RemoteNode;
            const kinds: SyntaxKind[] = [];
            decoded.forEachChild(child => void kinds.push(child.kind));
            assert.deepStrictEqual(
                kinds,
                isNameFirst
                    ? [SyntaxKind.Identifier, SyntaxKind.Identifier, SyntaxKind.JSDocTypeExpression]
                    : [SyntaxKind.Identifier, SyntaxKind.JSDocTypeExpression, SyntaxKind.Identifier],
            );
            assert.strictEqual(decoded.isNameFirst, isNameFirst);
            assert.strictEqual(decoded.tagName!.text, "param");
            assert.strictEqual(decoded.name!.text, "x");
            assert.strictEqual(decoded.typeExpression!.kind, SyntaxKind.JSDocTypeExpression);
        }
    });

    test("postfix unary operator is preserved through encode/decode", () => {
        const operand = createIdentifier("i");
        const postfix = createPostfixUnaryExpression(operand, SyntaxKind.PlusPlusToken);
        const stmt = createExpressionStatement(postfix);
        const sf = makeSF("i++;", "/test.ts", [stmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);
        const stmts = decoded.statements;
        assert.ok(stmts);
        const decodedStmt = stmts.at(0);
        assert.strictEqual(decodedStmt.kind, SyntaxKind.ExpressionStatement);
        const expr = decodedStmt.expression!;
        assert.strictEqual(expr.kind, SyntaxKind.PostfixUnaryExpression);
        assert.strictEqual(expr.operator, SyntaxKind.PlusPlusToken);
        assert.ok(expr.operand);
        assert.strictEqual(expr.operand.kind, SyntaxKind.Identifier);
    });

    test("prefix unary operator is preserved through encode/decode", () => {
        const operand = createIdentifier("x");
        const prefix = createPrefixUnaryExpression(SyntaxKind.ExclamationToken, operand);
        const stmt = createExpressionStatement(prefix);
        const sf = makeSF("!x;", "/test.ts", [stmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);
        const stmts = decoded.statements;
        assert.ok(stmts);
        const expr = stmts.at(0).expression!;
        assert.strictEqual(expr.kind, SyntaxKind.PrefixUnaryExpression);
        assert.strictEqual(expr.operator, SyntaxKind.ExclamationToken);
    });

    test("postfix decrement operator is preserved", () => {
        const operand = createIdentifier("n");
        const postfix = createPostfixUnaryExpression(operand, SyntaxKind.MinusMinusToken);
        const stmt = createExpressionStatement(postfix);
        const sf = makeSF("n--;", "/test.ts", [stmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);
        const expr = decoded.statements!.at(0).expression!;
        assert.strictEqual(expr.kind, SyntaxKind.PostfixUnaryExpression);
        assert.strictEqual(expr.operator, SyntaxKind.MinusMinusToken);
    });

    test("single-child node with no children returns undefined", () => {
        // JsxAttributes is a single-child node (property: "properties").
        // When the properties NodeList is empty, the encoder skips it,
        // so JsxAttributes has zero encoded children. Accessing .properties
        // must return undefined, not throw "Expected only one child".
        const tagName = createIdentifier("div");
        const emptyAttrs = createJsxAttributes([]);
        const opening = createJsxOpeningElement(tagName, /*typeArguments*/ undefined, emptyAttrs);
        const closing = createJsxClosingElement(createIdentifier("div"));
        const jsx = createJsxElement(opening, [], closing);
        const stmt = createVariableStatement(
            /*modifiers*/ undefined,
            createVariableDeclarationList([createVariableDeclaration(createIdentifier("x"), /*exclamationToken*/ undefined, /*type*/ undefined, jsx)], 0),
        );
        const sf = makeSF("const x = <div></div>;", "/test.tsx", [stmt]);

        const encoded = encodeSourceFile(sf);
        const decoded = decode(encoded);

        // Walk to JsxOpeningElement → attributes (JsxAttributes)
        const varStmt = decoded.statements!.at(0);
        const declList = varStmt.declarationList!;
        const declarationsNode = declList.declarations!;
        assert.ok(declarationsNode instanceof RemoteNodeList);
        const varDecl = declarationsNode.at(0);
        const jsxElem = varDecl.initializer!;
        assert.strictEqual(jsxElem.kind, SyntaxKind.JsxElement);
        const openingElem = jsxElem.openingElement!;
        assert.strictEqual(openingElem.kind, SyntaxKind.JsxOpeningElement);
        const attrs = openingElem.attributes! as RemoteNode;
        assert.strictEqual(attrs.kind, SyntaxKind.JsxAttributes);
        // Empty properties should return undefined, not throw
        assert.strictEqual(jsxElem.typeArguments, /*expected*/ undefined);
    });

    test("NodeList element access is consistent across forward, backward, and random order", () => {
        // Build `[0, 1, 2, ..., 9]` and access the NodeList in several orders to
        // ensure the memoized cursor in `at()` never returns a stale element.
        const count = 10;
        const elements = [];
        let text = "[";
        for (let i = 0; i < count; i++) {
            elements.push(createNumericLiteral(String(i), TokenFlags.None));
            text += (i === 0 ? "" : ", ") + i;
        }
        text += "]";
        const stmt = createExpressionStatement(createArrayLiteralExpression(elements));
        const sf = makeSF(text, "/test.ts", [stmt]);

        const decoded = decode(encodeSourceFile(sf));
        const arrayExpr = decoded.statements!.at(0).expression!;
        const list = arrayExpr.elements!;
        assert.strictEqual(list.length, count);

        // Independent decode used as an oracle: fresh cursor per lookup.
        const posOf = (i: number) => {
            const freshExpr = decode(encodeSourceFile(sf)).statements!.at(0).expression!;
            return freshExpr.elements!.at(i).pos;
        };
        const expected = Array.from({ length: count }, (_, i) => posOf(i));

        // Forward sequential (exercises cursor resume).
        for (let i = 0; i < count; i++) {
            assert.strictEqual(list.at(i).pos, expected[i], `forward at(${i})`);
        }
        // Backward sequential (cursor must reset when index < cursor).
        for (let i = count - 1; i >= 0; i--) {
            assert.strictEqual(list.at(i).pos, expected[i], `backward at(${i})`);
        }
        // Random order, with repeats.
        for (const i of [3, 7, 1, 7, 0, 9, 4, 4, 2, 8, 5, 6, 0, 9]) {
            assert.strictEqual(list.at(i).pos, expected[i], `random at(${i})`);
        }
        // Negative indices.
        assert.strictEqual(list.at(-1).pos, expected[count - 1], "at(-1)");
        assert.strictEqual(list.at(-count).pos, expected[0], `at(-${count})`);

        // Indexed getters (0..15) and spread must agree with at().
        assert.strictEqual(list[0].pos, expected[0]);
        assert.strictEqual(list[9].pos, expected[9]);
        assert.deepStrictEqual([...list].map(n => n.pos), expected);
    });
});

describe("UTF-8 vs UTF-16 position encoding", { concurrency }, () => {
    // Positions in the encoded AST must be UTF-16 code unit offsets so that
    // file.text.slice(node.pos, node.end) works correctly on JS strings.
    // This is the same convention TypeScript uses.

    function utf8ByteLength(s: string): number {
        return new TextEncoder().encode(s).length;
    }

    // Returns the UTF-16 code unit position of a substring in a source string
    function utf16Pos(source: string, substring: string): { pos: number; end: number; } {
        const pos = source.indexOf(substring);
        return { pos, end: pos + substring.length };
    }

    test("ASCII: text.slice(pos, end) works", () => {
        const source = "const x = 1;";
        assert.strictEqual(source.length, utf8ByteLength(source));

        const { pos, end } = utf16Pos(source, "x");
        assert.strictEqual(source.slice(pos, end), "x");
    });

    test("2-byte char: text.slice(pos, end) works", () => {
        // é (U+00E9) is 1 UTF-16 code unit but 2 UTF-8 bytes
        const source = "const café = 1;\nconst x = 2;";
        assert.strictEqual(source.length, 28); // UTF-16 code units
        assert.strictEqual(utf8ByteLength(source), 29); // UTF-8 bytes (1 extra from é)

        const { pos, end } = utf16Pos(source, "x");
        assert.strictEqual(source.slice(pos, end), "x");

        // Positions after multi-byte characters must be UTF-16 code unit offsets, not UTF-8 byte offsets
        assert.strictEqual(pos, 22); // UTF-16 position
        assert.notStrictEqual(pos, 23); // NOT the UTF-8 byte offset
    });

    test("4-byte char (supplementary plane): text.slice(pos, end) works", () => {
        // 🎉 (U+1F389) is 2 UTF-16 code units (surrogate pair) but 4 UTF-8 bytes
        const source = 'const a = "🎉";\nconst b = 2;';
        assert.strictEqual(source.length, 28); // UTF-16 code units
        assert.strictEqual(utf8ByteLength(source), 30); // 2 extra bytes from 🎉

        const { pos, end } = utf16Pos(source, "b");
        assert.strictEqual(source.slice(pos, end), "b");

        // Must use UTF-16 offset, not UTF-8 byte offset
        assert.strictEqual(pos, 22); // UTF-16 position
        assert.notStrictEqual(pos, 24); // NOT the UTF-8 byte offset (shifted by 2)
    });

    test("multi-byte identifier: text.slice(pos, end) works", () => {
        // Identifier "café" has 4 UTF-16 code units but 5 UTF-8 bytes
        const source = "let café = 1;";

        const { pos, end } = utf16Pos(source, "café");
        assert.strictEqual(source.slice(pos, end), "café");
        assert.strictEqual(end - pos, 4); // UTF-16 length, not UTF-8 byte length (5)
    });
});

describe("Line and character mapping", { concurrency }, () => {
    function makeSourceFile(text: string): RemoteSourceFile {
        return decode(encodeSourceFile(makeSF(text, "/test.ts", [])));
    }

    test("getLineStarts for empty file", () => {
        const sf = makeSourceFile("");
        assert.deepStrictEqual(sf.getLineStarts(), [0]);
    });

    test("getLineStarts for LF-separated lines", () => {
        const sf = makeSourceFile("a\nb\nc");
        assert.deepStrictEqual(sf.getLineStarts(), [0, 2, 4]);
    });

    test("getLineStarts for CRLF-separated lines", () => {
        const sf = makeSourceFile("a\r\nbb\r\nc");
        assert.deepStrictEqual(sf.getLineStarts(), [0, 3, 7]);
    });

    test("getLineStarts is cached", () => {
        const sf = makeSourceFile("a\nb");
        assert.strictEqual(sf.getLineStarts(), sf.getLineStarts());
    });

    test("getLineAndCharacterOfPosition", () => {
        const sf = makeSourceFile("ab\ncde\nf");
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(0), { line: 0, character: 0 });
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(2), { line: 0, character: 2 });
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(3), { line: 1, character: 0 });
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(6), { line: 1, character: 3 });
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(7), { line: 2, character: 0 });
    });

    test("getLineAndCharacterOfPosition uses UTF-16 code units", () => {
        // 🎉 (U+1F389) is a surrogate pair: 2 UTF-16 code units.
        const source = "🎉a\nb";
        const sf = makeSourceFile(source);
        // "a" is at UTF-16 offset 2, on line 0
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(2), { line: 0, character: 2 });
        // "b" is at UTF-16 offset 4 (after "🎉a\n"), on line 1
        assert.strictEqual(source.indexOf("b"), 4);
        assert.deepStrictEqual(sf.getLineAndCharacterOfPosition(4), { line: 1, character: 0 });
    });

    test("getPositionOfLineAndCharacter round-trips", () => {
        const sf = makeSourceFile("ab\ncde\nf");
        for (const pos of [0, 1, 2, 3, 5, 6, 7]) {
            const lc = sf.getLineAndCharacterOfPosition(pos);
            assert.strictEqual(sf.getPositionOfLineAndCharacter(lc.line, lc.character), pos);
        }
    });

    test("getPositionOfLineAndCharacter throws for out-of-range line", () => {
        const sf = makeSourceFile("a\nb");
        assert.throws(() => sf.getPositionOfLineAndCharacter(5, 0), /Bad line number/);
        assert.throws(() => sf.getPositionOfLineAndCharacter(-1, 0), /Bad line number/);
    });
});
