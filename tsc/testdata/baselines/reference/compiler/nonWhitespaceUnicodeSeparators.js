//// [tests/cases/compiler/nonWhitespaceUnicodeSeparators.ts] ////

//// [a.ts]
varnel;
var​zwsp;
var᠎mvs;
var a = 1;var b = 2;
var c = 1;​var d = 2;

//// [b.js]
varnel;
var​zwsp;

//// [c.tsx]
declare var React: any;
declare namespace JSX { interface IntrinsicElements { [x: string]: any } }
const x = <div>
    ​text​
</div>;
const y = <div>
    text
</div>;


//// [a.js]
"use strict";
var nel;
var zwsp;
var mvs;
var a = 1;
var b = 2;
var c = 1;
var d = 2;
//// [b.js]
"use strict";
var nel;
var zwsp;
//// [c.js]
"use strict";
const x = React.createElement("div", null, "\u200Btext\u200B");
const y = React.createElement("div", null, "\u0085text\u0085");
