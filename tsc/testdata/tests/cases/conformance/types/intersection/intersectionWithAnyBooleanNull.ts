// @strict: true
// @noEmit: true

// `any & boolean & null` should reduce to `never` under strictNullChecks,
// like `any & true & null`, `any & boolean & undefined`, `any & string &
// null`, and `boolean & null` already do (#66120).
type AnyBoolNull = any & boolean & null;
type AnyTrueNull = any & true & null;
type AnyBoolUndefined = any & boolean & undefined;
type AnyStringNull = any & string & null;
type BoolNull = boolean & null;

type AssertNever<Value extends never> = Value;
type CheckAnyBoolNull = AssertNever<AnyBoolNull>;
type CheckAnyTrueNull = AssertNever<AnyTrueNull>;
type CheckAnyBoolUndefined = AssertNever<AnyBoolUndefined>;
type CheckAnyStringNull = AssertNever<AnyStringNull>;
type CheckBoolNull = AssertNever<BoolNull>;
