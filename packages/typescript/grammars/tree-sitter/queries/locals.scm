; TypeScript & TSX Tree-sitter locals queries.

; Scopes
[
  (block)
  (function_declaration)
  (function_expression)
  (arrow_function)
  (class_declaration)
  (class_expression)
  (for_statement)
  (for_in_statement)
  (catch_clause)
  (module_declaration)
] @local.scope

; Definitions
(variable_declaration
  name: (identifier) @local.definition)
(function_declaration
  name: (identifier) @local.definition)
(function_expression
  name: (identifier) @local.definition)
(class_declaration
  name: (identifier) @local.definition)
(interface_declaration
  name: (identifier) @local.definition)
(type_alias_declaration
  name: (identifier) @local.definition)
(enum_declaration
  name: (identifier) @local.definition)
(parameter
  pattern: (identifier) @local.definition)
(type_parameter
  name: (identifier) @local.definition)
(import_specifier
  name: (identifier) @local.definition)
(import_specifier
  alias: (identifier) @local.definition)

; References
(identifier) @local.reference
