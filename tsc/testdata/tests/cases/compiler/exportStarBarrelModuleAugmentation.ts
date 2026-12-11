// @strict: true
// @noEmit: true
// @module: esnext
// @moduleResolution: bundler

// @filename: leaf.ts
export interface Existing {}

// @filename: barrel.ts
export * from "./leaf";

// @filename: outer.ts
export * from "./barrel";

// @filename: aug.ts
export {};
declare module "./outer" {
  interface Existing {
    first: string;
  }
}
declare module "./leaf" {
  interface Added {
    value: number;
  }
}

// @filename: consumer.ts
import type { Added } from "./barrel";
export const item: Added = { value: 1 };
