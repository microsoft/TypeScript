//// [tests/cases/compiler/parameterPropertyInitializerImplicitUndefinedDeclarationEmit.ts] ////

//// [parameterPropertyInitializerImplicitUndefinedDeclarationEmit.ts]
export function f() {
    return class {
        constructor(public x = 1, y: string) {}
    };
}
export const g = () => class {
    constructor(public x = 1, y: string) {}
};




//// [parameterPropertyInitializerImplicitUndefinedDeclarationEmit.d.ts]
export declare function f(): {
    new (x: number, y: string): {
        x: number;
    };
};
export declare const g: () => {
    new (x: number, y: string): {
        x: number;
    };
};
