# Understanding the TypeScript 7 API

The TypeScript compiler, from version 0.8 to 6.0, was written in TypeScript and shipped as JavaScript. While most users interacted directly with the compiler only through the `tsc` CLI and their code editors, other JavaScript tools like linters, bundlers, and documentation generators could easily use TypeScript as a library. TypeScript 7 is a native binary, bringing performance benefits to the CLI and language server, but removing the automatic built-in ability for JavaScript programs to interact with individual components of the compiler. Every cross-language interaction must be designed and purpose-built.

TypeScript 7.1 introduces a JavaScript API that aims to support nearly every scenario supported by the TypeScript 6.0 API in a familiar format while making some adjustments for its cross-language setting. This documentation is written primarily to help a reader with a basic familiarity with the legacy TypeScript API develop an understanding of how the new API is different.

## Dual-process architecture and IPC

Essentially every important change in the TypeScript 7 API stems from the fact that JavaScript and the native `tsc` can't share structured memory—a `Node` in the native compiler can't be passed to a JavaScript program or vice versa, much less a program or type checker with methods that mutate their internal state. All information moving between the JavaScript program and the native compiler must be serialized and deserialized, and operations must be done by passing messages back and forth.

The TypeScript 7 API does this by spawning the native compiler as a server child process and communicating with it via inter-process communication (IPC). Methods called on a JavaScript `API` instance make requests to the native compiler server. Responses are deserialized into convenience wrappers, often with methods that make additional requests to return related information.

All the low-level communication is handled by the API, so many functions look and act exactly as they did in TypeScript 6:

```ts
const file = program.getSourceFile("main.ts");
const firstVariableDeclarationName = file.statements.find(isVariableStatement)
  ?.declarationList.declarations[0]
  ?.name;

if (firstVariableDeclarationName?.kind === SyntaxKind.Identifier) {
  const type = checker.getTypeAtLocation(firstVariableDeclarationName);
  console.log(type.flags);
}
```

But many properties become methods triggering follow-up requests, since types and symbols connect to arbitrarily large and circular graphs of other types and symbols:

```diff
- console.log(type.symbol);      // In TS 6, symbol is a property
+ console.log(type.getSymbol()); // In TS 7, it's a method that may make a request
```

This is the most frequently seen kind of change across the API, but not all the changes are so straightforward. Many of the following sections discuss the more significant design changes motivated by the dual-process model.

## Client-side functionality

Making IPC requests has a performance cost, as we'll discuss in more depth later. Consequently, some pieces of the API are implemented in JavaScript and don't make requests. These are largely AST-related helpers and components:

- `"typescript/path"`: File path utilities
- `"typescript/ast"` and all its subpaths:
  - `"typescript/ast/is"`: Node guards like `isIdentifier(node)`
  - `"typescript/ast/factory"`: Create synthesized AST nodes that can be navigated client-side, and serialized to pass into native compiler requests
  - `"typescript/ast/utils"`: Various utilities that read information already present on nodes
  - `"typescript/ast/scanner"`: A faithful JavaScript implementation of the native compiler's scanner
  - `"typescript/ast/visitor"`: Visitor for creating modified copies of ASTs and subtrees
  - `"typescript/ast/clone"`: Utilities for cloning ASTs and subtrees
- A few helpers from `"typescript/sync"` and `"typescript/async"`:
  - `isRemoteNode(node)` distinguishes a Node synthesized by the client from one received from the native compiler without making a request
  - `isUnionType(type)`, `isIntersectionType(type)`, etc. use information already present on `type`

Most functions and methods exposed by `"typescript/sync"` and `"typescript/async"` make IPC calls.

## Sync and async APIs

The core of the API comes in a synchronous and an asynchronous variant:

```ts
import { API } from "typescript/sync";

const api = new API();
const { outputText } = api.transpileModule("const x: number = 1;");
```

```ts
import { API } from "typescript/async";

const api = new API();
const { outputText } = await api.transpileModule("const x: number = 1;");
```

For the most part, each variant exposes exactly the same functionality, with a few differences:

