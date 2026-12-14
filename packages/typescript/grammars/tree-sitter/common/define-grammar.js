/**
 * @file Shared TypeScript and TSX Tree-sitter grammar definition.
 * Lexical tokens, keywords, and binary operator precedence are imported from ./tokens_generated.js.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
    STATEMENT: 0,
    COMMA: 1,
    ASSIGN: 2,
    CONDITIONAL: 3,
    COALESCE: 4,
    LOGICAL_OR: 4,
    LOGICAL_AND: 5,
    BITWISE_OR: 6,
    BITWISE_XOR: 7,
    BITWISE_AND: 8,
    EQUALITY: 9,
    RELATIONAL: 10,
    SHIFT: 11,
    ADDITIVE: 12,
    MULTIPLICATIVE: 13,
    EXPONENTIATION: 14,
    UNARY: 15,
    UPDATE: 16,
    INSTANTIATION: 17,
    CALL: 18,
    NEW: 19,
    MEMBER: 20,
    PRIMARY: 21,
    FUNCTION_TYPE: 22,
    CONDITIONAL_TYPE: 23,
    UNION: 24,
    INTERSECTION: 25,
    TYPE_UNARY: 26,
    TYPE_POSTFIX: 27,
};

const TOKENS = require("./tokens_generated.js");

const commaSep1 = rule => seq(rule, repeat(seq(",", rule)));
const commaSep = rule => optional(commaSep1(rule));
const commaSepTrail = rule => optional(seq(commaSep1(rule), optional(",")));

/**
 * @param {"typescript" | "tsx"} dialect
 */
