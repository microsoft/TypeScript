; TypeScript & TSX Tree-sitter tags (symbol outline) queries.

(class_declaration
  name: (identifier) @name) @definition.class

(interface_declaration
  name: (identifier) @name) @definition.interface

(type_alias_declaration
  name: (identifier) @name) @definition.type

(enum_declaration
  name: (identifier) @name) @definition.type

(function_declaration
  name: (identifier) @name) @definition.function

(method_declaration
  name: (identifier) @name) @definition.method

(method_signature
  name: (identifier) @name) @definition.method

(module_declaration
  name: (_) @name) @definition.module

(call_expression
  function: (identifier) @name) @reference.call

(call_expression
  function: (property_access_expression
    property: (identifier) @name)) @reference.call
