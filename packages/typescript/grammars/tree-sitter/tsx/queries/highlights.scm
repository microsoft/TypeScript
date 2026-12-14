; TSX Tree-sitter highlight queries (extends queries/highlights.scm).

(jsx_opening_element
  name: (_) @tag)
(jsx_closing_element
  name: (_) @tag)
(jsx_self_closing_element
  name: (_) @tag)
(jsx_attribute
  (identifier) @attribute)
(jsx_attribute
  (string_literal) @string)
