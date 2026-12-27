// @strict: true
// @noEmit: true
class C {
    x;
    constructor() {
        throw new Error();
    }
}
const c: string = new C().x;
