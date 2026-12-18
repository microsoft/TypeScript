/**
 * External scanner for the TypeScript and TSX Tree-sitter grammars.
 * Handles automatic semicolon insertion (ASI), template literal chunks,
 * ternary '?' disambiguation, and JSX text (including bare '&').
 */
#include "tree_sitter/parser.h"
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <wctype.h>

enum TokenType {
  AUTOMATIC_SEMICOLON,
  FUNCTION_SIGNATURE_AUTOMATIC_SEMICOLON,
  TEMPLATE_CHARS,
  TERNARY_QMARK,
  JSX_TEXT,
  NO_LINE_BREAK_EXTENDS,
  NO_LINE_BREAK_LT,
  LET_DECLARATION_LOOKAHEAD,
  ENTER_SYNC_FN,
  ENTER_ASYNC_FN,
  EXIT_FN,
  AWAIT_KEYWORD,
};

typedef struct {
  uint32_t async_mask;
  uint8_t depth;
} ScannerState;

static void *scanner_create(void) {
  ScannerState *s = (ScannerState *)calloc(1, sizeof(ScannerState));
  return s;
}
static void scanner_destroy(void *p) { free(p); }
static unsigned scanner_serialize(void *p, char *buffer) {
  ScannerState *s = (ScannerState *)p;
  if (!s) return 0;
  memcpy(buffer, &s->async_mask, sizeof(uint32_t));
  buffer[sizeof(uint32_t)] = (char)s->depth;
  return sizeof(uint32_t) + 1;
}
static void scanner_deserialize(void *p, const char *b, unsigned n) {
  ScannerState *s = (ScannerState *)p;
  if (!s) return;
  if (n >= sizeof(uint32_t) + 1) {
    memcpy(&s->async_mask, b, sizeof(uint32_t));
    s->depth = (uint8_t)b[sizeof(uint32_t)];
  } else {
    s->async_mask = 0;
    s->depth = 0;
  }
}

static inline bool is_in_async(const ScannerState *s) {
  if (!s || s->depth == 0) return true; // top-level module allows await
  uint8_t bit = s->depth > 32 ? 31 : (s->depth - 1);
  return ((s->async_mask >> bit) & 1u) != 0;
}

void *tree_sitter_typescript_external_scanner_create(void) { return scanner_create(); }
void tree_sitter_typescript_external_scanner_destroy(void *p) { scanner_destroy(p); }
unsigned tree_sitter_typescript_external_scanner_serialize(void *p, char *buffer) { return scanner_serialize(p, buffer); }
void tree_sitter_typescript_external_scanner_deserialize(void *p, const char *b, unsigned n) { scanner_deserialize(p, b, n); }

void *tree_sitter_tsx_external_scanner_create(void) { return scanner_create(); }
void tree_sitter_tsx_external_scanner_destroy(void *p) { scanner_destroy(p); }
unsigned tree_sitter_tsx_external_scanner_serialize(void *p, char *buffer) { return scanner_serialize(p, buffer); }
void tree_sitter_tsx_external_scanner_deserialize(void *p, const char *b, unsigned n) { scanner_deserialize(p, b, n); }

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }
static inline void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

static inline bool is_ident_continue(int32_t c) {
  return iswalnum((wint_t)c) || c == '_' || c == '$';
}

static bool scan_template_chars(TSLexer *lexer) {
  lexer->result_symbol = TEMPLATE_CHARS;
  bool has_content = false;
  while (lexer->lookahead != 0) {
    if (lexer->lookahead == '`') {
      return has_content;
    }
    if (lexer->lookahead == '$') {
      lexer->mark_end(lexer);
      advance(lexer);
      if (lexer->lookahead == '{') {
        return has_content;
      }
      has_content = true;
      lexer->mark_end(lexer);
      continue;
    }
    if (lexer->lookahead == '\\') {
      advance(lexer);
      if (lexer->lookahead != 0) {
        advance(lexer);
      }
      has_content = true;
      lexer->mark_end(lexer);
      continue;
    }
    advance(lexer);
    has_content = true;
    lexer->mark_end(lexer);
  }
  return has_content;
}

static bool scan_jsx_text(TSLexer *lexer) {
  lexer->result_symbol = JSX_TEXT;
  bool has_content = false;
  while (lexer->lookahead != 0 &&
         lexer->lookahead != '<' &&
         lexer->lookahead != '>' &&
         lexer->lookahead != '{' &&
         lexer->lookahead != '}') {
    advance(lexer);
    has_content = true;
  }
  if (has_content) {
    lexer->mark_end(lexer);
  }
  return has_content;
}

