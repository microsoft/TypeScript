// @strict: true
// @noEmit: true

// Inferring from return types adds no inferences once every type parameter is inferred from
// the parameters, so relating the signatures of Source and Target must not instantiate Run.

type Run<T, Stop extends number, Count extends 0[] = []> =
    Stop extends Count["length"] ? T : Run<T, Stop, [...Count, 0]>;

interface SourceResult<T, Stop extends number> {
    early: 1;
    late: Run<T, Stop>;
}
interface TargetResult<T> {
    early: 2;
    late: T;
}
interface Source<Stop extends number> {
    call<T>(x: T): SourceResult<T, Stop>;
}
interface Target {
    call<U>(x: U): TargetResult<U>;
}
declare const source: Source<1000>;
declare function choose(value: Target): 1;
declare function choose(value: unknown): 2;
const selected: 2 = choose(source);
