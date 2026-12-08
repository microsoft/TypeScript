package testrunner

import (
	"testing"

	"github.com/google/go-cmp/cmp"
	"gotest.tools/v3/assert"
)

func TestMakeUnitsFromTest(t *testing.T) {
	t.Parallel()
	code := `// @strict: true
// @noEmit: true
// @filename: firstFile.ts
function foo() { return "a"; }
// normal comment
// @filename: secondFile.ts
// some other comment
function bar() { return "b"; }`
	testUnit1 := &testUnit{
		content: `function foo() { return "a"; }
// normal comment`,
		name: "firstFile.ts",
	}
	testUnit2 := &testUnit{
		content: `// some other comment
function bar() { return "b"; }`,
		name: "secondFile.ts",
	}
	testContent := testCaseContent{
		testUnitData:         []*testUnit{testUnit1, testUnit2},
		tsConfig:             nil,
		tsConfigFileUnitData: nil,
		symlinks:             make(map[string]string),
	}
	assert.DeepEqual(
		t,
		makeUnitsFromTest(code, "simpleTest.ts", nil),
		testContent,
		cmp.AllowUnexported(testCaseContent{}, testUnit{}),
	)
}

func TestMakeUnitsFromTestGlobalOptionValidation(t *testing.T) {
	t.Parallel()
	cases := []struct {
		name        string
		code        string
		shouldPanic bool
	}{
		{"identical duplicate", "// @strict: true\n// @strict: true\nlet x = 1;", false},
		{"conflicting duplicate", "// @strict: true\n// @strict: false\nlet x = 1;", true},
		{"illegal enum value", "// @module: commojs\nlet x = 1;", true},
		{"illegal boolean value", "// @strict: yes\nlet x = 1;", true},
		{"empty value", "// @strict:\nlet x = 1;", true},
		{"variations and exclusions", "// @target: es5, es2015, -es3\n// @module: *\nlet x = 1;", false},
		{"unknown harness directive", "// @noImplicitReferences: whatever\nlet x = 1;", false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			t.Parallel()
			parse := func() { makeUnitsFromTest(c.code, "test.ts", nil) }
			if c.shouldPanic {
				assert.Assert(t, panics(parse))
			} else {
				assert.Assert(t, !panics(parse))
			}
		})
	}
}

func panics(f func()) (didPanic bool) {
	defer func() {
		if recover() != nil {
			didPanic = true
		}
	}()
	f()
	return false
}
