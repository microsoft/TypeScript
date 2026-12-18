package project

import (
	"context"
	"strings"
	"testing"

	"github.com/microsoft/TypeScript/tsc/internal/ast"
	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/collections"
	"github.com/microsoft/TypeScript/tsc/internal/compiler"
	"github.com/microsoft/TypeScript/tsc/internal/contentmapper"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/lsp/lsproto"
	"github.com/microsoft/TypeScript/tsc/internal/parser"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"github.com/zeebo/xxh3"
	"gotest.tools/v3/assert"
)

func TestContentMappedParseCacheBundleLifetime(t *testing.T) {
	t.Parallel()
	cache := NewContentMappedParseCache(RefCountCacheOptions{})
	key := ContentMappedParseCacheKey{FileName: "/component.vue", PathKey: "/component.vue"}
	canonical := &ast.SourceFile{}
	supplemental := &ast.SourceFile{}
	produced := contentmapper.SourceFiles{Canonical: canonical, Supplemental: []*ast.SourceFile{supplemental}}

	// The cache owns the complete transform result as one value, so reuse preserves every file's identity.
	acquired, err := cache.AcquireOrError(key, func() (contentmapper.SourceFiles, error) { return produced, nil })
	assert.NilError(t, err)
	assert.Assert(t, acquired.Canonical == canonical)
	assert.Assert(t, acquired.Supplemental[0] == supplemental)
	reused, err := cache.AcquireOrError(key, func() (contentmapper.SourceFiles, error) {
		panic("cached bundle should be reused")
	})
	assert.NilError(t, err)
	assert.Assert(t, reused.Canonical == canonical)
	assert.Assert(t, reused.Supplemental[0] == supplemental)

	// Canonical and supplemental files share the bundle's refcount and disappear after its final release.
	cache.Deref(key)
	assert.Assert(t, cache.Has(key))
	cache.Deref(key)
	assert.Assert(t, !cache.Has(key))
}

func TestContentMappedParseCacheKeyReconstruction(t *testing.T) {
	t.Parallel()
	acquireOptions := ast.SourceFileParseOptions{FileName: "/component.box", PathKey: "/component.box"}
	mappedOptions := acquireOptions
	mappedOptions.ExternalModuleIndicatorOptions.Force = true
	hash := xxh3.Hash128([]byte("cache key"))
	file := parser.ParseSourceFile(mappedOptions, "export {};", core.ScriptKindTS)
	file.Hash = hash
	file.SetContentMapperInfo(ast.ContentMapperSourceFileInfo{
		ContentMapper: "mapper",
		ParseOptions:  acquireOptions,
	})
	expected := ContentMappedParseCacheKey{SourceFileParseOptions: acquireOptions, Hash: hash}
	assert.DeepEqual(t, contentMappedParseCacheKeyForFile(file), expected)

	duplicate := &compiler.DuplicateSourceFile{
		ParseOptions:              mappedOptions,
		ContentMapperParseOptions: acquireOptions,
		Hash:                      hash,
		ContentMapper:             "mapper",
	}
	assert.DeepEqual(t, contentMappedParseCacheKeyForDuplicate(duplicate), expected)
}

func TestParseCacheBindsBeforePublishing(t *testing.T) {
	t.Parallel()

	const fileName = "/index.js"
	fileHandle := newOverlay(tspath.RootedFilePathFromNormalized(fileName), "module.exports = 0;", 1, core.ScriptKindJS)
	parseOptions := ast.SourceFileParseOptions{
		FileName: fileName,
		PathKey:  tspath.PathKey(fileName),
	}
	key := NewParseCacheKey(parseOptions, fileHandle.Hash(), fileHandle.Kind())
	cache := NewParseCache(RefCountCacheOptions{})

	file := cache.Acquire(key, fileHandle)
	defer cache.Deref(key)

	assert.Assert(t, file.IsBound())
	assert.Assert(t, file.CommonJSModuleIndicator != nil)
}

