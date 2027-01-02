currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/repro.ts] *new* 
export enum keys {
    KEY,
    "QuoteKey",
    "\u0041",
    "#Key",
}

export const user = {
    [keys.KEY]: 0,
    [keys.QuoteKey]: "1",
    [keys["A"]]: "2",
    [keys["#Key"]]: "3",
};
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "declaration": true,
        "emitDeclarationOnly": true,
        "target": "es2022",
        "module": "esnext",
    },
    "files": ["./repro.ts"],
}

tsc --p tsconfig.json
ExitStatus:: Success
Output::
//// [/home/src/tslibs/TS/Lib/lib.es2022.full.d.ts] *Lib*
/// <reference no-default-lib="true"/>
interface Boolean {}
interface Function {}
interface CallableFunction {}
interface NewableFunction {}
interface IArguments {}
interface Number { toExponential: any; }
interface Object {}
interface RegExp {}
interface String { charAt: any; }
interface Array<T> { length: number; [n: number]: T; }
interface ReadonlyArray<T> {}
interface SymbolConstructor {
    (desc?: string | number): symbol;
    for(name: string): symbol;
    readonly toStringTag: symbol;
}
declare var Symbol: SymbolConstructor;
interface Symbol {
    readonly [Symbol.toStringTag]: string;
}
declare const console: { log(msg: any): void; };
//// [/home/src/workspaces/project/repro.d.ts] *new* 
export declare enum keys {
    KEY = 0,
    "QuoteKey" = 1,
    "\u0041" = 2,
    "#Key" = 3
}
export declare const user: {
    [keys.KEY]: number;
    [keys.QuoteKey]: string;
    [keys.A]: string;
    [keys["#Key"]]: string;
};


