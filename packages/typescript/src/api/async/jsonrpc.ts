// Only vscode-jsonrpc's environment-neutral core is imported here. Its Node
// entry point loads Node modules at import time, which would prevent this
// package from being loaded or bundled for other environments, so the Node
// runtime layer it would install is provided below instead.
import {
    AbstractMessageBuffer,
    createMessageConnection,
    Disposable,
    type MessageConnection,
    NullLogger,
    RAL,
    ReadableStreamMessageReader,
    WriteableStreamMessageWriter,
} from "../../../vendor/vscode-jsonrpc/lib/common/api.js";

export { type MessageConnection, RequestType } from "../../../vendor/vscode-jsonrpc/lib/common/api.js";

class MessageBuffer extends AbstractMessageBuffer {
    protected emptyBuffer(): Uint8Array {
        return Buffer.allocUnsafe(0);
    }

    protected fromString(value: string, encoding: RAL.MessageBufferEncoding): Uint8Array {
        return Buffer.from(value, encoding);
    }

    protected toString(value: Uint8Array, encoding: RAL.MessageBufferEncoding): string {
        return value instanceof Buffer ? value.toString(encoding) : new TextDecoder(encoding).decode(value);
    }

    protected asNative(buffer: Uint8Array, length?: number): Uint8Array {
        if (length === undefined) {
            return buffer instanceof Buffer ? buffer : Buffer.from(buffer);
        }
        return buffer instanceof Buffer ? buffer.subarray(0, length) : Buffer.from(buffer.buffer, buffer.byteOffset, length);
    }

    protected allocNative(length: number): Uint8Array {
        return Buffer.allocUnsafe(length);
    }
}

interface EventSource {
    on(event: string, listener: (...args: any[]) => void): unknown;
    off(event: string, listener: (...args: any[]) => void): unknown;
}

// eslint-disable-next-line no-restricted-syntax -- Node writable callbacks may use null for no error.
type WriteCallback = (error: Error | null | undefined) => void;

interface WritableStream extends EventSource {
    write(data: Uint8Array, callback: WriteCallback): unknown;
    write(data: string, encoding: RAL.MessageBufferEncoding, callback: WriteCallback): unknown;
    end(): unknown;
}

function listen(stream: EventSource, event: string, listener: (...args: any[]) => void): Disposable {
    stream.on(event, listener);
    return Disposable.create(() => stream.off(event, listener));
}

let installed = false;

function installRuntime(): void {
    if (installed) return;
    installed = true;
    RAL.install({
        crypto: {
            randomUUID: () => globalThis.crypto.randomUUID(),
        },
        messageBuffer: {
            create: encoding => new MessageBuffer(encoding),
        },
        applicationJson: {
            encoder: {
                name: "application/json",
                encode: async (message, options) => Buffer.from(JSON.stringify(message, undefined, 0), options.charset),
            },
            decoder: {
                name: "application/json",
                decode: async (buffer, options) =>
                    JSON.parse(
                        buffer instanceof Buffer ? buffer.toString(options.charset) : new TextDecoder(options.charset).decode(buffer),
                    ),
            },
        },
        console,
        timer: {
            setTimeout(callback, ms, ...args) {
                const handle = setTimeout(callback, ms, ...args);
                return { dispose: () => clearTimeout(handle) };
            },
            setImmediate(callback, ...args) {
                const handle = setImmediate(callback, ...args);
                return { dispose: () => clearImmediate(handle) };
            },
            setInterval(callback, ms, ...args) {
                const handle = setInterval(callback, ms, ...args);
                return { dispose: () => clearInterval(handle) };
            },
        },
    });
}

/** Creates a JSON-RPC connection over Node.js streams. */
export function createStreamConnection(readable: EventSource, writable: WritableStream): MessageConnection {
    installRuntime();
    const reader = new ReadableStreamMessageReader({
        onClose: listener => listen(readable, "close", listener),
        onError: listener => listen(readable, "error", listener),
        onEnd: listener => listen(readable, "end", listener),
        onData: listener => listen(readable, "data", listener),
    });
    const writer = new WriteableStreamMessageWriter({
        onClose: listener => listen(writable, "close", listener),
        onError: listener => listen(writable, "error", listener),
        onEnd: listener => listen(writable, "end", listener),
        write: (data: Uint8Array | string, encoding?: RAL.MessageBufferEncoding) =>
            new Promise<void>((resolve, reject) => {
                const callback: WriteCallback = error => error ? reject(error) : resolve();
                if (typeof data === "string") {
                    writable.write(data, encoding ?? "utf-8", callback);
                }
                else {
                    writable.write(data, callback);
                }
            }),
        end: () => writable.end(),
    });
    const connection = createMessageConnection(reader, writer, NullLogger);
    connection.onClose(() => connection.dispose());
    return connection;
}
