currentDirectory::/home/src/workspaces/project
useCaseSensitiveFileNames::true
Input::
//// [/home/src/workspaces/project/a.ts] *new* 
type Unwrap<T> = T extends infer U & { readonly brand: unknown } ? U : T;
export type Absolute<N extends number | bigint> = AbsoluteWorker<N extends object ? Unwrap<N> : N>;
type AbsoluteWorker<N extends number | bigint> = N extends bigint
    ? `${N}` extends `-${infer Magnitude extends bigint}` ? Magnitude : N
    : `${N}` extends `-${infer Magnitude extends number}` ? Magnitude : N;
export type Result = Absolute<-5>;
export const literal = "text";
export const anonymous = { a: 1 };
//// [/home/src/workspaces/project/tsconfig.json] *new* 
{
    "compilerOptions": {
        "strict": true,
        "noEmit": true
    }
}

tsc --generateTrace /home/src/workspaces/project/trace --singleThreaded
ExitStatus:: Success
Output::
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
{"pid":1,"tid":354130385,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"file:/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":354130385,"ph":"B","cat":"parse","ts":5,"name":"createSourceFile","args":{"path":"/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":354130385,"ph":"E","cat":"parse","ts":6,"name":"createSourceFile","args":{"path":"/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"program","ts":7,"name":"createProgram","args":{"configFilePath":"/home/src/workspaces/project/tsconfig.json"}},
{"pid":1,"tid":1,"ph":"B","cat":"bind","ts":8,"name":"bindSourceFiles"},
{"pid":1,"tid":354130385,"ph":"B","cat":"bind","ts":9,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":354130385,"ph":"E","cat":"bind","ts":10,"name":"bindSourceFile","args":{"path":"/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":181085097,"ph":"B","cat":"bind","ts":11,"name":"bindSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":181085097,"ph":"E","cat":"bind","ts":12,"name":"bindSourceFile","args":{"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"bind","ts":13,"name":"bindSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"check","ts":14,"name":"checkSourceFiles"},
{"pid":1,"tid":2,"ph":"M","cat":"__metadata","ts":1,"name":"thread_name","args":{"name":"checker:0"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":15,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":16,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/tslibs/TS/Lib/lib.es2026.full.d.ts"}},
{"pid":1,"tid":2,"ph":"B","cat":"check","ts":17,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":2,"ph":"E","cat":"check","ts":18,"name":"checkSourceFile","args":{"checkerId":0,"path":"/home/src/workspaces/project/a.ts"}},
{"pid":1,"tid":1,"ph":"E","cat":"check","ts":19,"name":"checkSourceFiles"},
{"pid":1,"tid":1,"ph":"B","cat":"emit","ts":20,"name":"emit"},
{"pid":1,"tid":1,"ph":"E","cat":"emit","ts":21,"name":"emit"}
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
{"id":87,"symbolName":"T","recursionId":79,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":13},"end":{"line":1,"character":14}},"flags":["TypeParameter"]},
{"id":88,"symbolName":"T","recursionId":79,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":13},"end":{"line":1,"character":14}},"flags":["TypeParameter"]},
{"id":89,"symbolName":"U","recursionId":80,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":34},"end":{"line":1,"character":35}},"flags":["TypeParameter"]},
{"id":90,"symbolName":"__type","recursionId":81,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":38},"end":{"line":1,"character":65}},"flags":["Object"],"display":"{ readonly brand: unknown; }"},
{"id":91,"recursionId":82,"intersectionTypes":[89,90],"flags":["Intersection"]},
{"id":92,"symbolName":"N","recursionId":83,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":2,"character":22},"end":{"line":2,"character":47}},"flags":["TypeParameter"]},
{"id":93,"symbolName":"N","recursionId":83,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":2,"character":22},"end":{"line":2,"character":47}},"flags":["TypeParameter"]},
{"id":94,"recursionId":84,"substitutionBaseType":93,"constraintType":28,"flags":["Substitution"]},
{"id":95,"symbolName":"__type","recursionId":81,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":38},"end":{"line":1,"character":65}},"flags":["Object"],"display":"{ readonly brand: unknown; }"},
{"id":96,"symbolName":"Unwrap","recursionId":85,"aliasTypeArguments":[87],"conditionalCheckType":88,"conditionalExtendsType":91,"conditionalTrueType":-1,"conditionalFalseType":-1,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":1},"end":{"line":1,"character":74}},"flags":["Conditional"]},
{"id":97,"symbolName":"__type","recursionId":81,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":38},"end":{"line":1,"character":65}},"flags":["Object"],"display":"{ readonly brand: unknown; }"},
{"id":98,"recursionId":86,"intersectionTypes":[89,97],"flags":["Intersection"]},
{"id":99,"symbolName":"Unwrap","recursionId":85,"aliasTypeArguments":[94],"conditionalCheckType":94,"conditionalExtendsType":98,"conditionalTrueType":89,"conditionalFalseType":94,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":1},"end":{"line":1,"character":74}},"flags":["Conditional"]},
{"id":100,"symbolName":"N","recursionId":87,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":3,"character":21},"end":{"line":3,"character":46}},"flags":["TypeParameter"]},
{"id":101,"symbolName":"N","recursionId":87,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":3,"character":21},"end":{"line":3,"character":46}},"flags":["TypeParameter"]},
{"id":102,"symbolName":"AbsoluteWorker","recursionId":88,"aliasTypeArguments":[100],"conditionalCheckType":101,"conditionalExtendsType":16,"conditionalTrueType":-1,"conditionalFalseType":-1,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":3,"character":1},"end":{"line":5,"character":75}},"flags":["Conditional"]},
{"id":103,"recursionId":89,"conditionalCheckType":93,"conditionalExtendsType":28,"conditionalTrueType":99,"conditionalFalseType":93,"flags":["Conditional"]},
{"id":104,"symbolName":"Absolute","recursionId":88,"aliasTypeArguments":[92],"conditionalCheckType":103,"conditionalExtendsType":16,"conditionalTrueType":-1,"conditionalFalseType":-1,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":2,"character":1},"end":{"line":2,"character":100}},"flags":["Conditional"]},
{"id":105,"recursionId":90,"unionTypes":[93,99],"flags":["Union"]},
{"id":106,"recursionId":89,"conditionalCheckType":92,"conditionalExtendsType":28,"conditionalTrueType":109,"conditionalFalseType":92,"flags":["Conditional"]},
{"id":107,"symbolName":"N","recursionId":83,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":2,"character":22},"end":{"line":2,"character":47}},"flags":["TypeParameter"]},
{"id":108,"recursionId":91,"substitutionBaseType":92,"constraintType":28,"flags":["Substitution"]},
{"id":109,"symbolName":"Unwrap","recursionId":85,"aliasTypeArguments":[108],"conditionalCheckType":108,"conditionalExtendsType":98,"conditionalTrueType":89,"conditionalFalseType":108,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":1,"character":1},"end":{"line":1,"character":74}},"flags":["Conditional"]},
{"id":110,"recursionId":92,"unionTypes":[92,109],"flags":["Union"]},
{"id":111,"recursionId":93,"substitutionBaseType":101,"constraintType":16,"flags":["Substitution"]},
{"id":112,"recursionId":94,"intersectionTypes":[16,101],"flags":["Intersection"]},
{"id":113,"recursionId":95,"flags":["TemplateLiteral"]},
{"id":114,"symbolName":"Magnitude","recursionId":96,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":4,"character":32},"end":{"line":4,"character":56}},"flags":["TypeParameter"]},
{"id":115,"recursionId":97,"flags":["TemplateLiteral"]},
{"id":116,"recursionId":98,"unionTypes":[13,14,15,16,17,19],"flags":["Union"]},
{"id":117,"recursionId":99,"flags":["TemplateLiteral"]},
{"id":118,"symbolName":"Magnitude","recursionId":100,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":5,"character":32},"end":{"line":5,"character":56}},"flags":["TypeParameter"]},
{"id":119,"recursionId":101,"flags":["TemplateLiteral"]},
{"id":120,"recursionId":102,"flags":["NumberLiteral"],"display":"5"},
{"id":121,"recursionId":103,"flags":["NumberLiteral"],"display":"5"},
{"id":122,"recursionId":104,"flags":["NumberLiteral"],"display":"-5"},
{"id":123,"recursionId":105,"flags":["NumberLiteral"],"display":"-5"},
{"id":124,"recursionId":106,"flags":["TemplateLiteral"]},
{"id":125,"recursionId":107,"conditionalCheckType":117,"conditionalExtendsType":119,"conditionalTrueType":-1,"conditionalFalseType":-1,"flags":["Conditional"]},
{"id":126,"recursionId":108,"flags":["StringLiteral"],"display":"\"-5\""},
{"id":127,"recursionId":109,"flags":["StringLiteral"],"display":"\"5\""},
{"id":128,"recursionId":110,"flags":["StringLiteral"],"display":"\"text\""},
{"id":129,"recursionId":111,"flags":["StringLiteral"],"display":"\"text\""},
{"id":130,"recursionId":112,"flags":["NumberLiteral"],"display":"1"},
{"id":131,"recursionId":113,"flags":["NumberLiteral"],"display":"1"},
{"id":132,"symbolName":"__object","recursionId":114,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":8,"character":26},"end":{"line":8,"character":34}},"flags":["Object"],"display":"{ a: number; }"},
{"id":133,"symbolName":"__object","recursionId":115,"firstDeclaration":{"path":"/home/src/workspaces/project/a.ts","start":{"line":8,"character":26},"end":{"line":8,"character":34}},"flags":["Object"],"display":"{ a: number; }"}]