func TestParseCacheAcquireExistingUsesFullKey(t *testing.T) {
	t.Parallel()

	const fileName = "/index.ts"
	fileHandle := NewCachedFileHandle(fileName, "export {};")
	key := NewParseCacheKey(ast.SourceFileParseOptions{
		FileName: fileName,
		PathKey:  tspath.PathKey(fileName),
	}, fileHandle.Hash(), core.ScriptKindTS)
	cache := NewParseCache(RefCountCacheOptions{})
	file := cache.Acquire(key, fileHandle)

	acquired, ok := cache.AcquireExisting(key)
	assert.Assert(t, ok)
	assert.Assert(t, acquired == file)
	cache.Deref(key)

	mismatches := map[string]ParseCacheKey{
		"file name": {
			SourceFileParseOptions: ast.SourceFileParseOptions{FileName: "/INDEX.ts", PathKey: key.PathKey},
			Hash:                   key.Hash,
			ScriptKind:             key.ScriptKind,
		},
		"path": {
			SourceFileParseOptions: ast.SourceFileParseOptions{FileName: key.FileName, PathKey: "/INDEX.ts"},
			Hash:                   key.Hash,
			ScriptKind:             key.ScriptKind,
		},
		"hash": {
			SourceFileParseOptions: key.SourceFileParseOptions,
			Hash:                   xxh3.Hash128([]byte("different")),
			ScriptKind:             key.ScriptKind,
		},
		"script kind": {
			SourceFileParseOptions: key.SourceFileParseOptions,
			Hash:                   key.Hash,
			ScriptKind:             core.ScriptKindTSX,
		},
		"jsx parse option": {
			SourceFileParseOptions: ast.SourceFileParseOptions{
				FileName: key.FileName,
				PathKey:  key.PathKey,
				ExternalModuleIndicatorOptions: ast.ExternalModuleIndicatorOptions{
					JSX: true,
				},
			},
			Hash:       key.Hash,
			ScriptKind: key.ScriptKind,
		},
		"force parse option": {
			SourceFileParseOptions: ast.SourceFileParseOptions{
				FileName: key.FileName,
				PathKey:  key.PathKey,
				ExternalModuleIndicatorOptions: ast.ExternalModuleIndicatorOptions{
					Force: true,
				},
			},
			Hash:       key.Hash,
			ScriptKind: key.ScriptKind,
		},
	}
	for name, mismatch := range mismatches {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			_, found := cache.AcquireExisting(mismatch)
			assert.Assert(t, !found)
			assert.Assert(t, !cache.Has(mismatch))
		})
	}

	cache.Deref(key)
	assert.Assert(t, !cache.Has(key))
}

func TestRefCountCacheAcquireExisting(t *testing.T) {
	t.Parallel()

	parseCount := 0
	cache := NewRefCountCache(RefCountCacheOptions{}, func(key string, value int) int {
		parseCount++
		return value
	})

	value, ok := cache.AcquireExisting("missing")
	assert.Equal(t, value, 0)
	assert.Assert(t, !ok)
	assert.Equal(t, parseCount, 0)

	assert.Equal(t, cache.Acquire("key", 1), 1)
	value, ok = cache.AcquireExisting("key")
	assert.Assert(t, ok)
	assert.Equal(t, value, 1)
	assert.Equal(t, parseCount, 1)

	cache.Deref("key")
	assert.Assert(t, cache.Has("key"))
	cache.Deref("key")
	assert.Assert(t, !cache.Has("key"))

	value, ok = cache.AcquireExisting("key")
	assert.Equal(t, value, 0)
	assert.Assert(t, !ok)
	assert.Equal(t, parseCount, 1)
}

func TestRefCountCacheAcquireExistingRacesFinalRelease(t *testing.T) {
	t.Parallel()

	for range 100 {
		cache := NewRefCountCache(RefCountCacheOptions{}, func(_ string, value *int) *int {
			return value
		})
		value := 1
		cache.Acquire("key", &value)

		start := make(chan struct{})
		acquired := make(chan bool)
		go func() {
			<-start
			_, ok := cache.AcquireExisting("key")
			acquired <- ok
		}()
		close(start)
		cache.Deref("key")
		if <-acquired {
			cache.Deref("key")
		}
		assert.Assert(t, !cache.Has("key"))
	}
}

