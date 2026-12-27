//// [tests/cases/compiler/expandoFunctionDestructuringShadowing.ts] ////

//// [expandoFunctionDestructuringShadowing.ts]
export function objectLoop(m: any[]) {
    function r() {}
    for (const { r } of m) {
        r.uri = 1;
    }
    return r;
}

export function arrayLoop(m: any[][]) {
    async function r() {}
    for (const [k, r] of m) {
        r.uri = 1;
    }
    return r;
}

export function nestedBlock(m: any) {
    const r = () => {};
    {
        const { r } = m;
        {
            r.uri = 1;
        }
    }
    return r;
}

export function r() {}
for (const { r } of [] as any[]) {
    r.uri = 1;
}
{
    r.real = 1;
}
{
    type r = number;
    {
        r.typeOnly = 1;
    }
}

export function nestedExpando() {
    {
        const r = () => {};
        {
            r.uri = 1;
        }
        return r;
    }
}




//// [expandoFunctionDestructuringShadowing.d.ts]
export declare function objectLoop(m: any[]): () => void;
export declare function arrayLoop(m: any[][]): () => Promise<void>;
export declare function nestedBlock(m: any): () => void;
export declare function r(): void;
export declare namespace r {
    var real: number;
    var typeOnly: number;
}
export declare function nestedExpando(): {
    (): void;
    uri: number;
};
