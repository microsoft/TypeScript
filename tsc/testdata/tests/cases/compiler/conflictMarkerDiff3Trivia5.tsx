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
