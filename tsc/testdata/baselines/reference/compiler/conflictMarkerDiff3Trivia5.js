//// [tests/cases/compiler/conflictMarkerDiff3Trivia5.tsx] ////

//// [conflictMarkerDiff3Trivia5.tsx]
declare namespace JSX {
    interface Element {
        __jsxElement: true;
    }
    interface IntrinsicElements {
        div: { children?: string };
    }
}

const x = <div>
before
<<<<<<< HEAD
selected
||||||| merged common ancestors
base
</div>
=======
theirs
</div>
>>>>>>> Branch-a
after
</div>;


//// [conflictMarkerDiff3Trivia5.jsx]
"use strict";
const x = <div>
before
selected
after
</div>;
