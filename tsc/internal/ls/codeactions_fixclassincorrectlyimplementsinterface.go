package ls

import (
	"context"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/astnav"
	"github.com/microsoft/TypeScript/tsc/internal/checker"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/diagnostics"
	"github.com/microsoft/TypeScript/tsc/internal/locale"
	"github.com/microsoft/TypeScript/tsc/internal/ls/autoimport"
	"github.com/microsoft/TypeScript/tsc/internal/ls/change"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/scanner"
)

const fixClassIncorrectlyImplementsInterfaceFixID = "fixClassIncorrectlyImplementsInterface"

var fixClassIncorrectlyImplementsInterfaceErrorCodes = []int32{
	diagnostics.Class_0_incorrectly_implements_interface_1.Code(),
	diagnostics.Class_0_incorrectly_implements_class_1_Did_you_mean_to_extend_1_and_inherit_its_members_as_a_subclass.Code(),
}

var FixClassIncorrectlyImplementsInterfaceProvider = &CodeFixProvider{
	ErrorCodes:        fixClassIncorrectlyImplementsInterfaceErrorCodes,
	GetCodeActions:    getCodeActionsToFixClassIncorrectlyImplementsInterface,
	FixIds:            []string{fixClassIncorrectlyImplementsInterfaceFixID},
	GetAllCodeActions: getAllCodeActionsToFixClassIncorrectlyImplementsInterface,
}

func getCodeActionsToFixClassIncorrectlyImplementsInterface(context context.Context, fixContext *CodeFixContext) ([]*CodeAction, error) {
	classDeclaration := getClass(fixContext.SourceFile, fixContext.Span)
	if classDeclaration == nil {
		return nil, nil
	}

	implementsTypes := ast.GetImplementsHeritageClauseElements(classDeclaration)
	locale := locale.FromContext(context)

	typeChecker, done := fixContext.Program.GetTypeCheckerForFile(context, fixContext.SourceFile)
	defer done()

	var actions []*CodeAction
	for _, implementedTypeNode := range implementsTypes {
		changeTracker := change.NewTracker(context, fixContext.Program.Options(), fixContext.LS.FormatOptions(), fixContext.LS.converters)
		importAdder, err := createImportAdder(context, fixContext, typeChecker)
		if err != nil {
			return nil, err
		}

		addChanges(context, fixContext, changeTracker, importAdder, typeChecker, classDeclaration, []*checker.Type{typeChecker.GetTypeAtLocation(implementedTypeNode)})
		changes := getChanges(changeTracker, importAdder, fixContext.SourceFile)
		if len(changes) == 0 {
			continue
		}

		actions = append(actions, &CodeAction{
			Description:       diagnostics.Implement_interface_0.Localize(locale, scanner.GetTextOfNode(implementedTypeNode)),
			Changes:           changes,
			FixID:             fixClassIncorrectlyImplementsInterfaceFixID,
			FixAllDescription: diagnostics.Implement_all_unimplemented_interfaces.Localize(locale),
		})
	}
	return actions, nil
}

