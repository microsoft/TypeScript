// @strict: true
// @noEmit: true
// @noUncheckedIndexedAccess: false, true
// @noPropertyAccessFromIndexSignature: true

interface Dict {
    [key: string]: string;
}
declare const dict: Dict;

const constructorValue = dict["constructor"];
const toStringValue = dict["toString"];
const ordinaryValue = dict["ordinaryKey"];
const dotToString = dict.toString;
type ConstructorValue = Dict["constructor"];
declare const indexed: ConstructorValue;
const indexedString: string = indexed;

dict["constructor"] = "x";
dict["toString"] = "x";
dict["hasOwnProperty"] = "x";
dict["valueOf"] = "x";
dict["isPrototypeOf"] = "x";
dict["propertyIsEnumerable"] = "x";
dict["toLocaleString"] = "x";
dict["ordinaryKey"] = "x";
dict["ordinaryKey"] = 123;

interface ExplicitDict {
    [key: string]: string | number;
    constructor: number;
    toString: string;
}
declare const explicit: ExplicitDict;
explicit["constructor"] = 123;
explicit["constructor"] = "invalid";
explicit["toString"] = "valid";

interface Base {
    constructor: number;
}
interface Derived extends Base {
    [key: string]: string | number;
}
declare const derived: Derived;
derived["constructor"] = 123;
derived["constructor"] = "invalid";
derived["ordinaryKey"] = "valid";

interface InheritedIndex extends Dict {}
type AliasDict = { [key: string]: string };
declare const inherited: InheritedIndex;
declare const intersection: InheritedIndex & AliasDict;
declare const indexedWithMember: Dict & { tag: string };
declare const plain: { tag: string };
const inheritedConstructor = inherited["constructor"];
const intersectionConstructor = intersection["constructor"];
const constructorWithMember = indexedWithMember["constructor"];
const plainMethod = plain["hasOwnProperty"];

function generic<T extends Dict>(value: T) {
    return value["constructor"];
}
