// @strict: true
// @declaration: true
// @emitDeclarationOnly: true
export function f() {
    return class {
        constructor(public x = 1, y: string) {}
    };
}
export const g = () => class {
    constructor(public x = 1, y: string) {}
};
