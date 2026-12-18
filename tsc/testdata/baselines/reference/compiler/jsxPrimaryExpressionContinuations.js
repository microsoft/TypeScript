//// [tests/cases/compiler/jsxPrimaryExpressionContinuations.tsx] ////

//// [globals.d.ts]
declare const React: any;
declare namespace JSX {
    interface IntrinsicElements { item: {}; }
    interface Element {
        [key: number]: number[];
        <T>(arg: T): T;
        Base: new () => object;
    }
}

//// [multiline.tsx]
let key = 0;
const assigned = <item />
    [key] = [1];
const called = <item></item>
    (1);
const tagged = <></>
    `text`;
const typedCall = <item /><number>(1);
function precedes(other: JSX.Element) {
    return <item /> < other;
}
class Derived extends <item />.Base {}

<item />;
[key] = [2];

//// [inline.jsx]
<item />[0] = [1];
typeof <item></item>(1);
<></>`text`;

//// [adjacent.tsx]
const callLike = <item /><item>(text)</item>;
const multiline = <item /><item>
    text
</item>;


//// [multiline.js]
"use strict";
let key = 0;
const assigned = React.createElement("item", null)[key] = [1];
const called = React.createElement("item", null)(1);
const tagged = React.createElement(React.Fragment, null) `text`;
const typedCall = React.createElement("item", null)(1);
function precedes(other) {
    return React.createElement("item", null) < other;
}
class Derived extends React.createElement("item", null).Base {
}
React.createElement("item", null);
[key] = [2];
//// [inline.js]
"use strict";
React.createElement("item", null)[0] = [1];
typeof React.createElement("item", null)(1);
React.createElement(React.Fragment, null) `text`;
//// [adjacent.js]
"use strict";
const callLike = (React.createElement("item", null), React.createElement("item", null, "(text)"));
const multiline = (React.createElement("item", null), React.createElement("item", null, "text"));
