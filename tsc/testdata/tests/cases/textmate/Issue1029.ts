/**
 * @typeParam T description
 * @typeParam {string} U constrained
 */
function id<T, U extends string>(x: T, y: U) {
    return [x, y];
}
