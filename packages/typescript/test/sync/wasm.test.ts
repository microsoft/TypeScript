import { wasmURL } from "@typescript/typescript-wasip1-wasm";
import { API as SyncAPI } from "@typescript/typescript/sync";
import {
    instantiateWasm,
    instantiateWasmSync,
    WasmTransport,
} from "@typescript/typescript/wasm";
import binaryen from "binaryen";
import assert from "node:assert";
import { spawn } from "node:child_process";
import {
    mkdir,
    mkdtemp,
    open,
    readFile,
    rm,
    writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
    describe,
    test,
} from "node:test";
import { WASI } from "node:wasi";
import { serverFS } from "../../src/api/fs.ts";

describe("API over WebAssembly", () => {
    test("publishes its library file list", async () => {
        const libFilesURL = new URL("libFiles.json", wasmURL);
        const libFiles = JSON.parse(await readFile(libFilesURL, "utf8")) as string[];
        assert.ok(libFiles.includes("lib.d.ts"));
        assert.ok(libFiles.includes("lib.es5.d.ts"));
        assert.ok(libFiles.every(file => !file.includes("/")));
    });

    test("implements reactor stdio descriptor lifecycle", () => {
        const WebAssembly = (globalThis as any).WebAssembly;
        const output: string[] = [];
        const module = binaryen.parseText(`
            (module
                (import "wasi_snapshot_preview1" "fd_close" (func $fd_close (param i32) (result i32)))
                (import "wasi_snapshot_preview1" "fd_fdstat_get" (func $fd_fdstat_get (param i32 i32) (result i32)))
                (import "wasi_snapshot_preview1" "fd_write" (func $fd_write (param i32 i32 i32 i32) (result i32)))
                (memory (export "memory") 1)
                (func (export "typescript_initialize"))
                (func (export "write_stdout") (param $pointer i32) (param $length i32) (result i32)
                    (i32.store (i32.const 0) (local.get $pointer))
                    (i32.store (i32.const 4) (local.get $length))
                    (call $fd_write (i32.const 1) (i32.const 0) (i32.const 1) (i32.const 8))
                )
                (func (export "close_stdout") (result i32)
                    (call $fd_close (i32.const 1))
                )
                (func (export "stat_stdout") (result i32)
                    (call $fd_fdstat_get (i32.const 1) (i32.const 16))
                )
                (data (i32.const 32) "\\e2\\82")
            )
        `);
        const instance = instantiateWasmSync(
            new WebAssembly.Module(module.emitBinary()),
            { stdout: (text: string) => output.push(text) },
        );
        const exports = instance.exports as {
            write_stdout(pointer: number, length: number): number;
            close_stdout(): number;
            stat_stdout(): number;
        };

        assert.strictEqual(exports.write_stdout(32, 0), 0);
        assert.deepStrictEqual(output, []);
        assert.strictEqual(exports.write_stdout(32, 2), 0);
        assert.deepStrictEqual(output, []);
        assert.strictEqual(exports.close_stdout(), 0);
        assert.deepStrictEqual(output, ["\uFFFD"]);
        assert.strictEqual(exports.write_stdout(32, 0), 8);
        assert.strictEqual(exports.stat_stdout(), 8);
        assert.strictEqual(exports.close_stdout(), 8);
        module.dispose();
    });

    test("runs the compiler command from the same module", async () => {
        const WebAssembly = (globalThis as any).WebAssembly;
        const directory = await mkdtemp(path.join(tmpdir(), "typescript-wasip1-"));
        try {
            const stdoutPath = path.join(directory, "stdout");
            const stdout = await open(stdoutPath, "w+");
            try {
                const wasi = new WASI({
                    version: "preview1",
                    args: ["tsc.wasm", "--version"],
                    env: { PWD: "/" },
                    preopens: { "/": process.cwd() },
                    stdout: stdout.fd,
                    returnOnExit: true,
                });
                const module = await WebAssembly.compile(await readFile(wasmURL));
                const instance = await WebAssembly.instantiate(module, {
                    wasi_snapshot_preview1: wasi.wasiImport,
                });
                assert.strictEqual(wasi.start(instance), 0);
            }
            finally {
                await stdout.close();
            }
            assert.match(await readFile(stdoutPath, "utf8"), /^Version \d+\.\d+\.\d+/);
        }
        finally {
            await rm(directory, { recursive: true });
        }
    });

    test("keeps paths resolved below the working directory in the compiler namespace", async () => {
        const WebAssembly = (globalThis as any).WebAssembly;
        const directory = await mkdtemp(path.join(tmpdir(), "typescript-wasip1-"));
        try {
            const root = path.join(directory, "root");
            // Windows cannot create a directory named like a drive.
            const projects = ["^/~ts-uri~/memfs/host/project", ...process.platform === "win32" ? [] : ["c:/project"]];
            for (const project of projects) {
                const projectDir = path.join(root, project);
                await mkdir(path.join(projectDir, "node_modules", "pkg"), { recursive: true });
                // Node's WASI cannot list directories on Windows.
                await writeFile(path.join(projectDir, "tsconfig.json"), `{ "compilerOptions": { "noEmit": true, "noLib": true, "types": [] }, "files": ["index.ts"] }`);
                await writeFile(path.join(projectDir, "index.ts"), `import { x } from "pkg";`);
                await writeFile(path.join(projectDir, "node_modules", "pkg", "package.json"), `{ "name": "pkg", "types": "index.d.ts" }`);
                await writeFile(path.join(projectDir, "node_modules", "pkg", "index.d.ts"), `export declare const x: number;`);
            }
            const module = await WebAssembly.compile(await readFile(wasmURL));
            // The same directories named by absolute paths stay POSIX paths.
            for (const project of [...projects, ...projects.map(project => `/${project}`)]) {
                const stdoutPath = path.join(directory, "stdout");
                const stdout = await open(stdoutPath, "w+");
                let exitCode: number | undefined;
                try {
                    const wasi = new WASI({
                        version: "preview1",
                        args: ["tsc.wasm", "-p", project, "--listFilesOnly"],
                        env: { PWD: "/" },
                        preopens: { "/": root },
                        stdout: stdout.fd,
                        returnOnExit: true,
                    });
                    const instance = await WebAssembly.instantiate(module, {
                        wasi_snapshot_preview1: wasi.wasiImport,
                    });
                    exitCode = wasi.start(instance);
                }
                finally {
                    await stdout.close();
                }
                const output = await readFile(stdoutPath, "utf8");
                assert.strictEqual(exitCode, 0, `tsc -p ${project} failed:\n${output}`);
                const outputFiles = output.trim().split("\n");
                outputFiles.sort();
                assert.deepStrictEqual(
                    outputFiles,
                    [`${project}/index.ts`, `${project}/node_modules/pkg/index.d.ts`],
                );
            }
        }
        finally {
            await rm(directory, { recursive: true });
        }
    });

    test("waits for LSP stdin without repeatedly reading", { timeout: 10_000 }, async t => {
        const childSource = `
            import { readFileSync } from "node:fs";
            import { WASI } from "node:wasi";
            const wasi = new WASI({
                version: "preview1",
                args: ["tsc.wasm", "--lsp", "--stdio"],
                env: { PWD: "/" },
                preopens: { "/": process.cwd() },
                returnOnExit: true,
            });
            let reads = 0;
            const imports = {
                ...wasi.wasiImport,
                fd_read(...args) {
                    if (++reads > 500) throw new Error("stdin was read repeatedly while idle");
                    return wasi.wasiImport.fd_read(...args);
                },
            };
            const module = await WebAssembly.compile(readFileSync(new URL(${JSON.stringify(wasmURL.toString())})));
            const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: imports });
            process.exitCode = wasi.start(instance);
        `;
        const child = spawn(process.execPath, ["--input-type=module", "-e", childSource], {
            cwd: process.cwd(),
            stdio: ["pipe", "pipe", "pipe"],
        });
        t.after(() => {
            if (child.exitCode == undefined && child.signalCode == undefined) child.kill("SIGKILL");
        });
        let stdout = Buffer.alloc(0);
        let stderr = "";
        const responses = new Set<unknown>();
        const send = (message: object) => {
            const json = JSON.stringify({ jsonrpc: "2.0", ...message });
            child.stdin.write(`Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`);
        };
        child.stdout.on("data", (chunk: Buffer) => {
            stdout = Buffer.concat([stdout, chunk]);
            while (true) {
                const headerEnd = stdout.indexOf("\r\n\r\n");
                if (headerEnd < 0) return;
                const length = Number(/Content-Length: (\d+)/.exec(stdout.subarray(0, headerEnd).toString())![1]);
                const bodyStart = headerEnd + 4;
                if (stdout.length < bodyStart + length) return;
                const message = JSON.parse(stdout.subarray(bodyStart, bodyStart + length).toString());
                stdout = stdout.subarray(bodyStart + length);
                if (!message.method) responses.add(message.id);
                // eslint-disable-next-line no-restricted-syntax -- JSON-RPC responses require a result.
                else if (message.id != undefined) send({ id: message.id, result: null });
            }
        });
        child.stderr.setEncoding("utf8");
        child.stderr.on("data", chunk => stderr += chunk);
        const waitForResponse = async (id: number) => {
            while (!responses.has(id) && child.exitCode == undefined && !t.signal.aborted) {
                await new Promise(resolve => setTimeout(resolve, 10));
            }
            assert.ok(responses.has(id), `no response to request ${id}\n${stderr}`);
        };

        // Each request arrives after the server has gone idle waiting for stdin.
        await new Promise(resolve => setTimeout(resolve, 250));
        send({
            id: 1,
            method: "initialize",
            params: {
                // eslint-disable-next-line no-restricted-syntax -- LSP permits a null process ID.
                processId: null,
                capabilities: {},
                // eslint-disable-next-line no-restricted-syntax -- LSP requires null for an absent root URI.
                rootUri: null,
                // eslint-disable-next-line no-restricted-syntax -- Null means no workspace folders are configured.
                workspaceFolders: null,
            },
        });
        await waitForResponse(1);
        send({ method: "initialized", params: {} });
        await new Promise(resolve => setTimeout(resolve, 250));
        send({ id: 2, method: "shutdown" });
        await waitForResponse(2);
        child.stdin.end();
        // eslint-disable-next-line no-restricted-syntax -- Node reports a null exit code when a process is killed by a signal.
        const exitCode = child.exitCode ?? await new Promise<number | null>(resolve => child.once("exit", resolve));
        assert.strictEqual(exitCode, 0, stderr);
    });

    test("waits for API stdin without repeatedly reading", { timeout: 10_000 }, async t => {
        const childSource = `
            import { readFileSync } from "node:fs";
            import { WASI } from "node:wasi";
            const wasi = new WASI({
                version: "preview1",
                args: ["tsc.wasm", "--api"],
                env: { PWD: "/" },
                preopens: { "/": process.cwd() },
                returnOnExit: true,
            });
            let reads = 0;
            const imports = {
                ...wasi.wasiImport,
                fd_read(...args) {
                    if (++reads > 50) throw new Error("stdin was read repeatedly while idle");
                    return wasi.wasiImport.fd_read(...args);
                },
            };
            const module = await WebAssembly.compile(readFileSync(new URL(${JSON.stringify(wasmURL.toString())})));
            const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: imports });
            process.exitCode = wasi.start(instance);
        `;
        const child = spawn(process.execPath, ["--input-type=module", "-e", childSource], {
            cwd: process.cwd(),
            stdio: ["pipe", "pipe", "pipe"],
        });
        t.after(() => {
            if (child.exitCode == undefined && child.signalCode == undefined) child.kill("SIGKILL");
        });
        let stderr = "";
        child.stderr.setEncoding("utf8");
        child.stderr.on("data", chunk => stderr += chunk);

        await new Promise(resolve => setTimeout(resolve, 250));
        child.stdin.end();
        // eslint-disable-next-line no-restricted-syntax -- Node reports a null exit code when a process is killed by a signal.
        const exitCode = child.exitCode ?? await new Promise<number | null>(resolve => child.once("exit", resolve));
        assert.strictEqual(exitCode, 0, stderr);
    });

    test("enforces reactor transport invariants", async () => {
        const WebAssembly = (globalThis as any).WebAssembly;
        const module = await WebAssembly.compile(
            await readFile(wasmURL),
        );
        assert.deepStrictEqual(
            [...new Set(WebAssembly.Module.imports(module).map((value: { module: string; }) => value.module))],
            ["wasi_snapshot_preview1"],
        );
        // Hosts call _initialize automatically, which would break the command entry point.
        assert.ok(!WebAssembly.Module.exports(module).some((value: { name: string; }) => value.name === "_initialize"));
        const instance = await instantiateWasm(module, { stdout: undefined, stderr: undefined });

        const emittedFiles = new Map<string, string>();
        const transport: WasmTransport = new WasmTransport({
            instance,
            cwd: "/",
            fs: {
                directoryExists: serverFS.useOS,
                fileExists: serverFS.useOS,
                getAccessibleEntries: serverFS.useOS,
                readFile: serverFS.useOS,
                realpath: serverFS.useOS,
                stat: serverFS.useOS,
                removeFile: serverFS.useOS,
                writeFile(path, data) {
                    // Callbacks may make nested requests, as with a separate server process.
                    assert.strictEqual(transport.requestSync("echo", "nested"), "nested");
                    emittedFiles.set(path, data);
                },
            },
        });
        const api = new SyncAPI({ transport });
        assert.strictEqual(transport.requestSync("echo", "text"), "text");
        assert.deepStrictEqual(
            transport.requestBinarySync("echo", new Uint8Array([1, 2, 3])),
            new Uint8Array([1, 2, 3]),
        );

        const rawContent = '\uFEFFconst lone = "\uD800";';
        transport.setFile("/raw.ts", rawContent);
        assert.strictEqual(transport.readFile("/raw.ts"), rawContent);
        transport.removeFile("/raw.ts");

        transport.setFile("/tsconfig.json", `{ "compilerOptions": { "emitBOM": true } }`);
        transport.setFile("/src/index.ts", "export const value = 42 as const;");
        const snapshot = api.createSnapshot({
            openFiles: ["/src/index.ts"],
            fileNotifications: {
                changed: ["/tsconfig.json", "/src/index.ts"],
                deleted: [],
            },
        });
        const project = snapshot.getDefaultProjectForFile("/src/index.ts");
        assert.ok(project);
        assert.throws(
            () => new WasmTransport({ instance }),
            /session already created/,
        );
        assert.deepStrictEqual(project.program.emit(), {
            diagnostics: [],
            emitSkipped: false,
            emittedFiles: ["/src/index.js"],
            fileSystem: undefined,
        });
        assert.strictEqual(emittedFiles.get("/src/index.js"), "\uFEFFexport const value = 42;\n");
        assert.strictEqual(transport.requestSync("echo", "after callback"), "after callback");

        assert.throws(
            () => transport.setFileSystem(undefined),
            /must be configured before the first request/,
        );

        api.close();

        const secondTransport = new WasmTransport({ instance, cwd: "/" });
        const second = new SyncAPI({ transport: secondTransport });
        assert.strictEqual(secondTransport.requestSync("echo", "recreated"), "recreated");
        second.close();
    });

    test("poisons transport and reactor instance when an export throws", async () => {
        const makeMockInstance = (onReceive: () => number) => {
            const memory = { buffer: new ArrayBuffer(1024) };
            const calls: string[] = [];
            const response = new TextEncoder().encode("cb{}");
            new Uint8Array(memory.buffer).set(response, 512);
            const instance = {
                exports: {
                    memory,
                    create_session() {
                        calls.push("create_session");
                        return 0;
                    },
                    start_session() {
                        calls.push("start_session");
                        return 0;
                    },
                    close_session() {
                        calls.push("close_session");
                    },
                    get_request_buffer() {
                        return 0;
                    },
                    send_message() {
                        calls.push("send_message");
                        return 0;
                    },
                    receive_message() {
                        calls.push("receive_message");
                        return onReceive();
                    },
                    set_file() {
                        calls.push("set_file");
                        return 0;
                    },
                    read_file() {
                        calls.push("read_file");
                        return 2;
                    },
                    remove_file() {
                        calls.push("remove_file");
                        return 0;
                    },
                    response_ptr() {
                        return 512;
                    },
                    response_len() {
                        return response.length;
                    },
                    response_method_len() {
                        return 2;
                    },
                },
            };
            return { instance, calls };
        };

        // Synchronous request: export throws RangeError (e.g. stack overflow)
        const syncError = new RangeError("Maximum call stack size exceeded");
        const syncMock = makeMockInstance(() => {
            throw syncError;
        });
        const syncTransport = new WasmTransport({ instance: syncMock.instance });
        assert.throws(() => syncTransport.requestSync("echo", "hi"), error => error === syncError);

        const callsAfterThrow = syncMock.calls.length;
        assert.throws(
            () => syncTransport.requestSync("echo", "again"),
            error => error instanceof Error && /unusable after an unhandled exception/.test(error.message) && error.cause === syncError,
        );
        syncTransport.close();
        assert.throws(
            () => new WasmTransport({ instance: syncMock.instance }),
            error => error instanceof Error && /unusable after an unhandled exception/.test(error.message) && error.cause === syncError,
        );
        assert.strictEqual(syncMock.calls.length, callsAfterThrow);

        // Async callback continuation: second receive_message throws
        const asyncError = new RangeError("Maximum call stack size exceeded");
        let receiveCount = 0;
        const asyncMock = makeMockInstance(() => {
            receiveCount++;
            if (receiveCount === 1) return 6; // MessageType.Call
            throw asyncError;
        });
        const asyncTransport = new WasmTransport({ instance: asyncMock.instance });
        asyncTransport.registerCallback("cb", async () => "ok");
        await assert.rejects(
            () => Promise.resolve(asyncTransport.request("echo", "hi")),
            error => error === asyncError,
        );
        const asyncCallsAfterThrow = asyncMock.calls.length;
        asyncTransport.close();
        assert.strictEqual(asyncMock.calls.length, asyncCallsAfterThrow);

        // Async callback continuation: pump() throws outside callExport() (thenable.then throws)
        const thenableError = new Error("broken thenable");
        let thenableReceiveCount = 0;
        const thenableMock = makeMockInstance(() => {
            thenableReceiveCount++;
            if (thenableReceiveCount <= 2) return 6; // MessageType.Call
            return 0;
        });
        const thenableTransport = new WasmTransport({ instance: thenableMock.instance });
        let callbackCount = 0;
        thenableTransport.registerCallback("cb", () => {
            callbackCount++;
            if (callbackCount === 1) return Promise.resolve("ok");
            return {
                then() {
                    throw thenableError;
                },
            };
        });
        await assert.rejects(
            () => Promise.resolve(thenableTransport.request("echo", "hi")),
            error => error === thenableError,
        );
        thenableTransport.close();

        // Second transport constructor traps on an active instance: existing transport's
        // pending request rejects with the original error and never re-enters exports
        const sharedError = new RangeError("constructor trap");
        const sharedMock = makeMockInstance(() => 6); // MessageType.Call
        const existingTransport = new WasmTransport({ instance: sharedMock.instance });
        existingTransport.registerCallback("cb", () => new Promise(() => {}));
        const pendingRequest = Promise.resolve(existingTransport.request("echo", "pending"));

        const origCreateSession = sharedMock.instance.exports.create_session;
        sharedMock.instance.exports.create_session = () => {
            sharedMock.calls.push("create_session");
            throw sharedError;
        };
        assert.throws(() => new WasmTransport({ instance: sharedMock.instance }), error => error === sharedError);
        sharedMock.instance.exports.create_session = origCreateSession;

        await assert.rejects(() => pendingRequest, error => error === sharedError);

        const sharedCallsAfterThrow = sharedMock.calls.length;
        assert.throws(
            () => existingTransport.requestSync("echo", "again"),
            error => error instanceof Error && /unusable after an unhandled exception/.test(error.message) && error.cause === sharedError,
        );
        existingTransport.close();
        assert.strictEqual(sharedMock.calls.length, sharedCallsAfterThrow);
    });
});
