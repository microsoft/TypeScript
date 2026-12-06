// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/65752

interface Pair<A, B> {
	readonly a: A;
	readonly b: B;
}

function f<T, U, E>(left: Pair<T, E>, right: Pair<U, E>): T | null {
	const ok: Pair<T | null, E> = left;
	const bad: Pair<T | null, E> = right; // Error
	return bad.a;
}

const n: number | null = f<number, string, boolean>(
	{ a: 1, b: true },
	{ a: "not a number", b: true }
);
if (n !== null) {
	n.toFixed();
}

function g<T, U, E>(
	left: Pair<T, E>,
	right: Pair<U, E>,
	pick: { (p: Pair<T | null, E>): 1; (p: unknown): 2 },
): void {
	const two: 2 = pick(right);
	const one: 1 = pick(left);
}

interface Box<A> {
	readonly a: A;
}

function f2<T, U extends T, V>(u: Box<U>, v: Box<V>) {
	const ok: Box<T> = u;
	const bad: Box<V> = u; // Error
}

interface Coll<K, V> {
	group(f: (key: K) => unknown): Flipped<unknown, Coll<K, V>>;
}
interface Flipped<K, V> extends Coll<K, V> {
	flip: Flipped<V, K>;
}
declare let a: Flipped<"x", string>;
let b: Flipped<"x", "y"> = a;