- **Batching.** Both formats allow batching multiple requests into a single IPC round trip, but the sync API provides more flexible and explicit control and usually achieves a much lower total request count for the same API calls. [[Performance, batching, and generators]](#performance-batching-and-generators)
- **Overall performance.** Batching aside, the asynchronous API has an overhead of about 10 µs per request, and transfers source files about 2.5 times slower. Depending on the application and the ability to batch requests, this overhead might either disappear into noise or add up to a noticeable difference. [[Performance, batching, and generators]](#performance-batching-and-generators)
- **Only the async API can connect to the LSP server.** [[LSP integration]](#lsp-integration)

In general, it's recommended to use the synchronous API unless the time spent waiting for responses could otherwise be put to good use, like managing other I/O.

### Async iteration

One other consequence of using the asynchronous API is worth mentioning. A TypeScript `Node` has a `forEachChild` method that terminates early and returns the first truthy result from its callback:

```ts
function getFirstAnyTypedChild(node: Node): Node | undefined {
  return node.forEachChild(child => {
    // synchronous API:
    const t = checker.getTypeAtLocation(child);
    if (!t.isErrorType() && (t.flags & TypeFlags.Any) !== 0) {
      // stop iteration and return `child`
      return child;
    }
    // continue iterating
  });
}
```

This doesn't translate cleanly to the async API, because adding an `await` to `checker.getTypeAtLocation` necessitates making the callback `async`, meaning it always return a `Promise`. Since `Promise`s are truthy, `forEachChild` with an `async` callback would unconditionally end iteration after visiting the first child. To help with this pattern, TypeScript 7.1 adds an iterator-returning method to `Node` providing the same visitor order as `forEachChild`:

```ts
async function getFirstAnyTypedChild(node: Node): Promise<Node | undefined> {
  for (const child of node.childrenIter()) {
    const t = await checker.getTypeAtLocation(child);
    if (!t.isErrorType() && (t.flags & TypeFlags.Any) !== 0) {
      return child;
    }
  }
}
```

### Sync and async types

Note that core compiler types like `Program`, `Type`, and `Symbol` are different between `"typescript/sync"` and `"typescript/async"` because they implement methods that make IPC calls, which return Promises in the async API.

## Snapshots and resource management

The biggest conceptual change in the TypeScript 7 API is that native compiler objects—that is, objects fetched over IPC and deserialized into JavaScript wrappers—have to be explicitly disposed in order to free them from memory. In TypeScript 6, you could rely on the garbage collector for everything:

```ts
// TS 6 API:
{
  const program = ts.createProgram(rootFilesAndOptions);
  const checker = program.getTypeChecker();
  const file = program.getSourceFile("main.ts");
  const symbol = checker.getSymbolAtLocation(file);
  const exports = checker.getExportsOfModule(symbol);
  console.log(exports);
}
// All variables fall out of scope here and will be cleaned
// up by the garbage collector.
```

But in TypeScript 7, the native compiler process doesn't automatically know when JavaScript variables in the client fall out of scope. The API server has to retain its copy of this program, type checker, source file, and list of symbols, because as far as it knows, additional requests that call methods on these objects could be coming at any time. But retaining unreachable objects forever would quickly cause long-running programs like editor plugins to run out of memory.

Rather than making every object individually disposable, the TypeScript 7 API uses disposable _snapshots_ that own programs and control their lifetimes. Snapshots represent immutable compiler state that can be queried across the language boundary, cloned with specific changes, and retained or disposed as a unit:

```ts
import { API } from "typescript/sync";

{
  using api = new API();
  using snapshot = api.createSnapshot({
    createPrograms: [{ rootFiles, compilerOptions }]
  });

  const program = snapshot.operation.createdPrograms[0];
  const { checker } = program.getProject();
  const file = program.getSourceFile("main.ts");
  const symbol = checker.getSymbolAtLocation(file);
  const exports = checker.getExportsOfModule(symbol);
  console.log(exports);
}
// All variables fall out of scope here. `snapshot` and `api`
// will have their `[Symbol.dispose]()` method called.
```

Here, we're creating a snapshot with one program in it. Once we have the program, everything following looks almost identical to TypeScript 6. The `using` declarations for `api` and `snapshot` register custom cleanup code for those resources that runs when they go out of scope. When the snapshot gets disposed, it cleans up client-side caches and sends a request to the native compiler to release the snapshot from memory. When the API instance gets disposed, the native compiler process is closed.

> [!NOTE]
> `using` declarations (and `await using` declarations) are part of the Stage 4 [Explicit Resource Management](https://github.com/tc39/proposal-explicit-resource-management) ECMAScript proposal, which is expected to be published as part of the ECMAScript 2027 language specification. Node.js added support for the proposal in v24.0.0, and TypeScript 5.2 or later will downlevel the syntax when `--target` is set to `es2026` or earlier. In the TypeScript 7 API, disposable objects also have a `.dispose()` (or `.close()` on `API`) method that can be called manually. However, using `using` or `await using` is highly recommended, as it ensures proper cleanup of resources without needing to wrap code in `try`/`finally`.

Note that some care is required to avoid use-after-free errors any time you store an object you obtained _inside_ a block _outside_ that block:

```ts
let program: Program;

{
  using snapshot = api.createSnapshot({
    createPrograms: [{ rootFiles, compilerOptions }]
  });
  program = snapshot.operation.createdPrograms[0];
}

// 💥 Error: program is used after the snapshot that owns it is disposed
program.getSourceFile("main.ts");
```

For applications that only need to create a single program, or multiple disconnected programs at different times, a convenience `api.createProgram()` function is available that hides the snapshot management. In this case, the program itself is disposable and frees its owning snapshot under the hood:

```ts
import { API, ModuleKind } from "typescript/sync";

using api = new API();
using program = api.createProgram(["/home/ts/project/src/main.ts"], { module: ModuleKind.NodeNext });
```

But snapshots become useful in applications that react to changes over time, constructing new programs from old ones.

### Evolving snapshots

Snapshots can be cloned with changes:

```ts
using snapWithOneProgram = api.createSnapshot({
  createPrograms: [{ rootFiles: rootFilesProjectA, compilerOptions: compilerOptionsProjectA }]
});

using snapWithTwoPrograms = snapWithOneProgram.update({
  createPrograms: [{ rootFiles: rootFilesProjectB, compilerOptions: compilerOptionsProjectB }]
});

snapWithTwoPrograms.getProjects().length; // 2
```

The `snapWithOneProgram.update()` call creates a new snapshot with the requested new programs, leaving intact everything that was already in `snapWithOneProgram`. This operation doesn't change `snapWithOneProgram`; it remains available to query for as long as it's not disposed, and any two identical queries against it will always return the same answer, regardless of what happens between them. A snapshot can be updated in any combination of the following ways:

- **Synthetic project management**: `createPrograms` adds programs, `removePrograms` removes by id, and `reconfigurePrograms` replaces a program in the new snapshot by id with different root files, compiler options, or other program options (leaving the original snapshot's program intact).
- **Config-file-based project management**: An alternative way of creating and managing programs based on `tsconfig` files.
  - `openProjects` and `closeProjects` take a path or URI to a config file. Opening a project creates its program.
  - `openFiles` and `closeFiles` take a path or URI to a source file. The native compiler will search ancestor directories for a `tsconfig.json` or `jsconfig.json` file that includes the file using exactly the same search strategy the TypeScript LSP server uses when a file is opened. The project stays open as long as any `openFiles` or `openProjects` keep it open. If a containing config file isn't found, the file is placed in the “inferred project” as a root file.
- **File invalidation**: The native compiler caches file reads and doesn't invalidate them until notified (or after the file becomes unreferenced). `fileNotifications` allows the client to ensure individual files get reloaded next time they're read, or to invalidate the entire file cache. Affected projects (both synthetic and config-file-based) will be marked with `.dirty = true` until updated.
- **Dirty project reconstruction**: `ensurePrograms` reconstructs programs from dirty projects, either with an array of project ids or `true` to update all of them.
- **Virtual file system management**: Creates a full virtual file system or adds a layer of virtual files on top of the snapshot's existing file system that the native compiler uses for all its file system operations. [[Virtual file systems]](#virtual-file-systems)
- **Language service request preparation**:
  - `prepareAutoImports` specifies a file in which auto-imports can be requested in the updated snapshot. Must be used before requesting `languageService.getCompletionsAtPosition()` with auto-imports.
  - `userPreferences` sets the language service preferences to be used in the updated snapshot.

Let's look closer at how to update a program after a file has changed. Suppose you want to implement a function with this signature:

```ts
function updateSnapshotOnFileChange(
  oldSnapshot: Snapshot,
  changedFilePath: string,
  changeKind: "change" | "create" | "delete"
): Snapshot {
  // TODO
}
```

One option would be to return a fresh `api.createSnapshot({ createPrograms: ... })` with the same root files and compiler options as `oldSnapshot`'s program has. That's not a great solution, because the resulting snapshot would lose anything else it contains (user preferences, other programs, etc.), and the native compiler would build the new snapshot without using any file caches, when you seem to know that only one file has changed. To make the best use of `oldSnapshot`, you can tell the compiler which file should be invalidated:

```ts
function updateSnapshotOnFileChange(
  oldSnapshot: Snapshot,
  changedFilePath: string,
  changeKind: "change" | "create" | "delete"
): Snapshot {
  try {
    return oldSnapshot.update({
      fileNotifications: {
        changed: changeKind === "change" ? [changedFilePath] : undefined,
        created: changeKind === "create" ? [changedFilePath] : undefined,
        deleted: changeKind === "delete" ? [changedFilePath] : undefined,
      }
    });
  } finally {
    oldSnapshot.dispose();
  }
}
```

But this doesn't actually update any programs contained in the snapshot; it only marks them as needing an update if the file notification affected something touched during program construction:

```ts
const oldProject = oldSnapshot.getProjects()[0];
console.log(oldProject.dirty); // false

const newSnapshot = updateSnapshotOnFileChange(oldSnapshot, changedFilePath, changeKind);
const newProject = newSnapshot.getProjects()[0];
console.log(newProject.dirty); // true - native compiler program hasn't changed yet,
                               // but the snapshot knows it needs an update
```

To update the program, you need to pass `ensurePrograms` as well:

```ts
function updateSnapshotOnFileChange(
  oldSnapshot: Snapshot,
  changedFilePath: string,
  changeKind: "change" | "create" | "delete"
): Snapshot {
  try {
    return oldSnapshot.update({
      fileNotifications: {
        changed: changeKind === "change" ? [changedFilePath] : undefined,
        created: changeKind === "create" ? [changedFilePath] : undefined,
        deleted: changeKind === "delete" ? [changedFilePath] : undefined,
      },
      ensurePrograms: true
    });
  } finally {
    oldSnapshot.dispose();
  }
}
```

`ensurePrograms: true` forces a program update for every dirty project, including ones made dirty by notifications sent in the same snapshot update request. Depending on the application, a better design may be to use a targeted `ensurePrograms` right before that program is needed:

```ts
function doSomethingWithProgram(currentSnapshot: Snapshot, projectId: ProjectId): Snapshot {
  let project = currentSnapshot.getProject(projectId);
  if (project?.dirty) {
    using oldSnapshot = currentSnapshot;
    currentSnapshot = oldSnapshot.update({ ensurePrograms: [projectId] });
  }
  // TODO: something with up-to-date program inside currentSnapshot
  return currentSnapshot;
}
```

This function could be used in combination with our first version of `updateSnapshotOnFileChange` that omitted `ensurePrograms`. It's very cheap to update a snapshot with a file notification compared to reconstructing a program. If `updateSnapshotOnFileChange` is called very often in real time, and snapshots contain multiple programs, updating programs only when needed could result in a dramatically more responsive application.

### Object equality and cache lifetimes

Reference equality of JavaScript objects representing the same native compiler object is guaranteed **within a single snapshot**. Types, transient symbols, and signatures are cached within each snapshot so different calls that return “the same thing” are truly equal:

```ts
const stringType = checker.getStringType();
const helloType = checker.getStringLiteralType("hello");
console.log(checker.getBaseTypeOfLiteralType(helloType) === stringType); // true
```

But the same thing isn't true if `stringType` comes from a different snapshot, even if the native compiler program hasn't been rebuilt in that update:

```ts
using s0 = api.createSnapshot({ createPrograms: [{ rootFiles, compilerOptions }]});
const stringType = s0.getProjects()[0].checker.getStringType();

using s1 = s0.update({ userPreferences: newUserPreferences });
const { checker } = s1.getProjects()[0];
const helloType = checker.getStringLiteralType("hello");
console.log(checker.getBaseTypeOfLiteralType(helloType) === stringType); // false
```

Types, symbols, and signatures should **never** be compared or operated on between two different snapshots. The only objects that are shared between snapshots are `SourceFile`s (ASTs) and their binder symbols. ASTs are cached in the `API` instance by their content, file name, and parse options, so any two `SourceFile` objects that are structurally identical and exist in memory simultaneously are automatically shared by reference, both in the native compiler and in the API client.

```ts
using snapshot = api.createSnapshot({ createPrograms: [{ rootFiles: ["/home/ts/src/main.ts"], compilerOptions }]});
const program = snapshot.operation.createdPrograms[0];

using unrelatedSnapshot = api.createSnapshot({ createPrograms: [{ rootFiles: ["/home/ts/src/main.ts"], compilerOptions }]});
const unrelatedProgram = unrelatedSnapshot.operation.createdPrograms[0];

const sf1 = program.getSourceFile("/home/ts/src/main.ts");
const sf2 = unrelatedProgram.getSourceFile("/home/ts/src/main.ts");
console.log(sf1 === sf2); // true
console.log(api.getSymbol(sf1) === api.getSymbol(sf2)); // true
```

Even files created outside the context of a snapshot can be shared with programs inside a snapshot:

```ts
using lease = api.createSourceFile("/home/ts/src/main.ts", fs.readFileSync("/home/ts/src/main.ts", "utf8"));
using snapshot = api.createSnapshot({ createPrograms: [{ rootFiles: ["/home/ts/src/main.ts"], compilerOptions: {} }]});
const program = snapshot.operation.createdPrograms[0];
console.log(lease.sourceFile === program.getSourceFile("/home/ts/src/main.ts")); // true
```

Here, the disposable lease owns one reference to the `SourceFile`, keeping it alive in the cache. After `program.getSourceFile("/home/ts/src/main.ts")`, one additional reference is owned by the snapshot. Once both the lease and the snapshot are disposed, the file is dropped from the cache.

## AST representation

### Remote nodes and synthesized nodes

In `program.getSourceFile` and `api.createSourceFile`, the entire contents of the AST are encoded and sent to the client in a binary blob. That blob is decoded lazily into nodes on first access with getters:

```ts
const file = program.getSourceFile("main.ts"); // only the top-level `SourceFile` node has been decoded
file.statements; // on first access, `get statements()` reads the binary data, then creates, caches, and returns a NodeArray
file.statements[0]; // ...and so on down the tree
```

Any node decoded from a native compiler response is called a _remote node_. Remote nodes can be passed to checker methods that accept a node from one of the files in its program:

```ts
file.forEachChild(function visit(child) {
  if (child.kind === SyntaxKind.Identifier) {
    console.log(checker.getTypeAtLocation(child));
  }
  child.forEachChild(visit);
})
```

Any node constructed purely on the client, whether cloned from a remote node or created from scratch, is called a _synthesized node_. Synthesized nodes can't be passed to API methods like `checker.getTypeAtLocation` that identify a location in a file that exists in the native compiler.

Usually, you know whether you have a remote node or a synthesized node by how you got it, but the API exports an `isRemoteNode` function that can be used to check. Like in TypeScript 6, the parser doesn't produce token nodes, leaving them to be lazily constructed on demand. In the TypeScript 7 API, this happens on the client, so we can see a mix of remote nodes and synthesized nodes by iterating over a list of children including parse nodes and token nodes:

```ts
import { API, isRemoteNode } from "typescript/sync";

using api = new API();
using lease = api.createSourceFile("main.ts", "const x = 1;");
for (const child of lease.sourceFile.statements[0].getChildren()) {
  console.log(child.getText(), "-", isRemoteNode(child) ? "remote" : "synthesized");
}

// const x = 1 - remote
// ; - synthesized
```

### Binder symbols

In TypeScript 6, every declaration node inside a bound `SourceFile` had its binder symbol accessible on a `.symbol` property. In the TypeScript 7 API, the same symbol can be fetched with `api.getSymbol(declaration)`. For convenience, a standalone `getSymbol(declaration)` function is also exported from `"typescript/sync"` and `"typescript/async"` that looks up the API instance that created the declaration's source file:

```ts
import { API, getSymbol } from "typescript/sync";
import { isVariableStatement } from "typescript/ast";

using api = new API();
using lease = api.createSourceFile("main.ts", "const x = 1;");
const statement = lease.sourceFile.statements[0];
assert(isVariableStatement(statement));
const variableDecl = statement.declarationList.declarations[0];
console.log(api.getSymbol(variableDecl) === getSymbol(variableDecl)); // true
```

### Node handles

Symbols (and some types) have properties that reference nodes, which may or may not be in files that already exist in the client's source file cache. In the TypeScript 7 API, these properties hold `NodeHandle`s instead of a direct reference to a `Node`. A `NodeHandle` reveals the `kind` of node it references and the `path` of the file that node is in, and has a `resolve()` method that returns the node, fetching the source file if needed. We'll use the async API for this example so it's clear where a possible IPC call is:

```ts
const moduleSymbol = await checker.getSymbolOfSourceFile("main.ts");
console.log(moduleSymbol?.valueDeclaration?.kind === SyntaxKind.SourceFile); // true
const file = await moduleSymbol?.valueDeclaration?.resolve(); // fetches or pulls from cache if present
```

The `NodeHandle` type is generic, carrying the type of node the handle will resolve to if known at compile time. Since a symbol's `valueDeclaration` is only known to be of type `Declaration`, we'll need to do additional narrowing to use `file` as a `SourceFile` in the last example:

```ts
import { isSourceFile } from "typescript/ast";
// ...

const file = await moduleSymbol.valueDeclaration.resolve();
file?.statements;
//    ^^^^^^^^^^ Property 'statements' does not exist on type 'DeclarationBase'
assert(file && isSourceFile(file));
file.statements; // Ok
```

The same narrowing can be done on the handle itself, prior to resolving, with a `.Handle()` extension available on each node type guard:

```ts
import { isSourceFile } from "typescript/ast";
// ...

const moduleSymbol = await checker.getSymbolOfSourceFile("main.ts");
assert(moduleSymbol?.valueDeclaration && isSourceFile.Handle(moduleSymbol.valueDeclaration));
const file = await moduleSymbol.valueDeclaration.resolve();
file?.statements; // Ok
```

## Virtual file systems

In the TypeScript 6 API, many individual functions and constructors took “host” objects that could provide custom implementations for file system access. The TypeScript 7 API provides two customization points for file system access: one set of callbacks used across the entire API instance, and one way to provide file contents for a snapshot.

### API-wide callback file system

The `API` instance can be constructed with a set of file system callbacks that fully replace the native compiler's file system access for its full lifetime, across all its methods:

```ts
using api = new API({
  fs: {
    readFile: (fileName) => {
      // ...
    },
    fileExists: (fileName) => {
      // ...
    },
    directoryExists: (directoryName) => {
      // ...
    },
    getAccessibleEntries: (directoryName) => {
      // ...
    },
    stat: (path) => {
      // ...
    },
    realpath: (path) => {
      // ...
    },
    writeFile: (path, content) => {
      // ...
    },
    removeFile: (path) => {
      // ...
    },
  },
});
```

When `fs` callbacks are provided, the API server makes an IPC call to the client, invoking the corresponding callback, each time the native compiler would normally access the operating system's file system directly.

Every key of the `fs` object is required, but individual functions can be replaced with markers that enable special server-side behavior instead of making a server-to-client IPC call:

- `useOS` causes the native compiler to use the operating system file system instead of a client callback
- `error` causes the containing API call to throw or reject
- `noop` can be provided for `writeFile` and `removeFile` to silently do nothing
- `fakeStat` can be provided for `stat`, which will infer existence and file mode by using the configured `fileExists` and `directoryExists` instead
- `identity` can be provided for `realpath`

For example, to implement a custom override of `readFile` and ensure a file can never be written to disk, while allowing the default operating system behavior for everything else:

```ts
import { API } from "typescript/sync";
import { serverFS } from "typescript/fs";

using api = new API({
  fs: {
    // callback that does something special
    readFile: customReadFileImplementation,
    // ignore attempted writes and deletions
    writeFile: serverFS.noop,
    removeFile: serverFS.noop,

    // useOS for everything else
    fileExists: serverFS.useOS,
    directoryExists: serverFS.useOS,
    getAccessibleEntries: serverFS.useOS,
    stat: serverFS.useOS,
    realpath: serverFS.useOS,
  }
});
```

The same marker symbols can be returned from callbacks to delegate control back to the server:

```ts
import { API } from "typescript/sync";
import { serverFS } from "typescript/fs";

using api = new API({
  fs: {
    readFile: fileName => {
      if (shouldOverride(fileName)) {
        return overrideFileContents[fileName];
      }
      return serverFS.useOS;
    },
    // ...
```

Since IPC calls have a slight overhead per call, and creating a program often requires many file system operations, using a callback-based virtual file system is incredibly inefficient—if the full contents of what a snapshot build may access are known up front, it's much better to provide that in a single batch using the snapshot file system API.

### Snapshot file systems

Both `api.createSnapshot()` and `snapshot.update()` accept a `fileSystem` option that sends virtual file contents to the native compiler in a single request. A file system created with `createFileSystem()` or `createFileSystemWithLib()` is called a _full_ file system, because it exhaustively specifies all paths that exist:

```ts
import { API } from "typescript/sync";
import { createFileSystemWithLib } from "typescript/fs";

using api = new API();

using snapshot = api.createSnapshot({
  openProjects: ["/tsconfig.json"],
  fileSystem: createFileSystemWithLib(Object.entries({
    "/tsconfig.json": JSON.stringify({
      compilerOptions: { strict: true },
      include: ["src/**/*.ts"],
    }),
    "/src/main.ts": `export const version = "old";`,
    "/src/remove.ts": `export const remove = true;`,
  })),
});
```

Any paths outside the ones specified (and the compiler's default library files, in the case of `createFileSystemWithLib`), will appear not to exist to the native compiler as it builds the snapshot and queries the snapshot during any later requests.

Snapshot file systems are retained on the server across `snapshot.update()` calls. Rather than resending the entire project on every change, `createFileSystemLayer()` sends only the added, modified, or removed paths as an overlay on top of the previous snapshot's file system:

```ts
import { createFileSystemLayer } from "typescript/fs";

using updated = snapshot.update({
  ensurePrograms: true,
  fileSystem: createFileSystemLayer(
    Object.entries({
      "/src/main.ts": `export const version = "new";`,
      "/src/added.ts": `export const added = true;`,
    }),
    { removedPaths: ["/src/remove.ts"] },
  ),
});
```

`createFileSystemLayer` can also be used to create modifications on top of a snapshot without a previously applied full file system. In that case, the layer applies on top of the API's callback file system or the operating system's file system. For example, a file system layer could be used to override the contents of a tsconfig file before loading its project, leaving everything else as-is on disk:

```ts
import { API } from "typescript/sync";
import { createFileSystemLayer } from "typescript/fs";

using api = new API();

using snapshot = api.createSnapshot({
  openProjects: ["/home/ts/project/tsconfig.json"],
  fileSystem: createFileSystemLayer(Object.entries({
    "/home/ts/project/tsconfig.json": JSON.stringify({
      compilerOptions: { strict: true, noEmit: true },
      include: ["src"],
    }),
  })),
});
```

Both full file systems and layers accept a `symlinks` option for modeling symbolic links within the virtual file system. Setting `host: true` on a symlink routes its target through the host file system (the OS or callback file system), allowing a full file system to selectively mount directories from disk, such as `node_modules`, without giving up isolation elsewhere:

```ts
import { API } from "typescript/sync";
import { createFileSystemWithLib } from "typescript/fs";

using api = new API();

using snapshot = api.createSnapshot({
  openProjects: ["/virtual/tsconfig.json"],
  fileSystem: createFileSystemWithLib(
    Object.entries({
      "/virtual/tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, moduleResolution: "bundler" },
        include: ["src"],
      }),
      "/virtual/src/main.ts": `import { z } from "zod";\nexport const schema = z.string();`,
    }),
    {
      symlinks: {
        "/virtual/node_modules": { target: "/home/ts/project/node_modules", host: true },
      },
    },
  ),
});
```

## Performance, batching, and generators

TypeScript 7 is dramatically faster at core compilation work than TypeScript 6, especially for tasks that can be done in parallel—parsing, emitting, and to a degree, type checking. However, every cross-process API call pays an IPC round-trip cost that didn't exist in the TypeScript 6 API. Creating a program may now be an order of magnitude faster, but tiny cheap calls like `getSymbolAtLocation` are an order of magnitude slower. Whether an application is faster or slower overall after migrating to the TypeScript 7 API comes down to its balance between heavy, parallelizable compiler work and small, chatty API calls. Getting the best possible performance out of the API means finding strategies to shift that balance by minimizing the number of small requests. We've already discussed a few tips for this:

- **Use the sync API when possible.** It has lower per-request overhead and faster AST transfer than the async API, and usually achieves better batching.
- **Create and update programs together, and only when needed.** Everything passed to `createPrograms`, `reconfigurePrograms`, and `ensurePrograms` in the same `createSnapshot()` or `snapshot.update()` call run in parallel on the native server. Defer reconstructing dirty projects with `ensurePrograms` until you actually need them.
- **Use snapshot file systems instead of callback file systems.** A callback file system triggers an IPC round trip on every file system access during program construction, whereas a snapshot file system sends file contents in a single batch.

To measure how much time your application spends in the native compiler versus IPC transport overhead, construct `API` with `collectTiming: true` and call `api.getTimingInfo()`:

```ts
using api = new API({ collectTiming: true });
// ...run workload...
const { totals } = api.getTimingInfo();
console.log({
  requests: totals.requestCount,
  roundTripMs: totals.roundTripMs,
  serverTimeMs: totals.serverTimeMs,
  transportOverheadMs: totals.transportOverheadMs,
  bytesSent: totals.bytesSent,
  bytesReceived: totals.bytesReceived,
});
```

`totals` also tracks AST decoding (`sourceFilesFetched`, `nodesFetched`, and `nodesMaterialized`), and `recentRequests` breaks down the most recent requests individually. You can call `api.resetTimingInfo()` to isolate specific phases of a run, or set the `TS_API_TIMING_DIR` environment variable to enable timing collection without code changes and write a JSON report when the API is disposed.

If you see many requests and the `transportOverheadMs` estimation is high, you may be able to cut that time by batching small requests.

### Batching in the async API

The async API automatically batches all requests initiated on the same event-loop tick into a single IPC request. In practice, using `Promise.all` (instead of `await`ing inside a loop) is usually all you need:

```ts
const [typeA, typeB] = await Promise.all([
  checker.getTypeAtLocation(nodeA),
  checker.getTypeAtLocation(nodeB),
]);
```

### Batching in the sync API with generators

Because synchronous calls block immediately until they return a value, the sync API can't wait until the end of a tick to group calls together. Instead, it uses JavaScript generators.

Every IPC-call-making method on the sync API exposes a `.gen` property that returns a lazy generator instead of immediately sending a request. Passing generators to `api.batch()` executes them in lockstep, combining the requests yielded at each step into a single IPC batch before resuming each generator with its response. The sync equivalent of the `Promise.all` example above is:

```ts
const [typeA, typeB] = api.batch(
  checker.getTypeAtLocation.gen(nodeA),
  checker.getTypeAtLocation.gen(nodeB),
);
```

Just like you can compose `async` functions with `await`, you can compose `.gen` calls inside your own `function*` generators with `yield*`, and run them together with `api.batch()`:

```ts
function* getTypeAndSymbol(node: Node) {
  const type = yield* checker.getTypeAtLocation.gen(node);
  const symbol = yield* type.getSymbol.gen();
  return { type, symbol };
}

// Runs both generators in lockstep:
// - Round trip 1: both getTypeAtLocation requests
// - Round trip 2: both getSymbol requests
const [a, b] = api.batch(
  getTypeAndSymbol(nodeA),
  getTypeAndSymbol(nodeB),
);
```

`"typescript/sync"` also exports two helpers for coordinating sub-generators inside a custom generator:

- **`all(...generators)`** is the generator equivalent of `Promise.all`: it runs a set of sub-generators in lockstep and yields their tuple of results.
- **`defer(generator)`** is the generator equivalent of starting an unawaited promise: it schedules a sub-generator to run concurrently within the current `api.batch()` without blocking the caller or returning a value. This is useful for queueing independent work whose results are handled via side effects (such as reporting diagnostics).

```ts
import { all, defer } from "typescript/sync";

function* checkCallArguments(call: CallExpression) {
  const argTypes = yield* all(...call.arguments.map(arg => checker.getTypeAtLocation.gen(arg)));
  // ...inspect argTypes and record diagnostics
}

function* checkCalls(calls: readonly CallExpression[]) {
  for (const call of calls) {
    yield* defer(checkCallArguments(call));
  }
}

api.batch(checkCalls(callExpressions));
```

Here, `defer` queues every `checkCallArguments` generator up front, and `all` fans out the `getTypeAtLocation` requests for every argument, so all argument types across all calls in the file are fetched in a single IPC round trip.

## LSP integration

Normally, `new API()` spawns its own server child process. In an editor environment like VS Code, however, a TypeScript language server is already running, managing configured and inferred projects, caching programs, and tracking unsaved editor buffers. Rather than spawning a second compiler process and duplicating all of that work, the async API can connect directly to the running language server's API pipe with `API.fromLSPConnection({ pipe })`.

### Connecting from a VS Code extension

Because the API client and server must be version-matched, and a VS Code user may be running a workspace version of TypeScript rather than whatever version an extension was built against, third-party VS Code extensions should **not** import `"typescript/async"` directly from their own dependencies. Instead, add `"typescript"` as a `devDependency` for types from `"typescript/vscode"`, listen to the TypeScript extension's `onLanguageServerInitialized` event, and use the provided `TypeScriptSDK` to load the version-matched API client that shipped with the running server:

```ts
import * as vscode from "vscode";
import type { API } from "typescript/async";
import type { ExtensionAPI } from "typescript/vscode";

export async function activate(context: vscode.ExtensionContext) {
  const tsExtension = vscode.extensions.getExtension<ExtensionAPI>("TypeScriptTeam.native-preview");
  if (!tsExtension) return;

  const extensionAPI = await tsExtension.activate();
  let api: Promise<API<true>> | undefined;

  const closeCurrent = () => {
    void api?.then(a => a.close(), () => {});
    api = undefined;
  };

  const listener = extensionAPI.onLanguageServerInitialized(sdk => {
    // Discard any previous connection when the language server restarts
    closeCurrent();
    api = (async () => {
      const { API } = await sdk.importModule("typescript/async");
      const pipe = await sdk.initializeAPIConnection();
      return API.fromLSPConnection({ pipe });
    })();
  });

  context.subscriptions.push(listener, { dispose: closeCurrent });
}
```

`onLanguageServerInitialized` invokes your listener immediately if the language server is already running, and fires again whenever the server restarts (for example, if the user switches TypeScript versions). Any other subpath, such as `"typescript/ast"`, can also be loaded via `sdk.importModule(...)` so runtime helpers and enums match the running server.

### Connecting from a separate language server process

If your VS Code extension spawns its own language server process that needs to talk to the TypeScript API, that child process can't call `sdk.importModule()` directly. Instead, pass `sdk.packageJsonPath` and the pipe returned by `sdk.initializeAPIConnection()` in your server's `initializationOptions`, and use `createTypeScriptModuleLoader()` from `"typescript/vscode"` inside the server process to load the version-matched client without bundling it:

```ts
// server.ts
import { createTypeScriptModuleLoader } from "typescript/vscode";

connection.onInitialize(async params => {
  const { typescriptPackageJsonPath, typescriptAPIPipe } = params.initializationOptions;
  const loader = createTypeScriptModuleLoader(typescriptPackageJsonPath);
  const { API } = await loader.importModule("typescript/async");
  const api = await API.fromLSPConnection({ pipe: typescriptAPIPipe });
  // ...
});
```

### Reading and updating language server snapshots

An LSP-connected API instance exposes `api.getCurrentLanguageServerSnapshot()`, which returns a disposable snapshot reflecting the language server's current state, including open editor buffers and loaded projects:

```ts
async function inspectDocument(api: API<true>, uri: string) {
  await using snapshot = await api.getCurrentLanguageServerSnapshot();
  const project = await snapshot.getDefaultProjectForFile({ uri });
  const file = await project?.program.getSourceFile({ uri });
  // ...query project.program, project.checker, etc.
}
```

Connected API clients have intentionally limited ability to mutate the language server's canonical state. `api.getCurrentLanguageServerSnapshot(changes)` accepts project and file lifecycle changes (`openProjects`, `closeProjects`, `openFiles`, `closeFiles`), synthetic program management (`createPrograms`, `reconfigurePrograms`, `removePrograms`), and `ensurePrograms`, which are atomically adopted into the server's shared state. Opened files and projects are reference-counted across clients and the editor, so closing one only unloads it once nothing else is keeping it open.

Other updates, such as virtual `fileSystem` layers, `userPreferences`, `prepareAutoImports`, or `fileNotifications`, cannot be written into the language server's canonical state. Instead, you can call `snapshot.update()` on a snapshot returned by `getCurrentLanguageServerSnapshot()` to create an isolated clone that is never adopted by the server or visible to other connected clients:

```ts
// Adopted into the language server's canonical state:
await using lsSnapshot = await api.getCurrentLanguageServerSnapshot({
  openProjects: ["/home/ts/project/tsconfig.json"],
});

// Isolated clone: visible only to this client, never adopted by the server:
await using previewSnapshot = await lsSnapshot.update({
  ensurePrograms: true,
  fileSystem: createFileSystemLayer(Object.entries({
    "/home/ts/project/src/main.ts": modifiedSource,
  })),
});
```

This lets a tool start from the editor's warm, up-to-date projects and unsaved buffers while running speculative edits or custom configurations without affecting the user's editor experience.

## Notable feature changes

### Unified project system

In TypeScript 6, managing programs over time was split across two separate APIs: building programs directly with `ts.createProgram()`, where you tracked root files and compiler options yourself, and `ts.server.ProjectService`, which discovered `tsconfig.json` files from open files and managed projects with its own host and lifecycle model.

In TypeScript 7, both workflows are unified under snapshots. Every project inside a `Snapshot` is a `Project` exposing the same `.program`, `.checker`, and `.languageService` properties, and all projects share the same file caching, virtual file system, `fileNotifications`, and `ensurePrograms` update pipeline. A snapshot can contain any combination of three project kinds:

- **Configured projects**: Backed by a `tsconfig.json` or `jsconfig.json` file. Open and close them explicitly with `openProjects` / `closeProjects`, or implicitly by opening a file they include with `openFiles`. Look them up with `snapshot.getConfiguredProject(configFileName)` or `snapshot.getDefaultProjectForFile(file)`.
- **The inferred project**: A single project created automatically when any file opened with `openFiles` isn't included by an ancestor `tsconfig.json` or `jsconfig.json` (for example, a standalone script or a `.d.ts` file outside any project). A snapshot has at most one inferred project, shared by all open files that don't belong to a configured project. Look it up with `snapshot.getDefaultProjectForFile(file)` or `snapshot.operation.openedFiles`.
- **Synthetic projects**: Created directly from explicit `rootFiles` and `compilerOptions` without a config file, using `createPrograms`, `reconfigurePrograms`, and `removePrograms`. Access newly created programs via `snapshot.operation.createdPrograms`, and retrieve them in later snapshots with `snapshot.getProject(id)` or `snapshot.getProgram(id)`. Note that `getDefaultProjectForFile()` only considers configured and inferred projects, not synthetic projects.

```ts
import { API } from "typescript/sync";

using api = new API();

// Open files like an editor: the compiler searches ancestor directories for a
// tsconfig.json or jsconfig.json, falling back to an inferred project if none applies.
using s0 = api.createSnapshot({
  openFiles: ["/home/ts/project/src/main.ts", "/tmp/scratch.ts"],
});

const configuredProject = s0.operation.openedFiles[0].project;
const inferredProject = s0.operation.openedFiles[1].project;

// Mix explicit tsconfig projects, synthetic programs, and file lifecycle updates in one snapshot:
using s1 = s0.update({
  openProjects: ["/home/ts/other-project/tsconfig.json"],
  createPrograms: [{ rootFiles: ["/home/ts/generated/entry.ts"], compilerOptions }],
  closeFiles: ["/tmp/scratch.ts"],
});

const otherProject = s1.getConfiguredProject("/home/ts/other-project/tsconfig.json");
const syntheticProgram = s1.operation.createdPrograms[0];
```

Configured projects stay loaded as long as any `openProjects` or `openFiles` entry keeps them open, and are unloaded once the last referencing entry is closed. Because all three project kinds live side by side in the same snapshot, tools can choose explicit program creation, editor-style `openFiles` discovery, or both, while using the exact same `Project`, `Program`, `Checker`, and `LanguageService` APIs.

### Module resolution APIs

In TypeScript 6, standalone module resolution used `ts.resolveModuleName()`, and customizing how a program resolved imports meant implementing `resolveModuleNameLiterals` on a `CompilerHost`. In TypeScript 7, both use a disposable `ModuleResolver` created with `api.createModuleResolver(compilerOptions, options?)`.

#### Resolving module names

A `ModuleResolver` can resolve arbitrary module specifiers against the host file system or against an existing snapshot:

```ts
import { API, ModuleKind } from "typescript/sync";

using api = new API();
using resolver = api.createModuleResolver(compilerOptions);

// Resolve against the host file system:
const r1 = resolver.resolveModuleName("typescript", "/home/ts/project/src", ModuleKind.ESNext);

// Resolve against an existing snapshot (including its virtual file system):
const r2 = resolver.resolveModuleName("typescript", "/home/ts/project/src", ModuleKind.ESNext, { snapshot });
```

#### Customizing module resolution

`createModuleResolver()` supports two ways of overriding module resolution, which can be used independently or together:

- **`moduleResolutions`** supplies a static table of resolution overrides sent once to the native compiler, avoiding per-import IPC callbacks. Entries are matched by specificity (`containingDirectory` is more specific than `resolutionMode`). Set `fallback` to `"resolve"` to fall through to the callback or default resolver, or `"unresolved"` to treat any unlisted specifier as unresolved.
- **`resolveModuleName`** provides a callback invoked when a module isn't matched by `moduleResolutions` (requires `fallback: "resolve"` if both are provided).

```ts
using resolver = api.createModuleResolver(compilerOptions, {
  moduleResolutions: {
    fallback: "resolve",
    entries: [
      {
        // ESM-mode imports of "typescript" from /project
        moduleName: "typescript",
        containingDirectory: "/project",
        resolutionMode: ModuleKind.ESNext,
        result: { resolvedFileName: "/.cache/typescript-1/lib/typescript.d.ts" },
      },
      {
        // Any other import of "typescript"
        moduleName: "typescript",
        result: { resolvedFileName: "/.cache/typescript-2/lib/typescript.d.ts" },
      },
    ],
  },
  resolveModuleName: (moduleName, containingDirectory, resolutionMode) => {
    if (shouldCustomize(moduleName)) {
      return { resolvedFileName: "./custom-module.ts" };
    }
    return undefined;
  },
});
```

#### Providing a resolver to a program

A program created with `api.createProgram()` (or the `options` of an entry in `createPrograms` / `reconfigurePrograms`) can use a custom `ModuleResolver` to resolve imports during its construction:

```ts
using defaultResolver = api.createModuleResolver(compilerOptions);
using customResolver = api.createModuleResolver(compilerOptions, {
  moduleResolutions: {
    fallback: "resolve",
    entries: [/* ... */],
  },
  resolveModuleName: (moduleName, containingDirectory, resolutionMode, { snapshot }) => {
    if (shouldCustomize(moduleName)) {
      return { resolvedFileName: "./custom-module.ts" };
    }
    // During program construction, `snapshot` represents the in-progress snapshot build.
    // Forwarding it ensures `defaultResolver` sees the same file system contents and
    // records every touched file as a dependency for incremental invalidation.
    return defaultResolver.resolveModuleName(moduleName, containingDirectory, resolutionMode, { snapshot }).resolvedModule;
  },
});

using program = api.createProgram(rootNames, compilerOptions, {
  moduleResolver: customResolver,
});
```

### Emit API changes

#### Emitting directly to strings

In TypeScript 6, capturing emitted output in memory required passing a custom `writeFile` callback to `program.emit()`. In TypeScript 7, `Program` provides dedicated methods that return emitted text directly in an `EmitOutput` (`{ emitSkipped, diagnostics, outputFiles }`, where `outputFiles` maps each output path to `{ text, sourceFileName }`) without writing to the file system:

- **`program.emitToString(emitOnly?)`** emits the whole program using its configured compiler options (including source maps and declaration maps when enabled), optionally narrowed with `EmitOnly.OnlyJs` or `EmitOnly.OnlyDts`.
- **`program.getJavaScriptEmit(files)`** and **`program.getDeclarationEmit(files)`** produce JavaScript or declaration output for specific files regardless of project settings like `noEmit`, `declaration`, `emitDeclarationOnly`, or `noEmitOnError`.

```ts
import { EmitOnly } from "typescript/sync";

const dts = program.emitToString(EmitOnly.OnlyDts);
for (const [fileName, output] of dts.outputFiles) {
  console.log(fileName, output.text);
}

// Force JS output for a single file even if the project has `noEmit: true`:
const js = program.getJavaScriptEmit(["/home/ts/project/src/main.ts"]);
```

#### Emit with snapshot file systems

When a snapshot uses the host file system (including with a `createFileSystemLayer()` overlay on top of it), `program.emit()` writes emitted files through to the host (the OS or callback file system). When a snapshot uses a **full** virtual file system (`createFileSystem()` or `createFileSystemWithLib()`, even with layers applied on top), that file system remains immutable: `program.emit()` never writes to the host, and instead returns the emitted files as a filesystem layer in `result.fileSystem`. You can pass that layer straight into `snapshot.update()` to inspect or consume the emitted outputs in a follow-up snapshot:

```ts
const result = program.emit();
if (result.fileSystem) {
  using nextSnapshot = snapshot.update({
    fileSystem: result.fileSystem,
    openFiles: ["/out/main.js"],
  });
}
```

#### Printing ASTs and `EmitContext`

`api.printer.printNode()` and `api.printer.printFile()` print synthesized or modified ASTs back to source text. When generating or transforming code, you often also want control over how specific nodes are printed: adding synthetic comments, suppressing original source comments on a cloned or moved node, or toggling formatting behavior with `EmitFlags`. In TypeScript 6, helpers like `ts.setEmitFlags()` and `ts.addSyntheticLeadingComment()` stored that metadata directly on AST nodes. In TypeScript 7, AST nodes are immutable and shared across snapshots, so that metadata lives in a standalone, client-side `EmitContext` created with `api.printer.createEmitContext()` and passed to `printNode()` or `printFile()` via `{ emitContext }`.

For example, to clone a statement while replacing its outer leading and trailing source comments with a synthetic comment (keeping comments inside the statement and original line breaks intact):

```ts
import { SyntaxKind } from "typescript/ast";
import { getSynthesizedDeepClone } from "typescript/ast/clone";
import { updateSourceFile } from "typescript/ast/factory";

const emitContext = api.printer.createEmitContext();
const clonedStmt = emitContext.suppressLeadingAndTrailingComments(
  getSynthesizedDeepClone(sourceFile.statements[0]),
);
emitContext.addSyntheticLeadingComment(
  clonedStmt,
  SyntaxKind.SingleLineCommentTrivia,
  " Generated copy",
  /*hasTrailingNewLine*/ true,
  /*hasLeadingNewLine*/ false,
);

const updatedFile = updateSourceFile(sourceFile, [clonedStmt], sourceFile.endOfFileToken);
const printed = api.printer.printFile(updatedFile, {
  emitContext,
  preserveSourceNewlines: true,
});
```

### Everything else

If you're looking for a specific TypeScript 6 function, method, or property that isn't covered here, [apiDecisions.md](../../../tsc/testdata/apiDecisions.md) ([`release-7.1`](https://github.com/microsoft/TypeScript/blob/release-7.1/tsc/testdata/apiDecisions.md), [`main`](https://github.com/microsoft/TypeScript/blob/main/tsc/testdata/apiDecisions.md)) tracks individual APIs from TypeScript 6 that don't have a same-name counterpart in TypeScript 7, showing whether each one was mapped to a new API, intentionally omitted, or deferred.

