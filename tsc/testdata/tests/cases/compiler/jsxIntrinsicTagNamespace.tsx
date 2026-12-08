// @target: es2022
// @module: commonjs
// @moduleDetection: legacy
// @jsx: react, react-jsx, preserve
// @strict: true
// @noTypesAndSymbols: true

// @filename: jsx.d.ts
declare const React: { createElement(type: any, props: any, ...children: any[]): any };
declare namespace JSX {
    interface Element {}
    interface IntrinsicElements { [tag: string]: any }
}
declare module "react/jsx-runtime" {}

// @filename: app.tsx
export namespace App {
    export const label = "Name";
    export const input = "text";
    export const Label = () => null;
    export const components = { Label };
    export const Field = () => <label><input type={input} />{label}<Label></Label><components.Label /></label>;
}

export const label = "Module";
export const Label = () => <label>{label}</label>;

// @filename: imported.tsx
import { label, Label } from "./app";
export const field = <label title={label}><Label /></label>;

// @filename: merged1.tsx
namespace Merged {
    export const label = "Name";
    export const input = "text";
    export const Label = () => null;
}

// @filename: merged2.tsx
namespace Merged {
    export const Field = () => <label><input type={input} />{label}<Label /></label>;
}
