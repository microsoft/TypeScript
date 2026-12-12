//// [tests/cases/conformance/esDecorators/classDeclaration/fields/esDecorators-classDeclaration-fields-comments.ts] ////

//// [esDecorators-classDeclaration-fields-comments.ts]
declare let dec: any;

// The field after a decorated field has a JSDoc comment, and the fields have no
// trailing semicolons. The comment must be emitted once, on the field it belongs to.
class C {
    @dec a = 1
    /** doc b */
    @dec b = 2
    /** doc c */
    c = 3
    @dec d = [
        1,
        2 /* trailing comment inside the array */
    ]
    // line comment e
    e = 5
    @dec f = 6 /* trailing comment of f */
    /** doc g */
    g = 7
    @dec h = 8 /* trailing comment of h */;
    /** doc i */
    i = 9
    @dec static j = 10
    /** doc k */
    static k = 11
    @dec #l = /* leading comment of l */ 12;
    @dec #m = 13
    /** doc n */
    @dec #n = 14
    /** doc o */
    #o = 15
    @dec p =
        /* leading comment of p on its own line */ 16;
    @dec #q =
        /* leading comment of q on its own line */ 17;
    @dec r = 18
        /* comment of r before its semicolon */;
    @dec #s = 19
        /* comment of s before its semicolon */;
    @dec t = 20 /* trailing comment of t */
        /* comment of t before its semicolon */;
    @dec u = 21
        // line comment of u before its semicolon
        ;
}


//// [esDecorators-classDeclaration-fields-comments.js]
"use strict";
// The field after a decorated field has a JSDoc comment, and the fields have no
// trailing semicolons. The comment must be emitted once, on the field it belongs to.
class C {
    @dec
    a = 1;
    /** doc b */
    @dec
    b = 2;
    /** doc c */
    c = 3;
    @dec
    d = [
        1,
        2 /* trailing comment inside the array */
    ];
    // line comment e
    e = 5;
    @dec
    f = 6; /* trailing comment of f */
    /** doc g */
    g = 7;
    @dec
    h = 8 /* trailing comment of h */;
    /** doc i */
    i = 9;
    @dec
    static j = 10;
    /** doc k */
    static k = 11;
    @dec
    #l = /* leading comment of l */ 12;
    @dec
    #m = 13;
    /** doc n */
    @dec
    #n = 14;
    /** doc o */
    #o = 15;
    @dec
    p = 
    /* leading comment of p on its own line */ 16;
    @dec
    #q = 
    /* leading comment of q on its own line */ 17;
    @dec
    r = 18;
    @dec
    #s = 19;
    @dec
    t = 20 /* trailing comment of t */;
    @dec
    u = 21;
}
