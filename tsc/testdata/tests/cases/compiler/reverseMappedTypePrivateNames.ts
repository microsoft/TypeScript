// @strict: true
// @target: esnext
// @noEmit: true

// https://github.com/microsoft/TypeScript/issues/65924

declare function keysOf<R>(source: { [K in keyof R]: R[K] }): keyof R;
declare function keysOf(source: object): "fallback";

declare function inferR<R>(source: { [K in keyof R]: R[K] }): R;

class Box {
    name = "a";
    private hidden = "b";
    #seal = 1;
    read(): string {
        return this.hidden + String(this.#seal);
    }
}

class SealOnly {
    name = "a";
    #seal = 1;
    read(): number {
        return this.#seal;
    }
}

const boxKeys = keysOf(new Box());
const boxKeysCheck: "fallback" | keyof Box = boxKeys;

const sealOnlyKeys = keysOf(new SealOnly());
const sealOnlyKeysCheck: "fallback" | keyof SealOnly = sealOnlyKeys;

const sealOnlyInferred = inferR(new SealOnly());
type SealOnlyInferredKeys = keyof typeof sealOnlyInferred;
const sealOnlyInferredKeysCheck: SealOnlyInferredKeys[] = ["name", "read"];
const sealOnlyInferredKeysCheck2: keyof SealOnly = null! as SealOnlyInferredKeys;
