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
