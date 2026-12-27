//// [tests/cases/compiler/lateBoundIndexSignatureMergedClassDeclarationEmit.ts] ////

//// [a.ts]
declare const x: string;
declare const z: string;
class C { [x]: number = 1; static [z]: boolean = true; }

//// [b.ts]
declare const y: string;
declare const w: string;
interface C { [y]: string }
declare namespace C { const q: number; }




//// [a.d.ts]
declare const x: string;
declare const z: string;
declare class C {
    static [z]: boolean;
    [x]: number;
}
//// [b.d.ts]
declare const y: string;
declare const w: string;
interface C {
}
declare namespace C {
    const q: number;
}
