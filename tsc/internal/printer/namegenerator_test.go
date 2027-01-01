package printer

import "testing"

func TestMakeIdentifierFromModuleName(t *testing.T) {
	t.Parallel()

	for _, test := range []struct {
		moduleName string
		want       string
	}{
		{"https://example.com", "example_com"},
		{"http://x/y.js", "y_js"},
		{"./foo/bar.js", "bar_js"},
		{"./1foo", "_1foo"},
		{"", ""},
	} {
		if got := makeIdentifierFromModuleName(test.moduleName); got != test.want {
			t.Errorf("makeIdentifierFromModuleName(%q) = %q, want %q", test.moduleName, got, test.want)
		}
	}
}
