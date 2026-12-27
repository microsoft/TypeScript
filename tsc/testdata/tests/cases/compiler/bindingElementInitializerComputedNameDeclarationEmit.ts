// @declaration: true
// @emitDeclarationOnly: true
function make() {
  const k = "x";
  return function ({ a = { [k]: 1 } }: { a?: object }) { return a; };
}
export const fn = make();