module.exports = function defineGrammar(dialect) {
    const isTSX = dialect === "tsx";

    return grammar({
        name: dialect,

        externals: $ => [
            $._automatic_semicolon,
            $._function_signature_automatic_semicolon,
            $._template_chars,
            $._ternary_qmark,
            $._jsx_text,
            $._conditional_extends,
            $._no_line_break_lt,
            $._let_lookahead,
            $._enter_sync_fn,
            $._enter_async_fn,
            $._exit_fn,
            $._await_keyword,
        ],

        extras: $ => [
            $.comment,
            /[\s\p{Zs}\uFEFF\u2028\u2029\u2060]/,
        ],

        inline: $ => [
            $._semicolon,
            $._call_signature,
            $._formal_parameter,
            $._expressions,
            $._lhs_expression,
            $._property_name,
            $._value_identifier,
        ],

        conflicts: $ => [
            [$._primary_expression, $._type_identifier],
            [$._primary_expression, $.array_binding_pattern],
            [$.object_literal_expression, $.object_binding_pattern],
            [$._object_pattern_element, $._object_element],
            [$._object_pattern_element, $._object_element, $._primary_expression],
            [$._object_pattern_element, $._property_identifier],
            [$._object_element, $._property_identifier],
            [$._object_pattern_element, $._object_element, $._property_identifier],
            [$.object_literal_expression, $.type_literal],
            [$.object_binding_pattern, $.type_literal],
            [$.block, $.object_literal_expression],
            [$.array_literal_expression, $.array_binding_pattern],
            [$.method_signature, $.property_signature],
            [$._lexical_statement, $._reserved_identifier],
            [$._using_statement, $._reserved_identifier],
            [$.type_predicate, $._primary_type],
            [$.type_alias_declaration, $._reserved_identifier],
            [$.module_declaration, $._reserved_identifier],
            [$.if_statement, $._property_identifier],
            [$.switch_statement, $._property_identifier],
            [$.for_statement, $.for_in_statement, $._property_identifier],
            [$._reserved_identifier, $._property_identifier],
            [$.while_statement, $._property_identifier],
            [$.do_statement, $._property_identifier],
            [$.with_statement, $._property_identifier],
            [$.return_statement, $._property_identifier],
            [$.throw_statement, $._property_identifier],
            [$._object_method, $._reserved_identifier],
            [$._primary_expression, $._property_identifier],
            [$._primitive_identifier, $._property_identifier],
            [$.labeled_statement, $._property_identifier],
            [$._primary_expression, $._object_method],
            [$._member_modifier, $._reserved_identifier],
            [$._accessibility_modifier, $._reserved_identifier],
            [$._required_parameter, $._primary_expression],
            [$._required_parameter, $._primary_type],
            [$._required_parameter, $._type_identifier],
            [$._required_parameter, $._primary_expression, $._primary_type],
            [$._required_parameter, $._primary_expression, $._type_identifier],
            [$._asserts_type_predicate, $._reserved_identifier],
            [$.type_parameter, $._reserved_identifier],
            [$.for_in_statement, $._using_statement, $._reserved_identifier],
            [$._rest_parameter, $._rest_pattern],
            [$.import_specifier, $._reserved_identifier],
            [$.export_specifier, $._reserved_identifier],
            [$._member_modifier, $._property_identifier],
            [$._member_modifier, $.construct_signature, $._property_identifier],
            [$._accessibility_modifier, $._property_identifier],
            [$._member_modifier, $.mapped_type, $._property_identifier],
            [$.method_signature, $._property_identifier],
            [$.construct_signature, $._property_identifier],
            [$._primary_type, $._property_identifier],
            [$.literal_type, $._property_identifier],
            [$._predefined_type, $._property_identifier],
            [$._type_identifier, $._property_identifier],
            [$._type_predicate_annotation, $._type],
            [$._primary_expression, $._primary_type],
            [$._primary_expression, $.literal_type],
            [$._primary_expression, $._predefined_type],
            [$._predefined_type, $._primitive_identifier],
            [$._primary_expression, $.qualified_name],
            [$.array_literal_expression, $.computed_property_name],
            [$._pair_pattern, $._primary_expression],
            [$.for_in_statement, $._reserved_identifier],
            [$.object_literal_expression, $.object_binding_pattern, $.type_literal],
            [$.array_binding_pattern, $.tuple_type],
            [$.array_binding_pattern, $._type_identifier],
            [$._object_method, $._property_identifier],
            [$._object_method, $.method_signature, $._property_identifier],
            [$._object_method, $.property_signature, $.method_signature],
            [$.array_literal_expression, $.tuple_type],
            [$.array_binding_pattern, $._primary_expression, $._type_identifier],
            [$.template_literal_type, $.template_expression],
            [$._required_parameter, $._assignment_pattern],
            [$._required_parameter, $._assignment_pattern, $._assignment_expression],
            [$._assignment_pattern, $._assignment_expression],
            [$._member_assignment_pattern, $._assignment_expression],
            [$._rest_pattern, $.spread_element],
            [$._rest_parameter, $._primary_expression],
            [$.import_declaration, $._reserved_identifier],
            [$._optional_parameter, $._type_identifier],
            [$._type, $.array_type, $.indexed_access_type],
            [$.infer_type],
            [$.infer_type, $._reserved_identifier],
            [$._readonly_type, $._reserved_identifier],
            [$._readonly_type, $._reserved_identifier, $._property_identifier],
            [$._member_modifier, $._readonly_type],
            [$._member_modifier, $._readonly_type, $._reserved_identifier],
            [$._index_type_query, $._reserved_identifier],
            [$._index_type_query, $._reserved_identifier, $._property_identifier],
            [$._primary_expression, $.type_query],
            [$.for_in_statement, $._primary_expression],
            [$.for_in_statement, $._expression],
            [$._for_in_assignment, $._expression],
            [$.method_declaration, $._property_identifier],
            [$.call_expression, $.expression_with_type_arguments],
            [$.call_expression, $.expression_with_type_arguments, $.new_expression],
            [$.expression_with_type_arguments, $.tagged_template_expression],
            [$.expression_with_type_arguments, $.new_expression],
            [$.expression_with_type_arguments, $.new_expression, $.tagged_template_expression],
            [$._expression, $.call_expression, $.expression_with_type_arguments, $.tagged_template_expression],
            [$.new_expression, $.call_expression, $.expression_with_type_arguments, $.tagged_template_expression],
            [$._lexical_statement, $.variable_declaration],
            [$._block_arrow_function, $.arrow_function, $._reserved_identifier],
            [$._block_arrow_function, $.arrow_function, $._reserved_identifier, $._property_identifier],
            [$._block_arrow_function, $.arrow_function, $._object_method, $._reserved_identifier],
            [$.arrow_function, $._reserved_identifier],
            [$.type_predicate, $._type_identifier],
            [$.array_binding_pattern, $.array_literal_expression, $.tuple_type],
            [$.type_predicate, $._asserts_type_predicate],
            [$._pair_pattern, $._type_identifier],
            [$._pair_pattern, $._primary_expression, $._type_identifier],
            ...(isTSX
                ? [
                    [$._jsx_identifier, $._type_identifier],
                    [$._jsx_identifier, $.type_parameter],
                ]
                : [
                    [$.type_parameter, $._primary_type],
                    [$._type_identifier, $.qualified_name],
                    [$._primary_type, $.qualified_name],
                ]),
        ],

        word: $ => $.identifier,

        rules: {
            source_file: $ => seq(optional($.hash_bang_line), repeat($._statement)),

            hash_bang_line: _ => /#!.*/,

            _semicolon: $ => choice($._automatic_semicolon, ";"),

            // ── Statements ─────────────────────────────────────────────────────
            _statement: $ => choice($.export_declaration, $.import_declaration, $._declaration, $.block, $.expression_statement, $.if_statement, $.switch_statement, $.for_statement, $.for_in_statement, $.while_statement, $.do_statement, $.try_statement, $.with_statement, $.break_statement, $.continue_statement, $.debugger_statement, $.return_statement, $.throw_statement, $.empty_statement, $.labeled_statement),

            block: $ => prec.dynamic(2, prec.right(PREC.PRIMARY, seq("{", repeat($._statement), "}", optional($._automatic_semicolon)))),

            _sync_statement_block: $ => prec.dynamic(2, prec.right(PREC.PRIMARY, seq("{", $._enter_sync_fn, repeat($._statement), "}", $._exit_fn))),

            _async_statement_block: $ => prec.dynamic(2, prec.right(PREC.PRIMARY, seq("{", $._enter_async_fn, repeat($._statement), "}", $._exit_fn))),

            expression_statement: $ => choice(seq($._expressions, $._semicolon), alias($._block_arrow_function, $.arrow_function), alias($._block_arrow_assignment, $.binary_expression)),

            _block_arrow_function: $ => choice(seq("async", choice(field("parameter", $._value_identifier), $._call_signature), "=>", field("body", alias($._async_statement_block, $.block))), seq(choice(field("parameter", $._value_identifier), $._call_signature), "=>", field("body", alias($._sync_statement_block, $.block)))),

            _block_arrow_assignment: $ => prec.dynamic(3, seq(field("left", $._lhs_expression), "=", alias($._block_arrow_function, $.arrow_function))),

            empty_statement: _ => ";",

            debugger_statement: $ => seq("debugger", $._semicolon),

            if_statement: $ => prec.right(seq("if", "(", $._expressions, ")", $._statement, optional(seq("else", $._statement)))),

            switch_statement: $ => seq("switch", "(", $._expressions, ")", $.case_block),

            case_block: $ => seq("{", repeat($._switch_clause), "}"),

            _switch_clause: $ => choice($.case_clause, $.default_clause),

            case_clause: $ => seq("case", $._expressions, ":", repeat($._statement)),

            default_clause: $ => seq("default", ":", repeat($._statement)),

            for_statement: $ => seq("for", $._for_header, field("body", $._statement)),

            _for_header: $ => seq("(", field("initializer", choice(alias($._lexical_statement, $.variable_statement), alias($._using_statement, $.variable_statement), alias($._var_statement, $.variable_statement), $.expression_statement, $.empty_statement)), field("condition", choice($.expression_statement, $.empty_statement)), field("increment", optional($._expressions)), ")"),

            for_in_statement: $ => seq("for", optional("await"), "(", field("left", choice(prec.dynamic(2, seq(choice("var", seq("let", $._let_lookahead), "const", "using", seq("await", "using")), $.variable_declaration)), $._lhs_expression, $._update_expression, $.call_expression, $.array_literal_expression, $.object_literal_expression, alias($._for_in_assignment, $.binary_expression), "this")), field("operator", choice("in", "of")), field("right", $._expressions), ")", field("body", $._statement)),

            _for_in_assignment: $ => seq(field("left", $._lhs_expression), "=", field("right", choice($._primary_expression, $._unary_expression, $._update_expression))),

            while_statement: $ => seq("while", "(", $._expressions, ")", $._statement),

            do_statement: $ => prec.right(seq("do", field("body", $._statement), "while", field("condition", $.parenthesized_expression), optional($._semicolon))),

            try_statement: $ => seq("try", $.block, optional($.catch_clause), optional(seq("finally", $.block))),

            catch_clause: $ => seq("catch", optional(seq("(", $._catch_parameter, ")")), $.block),

            _catch_parameter: $ => seq(choice($._value_identifier, $._pattern), optional($._type_annotation)),

            with_statement: $ => seq("with", "(", $._expressions, ")", $._statement),

            break_statement: $ => seq("break", optional($.identifier), $._semicolon),

            continue_statement: $ => seq("continue", optional($.identifier), $._semicolon),

            return_statement: $ => seq("return", optional($._expressions), $._semicolon),

            throw_statement: $ => seq("throw", optional($._expressions), $._semicolon),

            labeled_statement: $ => prec.dynamic(-1, seq(field("label", choice($.identifier, $._reserved_identifier)), ":", field("body", $._statement))),

            // ── Declarations ───────────────────────────────────────────────────
            _declaration: $ => choice($.function_declaration, alias($._function_signature, $.function_declaration), $.class_declaration, alias($._abstract_class_declaration, $.class_declaration), $.interface_declaration, $.type_alias_declaration, $.enum_declaration, $.module_declaration, $._ambient_declaration, alias($._lexical_statement, $.variable_statement), alias($._using_statement, $.variable_statement), alias($._var_statement, $.variable_statement)),

            _var_statement: $ => seq("var", choice(seq(commaSep1($.variable_declaration), $._semicolon), ";")),

            _lexical_statement: $ => choice(prec.dynamic(1, seq(choice(seq("let", $._let_lookahead), "const"), commaSep1($.variable_declaration), $._semicolon)), seq(choice("let", "const"), ";"), prec.dynamic(-1, seq(choice(seq("let", $._let_lookahead), "const"), alias(seq(field("name", choice($._value_identifier, $.object_binding_pattern, $.array_binding_pattern)), optional("!"), field("type", $._type_annotation)), $.variable_declaration)))),

            _using_statement: $ => prec.dynamic(1, seq(optional("await"), "using", commaSep1(alias($._using_declarator, $.variable_declaration)), $._semicolon)),

            _using_declarator: $ => seq(field("name", $._value_identifier), field("type", optional($._type_annotation)), "=", field("value", $._expression)),

            variable_declaration: $ => seq(field("name", choice($._value_identifier, $.object_binding_pattern, $.array_binding_pattern)), optional("!"), field("type", optional($._type_annotation)), optional(seq("=", field("value", $._expression)))),

            function_declaration: $ => prec.dynamic(2, prec.right(PREC.PRIMARY, choice(seq("async", "function", optional("*"), field("name", optional($._value_identifier)), $._call_signature, field("body", alias($._async_statement_block, $.block)), optional($._automatic_semicolon)), seq("function", optional("*"), field("name", optional($._value_identifier)), $._call_signature, field("body", alias($._sync_statement_block, $.block)), optional($._automatic_semicolon))))),

            _function_signature: $ => prec.right(seq(optional("async"), "function", optional("*"), field("name", $._value_identifier), $._call_signature, optional(choice(";", $._function_signature_automatic_semicolon)))),

            class_declaration: $ => prec.left(PREC.PRIMARY, seq(repeat($.decorator), "class", field("name", optional($._type_identifier)), field("type_parameters", optional($._type_parameters)), optional($._class_heritage), field("body", $._class_body), optional($._automatic_semicolon))),

            _abstract_class_declaration: $ => prec.left(PREC.PRIMARY, seq(repeat($.decorator), "abstract", "class", field("name", optional($._type_identifier)), field("type_parameters", optional($._type_parameters)), optional($._class_heritage), field("body", $._class_body), optional($._automatic_semicolon))),

            _class_heritage: $ => choice(seq(alias($._extends_clause, $.heritage_clause), optional(alias($._implements_clause, $.heritage_clause))), alias($._implements_clause, $.heritage_clause)),

            _extends_clause: $ => seq("extends", commaSep1(field("value", $._primary_expression))),

            _implements_clause: $ => seq("implements", commaSep1(choice($._type, field("value", $._primary_expression)))),

            _class_body: $ => seq("{", repeat(choice($.method_declaration, $.property_declaration, $.index_signature, $.class_static_block_declaration, ";")), "}"),

            class_static_block_declaration: $ => seq("static", $.block),

            _accessibility_modifier: _ => choice("public", "private", "protected"),

            _member_modifier: $ =>
                choice(
                    $._accessibility_modifier,
                    "abstract",
                    "accessor",
                    "declare",
                    "override",
                    "readonly",
                    "static",
                ),

            property_declaration: $ => prec.right(seq(repeat($.decorator), repeat($._member_modifier), field("name", $._property_name), optional(choice("?", "!")), field("type", optional($._type_annotation)), optional(seq("=", field("value", $._expression))), optional($._semicolon))),

            method_declaration: $ => prec.right(choice(seq(repeat($.decorator), repeat($._member_modifier), "async", optional("*"), field("name", $._property_name), optional("?"), $._call_signature, choice(field("body", alias($._async_statement_block, $.block)), optional(choice(";", $._function_signature_automatic_semicolon)))), seq(repeat($.decorator), repeat($._member_modifier), optional(choice("get", "set", "*")), optional("*"), field("name", $._property_name), optional("?"), $._call_signature, choice(field("body", alias($._sync_statement_block, $.block)), optional(choice(";", $._function_signature_automatic_semicolon)))))),

            interface_declaration: $ => seq("interface", field("name", $._type_identifier), field("type_parameters", optional($._type_parameters)), optional(alias($._extends_type_clause, $.heritage_clause)), field("body", $.type_literal)),

            _extends_type_clause: $ => seq("extends", commaSep1(choice($._type, prec.dynamic(1, field("value", $._primary_expression))))),

            type_alias_declaration: $ => seq("type", field("name", $._type_identifier), field("type_parameters", optional($._type_parameters)), "=", field("value", $._type), $._semicolon),

            enum_declaration: $ => seq(optional("const"), "enum", field("name", $._value_identifier), field("body", $._enum_body)),

            _enum_body: $ => seq("{", commaSepTrail(choice($._property_identifier, $.private_identifier, $.string_literal, $.numeric_literal, $.computed_property_name, $.enum_member)), "}"),

            enum_member: $ => seq(field("name", choice($._property_identifier, $.private_identifier, $.string_literal, $.numeric_literal, $.computed_property_name)), "=", field("value", $._expression)),

            module_declaration: $ => choice(seq(choice("module", "namespace"), field("name", choice($.string_literal, $._value_identifier, $._reserved_identifier, alias($._nested_identifier, $.qualified_name))), optional($.import_attributes), choice(field("body", $.block), ";", $._function_signature_automatic_semicolon)), seq("global", field("body", $.block))),

            _ambient_declaration: $ => seq("declare", choice($._declaration, seq("module", ".", $.identifier, ":", $._type, $._semicolon))),

            // ── Imports & Exports ──────────────────────────────────────────────
            import_declaration: $ => prec.right(seq("import", optional(choice("type", "defer", "source")), choice(seq($.import_clause, "from", field("source", $.string_literal), optional($.import_attributes)), seq(field("source", $.string_literal), optional($.import_attributes)), $.import_equals_declaration), optional($._semicolon))),

            import_equals_declaration: $ => seq($._value_identifier, "=", choice(prec(1, seq("require", "(", field("source", $.string_literal), ")")), $._value_identifier, alias($._nested_identifier, $.qualified_name))),

            import_clause: $ => choice($.namespace_import, $.named_imports, seq(choice($._value_identifier, $._reserved_identifier, $._primitive_identifier), optional(seq(",", choice($.namespace_import, $.named_imports))))),

            namespace_import: $ => seq("*", "as", $._value_identifier),

            named_imports: $ => seq("{", commaSepTrail($.import_specifier), "}"),

            import_specifier: $ => seq(optional("type"), field("name", choice($._value_identifier, $._reserved_identifier, $.string_literal)), optional(seq("as", field("alias", choice($._value_identifier, $._reserved_identifier))))),

            import_attributes: $ => seq(choice("with", "assert"), "{", commaSepTrail($.import_attribute), "}"),

            import_attribute: $ => seq(choice($._property_identifier, $.string_literal), ":", $._expression),

            export_declaration: $ => choice(seq("export", optional("type"), choice(seq("*", optional(seq("as", choice($._value_identifier, $._reserved_identifier, $.string_literal))), "from", field("source", $.string_literal), optional($.import_attributes)), seq($.named_exports, optional(seq("from", field("source", $.string_literal), optional($.import_attributes))))), $._semicolon), seq(repeat($.decorator), "export", "default", choice($._declaration, seq($._expression, $._semicolon))), seq("export", "=", $._expression, $._semicolon), seq("export", "as", "namespace", $._value_identifier, $._semicolon), seq("export", $.import_declaration), seq(repeat($.decorator), "export", $._declaration)),

            named_exports: $ => seq("{", commaSepTrail($.export_specifier), "}"),

            export_specifier: $ => seq(optional("type"), field("name", choice($._value_identifier, $._reserved_identifier, $.string_literal)), optional(seq("as", field("alias", choice($._value_identifier, $._reserved_identifier, $.string_literal))))),

            // ── Decorators ─────────────────────────────────────────────────────
            decorator: $ => seq("@", $._decorator_expression),

            _decorator_expression: $ => choice($.identifier, alias($._decorator_member_expression, $.property_access_expression), alias($._decorator_call_expression, $.call_expression), $.parenthesized_expression, alias($._decorator_non_null_expression, $.non_null_expression)),

            _decorator_non_null_expression: $ => seq(choice($.identifier, $._decorator_member_expression, $._decorator_call_expression, $.parenthesized_expression), "!"),

            _decorator_member_expression: $ => prec(PREC.MEMBER, seq(choice($.identifier, alias($._decorator_member_expression, $.property_access_expression), alias($._decorator_member_non_null, $.non_null_expression)), ".", $._property_identifier)),

            _decorator_member_non_null: $ => seq(choice($.identifier, alias($._decorator_member_expression, $.property_access_expression)), "!"),

            _decorator_call_expression: $ => prec(PREC.CALL, seq(choice($.identifier, alias($._decorator_member_expression, $.property_access_expression)), field("type_arguments", optional($._type_arguments)), $._arguments)),

            // ── Parameters & Patterns ──────────────────────────────────────────
            _call_signature: $ => seq(field("type_parameters", optional($._type_parameters)), field("parameters", $._formal_parameters), field("return_type", optional(choice($._type_annotation, $._type_predicate_annotation)))),

            _formal_parameters: $ => seq("(", commaSepTrail($._formal_parameter), ")"),

            _formal_parameter: $ => choice(alias($._required_parameter, $.parameter), alias($._optional_parameter, $.parameter), alias($._rest_parameter, $.parameter)),

            _rest_parameter: $ => seq("...", choice($._value_identifier, $._pattern), field("type", optional($._type_annotation))),

            _required_parameter: $ => seq(repeat($.decorator), repeat($._member_modifier), field("pattern", choice($._value_identifier, "this", $._pattern)), field("type", optional($._type_annotation)), optional(prec.right(PREC.ASSIGN, seq("=", field("value", $._expression))))),

            _optional_parameter: $ => seq(repeat($.decorator), repeat($._member_modifier), field("pattern", choice($._value_identifier, $._pattern)), "?", field("type", optional($._type_annotation)), optional(seq("=", field("value", $._expression)))),

            _pattern: $ => choice($.object_binding_pattern, $.array_binding_pattern, alias($._assignment_pattern, $.binding_element), alias($._rest_pattern, $.binding_element)),

            object_binding_pattern: $ => choice(prec(PREC.PRIMARY, seq("{", "}")), seq("{", $._object_pattern_element, repeat(prec(PREC.PRIMARY, seq(",", $._object_pattern_element))), optional(","), "}")),

            _object_pattern_element: $ => choice(alias($._pair_pattern, $.binding_element), alias($._rest_pattern, $.binding_element), seq("...", $._property_name, ":", choice($._value_identifier, $._pattern)), alias($._object_assignment_pattern, $.binding_element), $._value_identifier),

            _pair_pattern: $ => seq(field("key", $._property_name), ":", field("value", choice($._value_identifier, $.property_access_expression, $.element_access_expression, alias($._member_assignment_pattern, $.binding_element), $.parenthesized_expression, $._pattern))),

            _object_assignment_pattern: $ => seq(field("left", $._value_identifier), "=", field("right", $._expression)),

            _member_assignment_pattern: $ => prec.right(PREC.ASSIGN, seq(field("left", choice($.property_access_expression, $.element_access_expression)), "=", field("right", $._expression))),

            array_binding_pattern: $ => seq("[", repeat(seq(optional(choice($._value_identifier, $.property_access_expression, $.element_access_expression, alias($._member_assignment_pattern, $.binding_element), $.parenthesized_expression, $._pattern)), ",")), optional(choice($._value_identifier, $.property_access_expression, $.element_access_expression, alias($._member_assignment_pattern, $.binding_element), $.parenthesized_expression, $._pattern)), "]"),

            _assignment_pattern: $ => prec.right(PREC.ASSIGN, seq(field("left", choice($._value_identifier, $._pattern)), "=", field("right", $._expression))),

            _rest_pattern: $ => seq("...", choice($._pattern, $._expression)),

            // ── Expressions ────────────────────────────────────────────────────
            _expressions: $ => choice($._expression, alias($._sequence_expression, $.binary_expression)),

            _sequence_expression: $ => prec.right(PREC.COMMA, seq(field("left", $._expression), ",", field("right", choice(alias($._sequence_expression, $.binary_expression), $._expression)))),

            _expression: $ => choice($._primary_expression, alias($._assignment_expression, $.binary_expression), alias($._augmented_assignment_expression, $.binary_expression), $.conditional_expression, $.binary_expression, $.as_expression, $.satisfies_expression, $._unary_expression, $._update_expression, $.await_expression, $.yield_expression, $.arrow_function),

            _primary_expression: $ =>
                choice(
                    $.identifier,
                    $._reserved_identifier,
                    $._primitive_identifier,
                    $.private_identifier,
                    "this",
                    "super",
                    "true",
                    "false",
                    "null",
                    $.numeric_literal,
                    $.string_literal,
                    $.template_expression,
                    $.regular_expression_literal,
                    $.object_literal_expression,
                    $.array_literal_expression,
                    $.function_expression,
                    $.class_expression,
                    $.parenthesized_expression,
                    $.property_access_expression,
                    $.element_access_expression,
                    $.call_expression,
                    $.new_expression,
                    $.expression_with_type_arguments,
                    $.non_null_expression,
                    $.tagged_template_expression,
                    $.meta_property,
                    ...(isTSX
                        ? [$.jsx_element, $.jsx_self_closing_element, $.jsx_fragment]
                        : [$.type_assertion_expression]),
                ),

            parenthesized_expression: $ => seq("(", $._expressions, ")"),

            _lhs_expression: $ => choice($._value_identifier, $.property_access_expression, $.element_access_expression, $.non_null_expression, $.parenthesized_expression, $.expression_with_type_arguments, $.new_expression, $.numeric_literal, $._pattern),

            _assignment_expression: $ => choice(prec.right(PREC.ASSIGN, seq(field("left", $._lhs_expression), "=", field("right", $._expression))), prec.dynamic(2, prec.right(PREC.ASSIGN, seq(field("left", $._lhs_expression), "=", field("right", alias($._assignment_expression, $.binary_expression)))))),

            _augmented_assignment_expression: $ =>
                prec.right(
                    PREC.ASSIGN,
                    seq(
                        field("left", $._lhs_expression),
                        field("operator", choice(...TOKENS.assignmentOperators)),
                        field("right", $._expression),
                    ),
                ),

            conditional_expression: $ => choice(prec.dynamic(1, prec.right(PREC.CONDITIONAL, seq(field("condition", $._expression), $._ternary_qmark, field("consequence", $.arrow_function), ":", field("alternative", $._expression)))), prec.right(PREC.CONDITIONAL, seq(field("condition", $._expression), $._ternary_qmark, field("consequence", $._expression), ":", field("alternative", $._expression)))),

            binary_expression: $ =>
                choice(
                    ...TOKENS.binaryPrecedence.map(level => {
                        const precFn = level.associativity === "right" ? prec.right : prec.left;
                        const ops = level.operators.map(op => op === "<<" ? seq("<", token.immediate("<")) : op);
                        const opRule = ops.length === 1 ? ops[0] : choice(...ops);
                        return precFn(PREC[level.precKey], seq(field("left", $._expression), field("operator", opRule), field("right", $._expression)));
                    }),
                ),

            as_expression: $ => prec.left(PREC.RELATIONAL, seq(field("expression", $._expression), "as", field("type", $._type))),

            satisfies_expression: $ => prec.left(PREC.RELATIONAL, seq(field("expression", $._expression), "satisfies", field("type", $._type))),

            _unary_expression: $ => choice($.prefix_unary_expression, $.type_of_expression, $.void_expression, $.delete_expression),

            prefix_unary_expression: $ => prec.left(PREC.UNARY, seq(field("operator", choice("!", "~", "-", "+")), field("operand", $._expression))),

            _prefix_update_expression: $ => prec.left(PREC.UPDATE, seq(field("operator", choice("++", "--")), field("operand", $._expression))),

            postfix_unary_expression: $ => prec.left(PREC.UPDATE, seq(field("operand", $._expression), field("operator", choice("++", "--")))),

            type_of_expression: $ => prec.left(PREC.UNARY, seq("typeof", field("expression", $._expression))),

            void_expression: $ => prec.left(PREC.UNARY, seq("void", field("expression", $._expression))),

            delete_expression: $ => prec.left(PREC.UNARY, seq("delete", field("expression", $._expression))),

            await_expression: $ => prec.left(PREC.UNARY, seq($._await_keyword, $._expression)),

            yield_expression: $ => prec.right(PREC.ASSIGN, seq("yield", optional("*"), optional($._expression))),

            _update_expression: $ => choice($.postfix_unary_expression, alias($._prefix_update_expression, $.prefix_unary_expression)),

            property_access_expression: $ => prec.left(PREC.MEMBER, seq(field("object", $._primary_expression), choice(".", "?."), field("property", choice($._property_identifier, $.private_identifier)))),

            element_access_expression: $ => prec.left(PREC.MEMBER, seq(field("object", $._primary_expression), optional("?."), "[", field("index", $._expressions), "]")),

            call_expression: $ => choice(prec.left(PREC.CALL, seq(field("function", choice($._primary_expression, "import")), optional("?."), field("arguments", $._arguments))), prec.dynamic(2, seq(field("function", $._primary_expression), optional("?."), field("type_arguments", $._type_arguments), field("arguments", $._arguments)))),

            expression_with_type_arguments: $ => prec.dynamic(-1, seq(field("expression", $._primary_expression), field("type_arguments", $._type_arguments))),

            non_null_expression: $ => prec.left(PREC.UPDATE, seq($._primary_expression, "!")),

            new_expression: $ => choice(prec.dynamic(5, prec.right(seq("new", field("constructor", $._primary_expression), field("type_arguments", $._type_arguments), prec(PREC.NEW, seq("(", commaSepTrail(choice($._expression, $.spread_element)), ")"))))), prec.dynamic(3, seq("new", field("constructor", $._primary_expression), field("type_arguments", $._type_arguments))), prec.dynamic(2, prec.right(PREC.NEW, seq("new", field("constructor", $._primary_expression), prec(PREC.NEW, seq("(", commaSepTrail(choice($._expression, $.spread_element)), ")"))))), seq("new", field("constructor", $._primary_expression))),

            _arguments: $ => seq("(", commaSepTrail(choice($._expression, $.spread_element)), ")"),

            tagged_template_expression: $ => choice(prec.left(PREC.CALL, seq(field("function", $._primary_expression), field("template", $.template_expression))), prec.dynamic(2, seq(field("function", $._primary_expression), field("type_arguments", $._type_arguments), field("template", $.template_expression)))),

            meta_property: $ => choice(seq("new", ".", $._property_identifier), seq("import", ".", $._property_identifier)),

            arrow_function: $ => prec.dynamic(2, choice(seq("async", choice(field("parameter", $._value_identifier), $._call_signature), prec.right(PREC.ASSIGN, seq("=>", field("body", choice($._expression, alias($._async_statement_block, $.block)))))), seq(choice(field("parameter", $._value_identifier), $._call_signature), prec.right(PREC.ASSIGN, seq("=>", field("body", choice($._expression, alias($._sync_statement_block, $.block)))))))),

            function_expression: $ => prec(1, choice(seq("async", "function", optional("*"), field("name", optional($._value_identifier)), $._call_signature, field("body", alias($._async_statement_block, $.block))), seq("function", optional("*"), field("name", optional($._value_identifier)), $._call_signature, field("body", alias($._sync_statement_block, $.block))))),

            class_expression: $ => seq(repeat($.decorator), "class", field("name", optional($._type_identifier)), field("type_parameters", optional($._type_parameters)), optional($._class_heritage), field("body", $._class_body)),

            object_literal_expression: $ => choice(prec(PREC.PRIMARY, seq("{", "}")), seq("{", $._object_element, repeat(prec(PREC.PRIMARY, seq(",", $._object_element))), optional(","), "}")),

            _object_element: $ => choice($.property_assignment, $.spread_element, alias($._object_method, $.method_declaration), $._value_identifier),

            _object_method: $ => choice(seq("async", optional("*"), field("name", $._property_name), optional("?"), $._call_signature, field("body", alias($._async_statement_block, $.block))), seq(optional(choice("get", "set", "*")), field("name", $._property_name), optional("?"), $._call_signature, field("body", alias($._sync_statement_block, $.block)))),

            property_assignment: $ => seq(field("key", $._property_name), ":", field("value", $._expression)),

            array_literal_expression: $ => seq("[", repeat(seq(optional(choice($._expression, $.spread_element)), ",")), optional(choice($._expression, $.spread_element)), "]"),

            spread_element: $ => seq("...", $._expression),

            _property_name: $ => choice($._property_identifier, $.private_identifier, $.string_literal, $.numeric_literal, $.computed_property_name),

            computed_property_name: $ => seq("[", $._expression, "]"),

            ...(isTSX
                ? {
                    jsx_element: $ => seq(field("open_tag", $.jsx_opening_element), repeat($._jsx_child), field("close_tag", $.jsx_closing_element)),

                    jsx_fragment: $ => seq("<", ">", repeat($._jsx_child), "<", "/", ">"),

                    jsx_opening_element: $ => prec.dynamic(-1, seq("<", field("name", $._jsx_element_name), field("type_arguments", optional($._type_arguments)), repeat($._jsx_attribute), ">")),

                    jsx_self_closing_element: $ => prec.dynamic(-1, seq("<", field("name", $._jsx_element_name), field("type_arguments", optional($._type_arguments)), repeat($._jsx_attribute), "/", ">")),

                    jsx_closing_element: $ => seq("<", "/", field("name", $._jsx_element_name), ">"),

                    _jsx_element_name: $ => choice($._jsx_identifier, $.jsx_namespaced_name, alias($._jsx_member_expression, $.property_access_expression)),

                    jsx_namespaced_name: $ => seq($._jsx_identifier, ":", $._jsx_identifier),

                    _jsx_member_expression: $ => seq(choice($._jsx_identifier, alias($._jsx_member_expression, $.property_access_expression)), ".", $._jsx_identifier),

                    _jsx_identifier: $ =>
                        choice(
                            $.identifier,
                            $._reserved_identifier,
                            $._primitive_identifier,
                            $._conditional_extends,
                            "break",
                            "case",
                            "catch",
                            "class",
                            "const",
                            "continue",
                            "debugger",
                            "default",
                            "delete",
                            "do",
                            "else",
                            "enum",
                            "export",
                            "extends",
                            "false",
                            "finally",
                            "for",
                            "function",
                            "if",
                            "implements",
                            "import",
                            "in",
                            "instanceof",
                            "interface",
                            "new",
                            "null",
                            "return",
                            "super",
                            "switch",
                            "this",
                            "throw",
                            "true",
                            "try",
                            "typeof",
                            "var",
                            "void",
                            "while",
                            "with",
                            "yield",
                            alias(/[a-zA-Z_$][a-zA-Z0-9_$-]*-[a-zA-Z0-9_$-]*/, $.identifier),
                        ),

                    _jsx_attribute: $ => choice($.jsx_attribute, $.jsx_expression),

                    _jsx_string: _ => token(choice(/"[^"]*"/, /'[^']*'/)),

                    jsx_attribute: $ => seq(choice($._jsx_identifier, $.jsx_namespaced_name), optional(seq("=", choice(alias($._jsx_string, $.string_literal), $.jsx_expression, $.jsx_element, $.jsx_self_closing_element, $.jsx_fragment)))),

                    _jsx_child: $ => choice($._jsx_text, $.jsx_element, $.jsx_self_closing_element, $.jsx_fragment, $.jsx_expression),

                    jsx_expression: $ => seq("{", optional(seq(optional("..."), $._expressions)), "}"),
                }
                : {
                    type_assertion_expression: $ => prec.dynamic(-1, prec.left(PREC.UNARY, seq("<", field("type", $._type), ">", field("expression", $._expression)))),
                }),
            // ── Types ──────────────────────────────────────────────────────────
            _type_annotation: $ => seq(":", $._type),

            _type_predicate_annotation: $ => seq(":", choice($.type_predicate, alias($._asserts_type_predicate, $.type_predicate))),

            type_predicate: $ => prec.dynamic(2, seq(field("name", choice($._value_identifier, $._reserved_identifier, $._primitive_identifier, "this")), "is", field("type", $._type))),

            _asserts_type_predicate: $ => prec.dynamic(2, seq("asserts", choice($.type_predicate, $._value_identifier, $._reserved_identifier, $._primitive_identifier, "this"))),

            _type_parameters: $ => seq("<", commaSepTrail($.type_parameter), ">"),

            type_parameter: $ => seq(optional("const"), optional(choice(seq("in", "out"), "in", "out")), field("name", $._type_identifier), field("constraint", optional($._constraint)), field("value", optional($._default_type))),

            _constraint: $ => seq(choice("extends", $._conditional_extends), $._type),

            _default_type: $ => seq("=", $._type),

            _type_arguments: $ => seq("<", commaSepTrail($._type), ">"),

            _type: $ => choice($._primary_type, $.union_type, $.intersection_type, $.conditional_type, $.function_type, $.constructor_type, alias($._readonly_type, $.type_operator), $.infer_type, $.type_predicate, alias($._asserts_type_predicate, $.type_predicate)),

            _primary_type: $ => choice($._predefined_type, $._type_identifier, $.qualified_name, $.type_reference, $.type_literal, $.tuple_type, $.array_type, $.indexed_access_type, $.type_query, $.import_type, alias($._index_type_query, $.type_operator), $.literal_type, $.parenthesized_type, $.js_doc_all_type, $.js_doc_nullable_type, $.js_doc_non_nullable_type, "this"),

            js_doc_all_type: _ => "*",

            js_doc_nullable_type: $ => choice(prec.right(PREC.TYPE_UNARY, seq("?", $._type)), prec.left(PREC.TYPE_POSTFIX, seq($._primary_type, "?"))),

            js_doc_non_nullable_type: $ => choice(prec.right(PREC.TYPE_UNARY, seq("!", $._type)), prec.left(PREC.TYPE_POSTFIX, seq($._primary_type, "!"))),

            _predefined_type: _ => choice(...TOKENS.keywords.primitiveType, "void", "null"),

            _type_identifier: $ => choice($.identifier, $._reserved_identifier),

            qualified_name: $ => prec.left(seq(choice($.identifier, $._reserved_identifier, $._primitive_identifier, "this", $.qualified_name), ".", choice($._type_identifier, $.private_identifier))),

            _nested_identifier: $ => prec.left(seq(choice($.identifier, $._reserved_identifier, $._primitive_identifier, alias($._nested_identifier, $.qualified_name)), ".", choice($.identifier, $._reserved_identifier, $._primitive_identifier))),

            type_reference: $ => seq(field("name", choice($._type_identifier, $.qualified_name)), field("type_arguments", $._no_line_break_type_arguments)),

            union_type: $ => choice(prec.left(PREC.UNION, seq($._type, "|", $._type)), prec.dynamic(-3, prec.left(PREC.UNION, seq("|", $._type)))),

            intersection_type: $ => choice(prec.left(PREC.INTERSECTION, seq($._type, "&", $._type)), prec.dynamic(-3, prec.left(PREC.INTERSECTION, seq("&", $._type)))),

            conditional_type: $ => prec.right(PREC.CONDITIONAL_TYPE, seq(field("left", $._type), $._conditional_extends, field("right", $._type), $._ternary_qmark, field("consequence", $._type), ":", field("alternative", $._type))),

            function_type: $ => prec.right(PREC.FUNCTION_TYPE, seq(field("type_parameters", optional($._type_parameters)), field("parameters", $._formal_parameters), "=>", field("return_type", $._type))),

            constructor_type: $ => prec.right(PREC.FUNCTION_TYPE, seq(optional("abstract"), "new", field("type_parameters", optional($._type_parameters)), field("parameters", $._formal_parameters), "=>", field("return_type", $._type))),

            _readonly_type: $ => prec.dynamic(2, prec.right(seq(choice("readonly", "unique"), choice($._primary_type, $._readonly_type)))),

            infer_type: $ => prec.dynamic(2, seq("infer", $._type_identifier, optional($._constraint))),

            _index_type_query: $ => prec.dynamic(2, prec.right(seq("keyof", choice($._primary_type, $.infer_type, $._readonly_type)))),

            type_query: $ => prec.right(seq("typeof", choice($.import_type, seq(choice($._type_identifier, $.qualified_name), optional($._no_line_break_type_arguments)), $._predefined_type, "this"))),

            _no_line_break_type_arguments: $ => seq($._no_line_break_lt, commaSepTrail($._type), ">"),

            import_type: $ => prec.right(PREC.TYPE_POSTFIX, seq("import", "(", $._type, optional(seq(",", choice(seq("{", choice("with", "assert"), ":", "{", commaSepTrail($.import_attribute), "}", optional(","), "}"), $._type))), ")", optional(seq(".", choice($._type_identifier, $.qualified_name))), optional($._type_arguments))),

            array_type: $ => prec.dynamic(1, seq($._primary_type, "[", "]")),

            indexed_access_type: $ => prec.dynamic(1, seq($._primary_type, "[", $._type, "]")),

            parenthesized_type: $ => seq("(", $._type, ")"),

            tuple_type: $ => seq("[", commaSepTrail(choice($.named_tuple_member, $.rest_type, $.optional_type, $._type)), "]"),

            named_tuple_member: $ => seq(optional("..."), field("name", $._property_identifier), optional("?"), ":", optional("..."), field("type", $._type)),

            rest_type: $ => seq("...", $._type),

            optional_type: $ => seq($._type, "?"),

            _object_type_members: $ => repeat1(seq($._type_member, optional(choice(",", ";")))),

            type_literal: $ => choice(prec(PREC.PRIMARY, seq("{", "}")), seq("{", choice($.mapped_type, $._object_type_members), "}")),

            mapped_type: $ => prec.dynamic(5, seq(optional(seq(optional(choice("+", "-")), "readonly")), "[", field("name", $._type_identifier), "in", field("type", $._type), optional(seq("as", field("alias", $._type))), "]", optional(seq(optional(choice("+", "-")), "?")), optional(seq(":", $._type)), optional(choice(";", ",")))),

            _type_member: $ => choice($.property_signature, $.method_signature, $.call_signature, $.construct_signature, $.index_signature),

            property_signature: $ => seq(repeat($._member_modifier), field("name", $._property_name), optional("?"), field("type", optional($._type_annotation))),

            method_signature: $ => seq(repeat($._member_modifier), optional(choice("get", "set")), field("name", $._property_name), optional("?"), $._call_signature),

            call_signature: $ => $._call_signature,

            construct_signature: $ => seq(optional("abstract"), "new", $._call_signature),

            index_signature: $ => seq(repeat($._member_modifier), "[", field("name", choice($._value_identifier, $._reserved_identifier)), ":", field("index_type", $._type), "]", field("type", optional($._type_annotation))),

            literal_type: $ => choice($.string_literal, $.numeric_literal, seq("-", $.numeric_literal), "true", "false", $.template_literal_type),

            template_literal_type: $ => seq("`", repeat(choice($._template_chars, seq("${", $._type, "}"))), "`"),

            // ── Lexical Tokens (derived from tokens.tsg) ───────────────────────
            identifier: _ => /([\p{ID_Start}$_]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})([\p{ID_Continue}$\u200C\u200D]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})*/,

            private_identifier: _ => /#([\p{ID_Start}$_]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})([\p{ID_Continue}$\u200C\u200D]|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]+\})*/,

            _value_identifier: $ => choice($.identifier, $._reserved_identifier, $._primitive_identifier),

            _reserved_identifier: _ =>
                choice(
                    "abstract",
                    "accessor",
                    "as",
                    "assert",
                    "asserts",
                    "async",
                    "await",
                    "constructor",
                    "declare",
                    "defer",
                    "from",
                    "get",
                    "global",
                    "infer",
                    "is",
                    "keyof",
                    "let",
                    "meta",
                    "module",
                    "namespace",
                    "of",
                    "out",
                    "override",
                    "package",
                    "private",
                    "protected",
                    "public",
                    "readonly",
                    "require",
                    "satisfies",
                    "set",
                    "source",
                    "static",
                    "target",
                    "type",
                    "unique",
                    "using",
                ),

            _primitive_identifier: _ => choice(...TOKENS.keywords.primitiveType),

            _property_identifier: $ => choice($.identifier, ...TOKENS.allKeywords, "meta", "target"),

            numeric_literal: _ => token(choice(...Object.values(TOKENS.literals).map(p => new RegExp(p.replace(/\\b/g, ""))))),

            string_literal: _ => token(choice(
                seq('"', repeat(choice(/[^"\\\n]/, /\\(\r?\n|.)/)), '"'),
                seq("'", repeat(choice(/[^'\\\n]/, /\\(\r?\n|.)/)), "'"),
            )),

            template_expression: $ => seq("`", repeat(choice($._template_chars, $.template_span)), "`"),

            template_span: $ => seq("${", $._expressions, "}"),

            regular_expression_literal: _ => token(seq(
                "/",
                choice(
                    /[^/*\\\n\[]/,
                    /\\./,
                    seq("[", repeat(choice(/[^\]\\\n]/, /\\./)), "]"),
                ),
                repeat(choice(
                    /[^/\\\n\[]/,
                    /\\./,
                    seq("[", repeat(choice(/[^\]\\\n]/, /\\./)), "]"),
                )),
                "/",
                new RegExp(`[${TOKENS.regexFlags}]*`),
            )),

            comment: _ => token(choice(
                seq("//", /.*/),
                seq("/*", /[^*]*\*+([^/*][^*]*\*+)*/, "/"),
            )),
        },
    });
};