static bool scan_no_line_break_extends(TSLexer *lexer) {
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\n' || c == '\r' || c == 0x2028 || c == 0x2029) {
      return false;
    }
    if (iswspace((wint_t)c)) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '\n' || lexer->lookahead == '\r' ||
              lexer->lookahead == 0x2028 || lexer->lookahead == 0x2029) {
            return false;
          }
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }

  const char *kw = "extends";
  for (int i = 0; kw[i] != '\0'; i++) {
    if (lexer->lookahead != kw[i]) {
      return false;
    }
    advance(lexer);
  }
  if (is_ident_continue(lexer->lookahead)) {
    return false;
  }
  lexer->result_symbol = NO_LINE_BREAK_EXTENDS;
  lexer->mark_end(lexer);
  return true;
}

static bool scan_no_line_break_lt(TSLexer *lexer) {
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\n' || c == '\r' || c == 0x2028 || c == 0x2029) {
      return false;
    }
    if (iswspace((wint_t)c)) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '\n' || lexer->lookahead == '\r' ||
              lexer->lookahead == 0x2028 || lexer->lookahead == 0x2029) {
            return false;
          }
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }
  if (lexer->lookahead != '<') {
    return false;
  }
  advance(lexer);
  lexer->result_symbol = NO_LINE_BREAK_LT;
  lexer->mark_end(lexer);
  return true;
}

static bool scan_let_declaration_lookahead(TSLexer *lexer) {
  lexer->result_symbol = LET_DECLARATION_LOOKAHEAD;
  lexer->mark_end(lexer);
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == 0) {
      return false;
    }
    if (iswspace((wint_t)c) || c == '\n' || c == '\r' || c == 0x2028 || c == 0x2029) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          skip(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }
  int32_t c = lexer->lookahead;
  if (c == '{' || c == '[') {
    return true;
  }
  if (c == '$' || c == '_' || c == '\\' || iswalpha((wint_t)c) || c >= 0x80) {
    // Reject binary/loop keywords 'in', 'instanceof', 'of'
    if (c == 'i') {
      advance(lexer);
      if (lexer->lookahead == 'n') {
        advance(lexer);
        if (!is_ident_continue(lexer->lookahead)) {
          return false;
        }
        const char *rest = "stanceof";
        bool match = true;
        for (int i = 0; rest[i] != '\0'; i++) {
          if (lexer->lookahead != rest[i]) { match = false; break; }
          advance(lexer);
        }
        if (match && !is_ident_continue(lexer->lookahead)) {
          return false;
        }
      }
    } else if (c == 'o') {
      advance(lexer);
      if (lexer->lookahead == 'f') {
        advance(lexer);
        if (!is_ident_continue(lexer->lookahead)) {
          return false;
        }
      }
    }
    return true;
  }
  return false;
}

static bool scan_ternary_qmark(TSLexer *lexer) {
  while (iswspace((wint_t)lexer->lookahead)) {
    skip(lexer);
  }
  if (lexer->lookahead != '?') {
    return false;
  }
  advance(lexer);
  lexer->mark_end(lexer);
  if (lexer->lookahead == '?' || lexer->lookahead == '.' || lexer->lookahead == '=') {
    return false;
  }
  while (iswspace((wint_t)lexer->lookahead)) {
    advance(lexer);
  }
  switch (lexer->lookahead) {
    case ',':
    case ')':
    case ':':
    case ';':
    case '}':
    case ']':
      return false;
    default:
      break;
  }
  lexer->result_symbol = TERNARY_QMARK;
  return true;
}

