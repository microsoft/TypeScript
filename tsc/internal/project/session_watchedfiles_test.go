package project_test

import (
	"context"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/testutil/projecttestutil"
	"gotest.tools/v3/assert"
)

func TestDidChangeWatchedFilesSkipsSchemelessURI(t *testing.T) {
	t.Parallel()
	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	files := map[string]any{
		"/project/tsconfig.json": `{
			"compilerOptions": {
				"strict": true,
				"target": "es2015"
			},
			"include": ["src"]
		}`,
		"/project/src/index.ts": `export const x = 1;`,
		"/project/src/main.ts":  `import "./index";`,
	}
	session, utils := projecttestutil.Setup(files)
	session.DidOpenFile(context.Background(), "file:///project/src/main.ts", 1, files["/project/src/main.ts"].(string), lsproto.LanguageKindTypeScript)

	_, err := session.GetLanguageService(context.Background(), "file:///project/src/main.ts")
	assert.NilError(t, err)
	assert.Equal(t, session.Snapshot().GetFile("/project/src/index.ts").Content(), "export const x = 1;")
	assert.NilError(t, utils.FS().WriteFile("/project/src/index.ts", "export const x = 2;"))

	// The first entry has no scheme, so its path cannot be resolved. It must be skipped
	// without panicking, and the remaining entry must still be processed.
	session.DidChangeWatchedFiles(context.Background(), []*lsproto.FileEvent{
		{Uri: "no-scheme.ts", Type: lsproto.FileChangeTypeChanged},
		{Uri: "file:///project/src/index.ts", Type: lsproto.FileChangeTypeChanged},
	})

	_, err = session.GetLanguageService(context.Background(), "file:///project/src/main.ts")
	assert.NilError(t, err)
	assert.Equal(t, session.Snapshot().GetFile("/project/src/index.ts").Content(), "export const x = 2;")
}
