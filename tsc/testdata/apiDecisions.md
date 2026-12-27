# API decisions

This table records explicit migration mappings and triage decisions for the old TypeScript API.
`apiDiff.txt` reports methods without a same-name counterpart or a decision here, plus types not yet compared.
A decision accounts for an API; it does not imply that the API is implemented or signature-compatible.

Decisions: **mapped** names a counterpart (use its current signature); **omitted** is an accepted absence;
**low priority** may be added on demand but is not planned. All are triaged and excluded from the missing-method list.
APIs that still need investigation have no decision row and remain untriaged.
Generation fails if a non-mapped decision has a detected same-name counterpart, or an old API or mapped target
no longer exists. The error lists all conflicts; delete the conflicting decision rows to reconcile them.

Use one row per old API and qualified references in the API columns. A mapped row requires a new API.
Keep each row on one line; escape literal pipes as `\|` and literal backslashes as `\\`.
Notes are preserved as Markdown. Duplicate old APIs and invalid decisions are errors.

| Old API | Decision | New API | Notes |
| --- | --- | --- | --- |
| `BuilderProgram.getAllDependencies` | omitted |  | BuilderProgram deferred for redesign |
| `BuilderProgram.getOptionsDiagnostics` | omitted |  | BuilderProgram deferred for redesign |
| `BuilderProgram.getProgram` | omitted |  | BuilderProgram deferred for redesign |
| `BuilderProgram.getSourceFiles` | omitted |  | BuilderProgram deferred for redesign |
| `NodeFactory.createAdd` | low priority |  |  |
| `NodeFactory.createAssertClause` | omitted |  | AssertClause is removed in TypeScript 7 |
| `NodeFactory.createAssertEntry` | omitted |  | AssertEntry is removed in TypeScript 7 |
| `NodeFactory.createAssignment` | low priority |  |  |
| `NodeFactory.createBitwiseAnd` | low priority |  |  |
| `NodeFactory.createBitwiseNot` | low priority |  |  |
| `NodeFactory.createBitwiseOr` | low priority |  |  |
| `NodeFactory.createBitwiseXor` | low priority |  |  |
| `NodeFactory.createBundle` | omitted |  | outFile is removed in TypeScript 7 |
| `NodeFactory.createCallChain` | low priority |  |  |
| `NodeFactory.createCallSignature` | mapped | `ts.createCallSignatureDeclaration` |  |
| `NodeFactory.createComma` | low priority |  |  |
| `NodeFactory.createCommaListExpression` | omitted |  | CommaListExpression is removed in TypeScript 7 |
| `NodeFactory.createConstructSignature` | mapped | `ts.createConstructSignatureDeclaration` |  |
| `NodeFactory.createDivide` | low priority |  |  |
| `NodeFactory.createElementAccessChain` | low priority |  |  |
| `NodeFactory.createEquality` | low priority |  |  |
| `NodeFactory.createExponent` | low priority |  |  |
| `NodeFactory.createExportDefault` | low priority |  |  |
| `NodeFactory.createExternalModuleExport` | low priority |  |  |
| `NodeFactory.createFalse` | low priority |  |  |
| `NodeFactory.createGreaterThan` | low priority |  |  |
| `NodeFactory.createGreaterThanEquals` | low priority |  |  |
| `NodeFactory.createImmediatelyInvokedArrowFunction` | low priority |  |  |
| `NodeFactory.createImmediatelyInvokedFunctionExpression` | low priority |  |  |
| `NodeFactory.createImportTypeAssertionContainer` | omitted |  | ImportTypeAssertionContainer is removed in TypeScript 7 |
| `NodeFactory.createIndexSignature` | mapped | `ts.createIndexSignatureDeclaration` |  |
| `NodeFactory.createInequality` | low priority |  |  |
| `NodeFactory.createJSDocAuthorTag` | omitted |  | @author no longer has a bespoke kind; it is a JSDocUnknownTag with tagName author. Use ts.createJSDocUnknownTag for the generic representation. Removed intentionally in microsoft/typescript-go#34: https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.createJSDocClassTag` | omitted |  | @class/@constructor no longer have a bespoke kind; they are JSDocUnknownTag nodes, not class-declaration factories. Use ts.createJSDocUnknownTag for the generic representation. Removed intentionally in microsoft/typescript-go#34: https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.createJSDocComment` | mapped | `ts.createJSDoc` | Renamed to createJSDoc. Comment is now a readonly JSDocComment[] (required); use [] for no comment and [ts.createJSDocText(text)] for a plain string. See packages/typescript/src/ast/factory.generated.ts and ast.generated.ts. |
| `NodeFactory.createJSDocEnumTag` | omitted |  | @enum no longer has a bespoke kind or enum semantics; it is a JSDocUnknownTag, with any type text left in the comment. Use ts.createJSDocUnknownTag for the generic representation. Removed intentionally in microsoft/typescript-go#34: https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.createJSDocFunctionType` | omitted |  | JSDocFunctionType and Closure-style function(...) type syntax are not supported; this is not a rename to FunctionTypeNode. TypeScript-style function types use the ordinary function-type factories. Intentional removal: https://github.com/microsoft/typescript-go/pull/408 |
| `NodeFactory.createJSDocMemberName` | mapped | `ts.createQualifiedName` | The separate JSDocMemberName kind was removed. Class#member link names are represented by QualifiedName, just like dotted names; parseJSDocLinkName constructs QualifiedName for both. The AST no longer distinguishes the # separator. See tsc/internal/parser/jsdoc.go:742-760. |
| `NodeFactory.createJSDocNamepathType` | omitted |  | JSDocNamepathType and its Closure namepath syntax were intentionally dropped, not renamed. No dedicated AST kind remains. See usage analysis in https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.createJSDocUnknownType` | omitted |  | The standalone JSDoc ? type and JSDocUnknownType kind were intentionally dropped; this is not the TypeScript unknown keyword or a rename to createKeywordTypeNode. See usage analysis in https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.createJsxJsxClosingFragment` | mapped | `ts.createJsxClosingFragment` |  |
| `NodeFactory.createLeftShift` | low priority |  |  |
| `NodeFactory.createLessThan` | low priority |  |  |
| `NodeFactory.createLessThanEquals` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createLogicalAnd` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createLogicalNot` | low priority |  | Convenience wrapper selecting an operator for createPrefixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createLogicalOr` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createMethodSignature` | mapped | `ts.createMethodSignatureDeclaration` | Renamed to createMethodSignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.createModifier` | low priority |  | Convenience alias for createToken(kind); modifier keywords are token kinds. Potentially add on demand; not planned. |
| `NodeFactory.createModifiersFromModifierFlags` | low priority |  | Composite convenience wrapper converting ModifierFlags into an ordered array of modifier keyword tokens using createToken. Potentially add on demand; not planned. |
| `NodeFactory.createModulo` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createMultiply` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createNonNullChain` | low priority |  | Convenience wrapper for createNonNullExpression with NodeFlags.OptionalChain. Potentially add on demand; not planned. |
| `NodeFactory.createNull` | low priority |  | Convenience wrapper for createKeywordExpression with the corresponding keyword kind, following the createFalse classification. Potentially add on demand; not planned. |
| `NodeFactory.createParenthesizedType` | mapped | `ts.createParenthesizedTypeNode` | Renamed to createParenthesizedTypeNode. Export and corresponding type-node shape verified in packages/typescript/src/ast/factory.generated.ts. |
| `NodeFactory.createPostfixDecrement` | low priority |  | Convenience wrapper selecting an operator for createPostfixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createPostfixIncrement` | low priority |  | Convenience wrapper selecting an operator for createPostfixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createPrefixDecrement` | low priority |  | Convenience wrapper selecting an operator for createPrefixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createPrefixIncrement` | low priority |  | Convenience wrapper selecting an operator for createPrefixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createPrefixMinus` | low priority |  | Convenience wrapper selecting an operator for createPrefixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createPrefixPlus` | low priority |  | Convenience wrapper selecting an operator for createPrefixUnaryExpression. Potentially add on demand; not planned. |
| `NodeFactory.createPropertyAccessChain` | low priority |  | Convenience wrapper for createPropertyAccessExpression with questionDotToken and NodeFlags.OptionalChain; follows the other optional-chain create wrappers. Potentially add on demand; not planned. |
| `NodeFactory.createPropertySignature` | mapped | `ts.createPropertySignatureDeclaration` | Renamed to createPropertySignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.createRightShift` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createStrictEquality` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createStrictInequality` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createStringLiteralFromNode` | omitted |  | The factory is stateless; generated-name and source/emit metadata behavior is not supported. |
| `NodeFactory.createSubtract` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createSuper` | low priority |  | Convenience wrapper for createKeywordExpression with the corresponding keyword kind, following the createFalse classification. Potentially add on demand; not planned. |
| `NodeFactory.createTemplateLiteralType` | mapped | `ts.createTemplateLiteralTypeNode` | Renamed to createTemplateLiteralTypeNode. Export and corresponding type-node shape verified in packages/typescript/src/ast/factory.generated.ts. |
| `NodeFactory.createThis` | low priority |  | Convenience wrapper for createKeywordExpression with the corresponding keyword kind, following the createFalse classification. Potentially add on demand; not planned. |
| `NodeFactory.createTrue` | low priority |  | Convenience wrapper for createKeywordExpression with the corresponding keyword kind, following the createFalse classification. Potentially add on demand; not planned. |
| `NodeFactory.createUniquePrivateName` | omitted |  | The factory is stateless; generated-name and source/emit metadata behavior is not supported. |
| `NodeFactory.createUnsignedRightShift` | low priority |  | Convenience wrapper selecting an operator for createBinaryExpression (with an operator token); the underlying binary-expression factory exists. Potentially add on demand; not planned. |
| `NodeFactory.createVoidZero` | low priority |  | Composite convenience wrapper for createVoidExpression(createNumericLiteral("0", TokenFlags.None)). Potentially add on demand; not planned. |
| `NodeFactory.getGeneratedPrivateNameForNode` | omitted |  | The factory is stateless; generated-name and source/emit metadata behavior is not supported. |
| `NodeFactory.replaceDecoratorsAndModifiers` | low priority |  | Convenience dispatcher over node-specific update factories, replacing one field while retaining the other fields. Potentially add on demand; not planned. |
| `NodeFactory.replaceModifiers` | low priority |  | Convenience dispatcher over node-specific update factories, replacing one field while retaining the other fields. Potentially add on demand; not planned. |
| `NodeFactory.replacePropertyName` | low priority |  | Convenience dispatcher over node-specific update factories, replacing one field while retaining the other fields. Potentially add on demand; not planned. |
| `NodeFactory.restoreOuterExpressions` | low priority |  | Composite convenience wrapper rebuilding outer parenthesized/assertion/non-null/etc. expressions around a replacement inner expression using node-specific update factories. Potentially add on demand; not planned. |
| `NodeFactory.updateAssertClause` | omitted |  | AssertClause is removed in TypeScript 7; same classification as the corresponding create method. |
| `NodeFactory.updateAssertEntry` | omitted |  | AssertEntry is removed in TypeScript 7; same classification as the corresponding create method. |
| `NodeFactory.updateBundle` | omitted |  | outFile is removed in TypeScript 7; same classification as the corresponding create method. |
| `NodeFactory.updateCallChain` | low priority |  | Optional-chain convenience updater; updateCallExpression exists and preserves node.flags, including OptionalChain. Potentially add on demand; not planned. |
| `NodeFactory.updateCallSignature` | mapped | `ts.updateCallSignatureDeclaration` | Renamed to updateCallSignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.updateCommaListExpression` | omitted |  | CommaListExpression is removed in TypeScript 7; same classification as the corresponding create method. |
| `NodeFactory.updateConstructSignature` | mapped | `ts.updateConstructSignatureDeclaration` | Renamed to updateConstructSignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.updateElementAccessChain` | low priority |  | Optional-chain convenience updater; updateElementAccessExpression exists and preserves node.flags, including OptionalChain. Potentially add on demand; not planned. |
| `NodeFactory.updateImportTypeAssertionContainer` | omitted |  | ImportTypeAssertionContainer is removed in TypeScript 7; same classification as the corresponding create method. |
| `NodeFactory.updateIndexSignature` | mapped | `ts.updateIndexSignatureDeclaration` | Renamed to updateIndexSignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.updateJSDocAuthorTag` | omitted |  | @author no longer has a bespoke kind; it is a JSDocUnknownTag with tagName author. Use ts.updateJSDocUnknownTag for the generic representation. Removed intentionally in microsoft/typescript-go#34: https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.updateJSDocClassTag` | omitted |  | @class/@constructor no longer have a bespoke kind; they are JSDocUnknownTag nodes, not class-declaration factories. Use ts.updateJSDocUnknownTag for the generic representation. Removed intentionally in microsoft/typescript-go#34: https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.updateJSDocComment` | mapped | `ts.updateJSDoc` | Renamed to updateJSDoc. Comment is now a readonly JSDocComment[] (required); use [] for no comment and [ts.createJSDocText(text)] for a plain string. See packages/typescript/src/ast/factory.generated.ts and ast.generated.ts. |
| `NodeFactory.updateJSDocEnumTag` | omitted |  | @enum no longer has a bespoke kind or enum semantics; it is a JSDocUnknownTag, with any type text left in the comment. Use ts.updateJSDocUnknownTag for the generic representation. Removed intentionally in microsoft/typescript-go#34: https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.updateJSDocFunctionType` | omitted |  | JSDocFunctionType and Closure-style function(...) type syntax are not supported; this is not a rename to FunctionTypeNode. TypeScript-style function types use the ordinary function-type factories. Intentional removal: https://github.com/microsoft/typescript-go/pull/408 |
| `NodeFactory.updateJSDocMemberName` | mapped | `ts.updateQualifiedName` | The separate JSDocMemberName kind was removed. Class#member link names are represented by QualifiedName, just like dotted names; parseJSDocLinkName constructs QualifiedName for both. The AST no longer distinguishes the # separator. See tsc/internal/parser/jsdoc.go:742-760. |
| `NodeFactory.updateJSDocNamepathType` | omitted |  | JSDocNamepathType and its Closure namepath syntax were intentionally dropped, not renamed. No dedicated AST kind remains. See usage analysis in https://github.com/microsoft/typescript-go/pull/34 |
| `NodeFactory.updateJSDocText` | low priority |  | JSDocText still exists and ts.createJSDocText(text) is available, but no text updater is generated. A convenience wrapper could return the existing node when text is unchanged, otherwise createJSDocText(text). Potentially add on demand; not planned. |
| `NodeFactory.updateJsxText` | low priority |  | Convenience updater for an existing JsxText kind; createJsxText(text, containsOnlyTriviaWhiteSpaces) exists. Could return the old node when unchanged, otherwise create a replacement. Potentially add on demand; not planned. |
| `NodeFactory.updateMethodSignature` | mapped | `ts.updateMethodSignatureDeclaration` | Renamed to updateMethodSignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.updateNonNullChain` | low priority |  | Optional-chain convenience updater; updateNonNullExpression exists and preserves node.flags, including OptionalChain. Potentially add on demand; not planned. |
| `NodeFactory.updateParenthesizedType` | mapped | `ts.updateParenthesizedTypeNode` | Renamed to updateParenthesizedTypeNode. Export and corresponding type-node shape verified in packages/typescript/src/ast/factory.generated.ts. |
| `NodeFactory.updatePropertyAccessChain` | low priority |  | Optional-chain convenience updater; updatePropertyAccessExpression exists and preserves node.flags, including OptionalChain. Potentially add on demand; not planned. |
| `NodeFactory.updatePropertySignature` | mapped | `ts.updatePropertySignatureDeclaration` | Renamed to updatePropertySignatureDeclaration. Export verified in packages/typescript/src/ast/factory.generated.ts; use the current signature (including postfix-token/type parameters as applicable). |
| `NodeFactory.updateTemplateLiteralType` | mapped | `ts.updateTemplateLiteralTypeNode` | Renamed to updateTemplateLiteralTypeNode. Export and corresponding type-node shape verified in packages/typescript/src/ast/factory.generated.ts. |
| `Printer.printBundle` | omitted |  | outFile is not supported in TypeScript 7 |
| `Printer.printList` | low priority |  |  |
| `Program.getIdentifierCount` | mapped | `Program.getStatistics` | Use (await program.getStatistics()).identifierCount; consolidated by microsoft/TypeScript#64988. |
| `Program.getInstantiationCount` | mapped | `Program.getStatistics` | Use (await program.getStatistics()).instantiationCount; consolidated by microsoft/TypeScript#64988. |
| `Program.getNodeCount` | mapped | `Program.getStatistics` | Use (await program.getStatistics()).nodeCount; consolidated by microsoft/TypeScript#64988. |
| `Program.getOptionsDiagnostics` | omitted |  | removed |
| `Program.getProjectReferences` | mapped | `Program.getProjectReferences` | Implemented under the same name by microsoft/TypeScript#64988; available synchronously on Program. No implementation work remains. |
| `Program.getRelationCacheSizes` | mapped | `Program.getStatistics` | Use (await program.getStatistics()).relationCacheSizes; consolidated by microsoft/TypeScript#64988. |
| `Program.getRootFileNames` | mapped | `Program.getRootFileNames` | Implemented under the same name by microsoft/TypeScript#64988; available synchronously on Program. No implementation work remains. |
| `Program.getSymbolCount` | mapped | `Program.getStatistics` | Use (await program.getStatistics()).symbolCount; consolidated by microsoft/TypeScript#64988. |
| `Program.getTypeChecker` | omitted |  | removed |
| `Program.getTypeCount` | mapped | `Program.getStatistics` | Use (await program.getStatistics()).typeCount; consolidated by microsoft/TypeScript#64988. |
| `Project.addMissingFileRoot` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.addRoot` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.close` | mapped | `Snapshot.update` | Use `closeProjects` as part of snapshot update |
| `Project.containsFile` | omitted |  | same as `Program` method |
| `Project.containsScriptInfo` | omitted |  | ScriptInfo does not exist |
| `Project.directoryExists` | omitted |  | Project no longer proxies methods from its host |
| `Project.disableLanguageService` | omitted |  | LanguageService is no longer a stateful object owned by a Project |
| `Project.emitFile` | omitted |  | Project no longer proxies methods from objects it owns |
| `Project.enableLanguageService` | omitted |  | LanguageService is no longer a stateful object owned by Project |
| `Project.error` | omitted |  | Utility method intended for internal use |
| `Project.fileExists` | omitted |  | Project no longer proxies methods from its host |
| `Project.filesToString` | omitted |  | Utility method intended for internal use |
| `Project.getAllProjectErrors` | omitted |  | Use Program APIs |
| `Project.getCancellationToken` | omitted |  | Cancellation will be investigated as a client-level feature |
| `Project.getCompilationSettings` | omitted |  | Project no longer proxies methods from objects it owns; use the Program API instead |
| `Project.getCompileOnSaveAffectedFileList` | omitted |  | Compile on save is no longer a built-in feature |
| `Project.getCompilerOptions` | omitted |  | Project no longer proxies methods from objects it owns; use the Program API instead |
| `Project.getCurrentDirectory` | omitted |  | Project no longer proxies methods from its host |
| `Project.getDefaultLibFileName` | omitted |  | Project no longer proxies methods from its host |
| `Project.getDirectories` | omitted |  | Project no longer proxies methods from its host |
| `Project.getExcludedFiles` | omitted |  | Utility method intended for internal use |
| `Project.getExternalFiles` | omitted |  | External files is no longer a concept |
| `Project.getFileNames` | omitted |  | same as `Program` method |
| `Project.getGlobalProjectErrors` | omitted |  | Use Program APIs |
| `Project.getLanguageService` | omitted |  | LanguageService is no longer a stateful object owned by a Project; access Project.languageService instead |
| `Project.getNewLine` | omitted |  | Project no longer proxies methods from its host |
| `Project.getProjectName` | mapped | `Project.id` |  |
| `Project.getProjectReferences` | omitted |  | Project no longer proxies methods from objects it owns; use the Program API instead |
| `Project.getProjectVersion` | omitted |  | Projects are immutable use `snapshot.id` and snapshot update results to track changes |
| `Project.getRootFiles` | omitted |  | same as `Program` method |
| `Project.getRootScriptInfos` | omitted |  | ScriptInfo does not exist |
| `Project.getScriptFileNames` | omitted |  | Project no longer proxies methods from objects it owns; use the Program API instead |
| `Project.getScriptInfo` | omitted |  | ScriptInfo does not exist |
| `Project.getScriptInfoForNormalizedPath` | omitted |  | ScriptInfo does not exist |
| `Project.getScriptInfos` | omitted |  | ScriptInfo does not exist |
| `Project.getScriptKind` | omitted |  | Project no longer proxies methods from its host |
| `Project.getScriptSnapshot` | omitted |  | Project no longer proxies methods from its host |
| `Project.getScriptVersion` | omitted |  | Project no longer proxies methods from its host |
| `Project.getSourceFile` | omitted |  | same as `Program` method |
| `Project.getTypeAcquisition` | low priority |  |  |
| `Project.hasConfigFile` | omitted |  | same as `Program` method |
| `Project.hasRoots` | omitted |  | same as `Program` method |
| `Project.installPackage` | omitted |  | Project is immutable; ATA controlling is intended internal |
| `Project.isClosed` | omitted |  | Project is immutable |
| `Project.isJsOnlyProject` | low priority |  |  |
| `Project.isKnownTypesPackageName` | omitted |  | Internal utility method |
| `Project.isNonTsProject` | omitted |  | Internal utility method |
| `Project.isRoot` | omitted |  | same as `Program` method |
| `Project.log` | omitted |  | Project no longer proxies methods from its host |
| `Project.readDirectory` | omitted |  | Project no longer proxies methods from its host |
| `Project.readFile` | omitted |  | Project no longer proxies methods from its host |
| `Project.refreshDiagnostics` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.registerFileUpdate` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.removeFile` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.resolveModule` | omitted |  | Project no longer proxies methods from its owned objects |
| `Project.setCompilerOptions` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.setProjectErrors` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.setTypeAcquisition` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.updateGraph` | omitted |  | Project is immutable; use file change and snapshot update APIs |
| `Project.useCaseSensitiveFileNames` | omitted |  | Project no longer proxies methods from its host |
| `Project.writeFile` | omitted |  | Project no longer proxies methods from its host |
| `Scanner.getStartPos` | omitted |  | Removal of deprecated alias; use `Scanner.getTokenFullStart()` |
| `Scanner.getTextPos` | omitted |  | Removal of deprecated alias; use `Scanner.getTokenEnd()` |
| `Scanner.getTokenPos` | omitted |  | Removal of deprecated alias; use `Scanner.getTokenStart()` |
| `Scanner.setJSDocParsingMode` | omitted |  | JSDoc parsing is no longer configurable to improve AST reuse between programs with different requirements |
| `Scanner.setOnError` | omitted |  | Scanner no longer reports errors; use `isUnterminated()` and flags to inspect state |
| `Scanner.setScriptKind` | omitted |  | Scanner behavior is no longer dependent on ScriptKind |
| `Scanner.setScriptTarget` | omitted |  | Scanner behavior is no longer dependent on ScriptTarget |
| `Scanner.setTextPos` | omitted |  | Removal of deprecated alias; use `Scanner.resetTokenState(pos)` |
| `Signature.getDeclaration` | mapped | `Signature.declaration` |  |
| `Signature.getDocumentationComment` | mapped | `Symbol.getDocumentationComment` | Go through the signature’s declaration’s symbol |
| `Signature.getJsDocTags` | omitted |  | Go through the signature’s declaration’s symbol Related API: `Symbol.getJsDocTags`. |
| `SolutionBuilder.getNextInvalidatedProject` | omitted |  | SolutionBuilder deferred for redesign |
| `SourceFile.getLineEndOfPosition` | low priority |  |  |
| `SourceFile.update` | omitted |  | Incremental parsing is not implemented in TypeScript 7 |
| `Symbol.getDeclarations` | mapped | `Symbol.declarations` |  |
| `Symbol.getEscapedName` | mapped | `Symbol.escapedName` |  |
| `Symbol.getFlags` | mapped | `Symbol.flags` |  |
| `Symbol.getName` | mapped | `Symbol.name` |  |
| `Type.getConstraint` | mapped | `Checker.getBaseConstraintOfType` | Resolves chained constraints to their base constraint and also accepts non-type-parameter types. TypeParameter.getConstraint instead returns the direct constraint. |
| `Type.getDefault` | mapped | `TypeParameter.getDefault` | Available as an async method on TypeParameter, not as a public Type property. Narrow with type.isTypeParameter() before calling; the old method returned undefined for non-type-parameters. See packages/typescript/src/api/async/types.ts. |
| `Type.getFlags` | mapped | `Type.flags` |  |
| `Type.isClass` | omitted |  | Intentionally omitted: class and non-class interface types share InterfaceType, so the legacy predicate unsoundly excludes non-class interfaces in the false branch. See https://github.com/microsoft/TypeScript/pull/65584. Intentionally omitted: class and non-class interface types share InterfaceType, so the legacy isClass(): this is InterfaceType predicate unsoundly excludes non-class interfaces in the false branch. Accepted departure from Strada; see https://github.com/microsoft/TypeScript/pull/65584. |
| `Type.isIntersection` | mapped | `Type.isIntersectionType` |  |
| `Type.isLiteral` | mapped | `Type.isLiteralType` |  |
| `Type.isNumberLiteral` | mapped | `Type.isNumberLiteralType` |  |
| `Type.isStringLiteral` | mapped | `Type.isStringLiteralType` | Semantic type predicate; ts.isStringLiteral instead tests an AST node. |
| `Type.isUnion` | mapped | `Type.isUnionType` |  |
| `Type.isUnionOrIntersection` | low priority |  |  |
| `TypeChecker.getAugmentedPropertiesOfType` | omitted |  | use `Type.getApparentProperties()` instead |
| `TypeChecker.getRootSymbols` | mapped | `Checker.getRootSymbols` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65589. |
| `TypeChecker.getSymbolOfExpando` | omitted |  | Intentionally omitted; accepted API difference per user triage correction. |
| `TypeChecker.getSymbolsOfParameterPropertyDeclaration` | mapped | `Checker.getSymbolsOfParameterPropertyDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65589. |
| `TypeChecker.getTypeArgumentsForResolvedSignature` | mapped | `Checker.getTypeArgumentsForResolvedSignature` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65589. |
| `TypeChecker.getTypeOfAssignmentPattern` | mapped | `Checker.getTypeOfAssignmentPattern` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65589. |
| `TypeChecker.indexInfoToIndexSignatureDeclaration` | mapped | `Checker.indexInfoToIndexSignatureDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.isOptionalParameter` | mapped | `Checker.isOptionalParameter` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65589. |
| `TypeChecker.isValidPropertyAccess` | mapped | `Checker.isValidPropertyAccess` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65589. |
| `TypeChecker.runWithCancellationToken` | omitted |  | Cancellation will be investigated at the client level, no longer tied to Checker |
| `TypeChecker.signatureToString` | mapped | `Checker.signatureToString` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.symbolToEntityName` | mapped | `Checker.symbolToEntityName` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.symbolToExpression` | mapped | `Checker.symbolToExpression` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.symbolToParameterDeclaration` | mapped | `Checker.symbolToParameterDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.symbolToString` | mapped | `Checker.symbolToString` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.symbolToTypeParameterDeclarations` | mapped | `Checker.symbolToTypeParameterDeclarations` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.tryGetMemberInModuleExports` | mapped | `Checker.getMemberInModuleExports` | rename |
| `TypeChecker.typeParameterToDeclaration` | mapped | `Checker.typeParameterToDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `TypeChecker.typePredicateToString` | mapped | `Checker.typePredicateToString` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65585. |
| `ts.addEmitHelper` | omitted |  | Attaches runtime support code for transformed output. Custom emit transforms and helper-bearing client printing are not supported; revisit with those capabilities. |
| `ts.addEmitHelpers` | omitted |  | Propagates runtime support code requested during transformation. Custom emit transforms and helper-bearing client printing are not supported; revisit with those capabilities. |
| `ts.addSyntheticLeadingComment` | mapped | `EmitContext.addSyntheticLeadingComment` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. Both hasTrailingNewLine and the additional hasLeadingNewLine argument are required. |
| `ts.addSyntheticTrailingComment` | mapped | `EmitContext.addSyntheticTrailingComment` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. Both hasTrailingNewLine and the additional hasLeadingNewLine argument are required. |
| `ts.bundlerModuleNameResolver` | omitted |  | Use `api.createModuleResolver` |
| `ts.canHaveDecorators` | mapped | `ts.canHaveDecorators` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.canHaveModifiers` | mapped | `ts.canHaveModifiers` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.classicNameResolver` | omitted |  | Classic module resolution is removed from TypeScript 7 |
| `ts.collapseTextChangeRangesAcrossMultipleVersions` | omitted |  | Internal helper |
| `ts.convertCompilerOptionsFromJson` | low priority |  |  |
| `ts.convertToObject` | low priority |  |  |
| `ts.convertTypeAcquisitionFromJson` | low priority |  |  |
| `ts.createAbstractBuilder` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createBuilderStatusReporter` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createClassifier` | omitted |  | No equivalent in TypeScript 7 |
| `ts.createCompilerHost` | omitted |  | No longer needed to create a program or customize its behavior |
| `ts.createDocumentRegistry` | omitted |  | SourceFiles are automatically cached |
| `ts.createEmitAndSemanticDiagnosticsBuilderProgram` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createIncrementalCompilerHost` | omitted |  | IncrementalProgram is deferred for redesign |
| `ts.createIncrementalProgram` | omitted |  | IncrementalProgram is deferred for redesign |
| `ts.createLanguageService` | omitted |  | Access a LanguageService from a Project |
| `ts.createLanguageServiceSourceFile` | omitted |  | No equivalent concept in TypeScript 7 |
| `ts.createModuleResolutionCache` | omitted |  | Module resolution is cached only in the scope of a single program build in TypeScript 7 |
| `ts.createPrinter` | mapped | `API.printer` |  |
| `ts.createSemanticDiagnosticsBuilderProgram` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createSolutionBuilder` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createSolutionBuilderHost` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createSolutionBuilderWithWatch` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createSolutionBuilderWithWatchHost` | omitted |  | SolutionBuilder is deferred for redesign |
| `ts.createSourceMapSource` | omitted |  | Constructs a plain JavaScript object for custom source-map ranges. Custom emit transforms and source-map-producing client printing are not supported; revisit with those capabilities. |
| `ts.createTextChangeRange` | omitted |  | Internal helper, trivial plain JavaScript object |
| `ts.createTextSpan` | omitted |  | Internal helper, trivial plain JavaScript object |
| `ts.createTextSpanFromBounds` | omitted |  | Internal helper, trivial plain JavaScript object |
| `ts.createTypeReferenceDirectiveResolutionCache` | omitted |  | Module resolution is only cached within a single Program build in TypeScript 7 |
| `ts.createWatchCompilerHost` | omitted |  | Watch APIs are deferred for redesign |
| `ts.createWatchProgram` | omitted |  | Watch APIs are deferred for redesign |
| `ts.decodedTextSpanIntersectsWith` | omitted |  | Internal helper |
| `ts.displayPartsToString` | omitted |  | Display parts are not used in TypeScript 7 |
| `ts.disposeEmitNodes` | omitted |  | Emit metadata belongs to an explicit context rather than client parse-tree nodes. Use a fresh context for independent printing; source-file-wide cleanup of node-attached emit metadata is unnecessary. |
| `ts.findAncestor` | mapped | `ts.findAncestor` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.findConfigFile` | low priority |  |  |
| `ts.flattenDiagnosticMessageText` | mapped | `ts.flattenDiagnosticMessage` | Exported existing message flattener; use its current signature. See https://github.com/microsoft/TypeScript/pull/65587. |
| `ts.forEachChild` | omitted |  | Node.forEachChild is sufficient |
| `ts.formatDiagnostic` | omitted |  | formatDiagnostics is sufficient |
| `ts.getAutomaticTypeDirectiveNames` | low priority |  |  |
| `ts.getCombinedNodeFlags` | mapped | `ts.getCombinedNodeFlags` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.getCommentRange` | low priority |  | Source-text comment ranges are distinct from synthetic comments. Potential EmitContext extension; not planned absent demand. |
| `ts.getConfigFileParsingDiagnostics` | mapped | `Program.getConfigFileParsingDiagnostics` |  |
| `ts.getConstantValue` | omitted |  | Reads the legacy emitter's const-enum substitution cache, not semantic constant evaluation. Native emit rewrites accesses to literal nodes before printing; use Checker.getConstantValue for semantic queries. |
| `ts.getDefaultFormatCodeSettings` | mapped | `API.getDefaultFormatCodeSettings` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.getEffectiveTypeRoots` | mapped | `API.getEffectiveTypeRoots` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65591. |
| `ts.getEmitHelpers` | omitted |  | Inspects support code attached by transformation/downleveling. Custom emit transforms and helper-bearing client printing are not supported; revisit with those capabilities. |
| `ts.getImpliedNodeFormatForFile` | low priority |  | Can be accessed via `program.getSourceFileMetadata`; no programless variant exists yet |
| `ts.getJSDocAugmentsTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocAugmentsTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocClassTag` | omitted |  | The bespoke JSDocClassTag kind and @class/@constructor semantics were intentionally removed. Such tags are available as JSDocUnknownTag through getJSDocTags, filtered by tagName.text. Same decision as the removed NodeFactory class-tag factories; https://github.com/microsoft/typescript-go/pull/34 |
| `ts.getJSDocDeprecatedTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocDeprecatedTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocEnumTag` | omitted |  | The bespoke JSDocEnumTag kind and @enum semantics were intentionally removed. Such tags are available as JSDocUnknownTag through getJSDocTags, filtered by tagName.text, without a structured enum typeExpression. Same decision as the removed NodeFactory enum-tag factories; https://github.com/microsoft/typescript-go/pull/34 |
| `ts.getJSDocImplementsTags` | low priority |  | Convenience wrapper for ts.getAllJSDocTags(node, ts.isJSDocImplementsTag). The generic filter is already public; this is not a renamed function with an identical signature. Potentially add on demand; not planned. |
| `ts.getJSDocOverrideTagNoCache` | low priority |  | Convenience wrapper returning the first JSDocOverrideTag. Current getJSDocTags does not use a tag-result cache, so there is no separate NoCache mode to expose. Use ts.getJSDocTags(node).find(ts.isJSDocOverrideTag). Potentially add on demand; not planned. |
| `ts.getJSDocParameterTags` | mapped | `ts.getJSDocParameterTags` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65588. |
| `ts.getJSDocPrivateTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocPrivateTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocProtectedTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocProtectedTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocPublicTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocPublicTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocReadonlyTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocReadonlyTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocReturnTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocReturnTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocReturnType` | low priority |  | Composite convenience helper extracting a type from @returns, or a call signature/function type inside @type. Generic tag lookup and supported type-node kinds exist; the old JSDocFunctionType fallback was intentionally removed with that syntax. Not a simple rename or tag removal. Potentially add on demand; not planned. |
| `ts.getJSDocSatisfiesTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocSatisfiesTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocTemplateTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocTemplateTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocThisTag` | low priority |  | Convenience wrapper returning the first matching supported tag: ts.getJSDocTags(node).find(ts.isJSDocThisTag). The bespoke tag kind and predicate still exist. Potentially add on demand; not planned. |
| `ts.getJSDocType` | low priority |  | Composite convenience helper extracting the type from a JSDoc @type tag, with a related @param tag fallback for parameter nodes. Generic tag lookup and parameter-tag association exist; preserve the legacy precedence and unwrap JSDocTypeExpression when adapting. Potentially add on demand; not planned. |
| `ts.getJSDocTypeParameterTags` | mapped | `ts.getJSDocTypeParameterTags` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65588. |
| `ts.getJSDocTypeTag` | low priority |  | Convenience wrapper selecting the first valid JSDocTypeTag from ts.getJSDocTags(node); the old helper additionally checked that the type expression contains a type. Supported kind and predicate remain. Potentially add on demand; not planned. |
| `ts.getLineAndCharacterOfPosition` | omitted |  | SourceFile.getLineAndCharacterOfPosition is sufficient |
| `ts.getModeForFileReference` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.getModeForResolutionAtIndex` | low priority |  | Can be accessed via `program.getModeForResolutionAtIndex`; no programless variant exists yet |
| `ts.getModeForUsageLocation` | low priority |  | Can be accessed via `program.getModeForUsageLocation`; no programless variant exists yet |
| `ts.getModifiers` | mapped | `Node.getModifiers` | Synchronous node method returning stored syntactic modifiers, excluding decorators. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.getNameOfJSDocTypedef` | omitted |  | Function not used in TypeScript 7 |
| `ts.getOutputFileNames` | low priority |  |  |
| `ts.getParsedCommandLineOfConfigFile` | omitted |  | Internal helper |
| `ts.getPositionOfLineAndCharacter` | omitted |  | SourceFile.getPositionOfLineAndCharacter is sufficient |
| `ts.getPreEmitDiagnostics` | low priority |  |  |
| `ts.getSourceMapRange` | omitted |  | Custom emit transforms and source-map-producing client printing are not supported. Revisit with mapped printing; editor-only range metadata can be held in an application-owned side table. |
| `ts.getSupportedCodeFixes` | omitted |  | Only public for TS Server plugins; no longer needed |
| `ts.getSyntheticLeadingComments` | mapped | `EmitContext.getSyntheticLeadingComments` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. |
| `ts.getSyntheticTrailingComments` | mapped | `EmitContext.getSyntheticTrailingComments` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. |
| `ts.getTokenSourceMapRange` | omitted |  | Token-specific mapping overrides depend on unsupported custom source-map emission. No product workload was verified in the inspected public sample; revisit on concrete demand. |
| `ts.getTsBuildInfoEmitOutputFilePath` | mapped | `API.getTsBuildInfoEmitOutputFilePath` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65591. |
| `ts.getTypeParameterOwner` | omitted |  | Function not used in TypeScript 7, trivially implementable in user code |
| `ts.hasJSDocParameterTags` | omitted |  | Function not used in TypeScript 7, trivially reimplementable in user code |
| `ts.hasOnlyExpressionInitializer` | low priority |  |  |
| `ts.hasRestParameter` | mapped | `ts.hasRestParameter` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.idText` | mapped | `Identifier.text` | Already available as .text on Identifier and PrivateIdentifier; no standalone helper needed. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.identifierToKeywordKind` | mapped | `ts.identifierToKeywordKind` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.isAccessor` | mapped | `ts.isAccessorDeclaration` |  |
| `ts.isAssertClause` | omitted |  | AssertClause is removed in TypeScript 7 |
| `ts.isAssertEntry` | omitted |  | AssertEntry is removed in TypeScript 7 |
| `ts.isAutoAccessorPropertyDeclaration` | mapped | `ts.isAutoAccessorPropertyDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isBuildCommand` | omitted |  | Build APIs are deferred for redesign |
| `ts.isBundle` | omitted |  | outFile is removed in TypeScript 7 |
| `ts.isCallChain` | mapped | `ts.isCallChain` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isClassElement` | mapped | `ts.isClassElement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isClassLike` | mapped | `ts.isClassLikeDeclaration` | Existing generated predicate under the native AST type name. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isClassOrTypeElement` | mapped | `ts.isClassOrTypeElement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isCommaListExpression` | omitted |  | CommaListExpression is removed in TypeScript 7 |
| `ts.isConstTypeReference` | mapped | `ts.isConstTypeReference` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isDeclarationStatement` | mapped | `ts.isDeclarationStatement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isElementAccessChain` | mapped | `ts.isElementAccessChain` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isEmptyBindingElement` | mapped | `ts.isEmptyBindingElement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isEmptyBindingPattern` | mapped | `ts.isEmptyBindingPattern` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isExternalModuleNameRelative` | mapped | `ts.isExternalModuleNameRelative` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isFunctionLike` | mapped | `ts.isFunctionLike` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isFunctionOrConstructorTypeNode` | mapped | `ts.isFunctionOrConstructorTypeNode` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isGetAccessor` | mapped | `ts.isGetAccessorDeclaration` |  |
| `ts.isImportOrExportSpecifier` | mapped | `ts.isImportOrExportSpecifier` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isImportTypeAssertionContainer` | omitted |  | ImportTypeAssertionContainer is removed in TypeScript 7 |
| `ts.isInternalDeclaration` | low priority |  |  |
| `ts.isIterationStatement` | mapped | `ts.isIterationStatement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isJSDocAuthorTag` | omitted |  | The bespoke JSDoc author tag kind was intentionally removed. Such tags are represented by JSDocUnknownTag and can be identified by tagName.text; no dedicated kind predicate remains. Same decision as the removed tag factories/getters. https://github.com/microsoft/typescript-go/pull/34 |
| `ts.isJSDocClassTag` | omitted |  | The bespoke JSDoc class/constructor tag kind was intentionally removed. Such tags are represented by JSDocUnknownTag and can be identified by tagName.text; no dedicated kind predicate remains. Same decision as the removed tag factories/getters. https://github.com/microsoft/typescript-go/pull/34 |
| `ts.isJSDocCommentContainingNode` | low priority |  | Composite convenience predicate over JSDoc, JSDocText, link variants, tags, JSDocTypeLiteral, and JSDocSignature; the old JSDocNamepathType branch is removed. Not a rename to isJSDocComment, which only recognizes text/link comment parts and has narrower semantics. Potentially add on demand; not planned. |
| `ts.isJSDocEnumTag` | omitted |  | The bespoke JSDoc enum tag kind was intentionally removed. Such tags are represented by JSDocUnknownTag and can be identified by tagName.text; no dedicated kind predicate remains. Same decision as the removed tag factories/getters. https://github.com/microsoft/typescript-go/pull/34 |
| `ts.isJSDocFunctionType` | omitted |  | JSDocFunctionType and Closure-style function(...) type syntax are not supported. isFunctionTypeNode identifies TypeScript-style function types, not an equivalent of the removed syntax. https://github.com/microsoft/typescript-go/pull/408 |
| `ts.isJSDocLinkLike` | mapped | `ts.isJSDocLinkLike` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65588. |
| `ts.isJSDocMemberName` | omitted |  | The distinct JSDocMemberName kind was removed; JSDoc Class#member and dotted names are both QualifiedName nodes. Unlike the factory replacement, isQualifiedName is not an equivalent predicate: it also matches dotted names and the AST no longer retains the distinction. See tsc/internal/parser/jsdoc.go:742-760. |
| `ts.isJSDocNamepathType` | omitted |  | JSDocNamepathType and its Closure namepath syntax were intentionally dropped; there is no corresponding node kind to test. https://github.com/microsoft/typescript-go/pull/34 |
| `ts.isJSDocPropertyLikeTag` | low priority |  | Composite convenience predicate: isJSDocPropertyTag(node) \|\| isJSDocParameterTag(node). Both constituent kinds and public predicates remain. Potentially add on demand; not planned. |
| `ts.isJSDocUnknownType` | omitted |  | The standalone JSDoc ? type and JSDocUnknownType kind were intentionally dropped. The TypeScript unknown keyword is a different type, not a predicate rename. https://github.com/microsoft/typescript-go/pull/34 |
| `ts.isJsxCallLike` | mapped | `ts.isJsxCallLike` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isMethodSignature` | mapped | `ts.isMethodSignatureDeclaration` |  |
| `ts.isNonNullChain` | mapped | `ts.isNonNullChain` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isNullishCoalesce` | mapped | `ts.isNullishCoalesce` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isObjectLiteralElement` | mapped | `ts.isObjectLiteralElement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isOptionalChain` | mapped | `ts.isOptionalChain` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isParameter` | mapped | `ts.isParameterDeclaration` |  |
| `ts.isParameterPropertyDeclaration` | mapped | `ts.isParameterPropertyDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isPartOfTypeNode` | mapped | `ts.isPartOfTypeNode` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isPartOfTypeOnlyImportOrExportDeclaration` | mapped | `ts.isPartOfTypeOnlyImportOrExportDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isPropertyAccessChain` | mapped | `ts.isPropertyAccessChain` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isPropertyAccessOrQualifiedName` | mapped | `ts.isPropertyAccessOrQualifiedName` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isPropertySignature` | mapped | `ts.isPropertySignatureDeclaration` |  |
| `ts.isRestParameter` | mapped | `ts.isRestParameter` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isSetAccessor` | mapped | `ts.isSetAccessorDeclaration` |  |
| `ts.isStringLiteralLike` | mapped | `ts.isStringLiteralLikeNode` | Existing generated predicate under the native AST type name. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isStringLiteralOrJsxExpression` | mapped | `ts.isStringLiteralOrJsxExpression` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isStringTextContainingNode` | mapped | `ts.isStringTextContainingNode` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isTypeAssertionExpression` | mapped | `ts.isTypeAssertion` |  |
| `ts.isTypeElement` | mapped | `ts.isTypeElement` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isTypeOnlyExportDeclaration` | mapped | `ts.isTypeOnlyExportDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isTypeOnlyImportDeclaration` | mapped | `ts.isTypeOnlyImportDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.isTypeOnlyImportOrExportDeclaration` | mapped | `ts.isTypeOnlyImportOrExportDeclaration` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65590. |
| `ts.moveEmitHelpers` | omitted |  | Transfers support code between emission containers. Custom emit transforms and helper-bearing client printing are not supported; revisit with those capabilities. |
| `ts.moveSyntheticComments` | low priority |  | Convenience wrapper over the proposed EmitContext comment getters/setters. Transfer both lists, overwrite the destination, and clear the source; not planned absent demand. |
| `ts.nodeModuleNameResolver` | omitted |  | Node module resolution is removed in TypeScript 7; use `api.createModuleResolver` with supported options |
| `ts.parseBuildCommand` | omitted |  | Build APIs are deferred for redesign |
| `ts.parseCommandLine` | mapped | `API.parseCommandLine` |  |
| `ts.parseIsolatedEntityName` | low priority |  |  |
| `ts.parseJsonConfigFileContent` | mapped | `API.parseJsonConfigFileContent` |  |
| `ts.parseJsonSourceFileConfigFileContent` | mapped | `API.parseConfigFile` |  |
| `ts.parseJsonText` | low priority |  |  |
| `ts.preProcessFile` | omitted |  | File preprocessing is not used in TypeScript 7 |
| `ts.readBuilderProgram` | omitted |  | Build APIs are deferred for redesign |
| `ts.readConfigFile` | mapped | `API.readConfigFile` |  |
| `ts.readJsonConfigFile` | low priority |  |  |
| `ts.removeEmitHelper` | omitted |  | Removes support code from an emission container. Custom emit transforms and helper-bearing client printing are not supported; revisit with those capabilities. |
| `ts.resolveModuleName` | mapped | `ModuleResolver.resolveModuleName` | Through `api.createModuleResolver` |
| `ts.resolveModuleNameFromCache` | omitted |  | Module resolution results are not cached beyond a single program build in TypeScript 7 |
| `ts.resolveProjectReferencePath` | omitted |  | Internal helper; trivially reimplementable in user code |
| `ts.resolveTripleslashReference` | low priority |  |  |
| `ts.resolveTypeReferenceDirective` | mapped | `ModuleResolver.resolveTypeReferenceDirective` | Use api.createModuleResolver; resolver-owned options and snapshot filesystem. containingFile is required and resolutionMode is optional. See https://github.com/microsoft/TypeScript/pull/65591. |
| `ts.setCommentRange` | low priority |  | Could expose native source-text comment-range support through EmitContext and the print protocol. Needs source text and position handling; not planned absent demand. |
| `ts.setConstantValue` | omitted |  | Writes the legacy emitter's const-enum substitution cache. Native emit rewrites accesses to literal nodes before printing, so this cache setter has no equivalent purpose. |
| `ts.setEmitFlags` | mapped | `EmitContext.setEmitFlags` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. |
| `ts.setSourceMapRange` | omitted |  | Associates generated syntax with original source locations in emitted maps. Custom emit transforms and source-map-producing client printing are not supported; revisit with those capabilities. |
| `ts.setSyntheticLeadingComments` | mapped | `EmitContext.setSyntheticLeadingComments` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. SynthesizedComment now requires both hasLeadingNewLine and hasTrailingNewLine. |
| `ts.setSyntheticTrailingComments` | mapped | `EmitContext.setSyntheticTrailingComments` | Available via merged microsoft/TypeScript#65447: use api.printer.createEmitContext() and pass the same context to printNode/printFile as { emitContext }; metadata belongs to the context, not the AST. SynthesizedComment now requires both hasLeadingNewLine and hasTrailingNewLine. |
| `ts.setTextRange` | omitted |  | Internal helper; Nodes should be considered immutable by user code |
| `ts.setTokenSourceMapRange` | omitted |  | Token-specific mapping overrides depend on unsupported custom source-map emission. No product workload was verified in the inspected public sample; revisit on concrete demand. |
| `ts.sortAndDeduplicateDiagnostics` | mapped | `ts.sortAndDeduplicateDiagnostics` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65587. |
| `ts.symbolName` | mapped | `ts.symbolName` | Available in the merged API; use the current signature. See https://github.com/microsoft/TypeScript/pull/65586. |
| `ts.textChangeRangeIsUnchanged` | omitted |  | Internal helper |
| `ts.textChangeRangeNewSpan` | omitted |  | Internal helper |
| `ts.textSpanContainsPosition` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanContainsTextSpan` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanEnd` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanIntersection` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanIntersectsWith` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanIntersectsWithPosition` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanIntersectsWithTextSpan` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanIsEmpty` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanOverlap` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.textSpanOverlapsWith` | omitted |  | Internal helper, trivially reimplementable in user code |
| `ts.toEditorSettings` | omitted |  | Internal helper, no longer needed |
| `ts.transform` | omitted |  | Transform APIs are deferred |
| `ts.transpile` | omitted |  | `api.transpileModule` is sufficient |
| `ts.updateLanguageServiceSourceFile` | omitted |  | Incremental parsing is not used in TypeScript 7 |
| `ts.validateLocaleAndSetLanguage` | omitted |  | The locale cannot be set from the API in TypeScript 7 |
| `ts.visitCommaListElements` | omitted |  | CommaListExpression is removed in TypeScript 7 |
| `ts.visitFunctionBody` | omitted |  | Only needed for internal transforms |
| `ts.visitIterationBody` | omitted |  | Only needed for internal transforms |
| `ts.visitLexicalEnvironment` | omitted |  | Only needed for internal transforms |
| `ts.visitParameterList` | omitted |  | Only needed for internal transforms |
| `ts.walkUpBindingElementsAndPatterns` | low priority |  |  |
