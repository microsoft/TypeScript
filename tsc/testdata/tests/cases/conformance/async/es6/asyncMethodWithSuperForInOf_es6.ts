// @target: ES6
// @lib: esnext
// @noEmitHelpers: true
class A {
    get x(): any {
        return 1;
    }
    set x(v: any) {
    }
}

class B extends A {
    async propertyAccessAssignment() {
        for (super.x of [1]) {
        }
    }

    async propertyAccessAssignmentIn() {
        for (super.x in { k: 0 }) {
        }
    }

    async elementAccessAssignment() {
        for (super["x"] of [1]) {
        }
    }

    async nestedArrowReadBeforeForOfAssignment() {
        const read = async () => super["x"];
        for (super.x of []) {
        }
        return read();
    }

    async nestedArrowReadBeforeForInAssignment() {
        const read = async () => super["x"];
        for (super.x in {}) {
        }
        return read();
    }

    async readOnly() {
        const a = super.x;
    }
}