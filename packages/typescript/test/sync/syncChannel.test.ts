import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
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