static bool scan_automatic_semicolon(TSLexer *lexer, bool allow_before_brace) {
  lexer->result_symbol = allow_before_brace ? AUTOMATIC_SEMICOLON : FUNCTION_SIGNATURE_AUTOMATIC_SEMICOLON;
  lexer->mark_end(lexer);

  bool saw_newline = false;
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == 0) {
      return true;
    }
    if (c == '}') {
      return true;
    }
    if (c == '\n' || c == 0x2028 || c == 0x2029) {
      saw_newline = true;
      skip(lexer);
      continue;
    }
    if (iswspace((wint_t)c)) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          skip(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '\n' || lexer->lookahead == 0x2028 || lexer->lookahead == 0x2029) {
            saw_newline = true;
          }
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }

  if (!saw_newline) {
    return false;
  }

  if (!allow_before_brace && lexer->lookahead == '{') {
    return false;
  }

  switch (lexer->lookahead) {
    case ',':
    case ':':
    case ';':
    case '?':
    case '*':
    case '%':
    case '^':
    case '<':
    case '>':
    case '=':
    case '&':
    case '|':
    case '(':
    case '[':
    case '`':
      return false;

    case '.':
      advance(lexer);
      if (lexer->lookahead == '.') {
        return true;
      }
      return false;

    case '+':
      advance(lexer);
      return lexer->lookahead == '+';

    case '-':
      advance(lexer);
      return lexer->lookahead == '-';

    case '!':
      advance(lexer);
      return lexer->lookahead != '=';

    case 'w': {
      advance(lexer);
      const char *rest = "ith";
      for (int i = 0; rest[i] != '\0'; i++) {
        if (lexer->lookahead != rest[i]) {
          return true;
        }
        advance(lexer);
      }
      if (is_ident_continue(lexer->lookahead)) {
        return true;
      }
      while (iswspace((wint_t)lexer->lookahead)) {
        advance(lexer);
      }
      if (lexer->lookahead == '{') {
        return false;
      }
      return true;
    }

    case 'i': {
      advance(lexer);
      if (lexer->lookahead != 'n') {
        return true;
      }
      advance(lexer);
      if (!is_ident_continue(lexer->lookahead)) {
        return false;
      }
      const char *rest = "stanceof";
      for (int i = 0; rest[i] != '\0'; i++) {
        if (lexer->lookahead != rest[i]) {
          return true;
        }
        advance(lexer);
      }
      return is_ident_continue(lexer->lookahead);
    }

    default:
      return true;
  }
}

static bool match_word_and_boundary(TSLexer *lexer, const char *word) {
  for (int i = 0; word[i] != '\0'; i++) {
    if (lexer->lookahead != word[i]) {
      return false;
    }
    advance(lexer);
  }
  return !is_ident_continue(lexer->lookahead);
}

static bool scan_await_keyword(const ScannerState *state, TSLexer *lexer) {
  for (;;) {
    int32_t c = lexer->lookahead;
    if (iswspace((wint_t)c) || c == '\n' || c == '\r' || c == 0x2028 || c == 0x2029) {
      skip(lexer);
      continue;
    }
    if (c == '/') {
      skip(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          skip(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        skip(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '*') {
            skip(lexer);
            if (lexer->lookahead == '/') {
              skip(lexer);
              break;
            }
          } else {
            skip(lexer);
          }
        }
        continue;
      }
      return false;
    }
    break;
  }
  if (!match_word_and_boundary(lexer, "await")) {
    return false;
  }
  lexer->result_symbol = AWAIT_KEYWORD;
  lexer->mark_end(lexer);
  // Look ahead using advance() (never skip()) after mark_end() so token_start stays at "await".
  bool saw_newline = false;
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\n' || c == '\r' || c == 0x2028 || c == 0x2029) {
      saw_newline = true;
      advance(lexer);
      continue;
    }
    if (iswspace((wint_t)c)) {
      advance(lexer);
      continue;
    }
    if (c == '/') {
      advance(lexer);
      if (lexer->lookahead == '/') {
        while (lexer->lookahead != 0 && lexer->lookahead != '\n' &&
               lexer->lookahead != 0x2028 && lexer->lookahead != 0x2029) {
          advance(lexer);
        }
        continue;
      }
      if (lexer->lookahead == '*') {
        advance(lexer);
        while (lexer->lookahead != 0) {
          if (lexer->lookahead == '*') {
            advance(lexer);
            if (lexer->lookahead == '/') {
              advance(lexer);
              break;
            }
          } else {
            advance(lexer);
          }
        }
        continue;
      }
      // Regex literal operand /.../ is only valid as await operand in async context.
      return is_in_async(state);
    }
    break;
  }
  int32_t next = lexer->lookahead;
  // Tokens that can never start the operand of an await_expression:
  if (next == 0 || next == ')' || next == ']' || next == '}' || next == ',' ||
      next == ';' || next == ':' || next == '?' || next == '=' || next == '.') {
    return false;
  }
  // Do not consume "await" as an await_expression when followed on the same line by
  // "using <ident>" (an await-using lexical declaration).
  if (!saw_newline && next == 'u') {
    if (match_word_and_boundary(lexer, "using")) {
      while (lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
             lexer->lookahead == '\f' || lexer->lookahead == '\v') {
        advance(lexer);
      }
      int32_t after = lexer->lookahead;
      if (iswalpha((wint_t)after) || after == '_' || after == '$' || after == '{' || after == '[') {
        return false;
      }
    }
    return true;
  }
  if (is_in_async(state)) {
    return true;
  }
  // Inside a sync function/method body, "await" followed by "(", "[", template,
  // or a binary/postfix operator is an identifier reference (e.g. await(x)).
  // Only treat it as an await_expression when followed by a primary operand start
  // that cannot follow an identifier (such as inside a nested async arrow expression).
  if (next == '(' || next == '[' || next == '`' || next == '<' || next == '>' ||
      next == '+' || next == '-' || next == '*' || next == '%' || next == '&' ||
      next == '|' || next == '^' || next == '!') {
    return false;
  }
  if (next == 'i') {
    advance(lexer);
    if (lexer->lookahead == 'n') {
      advance(lexer);
      if (!is_ident_continue(lexer->lookahead)) return false; // "in"
      if (match_word_and_boundary(lexer, "stanceof")) return false; // "instanceof"
    }
    return true;
  }
  if (next == 'a' && match_word_and_boundary(lexer, "as")) return false;
  if (next == 'o' && match_word_and_boundary(lexer, "of")) return false;
  if (next == 's' && match_word_and_boundary(lexer, "satisfies")) return false;
  return iswalnum((wint_t)next) || next == '_' || next == '$' ||
         next == '"' || next == '\'' || next == '{' || next == '~';
}

