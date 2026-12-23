// @jsx: react
// @allowJs: true
// @checkJs: true
// @outDir: out
// @noTypesAndSymbols: true

// @filename: globals.d.ts
declare const React: any;
declare namespace JSX {
    interface IntrinsicElements { item: {}; }
    interface Element {
        [key: number]: number[];
        <T>(arg: T): T;
        Base: new () => object;
    }
}

// @filename: multiline.tsx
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

// @filename: inline.jsx
<item />[0] = [1];
typeof <item></item>(1);
<></>`text`;

// @filename: adjacent.tsx
const callLike = <item /><item>(text)</item>;
const multiline = <item /><item>
    text
</item>;
