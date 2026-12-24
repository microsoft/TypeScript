//// [tests/cases/compiler/commonjsExportWrappedAssignmentTarget.ts] ////

//// [local.ts]
let value: any = 0;
export { value, value as alias };

export function assign(v: any) {
    (value) = v;
    (value as any) = v;
    value! = v;
    (value satisfies any) = v;
    (<any>value) = v;
    (((value as any)! satisfies any)) = v;
}

export function compound(v: any) {
    (value as any) += v;
    (value)! **= v;
    (value satisfies any) &&= v;
    (<any>value) ||= v;
    ((value as any)!) ??= v;
}

export function update() {
    (value)++;
    --(value as any);
    value!++;
    ++(value satisfies any);
    (<any>value)--;
    return [(value)++, --(value as any), value!--, ++(value satisfies any), (<any>value)++];
}

export function destructure(v: any) {
    [(value)] = v;
    ({ k: (/*target*/ value as any) } = v);
    [value!] = v;
    ({ k: (value satisfies any) } = v);
    [<any>value] = v;
    [...(value as any)] = v;
    ({ ...(value as any) } = v);
    ({ k: [(value as any)] } = v);
    [(value as any) = 1] = v;
    return ([(value as any)] = v);
}

export function unexported(value: any, obj: any) {
    (value as any) = 1;
    (value)++;
    [(value)] = [1];
    (obj.value as any) = 1;
    (obj.value)++;
}

//// [direct.ts]
export let value: any = 0;
export { value as alias };

export function assign(v: any) {
    (value) = v;
    (value as any) = v;
    value! = v;
    (value satisfies any) = v;
    (<any>value) = v;
}

export function compound(v: any) {
    (value as any) += v;
    (value)! **= v;
    (value satisfies any) &&= v;
    (<any>value) ||= v;
    ((value as any)!) ??= v;
}

export function update() {
    (value)++;
    --(value as any);
    value!++;
    ++(value satisfies any);
    (<any>value)--;
    return [(value)++, --(value as any), value!--, ++(value satisfies any), (<any>value)++];
}

export function destructure(v: any) {
    [(value)] = v;
    ({ k: (/*target*/ value as any) } = v);
    [value!] = v;
    ({ k: (value satisfies any) } = v);
    [<any>value] = v;
    [...(value as any)] = v;
    ({ ...(value as any) } = v);
    ({ k: [(value as any)] } = v);
    [(value as any) = 1] = v;
    return ([(value as any)] = v);
}


//// [local.js]
"use strict";
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
var _a, _b, _c, _d;
Object.defineProperty(exports, "__esModule", { value: true });
exports.alias = exports.value = void 0;
exports.assign = assign;
exports.compound = compound;
exports.update = update;
exports.destructure = destructure;
exports.unexported = unexported;
let value = 0;
exports.value = value;
exports.alias = value;
function assign(v) {
    exports.alias = exports.value = (value) = v;
    exports.alias = exports.value = value = v;
    exports.alias = exports.value = value = v;
    exports.alias = exports.value = value = v;
    exports.alias = exports.value = value = v;
    exports.alias = exports.value = value = v;
}
function compound(v) {
    exports.alias = exports.value = value += v;
    exports.alias = exports.value = value = Math.pow(value, v);
    value && (exports.alias = exports.value = value = v);
    value || (exports.alias = exports.value = value = v);
    value !== null && value !== void 0 ? value : (exports.alias = exports.value = value = v);
}
function update() {
    exports.alias = exports.value = ((value)++, (value));
    exports.alias = exports.value = --value;
    exports.alias = exports.value = (value++, value);
    exports.alias = exports.value = ++value;
    exports.alias = exports.value = (value--, value);
    return [(exports.alias = exports.value = (_a = (value)++, (value)), _a), exports.alias = exports.value = --value, (exports.alias = exports.value = (_b = value--, value), _b), exports.alias = exports.value = ++value, (exports.alias = exports.value = (_c = value++, value), _c)];
}
function destructure(v) {
    (exports.alias = exports.value = value = v[0]);
    (/*target*/ exports.alias = exports.value = value = v.k);
    exports.alias = exports.value = value = v[0];
    (exports.alias = exports.value = value = v.k);
    exports.alias = exports.value = value = v[0];
    exports.alias = exports.value = value = v.slice();
    (exports.alias = exports.value = value = __rest(v, []));
    (exports.alias = exports.value = value = v.k[0]);
    _d = v[0], exports.alias = exports.value = value = _d === void 0 ? 1 : _d;
    return (exports.alias = exports.value = value = v[0], v);
}
function unexported(value, obj) {
    value = 1;
    (value)++;
    [(value)] = [1];
    obj.value = 1;
    (obj.value)++;
}
//// [direct.js]
"use strict";
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
var _a, _b, _c, _d;
Object.defineProperty(exports, "__esModule", { value: true });
exports.alias = exports.value = void 0;
exports.assign = assign;
exports.compound = compound;
exports.update = update;
exports.destructure = destructure;
exports.value = 0;
exports.alias = exports.value;
function assign(v) {
    exports.alias = (exports.value) = v;
    exports.alias = exports.value = v;
    exports.alias = exports.value = v;
    exports.alias = exports.value = v;
    exports.alias = exports.value = v;
}
function compound(v) {
    exports.alias = exports.value += v;
    exports.alias = exports.value = Math.pow(exports.value, v);
    exports.value && (exports.alias = exports.value = v);
    exports.value || (exports.alias = exports.value = v);
    exports.value !== null && exports.value !== void 0 ? exports.value : (exports.alias = exports.value = v);
}
function update() {
    exports.alias = ((exports.value)++, (exports.value));
    exports.alias = --exports.value;
    exports.alias = (exports.value++, exports.value);
    exports.alias = ++exports.value;
    exports.alias = (exports.value--, exports.value);
    return [(exports.alias = (_a = (exports.value)++, (exports.value)), _a), exports.alias = --exports.value, (exports.alias = (_b = exports.value--, exports.value), _b), exports.alias = ++exports.value, (exports.alias = (_c = exports.value++, exports.value), _c)];
}
function destructure(v) {
    (exports.alias = exports.value = v[0]);
    (/*target*/ exports.alias = exports.value = v.k);
    exports.alias = exports.value = v[0];
    (exports.alias = exports.value = v.k);
    exports.alias = exports.value = v[0];
    exports.alias = exports.value = v.slice();
    (exports.alias = exports.value = __rest(v, []));
    (exports.alias = exports.value = v.k[0]);
    _d = v[0], exports.alias = exports.value = _d === void 0 ? 1 : _d;
    return (exports.alias = exports.value = v[0], v);
}
