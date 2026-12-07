package execute

import (
	"bytes"
	"errors"
	"io"
	"strings"
	"testing"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/execute/tsc"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/vfstest"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/wrapvfs"
	"gotest.tools/v3/assert"
)

type initWriteSystem struct {
	fs  vfs.FS
	out bytes.Buffer
}

func (s *initWriteSystem) Writer() io.Writer                              { return &s.out }
func (s *initWriteSystem) ErrorWriter() io.Writer                         { return io.Discard }
func (s *initWriteSystem) FS() vfs.FS                                     { return s.fs }
func (s *initWriteSystem) DefaultLibraryPath() tspath.RootedDirectoryPath { return "/lib" }
func (s *initWriteSystem) GetCurrentDirectory() tspath.RootedDirectoryPath {
	return "/project"
}
func (s *initWriteSystem) WriteOutputIsTTY() bool  { return false }
func (s *initWriteSystem) GetWidthOfTerminal() int { return 120 }
func (s *initWriteSystem) GetEnvironmentVariable(string) (string, bool) {
	return "", false
}

func (s *initWriteSystem) Spawn([]string, string, io.Writer) (io.ReadWriteCloser, error) {
	return nil, errors.New("spawn not implemented")
}
func (s *initWriteSystem) Now() time.Time            { return time.Unix(0, 0) }
func (s *initWriteSystem) SinceStart() time.Duration { return 0 }

func TestInitReportsWriteFailure(t *testing.T) {
	t.Parallel()

	writeErr := errors.New("disk full")
	sys := &initWriteSystem{
		fs: wrapvfs.Wrap(vfstest.FromMap(map[string]any{}, tspath.CaseSensitive), wrapvfs.Replacements{
			WriteFile: func(tspath.RootedFilePath, string) error {
				return writeErr
			},
		}),
	}

	result := CommandLine(t.Context(), sys, []string{"--init"}, nil)
	output := sys.out.String()

	assert.Equal(t, result.Status, tsc.ExitStatusDiagnosticsPresent_OutputsSkipped)
	assert.Assert(t, strings.Contains(output, "TS5033"))
	assert.Assert(t, strings.Contains(output, writeErr.Error()))
	assert.Assert(t, !strings.Contains(output, "Created a new tsconfig.json"))
}
