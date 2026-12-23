// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/66012

interface Observable {
  get<K extends keyof this>(key: K): this[K];
  set<K extends keyof this, V extends this[K]>(key: K, value: V): V;
}
interface MyCustomArray<T> {
  forEach(callback: (item: T, index: number, arr: this) => void): this;
  map<U>(callback: (item: T, index: number, arr: this) => U): NativeArray<U>;
}
interface NativeArray<T> extends Array<T>, Observable {}
interface ArrayProxy<T> extends MyCustomArray<T>, Observable {
  content: T[] | MyCustomArray<T> | NativeArray<T> | null;
}
declare function A<T>(arr: T[]): NativeArray<T>;
declare const proxy: ArrayProxy<unknown> & { content: NativeArray<string> };
proxy.set('content', A(['x']));
