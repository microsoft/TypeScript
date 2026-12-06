// @strict: true
// @noEmit: true

// Relating generic signatures must keep the type parameters of different signatures distinct.

namespace returnsOuter {
    // The h of X<M> returns the M of the enclosing h.
    interface X<T> {
        h<M>(a: M, b: T): [X<M>, T];
    }
    interface Y<T> {
        h<M>(a: M, b: T): [Y<M>, M | string];
    }
    declare let x: X<string>;
    const y: Y<string> = x; // Error
}

namespace sourceReturnsOuter {
    // The source's inner returns the T of outer, the target's inner returns its own T.
    interface SourceOuter<Tag> {
        outer<T>(value: T, tag: Tag): SourceInner<T, Tag>;
    }
    interface TargetOuter<Tag> {
        outer<T>(value: T, tag: Tag): TargetInner<T, Tag>;
    }
    interface SourceInner<A, Tag> {
        inner<T>(value: T, tag: Tag): A;
    }
    interface TargetInner<A, Tag> {
        inner<T>(value: T, tag: Tag): T;
    }
    declare let source: SourceOuter<0>;
    const target: TargetOuter<0> = source; // Error
}

namespace boundByOuter {
    // Bound is constrained to the T of outer, and the source's inner returns Bound.
    interface SourceOuter<Tag> {
        outer<T>(value: T, tag: Tag): SourceMiddle<T, Tag>;
    }
    interface TargetOuter<Tag> {
        outer<T>(value: T, tag: Tag): TargetMiddle<T, Tag>;
    }
    interface SourceMiddle<A, Tag> {
        middle<Bound extends A>(value: Bound, tag: Tag): SourceInner<Bound, Tag>;
    }
    interface TargetMiddle<A, Tag> {
        middle<Bound extends A>(value: Bound, tag: Tag): TargetInner<Bound, Tag>;
    }
    interface SourceInner<A, Tag> {
        inner<T>(value: T, captured: A, tag: Tag): A;
    }
    interface TargetInner<A, Tag> {
        inner<T>(value: T, captured: A, tag: Tag): T;
    }
    declare let source: SourceOuter<0>;
    const target: TargetOuter<0> = source; // Error
}

namespace boundBySibling {
    // B is constrained to A in both signatures.
    interface Source<K> {
        backward<A, B extends A>(value: A, sub: B, key: K): B;
    }
    interface Target<K> {
        backward<A, B extends A>(value: A, sub: B, key: K): A;
    }
    declare let source: Source<0>;
    const target: Target<0> = source;
}