static bool scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  ScannerState *state = (ScannerState *)payload;
  // Error-recovery guard: when all external tokens are valid simultaneously, do not mutate state
  bool in_error_recovery = valid_symbols[TEMPLATE_CHARS] && valid_symbols[JSX_TEXT];

  if (!in_error_recovery) {
    if (valid_symbols[ENTER_SYNC_FN] && !valid_symbols[ENTER_ASYNC_FN]) {
      if (state && state->depth < 32) {
        state->async_mask &= ~(1u << state->depth);
      }
      if (state && state->depth < 255) state->depth++;
      lexer->result_symbol = ENTER_SYNC_FN;
      lexer->mark_end(lexer);
      return true;
    }
    if (valid_symbols[ENTER_ASYNC_FN] && !valid_symbols[ENTER_SYNC_FN]) {
      if (state && state->depth < 32) {
        state->async_mask |= (1u << state->depth);
      }
      if (state && state->depth < 255) state->depth++;
      lexer->result_symbol = ENTER_ASYNC_FN;
      lexer->mark_end(lexer);
      return true;
    }
    if (valid_symbols[EXIT_FN]) {
      if (state && state->depth > 0) state->depth--;
      lexer->result_symbol = EXIT_FN;
      lexer->mark_end(lexer);
      return true;
    }
  }

  if (valid_symbols[TEMPLATE_CHARS]) {
    if (scan_template_chars(lexer)) {
      return true;
    }
  }
  if (valid_symbols[JSX_TEXT]) {
    if (scan_jsx_text(lexer)) {
      return true;
    }
  }
  if (valid_symbols[LET_DECLARATION_LOOKAHEAD]) {
    if (scan_let_declaration_lookahead(lexer)) {
      return true;
    }
  }
  if (valid_symbols[AUTOMATIC_SEMICOLON]) {
    if (scan_automatic_semicolon(lexer, true)) {
      return true;
    }
  }

  if (valid_symbols[FUNCTION_SIGNATURE_AUTOMATIC_SEMICOLON]) {
    if (scan_automatic_semicolon(lexer, false)) {
      return true;
    }
  }

  if (valid_symbols[NO_LINE_BREAK_EXTENDS]) {
    if (scan_no_line_break_extends(lexer)) {
      return true;
    }
  }

  if (valid_symbols[NO_LINE_BREAK_LT]) {
    if (scan_no_line_break_lt(lexer)) {
      return true;
    }
  }

  if (valid_symbols[TERNARY_QMARK]) {
    if (scan_ternary_qmark(lexer)) {
      return true;
    }
  }

  if (!in_error_recovery && valid_symbols[AWAIT_KEYWORD]) {
    if (scan_await_keyword(state, lexer)) {
      return true;
    }
  }
  return false;
}

bool tree_sitter_typescript_external_scanner_scan(
    void *payload, TSLexer *lexer, const bool *valid_symbols) {
  return scan(payload, lexer, valid_symbols);
}

bool tree_sitter_tsx_external_scanner_scan(
    void *payload, TSLexer *lexer, const bool *valid_symbols) {
  return scan(payload, lexer, valid_symbols);
}
