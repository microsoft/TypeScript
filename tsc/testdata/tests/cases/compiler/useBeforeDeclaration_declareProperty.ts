// @target: esnext
// @strict: true
// @noEmit: true
// @useDefineForClassFields: true,false

class Base {
  x: number = 0;
}

// Not an error -- `declare` emits nothing, so this reads the value `Base` initialized.
class Narrowed extends Base {
  declare x: 0 | 1;
  old_x = this.x;
}

// The position of the `declare` field doesn't matter.
class DeclaredAfterUse extends Base {
  old_x = this.x;
  declare x: 0 | 1;
}

// Test that it works on chains of classes
class Middle extends Base {
  declare x: 0 | 1;
}
class Leaf extends Middle {
  declare x: 0;
  old_x = this.x;
}

// A field without `declare` is redefined as `undefined` under useDefineForClassFields.
class Redefined extends Base {
  x: number;
  old_x = this.x;
  constructor() {
    super();
    this.x = 1;
  }
}

// Nothing initializes a `declare` field that no base class declares.
class NotInherited extends Base {
  declare y: number;
  old_y = this.y;
}

// Interface doesn't count
interface I {
  x: number;
}
class J implements I {
  declare x: number;
  old_x = this.x;
}

// An instance property of the base class doesn't count for a static field.
class StaticField extends Base {
  declare static x: number;
  static old_x = this.x;
}
