- [-] Understanding the TypeScript 7 API
  - [x] intro to dual-process architecture and IPC
  - [x] what remains client-side
  - [x] sync and async APIs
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

The TypeScript 7 API does this by spawning the native compiler as a server child process and communicating with it via inter-process communication (IPC). Methods called on a JavaScript `API` instance make requests to the native compiler server. Responses are deserialized into convenience wrappers, often with methods that make additional requests to return related information.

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
- `"typescript/ast"` and all its subpaths:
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

The core of the API comes in a synchronous and an asynchronous variant:

```ts
import { API } from "typescript/sync";

const api = new API();
const file = api.createSourceFile("main.ts", "const x = 1;");
```

```ts
import { API } from "typescript/async";

const api = new API();
const file = await api.createSourceFile("main.ts", "const x = 1;");
```

For the most part, each variant exposes exactly the same functionality, with a few differences:

- **Batching.** Both formats allow batching multiple requests into a single IPC round trip, but the sync API provides more flexible and explicit control and usually achieves a much lower total request count for the same API calls. [[Performance considerations, batching, and generators]](#performance-considerations-batching-and-generators)
- **Overall performance.** Batching aside, the the asynchronous API has an overhead of about 10 µs per request, and transfers source files about 2.5 times slower. Depending on the application and the ability to batch requests, this overhead might either disappear into noise or add up to a noticeable difference. [[Performance considerations, batching, and generators]](#performance-considerations-batching-and-generators)
- **Only the async API can connect to the LSP server.** [[LSP integration]](#lsp-integration)

In general, it's recommended to use the synchronous API unless the time spent waiting for responses could otherwise be put to good use, like managing other I/O.

One other consequence of using the asynchronous API is worth mentioning. A TypeScript `Node` has a `forEachChild` method that terminates early and returns the first non-`undefined` result from its callback:

```ts
function getFirstAnyTypedChild(node: Node): Node {
  return node.forEachChild(child => {
    // synchronous API:
    const t = checker.getTypeAtLocation(child);
    if (!t.isErrorType() && t.flags & TypeFlags.Any !== 0) {
      // stop iteration and return `child`
      return child;
    }
    // continue iterating
  });
}
```

This doesn't translate cleanly to the async API, because adding an `await` to `checker.getTypeAtLocation` necessitates making the callback `async`, which makes it always return a `Promise`, unconditionally ending iteration after visiting the first child. To help with this pattern, TypeScript 7.1 adds an iterator-returning method to `Node` providing the same visitor order as `forEachChild`:

```ts
async function getFirstAnyTypedChild(node: Node): Promise<Node> {
  for (const child of node.childrenIter()) {
    const t = await checker.getTypeAtLocation(child);
    if (!t.isErrorType() && t.flags & TypeFlags.Any !== 0) {
      return child;
    }
  }
}
```

### The snapshot model


