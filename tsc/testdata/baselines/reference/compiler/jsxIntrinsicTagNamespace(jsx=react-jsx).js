//// [tests/cases/compiler/jsxIntrinsicTagNamespace.tsx] ////

//// [jsx.d.ts]
declare const React: { createElement(type: any, props: any, ...children: any[]): any };
declare namespace JSX {
    interface Element {}
    interface IntrinsicElements { [tag: string]: any }
}
declare module "react/jsx-runtime" {}

//// [app.tsx]
export namespace App {
    export const label = "Name";
    export const input = "text";
    export const Label = () => null;
    export const components = { Label };
    export const Field = () => <label><input type={input} />{label}<Label></Label><components.Label /></label>;
}

export const label = "Module";
export const Label = () => <label>{label}</label>;

//// [imported.tsx]
import { label, Label } from "./app";
export const field = <label title={label}><Label /></label>;

//// [merged1.tsx]
namespace Merged {
    export const label = "Name";
    export const input = "text";
    export const Label = () => null;
}

//// [merged2.tsx]
namespace Merged {
    export const Field = () => <label><input type={input} />{label}<Label /></label>;
}


//// [app.js]
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Label = exports.label = exports.App = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
var App;
(function (App) {
    App.label = "Name";
    App.input = "text";
    App.Label = () => null;
    App.components = { Label: App.Label };
    App.Field = () => (0, jsx_runtime_1.jsxs)("label", { children: [(0, jsx_runtime_1.jsx)("input", { type: App.input }), App.label, (0, jsx_runtime_1.jsx)(App.Label, {}), (0, jsx_runtime_1.jsx)(App.components.Label, {})] });
})(App || (exports.App = App = {}));
exports.label = "Module";
const Label = () => (0, jsx_runtime_1.jsx)("label", { children: exports.label });
exports.Label = Label;
//// [imported.js]
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.field = void 0;
const jsx_runtime_1 = require("react/jsx-runtime");
const app_1 = require("./app");
exports.field = (0, jsx_runtime_1.jsx)("label", { title: app_1.label, children: (0, jsx_runtime_1.jsx)(app_1.Label, {}) });
//// [merged1.js]
"use strict";
var Merged;
(function (Merged) {
    Merged.label = "Name";
    Merged.input = "text";
    Merged.Label = () => null;
})(Merged || (Merged = {}));
//// [merged2.js]
"use strict";
var Merged;
(function (Merged) {
    Merged.Field = () => _jsxs("label", { children: [_jsx("input", { type: Merged.input }), Merged.label, _jsx(Merged.Label, {})] });
})(Merged || (Merged = {}));
