function* g() {
    throw /foo/;
    yield /bar/;
}
async function h() {
    await /baz/;
}
export default /qux/;
