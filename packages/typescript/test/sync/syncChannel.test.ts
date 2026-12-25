import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { Worker } from "node:worker_threads";
import { SyncRpcChannel } from "../../src/api/syncChannel.ts";

test("failed channel construction cleans up its child", { skip: process.platform === "win32" }, async t => {
    for (const failure of ["stdout handle", "stdin handle", "invalid fd", "pause", "child unref"] as const) {
        await t.test(failure, async t => {
            const childProcess = process.getBuiltinModule("node:child_process");
            const spawn = childProcess.spawn;
            const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"]);
            t.after(() => {
                child.stdout.destroy();
                child.stdin.destroy();
                child.kill();
            });

            const error = new Error("initialization failed");
            if (failure === "pause" || failure === "child unref") {
                if (failure === "pause") {
                    t.mock.method(child.stdout, "pause", () => {
                        throw error;
                    });
                }
                else {
                    t.mock.method(child, "unref", () => {
                        throw error;
                    });
                }
            }
            else {
                const stream = failure === "stdin handle" ? child.stdin : child.stdout;
                Object.defineProperty(stream, "_handle", {
                    configurable: true,
                    get() {
                        delete (stream as unknown as { _handle?: unknown; })._handle;
                        return failure === "invalid fd" ? { fd: -1 } : undefined;
                    },
                });
            }

            t.mock.method(childProcess, "spawn", () => child);
            assert.throws(
                () => new SyncRpcChannel("unused", []),
                failure === "invalid fd" ? /could not obtain pipe file descriptors/ : failure.endsWith("handle") ? TypeError : error,
            );
            assert.equal(child.killed, true);
            assert.equal(child.stdout.destroyed, true);
            assert.equal(child.stdin.destroyed, true);
            await once(child, "close");
        });
    }
});

test("closing a channel reaps its child before the worker exits", { skip: process.platform === "win32" }, async () => {
    const workerScript = `
        const { once } = require("node:events");
        const { parentPort, workerData } = require("node:worker_threads");
        const childProcess = process.getBuiltinModule("node:child_process");
        import(workerData).then(async ({ SyncRpcChannel }) => {
            const child = childProcess.spawn(process.execPath, ["-e", \`
                // Let the worker exit first if it isn't waiting for the child.
                process.on("SIGTERM", () => setTimeout(() => process.exit(0), 100));
                setTimeout(() => process.exit(1), 5000);
                process.stdout.write("ready");
            \`]);
            await once(child.stdout, "data");
            childProcess.spawn = () => child;
            child.once("exit", code => parentPort.postMessage(code));
            new SyncRpcChannel("unused", []).close();
        });
    `;
    const worker = new Worker(workerScript, {
        eval: true,
        workerData: new URL("../../src/api/syncChannel.ts", import.meta.url).href,
    });

    const childExitCodes: number[] = [];
    worker.on("message", code => childExitCodes.push(code));
    assert.deepEqual(await once(worker, "exit"), [0]);
    assert.deepEqual(childExitCodes, [0]);
});
