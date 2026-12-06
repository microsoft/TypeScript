// @target: es2015,es2016
// @noTypesAndSymbols: true

class Base {
    get value() { return 1; }
    set value(v: number) {}
    method() { return this.value; }
}

class Derived extends Base {
    async readAndCall() {
        const read = async (value = super["value"]) => value;
        const call = async () => (async () => super["method"]())();
        super.value = 2;
        return [await read(), await call()];
    }

    readAfterArrowAssignment() {
        const read = async () => super["value"];
        const write = async () => { super["value"] = 2; };
        return write().then(read);
    }

    async withDefault(read = async () => super["value"]) {
        super.value = 2;
        return read();
    }

    async readOnly() {
        const read = async () => super["value"];
        return read();
    }
}