func getAllCodeActionsToFixClassIncorrectlyImplementsInterface(context context.Context, fixContext *CodeFixContext) (*CombinedCodeActions, error) {
	allDiags := getAllDiagnostics(context, fixContext.Program, fixContext.SourceFile)

	typeChecker, done := fixContext.Program.GetTypeCheckerForFile(context, fixContext.SourceFile)
	defer done()

	changeTracker := change.NewTracker(context, fixContext.Program.Options(), fixContext.LS.FormatOptions(), fixContext.LS.converters)
	importAdder, err := createImportAdder(context, fixContext, typeChecker)
	if err != nil {
		return nil, err
	}

	seenClassDeclarations := collections.Set[*ast.Node]{}

	for _, diag := range allDiags {
		if isFixableDiagnostic(diag, fixClassIncorrectlyImplementsInterfaceErrorCodes) {
			classDeclaration := getClass(fixContext.SourceFile, core.NewTextRange(diag.Pos(), diag.End()))
			if classDeclaration == nil {
				continue
			}
			if seenClassDeclarations.AddIfAbsent(classDeclaration) {
				implementsTypes := ast.GetImplementsHeritageClauseElements(classDeclaration)
				implementedTypes := make([]*checker.Type, 0, len(implementsTypes))
				for _, implementedTypeNode := range implementsTypes {
					implementedTypes = append(implementedTypes, typeChecker.GetTypeAtLocation(implementedTypeNode))
				}
				addChanges(context, fixContext, changeTracker, importAdder, typeChecker, classDeclaration, implementedTypes)
			}
		}
	}

	changes := getChanges(changeTracker, importAdder, fixContext.SourceFile)
	if len(changes) == 0 {
		return nil, nil
	}

	return &CombinedCodeActions{
		Description: diagnostics.Implement_all_unimplemented_interfaces.Localize(locale.FromContext(context)),
		Changes:     changes,
	}, nil
}

func addChanges(context context.Context, fixContext *CodeFixContext, changeTracker *change.Tracker, importAdder autoimport.ImportAdder, typeChecker *checker.Checker, classDeclaration *ast.Node, implementedTypes []*checker.Type) {
	missingMemberFixer := newMissingMemberFixer(changeTracker, fixContext.Program, typeChecker, fixContext.LS.UserPreferences(), importAdder, locale.FromContext(context))
	constructor := getConstructor(classDeclaration)
	classType := typeChecker.GetTypeAtLocation(classDeclaration)

	if typeChecker.GetNumberIndexType(classType) == nil {
		for _, implementedType := range implementedTypes {
			member := missingMemberFixer.createIndexSignatureDeclarationFromType(classDeclaration, implementedType, typeChecker.GetNumberType())
			if member != nil {
				insertInterfaceMemberNode(changeTracker, fixContext.SourceFile, classDeclaration, constructor, member)
				break
			}
		}
	}

	if typeChecker.GetStringIndexType(classType) == nil {
		for _, implementedType := range implementedTypes {
			member := missingMemberFixer.createIndexSignatureDeclarationFromType(classDeclaration, implementedType, typeChecker.GetStringType())
			if member != nil {
				insertInterfaceMemberNode(changeTracker, fixContext.SourceFile, classDeclaration, constructor, member)
				break
			}
		}
	}

	missingMembers, additionalMethods := getMissingMembers(typeChecker, classDeclaration, implementedTypes)
	for _, member := range missingMembers {
		memberNodes := missingMemberFixer.createMemberFromSymbol(member, classDeclaration, fixContext.SourceFile, nil /*body*/, preserveOptionalFlagsAll, false /*abstract*/, additionalMethods[member]...)
		for _, memberNode := range memberNodes {
			insertInterfaceMemberNode(changeTracker, fixContext.SourceFile, classDeclaration, constructor, memberNode)
		}
	}
}

func getChanges(changeTracker *change.Tracker, importAdder autoimport.ImportAdder, sourceFile *ast.SourceFile) []*lsproto.TextEdit {
	changes, unmappable := changeTracker.GetChanges()
	if len(unmappable) != 0 {
		return nil
	}
	fileChanges := changes[sourceFile.OriginalFileName()]
	if importAdder != nil && importAdder.HasFixes() {
		fileChanges = append(fileChanges, importAdder.Edits()...)
	}
	return fileChanges
}

func insertInterfaceMemberNode(changeTracker *change.Tracker, sourceFile *ast.SourceFile, classDeclaration *ast.Node, constructor *ast.Node, member *ast.Node) {
	if constructor == nil {
		changeTracker.InsertMemberAtStart(sourceFile, classDeclaration, member)
	} else {
		changeTracker.InsertNodeAfter(sourceFile, constructor, member)
	}
}

