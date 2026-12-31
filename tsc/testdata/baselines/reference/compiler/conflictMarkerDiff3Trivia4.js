//// [tests/cases/compiler/conflictMarkerDiff3Trivia4.tsx] ////

//// [conflictMarkerDiff3Trivia4.tsx]
declare namespace JSX {
    interface Element {
        __jsxElement: true;
    }
    interface IntrinsicElements {
        div: { children?: string };
    }
}

const selectedElement = <div>
<<<<<<< HEAD
selected
</div>;
const selectedValue = 1;
||||||| merged common ancestors
const discarded = <div>base</div>;
=======
const discarded = <div>theirs</div>;
>>>>>>> Branch-a
const shared = 2;


//// [conflictMarkerDiff3Trivia4.jsx]
"use strict";
const selectedElement = <div>
selected
</div>;
const selectedValue = 1;
const shared = 2;
