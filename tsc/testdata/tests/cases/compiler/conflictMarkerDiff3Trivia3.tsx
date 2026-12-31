// @target: es2015
// @jsx: preserve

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
