import type * as vscode from "vscode";

export function getLanguageForUri(uri: vscode.Uri): string | undefined {
    const dot = uri.path.lastIndexOf(".");
    const ext = dot === -1 ? "" : uri.path.slice(dot);
    switch (ext) {
        case ".ts":
        case ".mts":
        case ".cts":
            return "typescript";
        case ".js":
        case ".mjs":
        case ".cjs":
            return "javascript";
        case ".tsx":
            return "typescriptreact";
        case ".jsx":
            return "javascriptreact";
        default:
            return undefined;
    }
}
