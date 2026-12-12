- [-] Understanding the TypeScript 7 API
  - [x] intro to dual-process architecture and IPC
  - [x] what remains client-side
  - [ ] sync and async APIs
  - [ ] snapshot model
  - [ ] object model (identities and lifetimes)
  - [ ] AST representation
  - [ ] virtual file systems
  - [ ] performance considerations, batching, and generators
  - [ ] LSP integration
- [ ] Notable feature changes
  - [ ] unified project system
  - [ ] stateless language service
  - [ ] module resolution
  - [ ] emit to string
- [ ] Examples/recipes - use Daniel's repo?

details to fit in somewhere:
- concurrent requests, one checker

## Understanding the TypeScript 7 API

The TypeScript compiler, from version 0.8 to 6.0, was written in TypeScript and shipped as JavaScript. While most users interacted directly with the compiler only through the `tsc` CLI and their code editors, other JavaScript tools like linters, bundlers, and documentation generators could easily use TypeScript as a library. TypeScript 7 is a native binary, bringing performance benefits to the CLI and language server, but removing the automatic built-in ability for JavaScript programs to interact with individual components of the compiler. Every cross-language interaction must be designed and purpose-built.

TypeScript 7.1 introduces a JavaScript API that aims to support nearly every scenario supported by the TypeScript 6.0 API in a familiar format while making some adjustments for its cross-language setting. This documentation is written primarily to help a reader with a basic familiarity with the legacy TypeScript API develop an understanding of how the new API is different.

### Dual-process architecture and IPC

Essentially every important change in the TypeScript 7 API stems from the fact that JavaScript and the native `tsc` can't share structured memory—a `Node` in the native compiler can't be passed to a JavaScript program or vice versa, much less a program or type checker with methods that mutate their internal state. All information moving between the JavaScript program and the native compiler must be serialized and deserialized, and operations must be done by passing messages back and forth.

The TypeScript 7 API does this by spawning the native compiler as a server child process and communicating with it via inter-process communication (IPC). Methods called on an `API` instance make requests to the native compiler server. Responses are deserialized into JavaScript convenience wrappers, often with methods that make additional requests to return related information.

All the low-level communication is handled by the API, so many functions look and act exactly as they did in TypeScript 6:

```ts
const file = program.getSourceFile("main.ts");
const firstVariableDeclarationName = file.statements
  .find(isVariableStatement)
  ?.declarationList.declarations[0]
  ?.name;

if (firstVariableDeclarationName?.kind === SyntaxKind.Identifier) {
  const type = checker.getTypeOfSymbolAtLocation(firstVariableDeclarationName);
  console.log(type.flags);
}
```

But many properties become methods triggering follow-up requests, since types and symbols connect to arbitrarily large and circular graphs of other types and symbols:

```diff
- console.log(type.symbol);      // In TS 6, symbol is a property
+ console.log(type.getSymbol()); // In TS 7, it's a method that may make a request
```

This is the most frequently seen kind of change across the API, but not all the changes are so straightforward. Many of the following sections discuss the more significant design changes motivated by the dual-process model.

### Client-side functionality

Making IPC requests has a performance cost, as we'll discuss in more depth later. Consequently, some pieces of the API are implemented in JavaScript and don't make requests. These are largely AST-related helpers and components:

- `"typescript/path"`: file path utilities
- Everything accessible from `"typescript/ast"`
  - `"typescript/ast/is"`: Node guards like `isIdentifier(node)`
  - `"typescript/ast/factory"`: Synthesized ASTs can be navigated client-side, and serialized to pass into native compiler requests
  - `"typescript/ast/utils"`: Various utilities that read information already present on nodes
  - `"typescript/ast/scanner"`: A faithful JavaScript implementation of the native compiler's scanner
  - `"typescript/ast/visitor"`: Visitor for creating modified copies of ASTs and subtrees
  - `"typescript/ast/clone"`: Utilities for cloning ASTs and subtrees
- A few helpers from `"typescript/sync"` and `"typescript/async"`:
  - `isRemoteNode(node)` distinguishes a Node synthesized by the client from one received from the native compiler without making a request
  - `isUnionType(type)`, `isIntersectionType(type)`, etc. use information already present on `type`

Most functions and methods exposed by `"typescript/sync"` and `"typescript/async"` make IPC calls.

### Sync and async APIs

