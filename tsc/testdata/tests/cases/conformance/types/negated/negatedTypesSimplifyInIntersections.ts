// @strictControlFlowRefinement: true,false
type A = boolean & not true; // false
type B = "w" & not string; // never