func getClass(sourceFile *ast.SourceFile, span core.TextRange) *ast.Node {
	token := astnav.GetTokenAtPosition(sourceFile, span.Pos())
	if token == nil {
		return nil
	}
	return ast.GetContainingClass(token)
}

func getConstructor(classDeclaration *ast.Node) *ast.Node {
	if classDeclaration == nil || classDeclaration.MemberList() == nil {
		return nil
	}
	for _, member := range classDeclaration.MemberList().Nodes {
		if member != nil && ast.IsConstructorDeclaration(member) {
			return member
		}
	}
	return nil
}

func getMissingMembers(typeChecker *checker.Checker, classDeclaration *ast.Node, implementedTypes []*checker.Type) ([]*ast.Symbol, map[*ast.Symbol][]*ast.Symbol) {
	inheritedMembers := getInheritedMembers(typeChecker, classDeclaration)
	seenMembers := make(map[string]*ast.Symbol)

	var classMembers ast.SymbolTable
	if classDeclaration.Symbol() != nil {
		classMembers = classDeclaration.Symbol().Members()
	}

	var missingMembers []*ast.Symbol
	var additionalMethods map[*ast.Symbol][]*ast.Symbol
	for _, implementedType := range implementedTypes {
		for _, symbol := range typeChecker.GetPropertiesOfType(implementedType) {
			if symbol == nil {
				continue
			}
			if classMembers != nil && classMembers.Get(symbol.Name()) != nil {
				continue
			}
			if inheritedMembers.Get(symbol.Name()) != nil {
				continue
			}
			if previous := seenMembers[symbol.Name()]; previous != nil {
				if previous != symbol &&
					previous.Flags()&ast.SymbolFlagsMethod != 0 &&
					symbol.Flags()&ast.SymbolFlagsMethod != 0 &&
					checker.GetDeclarationModifierFlagsFromSymbol(symbol)&ast.ModifierFlagsPrivate == 0 {
					if additionalMethods == nil {
						additionalMethods = make(map[*ast.Symbol][]*ast.Symbol)
					}
					additionalMethods[previous] = core.AppendIfUnique(additionalMethods[previous], symbol)
				}
				continue
			}
			flags := checker.GetDeclarationModifierFlagsFromSymbol(symbol)
			if flags&ast.ModifierFlagsPrivate == 0 {
				seenMembers[symbol.Name()] = symbol
				missingMembers = append(missingMembers, symbol)
			}
		}
	}
	return missingMembers, additionalMethods
}

func getInheritedMembers(typeChecker *checker.Checker, classDeclaration *ast.Node) ast.SymbolTable {
	typeNode := ast.GetClassExtendsHeritageElement(classDeclaration)
	if typeNode == nil {
		return ast.NewSymbolTable()
	}

	baseType := typeChecker.GetTypeAtLocation(typeNode.AsNode())
	if baseType == nil {
		return ast.NewSymbolTable()
	}

	inheritedMembers := ast.NewSymbolTable()
	for _, symbol := range typeChecker.GetPropertiesOfType(baseType) {
		if symbol == nil {
			continue
		}
		flags := checker.GetDeclarationModifierFlagsFromSymbol(symbol)
		if flags&ast.ModifierFlagsPrivate == 0 {
			inheritedMembers.Set(symbol.Name(), symbol)
		}
	}
	return inheritedMembers
}

func createImportAdder(context context.Context, fixContext *CodeFixContext, typeChecker *checker.Checker) (autoimport.ImportAdder, error) {
	view, err := fixContext.LS.getPreparedAutoImportView(fixContext.SourceFile, typeChecker)
	if err != nil {
		return nil, err
	}
	if view == nil {
		return nil, nil
	}
	return autoimport.NewImportAdder(context, fixContext.Program, typeChecker, fixContext.SourceFile, view, fixContext.LS.FormatOptions(), fixContext.LS.converters, fixContext.LS.UserPreferences()), nil
}