func TestRefCountingCaches(t *testing.T) {
	t.Parallel()

	if !bundled.Embedded {
		t.Skip("bundled files are not embedded")
	}

	setup := func(files map[string]any) *Session {
		fs := bundled.WrapFS(vfstest.FromMap(files, tspath.CaseInsensitive /*caseSensitivity*/))
		session := NewSession(&SessionInit{
			BackgroundCtx: context.Background(),
			Options: &SessionOptions{
				CurrentDirectory:   "/",
				DefaultLibraryPath: bundled.LibPath(),
				TypingsLocation:    "/home/src/Library/Caches/typescript",
				PositionEncoding:   lsproto.PositionEncodingKindUTF8,
				WatchEnabled:       false,
				LoggingEnabled:     false,
			},
			FS: fs,
		})
		return session
	}

	t.Run("parseCache", func(t *testing.T) {
		t.Parallel()

		assertNoLeakedParseCacheEntries := func(t *testing.T, session *Session, prefix string) {
			t.Helper()
			var leaked []string
			session.parseCache.entries.Range(func(key ParseCacheKey, _ *refCountCacheEntry[*ast.SourceFile]) bool {
				if strings.HasPrefix(key.FileName.AsString(), prefix) {
					leaked = append(leaked, key.FileName.AsString())
				}
				return true
			})
			assert.Equal(t, len(leaked), 0, "leaked parseCache entries: %v", leaked)
		}

		files := map[string]any{
			"/user/username/projects/myproject/src/main.ts":  "const x = 1;",
			"/user/username/projects/myproject/src/utils.ts": "export function util() {}",
		}

		t.Run("reuse unchanged file", func(t *testing.T) {
			t.Parallel()

			session := setup(files)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts", 1, files["/user/username/projects/myproject/src/main.ts"].(string), lsproto.LanguageKindTypeScript)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/utils.ts", 1, files["/user/username/projects/myproject/src/utils.ts"].(string), lsproto.LanguageKindTypeScript)
			snapshot := session.Snapshot()
			program := snapshot.ProjectCollection.InferredProject().Program
			main := program.GetSourceFile("/user/username/projects/myproject/src/main.ts")
			utils := program.GetSourceFile("/user/username/projects/myproject/src/utils.ts")
			mainEntry, _ := session.parseCache.entries.Load(NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind))
			utilsEntry, _ := session.parseCache.entries.Load(NewParseCacheKey(utils.ParseOptions(), utils.Hash, utils.ScriptKind))
			assert.Equal(t, mainEntry.refCount, 1)
			assert.Equal(t, utilsEntry.refCount, 1)

			session.DidChangeFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts", 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					Partial: &lsproto.TextDocumentContentChangePartial{
						Range: lsproto.Range{
							Start: lsproto.Position{Line: 0, Character: 0},
							End:   lsproto.Position{Line: 0, Character: 12},
						},
						Text: "const x = 2;",
					},
				},
			})
			ls, err := session.GetLanguageService(context.Background(), "file:///user/username/projects/myproject/src/main.ts")
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()
			newMain := ls.GetProgram().GetSourceFile("/user/username/projects/myproject/src/main.ts")
			newMainEntry, _ := session.parseCache.entries.Load(NewParseCacheKey(newMain.ParseOptions(), newMain.Hash, newMain.ScriptKind))
			assert.Assert(t, newMain != main)
			assert.Assert(t, newMainEntry != mainEntry)
			assert.Equal(t, ls.GetProgram().GetSourceFile("/user/username/projects/myproject/src/utils.ts"), utils)
			// Old snapshot is deref'd immediately when replaced by UpdateSnapshot,
			// so old mainEntry is already disposed and utils refCount is already 1.
			assert.Equal(t, mainEntry.refCount, 0)
			assert.Equal(t, newMainEntry.refCount, 1)
			assert.Equal(t, utilsEntry.refCount, 1)
		})

		t.Run("release file on close", func(t *testing.T) {
			t.Parallel()

			session := setup(files)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts", 1, files["/user/username/projects/myproject/src/main.ts"].(string), lsproto.LanguageKindTypeScript)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/utils.ts", 1, files["/user/username/projects/myproject/src/utils.ts"].(string), lsproto.LanguageKindTypeScript)
			snapshot := session.Snapshot()
			program := snapshot.ProjectCollection.InferredProject().Program
			main := program.GetSourceFile("/user/username/projects/myproject/src/main.ts")
			utils := program.GetSourceFile("/user/username/projects/myproject/src/utils.ts")
			mainEntry, _ := session.parseCache.entries.Load(NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind))
			utilsEntry, _ := session.parseCache.entries.Load(NewParseCacheKey(utils.ParseOptions(), utils.Hash, utils.ScriptKind))
			assert.Equal(t, mainEntry.refCount, 1)
			assert.Equal(t, utilsEntry.refCount, 1)

			session.DidCloseFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts")
			_, err := session.GetLanguageService(context.Background(), "file:///user/username/projects/myproject/src/utils.ts")
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()
			assert.Equal(t, utilsEntry.refCount, 1)
			assert.Equal(t, mainEntry.refCount, 0)
			mainEntry, ok := session.parseCache.entries.Load(NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind))
			assert.Equal(t, ok, false)
		})

		t.Run("unchanged program does not over-ref", func(t *testing.T) {
			t.Parallel()

			// When a program is reused across snapshots without changes, we should
			// not accumulate extra refs. The ref count should stay at 1 per source file
			// until the program is finally disposed.
			session := setup(files)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts", 1, files["/user/username/projects/myproject/src/main.ts"].(string), lsproto.LanguageKindTypeScript)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/utils.ts", 1, files["/user/username/projects/myproject/src/utils.ts"].(string), lsproto.LanguageKindTypeScript)

			// Get first snapshot and capture the program/entries
			snapshot1 := session.Snapshot()
			program1 := snapshot1.ProjectCollection.InferredProject().Program
			main := program1.GetSourceFile("/user/username/projects/myproject/src/main.ts")
			mainEntry, _ := session.parseCache.entries.Load(NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind))
			assert.Equal(t, mainEntry.refCount, 1, "initial refCount should be 1")

			// Change utils.ts to trigger a new snapshot, but main.ts stays the same
			// so main's source file should be reused.
			session.DidChangeFile(context.Background(), "file:///user/username/projects/myproject/src/utils.ts", 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					Partial: &lsproto.TextDocumentContentChangePartial{
						Range: lsproto.Range{
							Start: lsproto.Position{Line: 0, Character: 0},
							End:   lsproto.Position{Line: 0, Character: 25},
						},
						Text: "export function util2() {}",
					},
				},
			})

			// Get second snapshot - main.ts should be reused (program is new but shares source files)
			ls, err := session.GetLanguageService(context.Background(), "file:///user/username/projects/myproject/src/main.ts")
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()
			program2 := ls.GetProgram()
			main2 := program2.GetSourceFile("/user/username/projects/myproject/src/main.ts")
			assert.Equal(t, main, main2, "main.ts source file should be reused")

			// main.ts refCount should be 1: the old snapshot was immediately deref'd
			// when replaced, so only the new snapshot holds a ref.
			mainEntry, _ = session.parseCache.entries.Load(NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind))
			assert.Equal(t, mainEntry.refCount, 1, "refCount should be 1 (only new snapshot)")

			// Close files to trigger cleanup
			session.DidCloseFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts")
			session.DidCloseFile(context.Background(), "file:///user/username/projects/myproject/src/utils.ts")
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			// Entry should now be gone (refCount 0, deleted)
			mainEntry, ok := session.parseCache.entries.Load(NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind))
			if ok {
				t.Logf("Entry still exists with refCount=%d", mainEntry.refCount)
			}
			assert.Assert(t, !ok, "entry should be deleted after program is disposed")
		})

		t.Run("fallback rebuild does not double-ref changed file", func(t *testing.T) {
			t.Parallel()

			testFiles := map[string]any{
				"/user/username/projects/myproject/src/main.ts":  "const x = 1;",
				"/user/username/projects/myproject/src/utils.ts": "export const util = 1;",
			}
			session := setup(testFiles)
			mainURI := lsproto.DocumentUri("file:///user/username/projects/myproject/src/main.ts")
			session.DidOpenFile(context.Background(), mainURI, 1, testFiles["/user/username/projects/myproject/src/main.ts"].(string), lsproto.LanguageKindTypeScript)

			_, err := session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)

			session.DidChangeFile(context.Background(), mainURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { util } from \"./utils\";\nconst x = util;",
					},
				},
			})

			lsAfter, err := session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			project := session.Snapshot().ProjectCollection.InferredProject()
			assert.Assert(t, project != nil)
			assert.Equal(t, project.ProgramUpdateKind, ProgramUpdateKindNewFiles)

			main := lsAfter.GetProgram().GetSourceFile("/user/username/projects/myproject/src/main.ts")
			mainKey := NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind)
			mainEntry, ok := session.parseCache.entries.Load(mainKey)
			assert.Assert(t, ok)
			assert.Equal(t, mainEntry.refCount, 1)

			session.DidCloseFile(context.Background(), mainURI)
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			_, ok = session.parseCache.entries.Load(mainKey)
			assert.Assert(t, !ok)
		})

		t.Run("case-only duplicate loads are released on dispose", func(t *testing.T) {
			t.Parallel()

			testFiles := map[string]any{
				"/user/username/projects/myproject/src/main.ts":  "import { util as a } from \"./utils\";\nimport { util as b } from \"./UTILS\";\nconst x = a + b;",
				"/user/username/projects/myproject/src/utils.ts": "export const util = 1;",
			}
			session := setup(testFiles)
			mainURI := lsproto.DocumentUri("file:///user/username/projects/myproject/src/main.ts")
			session.DidOpenFile(context.Background(), mainURI, 1, testFiles["/user/username/projects/myproject/src/main.ts"].(string), lsproto.LanguageKindTypeScript)

			ls, err := session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)

			var projectEntries int
			session.parseCache.entries.Range(func(key ParseCacheKey, _ *refCountCacheEntry[*ast.SourceFile]) bool {
				if strings.HasPrefix(key.FileName.AsString(), "/user/username/projects/myproject/src/") {
					projectEntries++
				}
				return true
			})
			assert.Equal(t, projectEntries, 3)

			utils := ls.GetProgram().GetSourceFile("/user/username/projects/myproject/src/utils.ts")
			assert.Assert(t, utils != nil)

			session.DidCloseFile(context.Background(), mainURI)
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			projectEntries = 0
			session.parseCache.entries.Range(func(key ParseCacheKey, _ *refCountCacheEntry[*ast.SourceFile]) bool {
				if strings.HasPrefix(key.FileName.AsString(), "/user/username/projects/myproject/src/") {
					projectEntries++
				}
				return true
			})
			assert.Equal(t, projectEntries, 0)
		})

		t.Run("case-only duplicate imported from multiple files is refcounted once", func(t *testing.T) {
			t.Parallel()

			// A file reached through a case-only-different file name from more than one
			// import site is parsed and acquired in the parse cache exactly once (same-casing
			// loads dedupe), but it must also be recorded as a duplicate exactly once.
			// Recording it once per import site would release it from the parse cache more
			// times than it was acquired, deleting the live entry out from under a program
			// that still references it and panicking the next time it is ref'd during a clone.
			testFiles := map[string]any{
				// entry.ts imports the canonical casing first, then pulls in a.ts and b.ts,
				// which both import the same file through an upper-cased name.
				"/user/username/projects/myproject/src/entry.ts":   "import { dep } from './sub/dep';\nimport './a';\nimport './b';\nexport const e = dep;",
				"/user/username/projects/myproject/src/a.ts":       "import { dep } from './sub/DEP';\nexport const a = dep;",
				"/user/username/projects/myproject/src/b.ts":       "import { dep } from './sub/DEP';\nexport const b = dep;",
				"/user/username/projects/myproject/src/sub/dep.ts": "export const dep = 1;",
				"/user/username/projects/myproject/src/c.ts":       "export const c = 1;",
			}
			session := setup(testFiles)
			entryURI := lsproto.DocumentUri("file:///user/username/projects/myproject/src/entry.ts")
			session.DidOpenFile(context.Background(), entryURI, 1, testFiles["/user/username/projects/myproject/src/entry.ts"].(string), lsproto.LanguageKindTypeScript)

			ls, err := session.GetLanguageService(context.Background(), entryURI)
			assert.NilError(t, err)

			// The upper-cased name is recorded as a duplicate, and it should appear exactly once.
			program := ls.GetProgram()
			var dupKeys []ParseCacheKey
			for _, dup := range program.DuplicateSourceFiles() {
				if strings.HasSuffix(dup.ParseOptions.FileName.AsString(), "/sub/DEP.ts") {
					dupKeys = append(dupKeys, NewParseCacheKey(dup.ParseOptions, dup.Hash, dup.ScriptKind))
				}
			}
			assert.Equal(t, len(dupKeys), 1, "case-only duplicate should be recorded exactly once")
			dupEntry, ok := session.parseCache.entries.Load(dupKeys[0])
			assert.Assert(t, ok, "duplicate entry should exist in the parse cache")
			assert.Equal(t, dupEntry.refCount, 1)

			// Force a full program rebuild (adding an import changes the file's module
			// structure). The old snapshot is disposed, releasing each of its source and
			// duplicate files exactly once. If the duplicate were recorded twice, the
			// shared cache entry would be released to zero and deleted here even though
			// the new program still references it.
			session.DidChangeFile(context.Background(), entryURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { dep } from \"./sub/dep\";\nimport \"./a\";\nimport \"./b\";\nimport \"./c\";\nexport const e = dep;",
					},
				},
			})
			lsAfterRebuild, err := session.GetLanguageService(context.Background(), entryURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			// Every parse-cache key referenced by the live program must still exist.
			rebuiltProgram := lsAfterRebuild.GetProgram()
			assertKeyAlive := func(key ParseCacheKey) {
				_, alive := session.parseCache.entries.Load(key)
				assert.Assert(t, alive, "live program references a deleted parse-cache entry: %s", key.FileName)
			}
			for _, file := range rebuiltProgram.SourceFiles() {
				assertKeyAlive(NewParseCacheKey(file.ParseOptions(), file.Hash, file.ScriptKind))
			}
			for _, dup := range rebuiltProgram.DuplicateSourceFiles() {
				assertKeyAlive(NewParseCacheKey(dup.ParseOptions, dup.Hash, dup.ScriptKind))
			}

			// An incremental (clone) update re-references the duplicate files; this must
			// not panic with "cache entry not found".
			session.DidChangeFile(context.Background(), entryURI, 3, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { dep } from './sub/dep';\nimport './a';\nimport './b';\nimport './c';\nexport const e = dep + 0;",
					},
				},
			})
			_, err = session.GetLanguageService(context.Background(), entryURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			// Closing the project releases everything cleanly.
			// (The configured project is not disposed until another file in another project is opened,
			// so we open an untitled file to trigger that.)
			session.DidCloseFile(context.Background(), entryURI)
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			projectEntries := 0
			session.parseCache.entries.Range(func(key ParseCacheKey, _ *refCountCacheEntry[*ast.SourceFile]) bool {
				if strings.HasPrefix(key.FileName.AsString(), "/user/username/projects/myproject/src/") {
					projectEntries++
				}
				return true
			})
			assert.Equal(t, projectEntries, 0)
		})

		t.Run("deduplicated package transitive sub-files are released on dispose", func(t *testing.T) {
			t.Parallel()

			const root = "/user/username/projects/myproject/"
			testFiles := map[string]any{
				root + "tsconfig.json":                                    `{"compilerOptions":{"module":"esnext","moduleResolution":"bundler"}}`,
				root + "src/main.ts":                                      "import { helper } from 'pkg';\nimport { otherVal } from 'other';\nexport const x = helper + otherVal;",
				root + "src/extra.ts":                                     "export const extra = 1;",
				root + "node_modules/pkg/package.json":                    `{"name":"pkg","version":"1.0.0"}`,
				root + "node_modules/pkg/index.d.ts":                      "export { helper } from './helper';",
				root + "node_modules/pkg/helper.d.ts":                     "export { deep } from './deep';\nexport declare const helper: number;",
				root + "node_modules/pkg/deep.d.ts":                       "export declare const deep: string;",
				root + "node_modules/other/package.json":                  `{"name":"other","version":"1.0.0"}`,
				root + "node_modules/other/index.d.ts":                    "import { helper } from 'pkg';\nexport declare const otherVal: typeof helper;",
				root + "node_modules/other/node_modules/pkg/package.json": `{"name":"pkg","version":"1.0.0"}`,
				root + "node_modules/other/node_modules/pkg/index.d.ts":   "export { helper } from './helper';",
				root + "node_modules/other/node_modules/pkg/helper.d.ts":  "export { deep } from './deep';\nexport declare const helper: number;",
				root + "node_modules/other/node_modules/pkg/deep.d.ts":    "export declare const deep: string;",
			}
			session := setup(testFiles)
			mainURI := lsproto.DocumentUri("file://" + root + "src/main.ts")
			session.DidOpenFile(context.Background(), mainURI, 1, testFiles[root+"src/main.ts"].(string), lsproto.LanguageKindTypeScript)

			ls, err := session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)

			program := ls.GetProgram()
			assert.Assert(t, program.GetSourceFile(root+"node_modules/pkg/index.d.ts") != nil)
			assert.Assert(t, program.GetSourceFile(root+"node_modules/other/node_modules/pkg/helper.d.ts") == nil)
			assert.Assert(t, program.GetSourceFile(root+"node_modules/other/node_modules/pkg/deep.d.ts") == nil)

			// Incremental clone (same imports) must re-ref all duplicate source files cleanly.
			session.DidChangeFile(context.Background(), mainURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { helper } from 'pkg';\nimport { otherVal } from 'other';\nexport const x = helper + otherVal + 1;",
					},
				},
			})
			_, err = session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			// Full rebuild (added import) disposes the previous program and creates a new one.
			session.DidChangeFile(context.Background(), mainURI, 3, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { helper } from 'pkg';\nimport { otherVal } from 'other';\nimport { extra } from './extra';\nexport const x = helper + otherVal + extra;",
					},
				},
			})
			_, err = session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			session.DidCloseFile(context.Background(), mainURI)
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			assertNoLeakedParseCacheEntries(t, session, root)
		})

		t.Run("shared transitive dependency of deduplicated package is not double-released", func(t *testing.T) {
			t.Parallel()

			const root = "/user/username/projects/myproject/"
			testFiles := map[string]any{
				root + "tsconfig.json":                                    `{"compilerOptions":{"module":"esnext","moduleResolution":"bundler"}}`,
				root + "src/main.ts":                                      "import { helper } from 'pkg';\nimport { otherVal } from 'other';\nimport { shared } from 'shared-pkg';\nexport const x = helper + otherVal + shared;",
				root + "src/extra.ts":                                     "export const extra = 1;",
				root + "node_modules/shared-pkg/package.json":             `{"name":"shared-pkg","version":"1.0.0"}`,
				root + "node_modules/shared-pkg/index.d.ts":               "export declare const shared: number;",
				root + "node_modules/pkg/package.json":                    `{"name":"pkg","version":"1.0.0"}`,
				root + "node_modules/pkg/index.d.ts":                      "export { helper } from './helper';",
				root + "node_modules/pkg/helper.d.ts":                     "import { shared } from 'shared-pkg';\nexport declare const helper: typeof shared;",
				root + "node_modules/other/package.json":                  `{"name":"other","version":"1.0.0"}`,
				root + "node_modules/other/index.d.ts":                    "import { helper } from 'pkg';\nexport declare const otherVal: typeof helper;",
				root + "node_modules/other/node_modules/pkg/package.json": `{"name":"pkg","version":"1.0.0"}`,
				root + "node_modules/other/node_modules/pkg/index.d.ts":   "export { helper } from './helper';",
				root + "node_modules/other/node_modules/pkg/helper.d.ts":  "import { shared } from 'shared-pkg';\nexport declare const helper: typeof shared;",
			}
			session := setup(testFiles)
			mainURI := lsproto.DocumentUri("file://" + root + "src/main.ts")
			session.DidOpenFile(context.Background(), mainURI, 1, testFiles[root+"src/main.ts"].(string), lsproto.LanguageKindTypeScript)

			ls, err := session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)

			program := ls.GetProgram()
			sharedFile := program.GetSourceFile(root + "node_modules/shared-pkg/index.d.ts")
			assert.Assert(t, sharedFile != nil)
			for _, dup := range program.DuplicateSourceFiles() {
				assert.Assert(t, dup.ParseOptions.FileName.AsString() != root+"node_modules/shared-pkg/index.d.ts", "live shared dependency must not be in DuplicateSourceFiles")
			}
			sharedKey := NewParseCacheKey(sharedFile.ParseOptions(), sharedFile.Hash, sharedFile.ScriptKind)
			sharedEntry, ok := session.parseCache.entries.Load(sharedKey)
			assert.Assert(t, ok)
			assert.Equal(t, sharedEntry.refCount, 1)

			// Full rebuild followed by incremental clone ensures sharedFile was neither
			// double-released nor leaked across snapshot transitions.
			session.DidChangeFile(context.Background(), mainURI, 2, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { helper } from 'pkg';\nimport { otherVal } from 'other';\nimport { shared } from 'shared-pkg';\nimport { extra } from './extra';\nexport const x = helper + otherVal + shared + extra;",
					},
				},
			})
			_, err = session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			session.DidChangeFile(context.Background(), mainURI, 3, []lsproto.TextDocumentContentChangePartialOrWholeDocument{
				{
					WholeDocument: &lsproto.TextDocumentContentChangeWholeDocument{
						Text: "import { helper } from 'pkg';\nimport { otherVal } from 'other';\nimport { shared } from 'shared-pkg';\nimport { extra } from './extra';\nexport const x = helper + otherVal + shared + extra + 1;",
					},
				},
			})
			_, err = session.GetLanguageService(context.Background(), mainURI)
			assert.NilError(t, err)
			session.WaitForBackgroundTasks()

			session.DidCloseFile(context.Background(), mainURI)
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			assertNoLeakedParseCacheEntries(t, session, root)
		})

		t.Run("case-only duplicate transitive sub-files are released on dispose", func(t *testing.T) {
			t.Parallel()

			const root = "/user/username/projects/myproject/src/"
			testFiles := map[string]any{
				root + "entry.ts":      "import { dep as a } from './sub/dep';\nimport { dep as b } from './SUB/dep';\nexport const x = a + b;",
				root + "sub/dep.ts":    "import { nested } from './nested';\nexport const dep = nested;",
				root + "sub/nested.ts": "export const nested = 1;",
			}
			session := setup(testFiles)
			entryURI := lsproto.DocumentUri("file://" + root + "entry.ts")
			session.DidOpenFile(context.Background(), entryURI, 1, testFiles[root+"entry.ts"].(string), lsproto.LanguageKindTypeScript)

			_, err := session.GetLanguageService(context.Background(), entryURI)
			assert.NilError(t, err)

			session.DidCloseFile(context.Background(), entryURI)
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()

			assertNoLeakedParseCacheEntries(t, session, root)
		})
	})

	t.Run("extendedConfigCache", func(t *testing.T) {
		files := map[string]any{
			"/user/username/projects/myproject/tsconfig.json": `{
				"extends": "./tsconfig.base.json"
			}`,
			"/user/username/projects/myproject/tsconfig.base.json": `{
				"compilerOptions": {}
			}`,
			"/user/username/projects/myproject/src/main.ts": "const x = 1;",
		}

		t.Run("release extended configs with project close", func(t *testing.T) {
			t.Parallel()

			session := setup(files)
			session.DidOpenFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts", 1, files["/user/username/projects/myproject/src/main.ts"].(string), lsproto.LanguageKindTypeScript)
			snapshot := session.Snapshot()
			config := snapshot.ConfigFileRegistry.GetConfig("/user/username/projects/myproject/tsconfig.json")
			assert.Equal(t, config.ExtendedSourceFiles()[0], tspath.RootedFilePath("/user/username/projects/myproject/tsconfig.base.json"))
			extendedConfigEntry, _ := session.extendedConfigCache.entries.Load("/user/username/projects/myproject/tsconfig.base.json")
			assert.Equal(t, len(extendedConfigEntry.owners), 1)

			session.DidCloseFile(context.Background(), "file:///user/username/projects/myproject/src/main.ts")
			session.DidOpenFile(context.Background(), "untitled:Untitled-1", 1, "", lsproto.LanguageKindTypeScript)
			session.WaitForBackgroundTasks()
			_, ok := session.extendedConfigCache.entries.Load("/user/username/projects/myproject/tsconfig.base.json")
			assert.Equal(t, ok, false)
		})

		t.Run("release cache entries for unretained clone", func(t *testing.T) {
			t.Parallel()

			session := setup(files)
			uri := lsproto.DocumentUri("file:///user/username/projects/myproject/src/main.ts")
			baseSnapshot := session.Snapshot()
			extendedConfigPath := tspath.PathKey("/user/username/projects/myproject/tsconfig.base.json")
			ctx, cancel := context.WithCancel(t.Context())
			cancel()
			clone := baseSnapshot.Clone(ctx, SnapshotChange{
				reason:    UpdateReasonRequestedLanguageServiceProjectNotLoaded,
				Documents: []lsproto.DocumentUri{uri},
			}, baseSnapshot.overlays(), nil, nil)

			project := clone.GetDefaultProject(uri)
			assert.Assert(t, project != nil)
			assert.Equal(t, project.ProgramLastUpdate, clone.id)

			main := project.Program.GetSourceFile("/user/username/projects/myproject/src/main.ts")
			mainKey := NewParseCacheKey(main.ParseOptions(), main.Hash, main.ScriptKind)
			mainEntry, ok := session.parseCache.entries.Load(mainKey)
			assert.Assert(t, ok)
			assert.Equal(t, mainEntry.refCount, 1)

			extendedConfigEntry, ok := session.extendedConfigCache.entries.Load(extendedConfigPath)
			assert.Assert(t, ok)
			assert.Equal(t, len(extendedConfigEntry.owners), 1)

			clone.Deref()

			_, ok = session.parseCache.entries.Load(mainKey)
			assert.Assert(t, !ok)

			_, ok = session.extendedConfigCache.entries.Load(extendedConfigPath)
			assert.Assert(t, !ok)
		})

		t.Run("createProgram retains and reloads extended configs from referenced projects", func(t *testing.T) {
			t.Parallel()

			const (
				appConfigPath     = "/user/username/projects/app/tsconfig.json"
				appFilePath       = "/user/username/projects/app/index.ts"
				libConfigPath     = "/user/username/projects/lib/tsconfig.json"
				libBaseConfigPath = "/user/username/projects/lib/tsconfig.base.json"
				libFilePath       = "/user/username/projects/lib/index.ts"
			)
			session := setup(map[string]any{
				appConfigPath:     `{"compilerOptions":{"noLib":true},"files":["index.ts"],"references":[{"path":"../lib"}]}`,
				appFilePath:       "export const app = 1;",
				libConfigPath:     `{"extends":"./tsconfig.base.json","files":["index.ts"]}`,
				libBaseConfigPath: `{"compilerOptions":{"composite":true,"noLib":true}}`,
				libFilePath:       "export const lib = 1;",
			})
			defer session.Close()
			ctx := context.Background()
			appConfigKey := tspath.PathKeyFromCanonical(appConfigPath)

			baseSnapshot, err := session.APIUpdate(ctx, FileChangeSummary{}, &APISnapshotRequest{
				OpenProjects:   collections.NewSetFromItems(tspath.RootedFilePathFromNormalized(appConfigPath)),
				EnsurePrograms: collections.NewSetFromItems(ConfiguredProjectIDFromPathKey(appConfigKey).AsID()),
			})
			assert.NilError(t, err)
			defer baseSnapshot.Deref()
			appProject := baseSnapshot.ProjectCollection.GetProject(ConfiguredProjectIDFromPathKey(appConfigKey).AsID())
			assert.Assert(t, appProject != nil)

			createRequest := &APISnapshotRequest{CreatePrograms: []*APICreateProgramRequest{{
				RootFileNames:                appProject.CommandLine.FileNames(),
				CompilerOptions:              appProject.CommandLine.CompilerOptions(),
				ProjectReferences:            appProject.CommandLine.ProjectReferences(),
				ConfigFileParsingDiagnostics: appProject.CommandLine.Errors,
			}}}
			programSnapshot, err := session.CloneSnapshot(
				ctx,
				baseSnapshot,
				FileChangeSummary{},
				createRequest,
			)
			assert.NilError(t, err)
			defer programSnapshot.Deref()
			programProject := programSnapshot.CreatedPrograms()[0]
			assert.Assert(t, programProject != nil)
			assert.Assert(t, programProject.Program != appProject.Program)

			extendedConfigEntry, ok := session.extendedConfigCache.entries.Load(tspath.PathKey(libBaseConfigPath))
			assert.Assert(t, ok)
			extendedConfigEntry.mu.Lock()
			_, ownedByBaseSnapshot := extendedConfigEntry.owners[baseSnapshot.id]
			_, ownedByProgramSnapshot := extendedConfigEntry.owners[programSnapshot.id]
			ownerCount := len(extendedConfigEntry.owners)
			extendedConfigEntry.mu.Unlock()
			assert.Assert(t, ownedByBaseSnapshot)
			assert.Assert(t, ownedByProgramSnapshot)
			assert.Equal(t, ownerCount, 2)

			assert.NilError(t, session.fs.WriteFile(libBaseConfigPath, `{"compilerOptions":{"composite":true,"noLib":true,"strict":true}}`))
			var fileChanges FileChangeSummary
			fileChanges.Changed.Add(lsproto.DocumentUri("file://" + libBaseConfigPath))
			updateRequest := &APISnapshotRequest{EnsurePrograms: collections.NewSetFromItems(programProject.ID())}
			updatedProgramSnapshot, err := session.CloneSnapshot(
				ctx,
				programSnapshot,
				fileChanges,
				updateRequest,
			)
			assert.NilError(t, err)
			defer updatedProgramSnapshot.Deref()
			updatedProgramProject := updatedProgramSnapshot.ProjectCollection.GetProject(programProject.ID())
			assert.Assert(t, updatedProgramProject != nil)
			assert.Assert(t, updatedProgramProject.Program != programProject.Program)
			updatedReferences := updatedProgramProject.Program.GetResolvedProjectReferences()
			assert.Equal(t, len(updatedReferences), 1)
			assert.Equal(t, updatedReferences[0].CompilerOptions().Strict, core.TSTrue)
		})
	})

	t.Run("failed API update preserves API references", func(t *testing.T) {
		t.Parallel()

		const configFileName = "/project/tsconfig.json"
		session := setup(map[string]any{
			configFileName:      `{"compilerOptions":{"noLib":true},"files":["index.ts"]}`,
			"/project/index.ts": "export const value = 1;",
		})
		defer session.Close()

		ctx := context.Background()
		snapshot, err := session.APIUpdate(ctx, FileChangeSummary{}, &APISnapshotRequest{
			OpenProjects: collections.NewSetFromItems(tspath.RootedFilePathFromNormalized(configFileName)),
		})
		assert.NilError(t, err)
		snapshot.Deref()

		configPath := tspath.PathKey(configFileName)

		failedSnapshot, err := session.APIUpdate(ctx, FileChangeSummary{}, &APISnapshotRequest{
			CloseProjects: collections.NewSetFromItems(configPath),
			ReconfigurePrograms: []*APIReconfigureProgramRequest{{
				ProgramID: NewSyntheticProjectID(999),
			}},
		})
		assert.ErrorContains(t, err, "synthetic program not found for reconfiguration")
		assert.Assert(t, failedSnapshot == nil)

		apiState := session.Snapshot().ProjectCollection.apiState
		assert.Equal(t, apiState.openProjects[configPath], 1)
	})

	t.Run("session close releases the current snapshot", func(t *testing.T) {
		t.Parallel()

		const fileName = "/project/index.ts"
		session := setup(map[string]any{
			fileName: "export const value = 1;",
		})
		session.DidOpenFile(context.Background(), "file://"+fileName, 1, "export const value = 1;", lsproto.LanguageKindTypeScript)

		program := session.Snapshot().ProjectCollection.InferredProject().Program
		sourceFile := program.GetSourceFile(fileName)
		key := NewParseCacheKey(sourceFile.ParseOptions(), sourceFile.Hash, sourceFile.ScriptKind)
		assert.Assert(t, session.parseCache.Has(key))

		session.Close()

		assert.Assert(t, !session.parseCache.Has(key))
		assert.Equal(t, session.programCounter.Len(), 0)
	})
}
