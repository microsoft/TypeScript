//// [tests/cases/compiler/conflictMarkerDiff3Trivia3.tsx] ////

//// [conflictMarkerDiff3Trivia3.tsx]
declare namespace JSX {
    interface Element {
        __jsxElement: true;
    }
    interface IntrinsicElements {
        div: { children?: string };
    }
}

const x =
<<<<<<< HEAD
<div>left
||||||| merged common ancestors
<div>base
=======
<div>theirs
>>>>>>> Branch-a
</div>;


//// [conflictMarkerDiff3Trivia3.jsx]
"use strict";
const x = <div>left
</div>;
