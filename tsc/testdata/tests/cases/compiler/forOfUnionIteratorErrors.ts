// @target: esnext
// @strict: true
// @noEmit: true

class ValidIter {
  next(): IteratorResult<number, undefined> {
    return { done: true, value: undefined };
  }
  [Symbol.iterator](): ValidIter {
    return this;
  }
}

class NeedsArgIter {
  next(start: number): IteratorResult<number, undefined> {
    return { done: false, value: start };
  }
  [Symbol.iterator](): NeedsArgIter {
    return this;
  }
}

class OptionalNextIter {
  next?(): IteratorResult<number, undefined>;
  return(): IteratorResult<number, undefined> {
    return { done: true, value: undefined };
  }
  [Symbol.iterator](): OptionalNextIter {
    return this;
  }
}

class NonObjectResultIter {
  next(): number {
    return 1;
  }
  [Symbol.iterator](): NonObjectResultIter {
    return this;
  }
}

function caseArity(it: ValidIter | NeedsArgIter): number {
  for (const v of it) return v;
  return 0;
}

function caseOptionalNext(it: ValidIter | OptionalNextIter): number {
  for (const v of it) return v;
  return 0;
}

function caseNonObjectResult(it: ValidIter | NonObjectResultIter): number {
  for (const v of it) return v;
  return 0;
}

function caseArityAlone(it: NeedsArgIter): number {
  for (const v of it) return v;
  return 0;
}

function caseOptionalNextAlone(it: OptionalNextIter): number {
  for (const v of it) return v;
  return 0;
}

function caseNonObjectResultAlone(it: NonObjectResultIter): number {
  for (const v of it) return v;
  return 0;
}
