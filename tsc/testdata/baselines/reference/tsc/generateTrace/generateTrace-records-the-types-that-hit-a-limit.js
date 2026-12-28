currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/crossProduct.ts] *new* 
type D = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type T = `${D}${D}${D}${D}${D}${D}`;
//// [/home/src/workspaces/project/recursive.ts] *new* 
interface A<T> { x: A<{ v: T }>; y: T }
interface B<T> { x: B<{ v: T }>; y: T }
declare const a: A<string>;
export const b: B<string> = a;
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "strict": true,
        "noEmit": true
    }
}

tsc --generateTrace /home/src/workspaces/project/trace --singleThreaded
ExitStatus:: DiagnosticsPresent_OutputsGenerated
Output::
[96mcrossProduct.ts[0m:[93m2[0m:[93m17[0m - [91merror[0m[90m TS2590: [0mExpression produces a union type that is too complex to represent.

[7m2[0m export type T = `${D}${D}${D}${D}${D}${D}`;
[7m [0m [91m                ~~~~~~~~~~~~~~~~~~~~~~~~~~[0m


Found 1 error in crossProduct.ts[90m:2[0m

//// [/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts] *Lib*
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
//// [/home/src/workspaces/project/trace/legend.json] *new* 
[
  {
    "configFilePath": "/home/src/workspaces/project/tsconfig.json",
    "tracePath": "/home/src/workspaces/project/trace/trace.json",
    "typesPath": "/home/src/workspaces/project/trace/types_0.json",
    "checkerId": 0
  }
]
//// [/home/src/workspaces/project/trace/trace.json] *new* 
[
{"pid":1,"tid":1,"ph":"M","cat":"__metadata","ts":1,"name":"process_name","args":{"name":"tsc"}},
{"pid":1,"tid":1,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"Main"}},
{"pid":1,"tid":1,"ph":"M","cat":"disabled-by-default-devtools.timeline","ts":1,"name":"TracingStartedInBrowser"},
{"pid":1,"tid":1,"ph":"B","cat":"program","ts":2,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/project/tsconfig.json"}},
{"pid":1,"tid":181085097,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"B","cat":"parse","ts":3,"name":"createSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"E","cat":"parse","ts":4,"name":"createSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":192888097,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":192888097,"ph":"B","cat":"parse","ts":5,"name":"createSourceFile","args":{"path":"/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":192888097,"ph":"E","cat":"parse","ts":6,"name":"createSourceFile","args":{"path":"/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":721688658,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":721688658,"ph":"B","cat":"parse","ts":7,"name":"createSourceFile","args":{"path":"/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":721688658,"ph":"E","cat":"parse","ts":8,"name":"createSourceFile","args":{"path":"/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"program","ts":9,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/project/tsconfig.json"}},
{"pid":1,"tid":1,"ph":"B","cat":"bind","ts":10,"name":"bindSourceFiles"},
{"pid":1,"tid":192888097,"ph":"B","cat":"bind","ts":11,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":192888097,"ph":"E","cat":"bind","ts":12,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":721688658,"ph":"B","cat":"bind","ts":13,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":721688658,"ph":"E","cat":"bind","ts":14,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":181085097,"ph":"B","cat":"bind","ts":15,"name":"bindSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"E","cat":"bind","ts":16,"name":"bindSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"bind","ts":17,"name":"bindSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"check","ts":18,"name":"checkSourceFiles"},
{"pid":1,"tid":2,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"checker:0"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":19,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":20,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":21,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":2,"ph":"I","cat":"checkTypes","ts":22,"name":"checkCrossProductUnion_DepthLimit","s":"g","args":{"checkerId":0,"size":1000000,"typeIds":[106,106,106,106,106,106]}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":23,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/project/crossProduct.ts"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":24,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":2,"ph":"I","cat":"checkTypes","ts":25,"name":"recursiveTypeRelatedTo_DepthLimit","s":"g","args":{"checkerId":0,"depth":4,"sourceId":133,"sourceIdStack":[120,125,129,133],"targetDepth":4,"targetId":131,"targetIdStack":[121,123,127,131]}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":26,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/project/recursive.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"check","ts":27,"name":"checkSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"emit","ts":28,"name":"emit"},
{"pid":1,"tid":1,"ph":"E","cat":"emit","ts":29,"name":"emit"}
]

//// [/home/src/workspaces/project/trace/types_0.json] *new* 
[{"id":1,"intrinsicName":"any","recursionId":0,"flags":["Any"]},
{"id":2,"intrinsicName":"any","recursionId":1,"flags":["Any"]},
{"id":3,"intrinsicName":"any","recursionId":2,"flags":["Any"]},
{"id":4,"intrinsicName":"any","recursionId":3,"flags":["Any"]},
{"id":5,"intrinsicName":"error","recursionId":4,"flags":["Any"]},
{"id":6,"intrinsicName":"unresolved","recursionId":5,"flags":["Any"]},
{"id":7,"intrinsicName":"any","recursionId":6,"flags":["Any"]},
{"id":8,"intrinsicName":"intrinsic","recursionId":7,"flags":["Any"]},
{"id":9,"intrinsicName":"unknown","recursionId":8,"flags":["Unknown"]},
{"id":10,"intrinsicName":"undefined","recursionId":9,"flags":["Undefined"]},
{"id":11,"intrinsicName":"undefined","recursionId":10,"flags":["Undefined"]},
{"id":12,"intrinsicName":"undefined","recursionId":11,"flags":["Undefined"]},
{"id":13,"intrinsicName":"null","recursionId":12,"flags":["Null"]},
{"id":14,"intrinsicName":"string","recursionId":13,"flags":["String"]},
{"id":15,"intrinsicName":"number","recursionId":14,"flags":["Number"]},
{"id":16,"intrinsicName":"bigint","recursionId":15,"flags":["BigInt"]},
{"id":17,"recursionId":16,"flags":["BooleanLiteral"],"display":"false"},
{"id":18,"recursionId":17,"flags":["BooleanLiteral"],"display":"false"},
{"id":19,"recursionId":18,"flags":["BooleanLiteral"],"display":"true"},
{"id":20,"recursionId":19,"flags":["BooleanLiteral"],"display":"true"},
{"id":21,"recursionId":20,"unionTypes":[17,19],"flags":["Boolean","Union"]},
{"id":22,"intrinsicName":"symbol","recursionId":21,"flags":["ESSymbol"]},
{"id":23,"intrinsicName":"void","recursionId":22,"flags":["Void"]},
{"id":24,"intrinsicName":"never","recursionId":23,"flags":["Never"]},
{"id":25,"intrinsicName":"never","recursionId":24,"flags":["Never"]},
{"id":26,"intrinsicName":"never","recursionId":25,"flags":["Never"]},
{"id":27,"intrinsicName":"never","recursionId":26,"flags":["Never"]},
{"id":28,"intrinsicName":"object","recursionId":27,"flags":["NonPrimitive"]},
{"id":29,"recursionId":28,"unionTypes":[14,15],"flags":["Union"]},
{"id":30,"recursionId":29,"unionTypes":[14,15,22],"flags":["Union"]},
{"id":31,"recursionId":30,"unionTypes":[15,16],"flags":["Union"]},
{"id":32,"recursionId":31,"flags":["TemplateLiteral"]},
{"id":33,"recursionId":32,"unionTypes":[10,13,14,15,16,17,19],"flags":["Union"]},
{"id":34,"intrinsicName":"never","recursionId":33,"flags":["Never"]},
{"id":35,"recursionId":34,"flags":["Object"],"display":"{}"},
{"id":36,"recursionId":35,"flags":["Object"],"display":"{}"},
{"id":37,"recursionId":36,"flags":["Object"],"display":"{}"},
{"id":38,"symbolName":"__type","recursionId":37,"flags":["Object"],"display":"{}"},
{"id":39,"recursionId":38,"flags":["Object"],"display":"{}"},
{"id":40,"recursionId":39,"unionTypes":[10,13,39],"flags":["Union"]},
{"id":41,"recursionId":40,"flags":["Object"],"display":"{}"},
{"id":42,"recursionId":41,"flags":["Object"],"display":"{}"},
{"id":43,"recursionId":42,"flags":["Object"],"display":"{}"},
{"id":44,"recursionId":43,"flags":["Object"],"display":"{}"},
{"id":45,"recursionId":44,"flags":["Object"],"display":"{}"},
{"id":46,"recursionId":45,"flags":["TypeParameter"]},
{"id":47,"recursionId":46,"flags":["TypeParameter"]},
{"id":48,"recursionId":47,"flags":["StringLiteral"],"display":"\"\""},
{"id":49,"recursionId":48,"flags":["NumberLiteral"],"display":"0"},
{"id":50,"recursionId":49,"flags":["BigIntLiteral"],"display":"0n"},
{"id":51,"recursionId":50,"flags":["StringLiteral"],"display":"\"bigint\""},
{"id":52,"recursionId":51,"flags":["StringLiteral"],"display":"\"boolean\""},
{"id":53,"recursionId":52,"flags":["StringLiteral"],"display":"\"function\""},
{"id":54,"recursionId":53,"flags":["StringLiteral"],"display":"\"number\""},
{"id":55,"recursionId":54,"flags":["StringLiteral"],"display":"\"object\""},
{"id":56,"recursionId":55,"flags":["StringLiteral"],"display":"\"string\""},
{"id":57,"recursionId":56,"flags":["StringLiteral"],"display":"\"symbol\""},
{"id":58,"recursionId":57,"flags":["StringLiteral"],"display":"\"undefined\""},
{"id":59,"recursionId":58,"unionTypes":[51,52,53,54,55,56,57,58],"flags":["Union"]},
{"id":60,"symbolName":"IArguments","recursionId":59,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":6,"character":1},"end":{"line":6,"character":24}},"flags":["Object"]},
{"id":61,"symbolName":"globalThis","recursionId":60,"flags":["Object"],"display":"typeof globalThis"},
{"id":62,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[63],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":63,"symbolName":"T","recursionId":62,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":17},"end":{"line":11,"character":18}},"flags":["TypeParameter"]},
{"id":64,"symbolName":"Array","recursionId":61,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["TypeParameter"]},
{"id":65,"symbolName":"Object","recursionId":63,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":8,"character":1},"end":{"line":8,"character":20}},"flags":["Object"]},
{"id":66,"symbolName":"Function","recursionId":64,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":3,"character":1},"end":{"line":3,"character":22}},"flags":["Object"]},
{"id":67,"symbolName":"CallableFunction","recursionId":65,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":4,"character":1},"end":{"line":4,"character":30}},"flags":["Object"]},
{"id":68,"symbolName":"NewableFunction","recursionId":66,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":5,"character":1},"end":{"line":5,"character":29}},"flags":["Object"]},
{"id":69,"symbolName":"String","recursionId":67,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":10,"character":1},"end":{"line":10,"character":34}},"flags":["Object"]},
{"id":70,"symbolName":"Number","recursionId":68,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":7,"character":1},"end":{"line":7,"character":41}},"flags":["Object"]},
{"id":71,"symbolName":"Boolean","recursionId":69,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":2,"character":1},"end":{"line":2,"character":21}},"flags":["Object"]},
{"id":72,"symbolName":"RegExp","recursionId":70,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":9,"character":1},"end":{"line":9,"character":20}},"flags":["Object"]},
{"id":73,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[1],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":74,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[2],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":75,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[76],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":76,"symbolName":"T","recursionId":72,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":25},"end":{"line":12,"character":26}},"flags":["TypeParameter"]},
{"id":77,"symbolName":"ReadonlyArray","recursionId":71,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["TypeParameter"]},
{"id":78,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[1],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":79,"symbolName":"Array","recursionId":61,"instantiatedType":62,"typeArguments":[63,64],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":11,"character":1},"end":{"line":11,"character":55}},"flags":["Object"]},
{"id":80,"recursionId":73,"flags":["StringLiteral"],"display":"\"length\""},
{"id":81,"symbolName":"ReadonlyArray","recursionId":71,"instantiatedType":75,"typeArguments":[76,77],"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":12,"character":1},"end":{"line":12,"character":30}},"flags":["Object"]},
{"id":82,"symbolName":"SymbolConstructor","recursionId":74,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":13,"character":1},"end":{"line":17,"character":2}},"flags":["Object"]},
{"id":83,"recursionId":75,"unionTypes":[10,14,15],"flags":["Union"]},
{"id":84,"symbolName":"toStringTag","recursionId":76,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":16,"character":5},"end":{"line":16,"character":34}},"flags":["UniqueESSymbol"]},
{"id":85,"symbolName":"Symbol","recursionId":77,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":18,"character":13},"end":{"line":18,"character":38}},"flags":["Object"]},
{"id":86,"symbolName":"__type","recursionId":78,"firstDeclaration":{"path":"/home/src/tslibs/ts/lib/lib.es2026.full.d.ts","start":{"line":22,"character":24},"end":{"line":22,"character":48}},"flags":["Object"],"display":"{ log(msg: any): void; }"},
{"id":87,"recursionId":79,"flags":["NumberLiteral"],"display":"0"},
{"id":88,"recursionId":80,"flags":["NumberLiteral"],"display":"1"},
{"id":89,"recursionId":81,"flags":["NumberLiteral"],"display":"1"},
{"id":90,"recursionId":82,"flags":["NumberLiteral"],"display":"2"},
{"id":91,"recursionId":83,"flags":["NumberLiteral"],"display":"2"},
{"id":92,"recursionId":84,"flags":["NumberLiteral"],"display":"3"},
{"id":93,"recursionId":85,"flags":["NumberLiteral"],"display":"3"},
{"id":94,"recursionId":86,"flags":["NumberLiteral"],"display":"4"},
{"id":95,"recursionId":87,"flags":["NumberLiteral"],"display":"4"},
{"id":96,"recursionId":88,"flags":["NumberLiteral"],"display":"5"},
{"id":97,"recursionId":89,"flags":["NumberLiteral"],"display":"5"},
{"id":98,"recursionId":90,"flags":["NumberLiteral"],"display":"6"},
{"id":99,"recursionId":91,"flags":["NumberLiteral"],"display":"6"},
{"id":100,"recursionId":92,"flags":["NumberLiteral"],"display":"7"},
{"id":101,"recursionId":93,"flags":["NumberLiteral"],"display":"7"},
{"id":102,"recursionId":94,"flags":["NumberLiteral"],"display":"8"},
{"id":103,"recursionId":95,"flags":["NumberLiteral"],"display":"8"},
{"id":104,"recursionId":96,"flags":["NumberLiteral"],"display":"9"},
{"id":105,"recursionId":97,"flags":["NumberLiteral"],"display":"9"},
{"id":106,"symbolName":"D","recursionId":98,"unionTypes":[49,88,90,92,94,96,98,100,102,104],"firstDeclaration":{"path":"/home/src/workspaces/project/crossproduct.ts","start":{"line":1,"character":1},"end":{"line":1,"character":48}},"flags":["Union"]},
{"id":107,"recursionId":99,"unionTypes":[13,14,15,16,17,19],"flags":["Union"]},
{"id":108,"symbolName":"T","recursionId":100,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":13},"end":{"line":1,"character":14}},"flags":["TypeParameter"]},
{"id":109,"symbolName":"A","recursionId":101,"instantiatedType":109,"typeArguments":[108],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]},
{"id":110,"symbolName":"A","recursionId":101,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["TypeParameter"]},
{"id":111,"symbolName":"A","recursionId":101,"instantiatedType":109,"typeArguments":[108,110],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]},
{"id":112,"symbolName":"__type","recursionId":102,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":23},"end":{"line":1,"character":31}},"flags":["Object"],"display":"{ v: T; }"},
{"id":113,"symbolName":"A","recursionId":103,"instantiatedType":109,"typeArguments":[112],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]},
{"id":114,"symbolName":"T","recursionId":104,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":13},"end":{"line":2,"character":14}},"flags":["TypeParameter"]},
{"id":115,"symbolName":"B","recursionId":105,"instantiatedType":115,"typeArguments":[114],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":116,"symbolName":"B","recursionId":105,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["TypeParameter"]},
{"id":117,"symbolName":"B","recursionId":105,"instantiatedType":115,"typeArguments":[114,116],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":118,"symbolName":"__type","recursionId":106,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":23},"end":{"line":2,"character":31}},"flags":["Object"],"display":"{ v: T; }"},
{"id":119,"symbolName":"B","recursionId":107,"instantiatedType":115,"typeArguments":[118],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":120,"symbolName":"A","recursionId":108,"instantiatedType":109,"typeArguments":[14],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]},
{"id":121,"symbolName":"B","recursionId":109,"instantiatedType":115,"typeArguments":[14],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":122,"symbolName":"__type","recursionId":106,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":23},"end":{"line":2,"character":31}},"flags":["Object"],"display":"{ v: string; }"},
{"id":123,"symbolName":"B","recursionId":105,"instantiatedType":115,"typeArguments":[122],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":124,"symbolName":"__type","recursionId":102,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":23},"end":{"line":1,"character":31}},"flags":["Object"],"display":"{ v: string; }"},
{"id":125,"symbolName":"A","recursionId":101,"instantiatedType":109,"typeArguments":[124],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]},
{"id":126,"symbolName":"__type","recursionId":106,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":23},"end":{"line":2,"character":31}},"flags":["Object"],"display":"{ v: { v: string; }; }"},
{"id":127,"symbolName":"B","recursionId":105,"instantiatedType":115,"typeArguments":[126],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":128,"symbolName":"__type","recursionId":102,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":23},"end":{"line":1,"character":31}},"flags":["Object"],"display":"{ v: { v: string; }; }"},
{"id":129,"symbolName":"A","recursionId":101,"instantiatedType":109,"typeArguments":[128],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]},
{"id":130,"symbolName":"__type","recursionId":106,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":23},"end":{"line":2,"character":31}},"flags":["Object"],"display":"{ v: { v: { v: string; }; }; }"},
{"id":131,"symbolName":"B","recursionId":105,"instantiatedType":115,"typeArguments":[130],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":2,"character":1},"end":{"line":2,"character":40}},"flags":["Object"]},
{"id":132,"symbolName":"__type","recursionId":102,"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":23},"end":{"line":1,"character":31}},"flags":["Object"],"display":"{ v: { v: { v: string; }; }; }"},
{"id":133,"symbolName":"A","recursionId":101,"instantiatedType":109,"typeArguments":[132],"firstDeclaration":{"path":"/home/src/workspaces/project/recursive.ts","start":{"line":1,"character":1},"end":{"line":1,"character":40}},"flags":["Object"]}]


