// @target: es2015
// @strict: true
// @noEmit: true

type Path = string & { _pathBrand: any };

type JoinedPath = `${Path}/${Path}`;

declare function joinedPath(p: JoinedPath): void;

joinedPath("foo/bar");

declare const somePath: Path;

joinedPath(`${somePath}/${somePath}`);


type StartsWithA = `a${string}`;
type EndsWithA = `${string}a`;


declare function withinAs(p: StartsWithA & EndsWithA): void;

withinAs("");
withinAs("a");
withinAs("ab");
withinAs("aba");
withinAs("abavvvva");

type T1 = "true" | `${true & { brand: 1 }}`;
const a: T1 = "true";

type T2<T extends boolean> = `${T & { length: number }}`;
const b: T2<true> = "true";
const c: T2<false> = "false";
const d: T2<false> = "true";
