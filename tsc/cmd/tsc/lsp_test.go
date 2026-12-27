package main

import (
	"testing"

	"gotest.tools/v3/assert"
)

func TestParseLSPFlags(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		args []string
		want lspFlags
	}{
		{
			name: "defaults",
			args: []string{"--stdio"},
			want: lspFlags{stdio: true},
		},
		{
			name: "runExternalCode",
			args: []string{"--stdio", "--runExternalCode"},
			want: lspFlags{stdio: true, runExternalCode: true},
		},
		{
			name: "runExternalCode with other flags",
			args: []string{"--stdio", "--clientProcessId", "123", "--runExternalCode", "--pprofDir", "profiles"},
			want: lspFlags{stdio: true, clientProcessID: 123, runExternalCode: true, pprofDir: "profiles"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			got, err := parseLSPFlags(tt.args)
			assert.NilError(t, err)
			assert.Equal(t, got, tt.want)
		})
	}
}
