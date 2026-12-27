// @strict: true
// @noEmit: true
// @lib: es2022

// @filename: a.ts
export type SchemaLikeWithoutArray<T = any> = Exclude<string | Schema<T> | SchemaMap<T>, any[]>;
export type SchemaLike<T = any> = SchemaLikeWithoutArray<T> | object;
export type SchemaMap<T = any> = { [K in keyof T]?: SchemaLike | SchemaLike[] };

export interface Schema<T = any> {
  items<I, U extends SchemaLikeWithoutArray<I>[] = SchemaLikeWithoutArray<I>[]>(...items: U): Schema<I[]>;
}

// @filename: b.ts
export type Like = Exclude<string | LikeMap<{ a: string }>, any[]> | object;
export type LikeMap<T> = { [K in keyof T]?: Like | Like[] };
