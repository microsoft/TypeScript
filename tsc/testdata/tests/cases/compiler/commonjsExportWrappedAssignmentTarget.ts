// @target: es2015, es2022
// @module: commonjs
// @noTypesAndSymbols: true

// @filename: local.ts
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

// @filename: direct.ts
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
