//// [tests/cases/compiler/templateLiteralFastReject.ts] ////

//// [templateLiteralFastReject.ts]
// Prefix, suffix, and middle spans
type PrefixSuffix = `pre-${string}-suf`;
const ps1: PrefixSuffix = "pre-ok-suf";
const ps2: PrefixSuffix = "pre--suf";
const ps3: PrefixSuffix = "bad-ok-suf"; // error
const ps4: PrefixSuffix = "pre-ok-bad"; // error

// Shorter than prefix + suffix
type OverlapEnds = `ab${string}ba`;
const oe1: OverlapEnds = "abba";
const oe2: OverlapEnds = "abxba";
const oe3: OverlapEnds = "aba"; // error
const oe4: OverlapEnds = "ab"; // error

// Multiple middle spans: matching, missing, out-of-order, and overlapping
type MultiMid = `a${string}b${string}c${string}d`;
const mm1: MultiMid = "abcd";
const mm2: MultiMid = "a1b2c3d";
const mm3: MultiMid = "acbd"; // error: out of order
const mm4: MultiMid = "abd"; // error: missing middle span
const mm5: MultiMid = "acd"; // error: missing middle span

type OverlapMid = `${string}ab${string}bc${string}`;
const om1: OverlapMid = "abbc";
const om2: OverlapMid = "xab1bcy";
const om3: OverlapMid = "abc"; // error: overlapping middle spans cannot share 'b'

type OrderMid = `a${string}b${string}c`;
const ord1: OrderMid = "abc";
const ord2: OrderMid = "acb"; // error

// Empty middle spans
type EmptyMid = `a${string}${string}b`;
const em1: EmptyMid = "axb";
const em2: EmptyMid = "ab"; // error: empty middle span needs at least one char

type EmptyAndNonEmptyMid = `a${string}${string}x${string}b`;
const enm1: EmptyAndNonEmptyMid = "a1xb";
const enm2: EmptyAndNonEmptyMid = "axb"; // error
const enm3: EmptyAndNonEmptyMid = "a1b"; // error

// Concrete template literal sources: assignable relation
declare const tFooNum: `foo-${number}`;
declare const tBarNum: `bar-${number}`;
declare const tFooNumEnd: `foo-${number}-end`;
declare const tFooNumBadEnd: `foo-${number}-bad`;

const assign1: `foo-${string}` = tFooNum;
const assign2: `foo-${string}` = tBarNum; // error
const assign3: `foo-${string}-end` = tFooNumEnd;
const assign4: `foo-${string}-end` = tFooNumBadEnd; // error
const assign5: `foo-${string}-end` = tFooNum; // error

// Concrete template literal sources: comparable relation (=== and switch)
declare const tA: `a-${number}`;
declare const tAB: `a-b-${number}`;
declare const tB: `b-${number}`;
declare const tEndX: `${number}-x`;
declare const tEndY: `${number}-y`;

const cmp1 = tA === tAB; // ok: prefixes overlap ("a-" vs "a-b-")
const cmp2 = tA === tB; // error: prefixes disagree
const cmp3 = tEndX === tEndY; // error: suffixes disagree
const cmp4 = tA === tEndX; // ok: empty prefix/suffix on opposite ends

function switchTemplate(x: `foo-${number}`) {
    switch (x) {
        case tFooNumEnd:
            break;
        case tBarNum: // error
            break;
    }
}

// Generic template literal sources must not be fast-rejected
function genericSource<T extends `foo-${string}`>(x: T) {
    const a: `foo-${string}` = x;
    const b: `bar-${string}` = x; // error
    const c: `${T}-end` = `${x}-end`;
    const d: `${string}-end` = c;
    const e: `bar-${string}-end` = c; // error
}

type Wrap<T extends string | number> = { v: `a-${T}` };
declare let wNum: Wrap<number>;
declare let wStr: Wrap<string>;
wStr = wNum;

function genericVariance<T extends string>(x: `${T}-a`, y: `${T}-b`) {
    const ok: `${string}-a` = x;
    const err: `${string}-b` = x; // error
    const cmp = x === y; // error
}


//// [templateLiteralFastReject.js]
"use strict";
const ps1 = "pre-ok-suf";
const ps2 = "pre--suf";
const ps3 = "bad-ok-suf"; // error
const ps4 = "pre-ok-bad"; // error
const oe1 = "abba";
const oe2 = "abxba";
const oe3 = "aba"; // error
const oe4 = "ab"; // error
const mm1 = "abcd";
const mm2 = "a1b2c3d";
const mm3 = "acbd"; // error: out of order
const mm4 = "abd"; // error: missing middle span
const mm5 = "acd"; // error: missing middle span
const om1 = "abbc";
const om2 = "xab1bcy";
const om3 = "abc"; // error: overlapping middle spans cannot share 'b'
const ord1 = "abc";
const ord2 = "acb"; // error
const em1 = "axb";
const em2 = "ab"; // error: empty middle span needs at least one char
const enm1 = "a1xb";
const enm2 = "axb"; // error
const enm3 = "a1b"; // error
const assign1 = tFooNum;
const assign2 = tBarNum; // error
const assign3 = tFooNumEnd;
const assign4 = tFooNumBadEnd; // error
const assign5 = tFooNum; // error
const cmp1 = tA === tAB; // ok: prefixes overlap ("a-" vs "a-b-")
const cmp2 = tA === tB; // error: prefixes disagree
const cmp3 = tEndX === tEndY; // error: suffixes disagree
const cmp4 = tA === tEndX; // ok: empty prefix/suffix on opposite ends
function switchTemplate(x) {
    switch (x) {
        case tFooNumEnd:
            break;
        case tBarNum: // error
            break;
    }
}
// Generic template literal sources must not be fast-rejected
function genericSource(x) {
    const a = x;
    const b = x; // error
    const c = `${x}-end`;
    const d = c;
    const e = c; // error
}
wStr = wNum;
function genericVariance(x, y) {
    const ok = x;
    const err = x; // error
    const cmp = x === y; // error
}
