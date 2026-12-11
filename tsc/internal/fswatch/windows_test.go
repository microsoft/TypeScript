//go:build windows

package fswatch

import (
	"errors"
	"runtime"
	"testing"
	"time"

	"golang.org/x/sys/windows"
)

func TestWindowsZeroByteCompletionReportsOverflow(t *testing.T) {
	t.Parallel()

	s := &windowsSubscription{dirWatch: &dirWatch{dir: `C:\watch`, physicalDir: `C:\watch`}}
	if s.processCompletion(nil, make([]byte, 64), 0) {
		t.Fatal("processCompletion stopped the subscription")
	}
	if err := s.dirWatch.events.getError(); !errors.Is(err, ErrOverflow) {
		t.Fatalf("got error %v, want %v", err, ErrOverflow)
	}
}

// Closing a watch cancels its pending ReadDirectoryChangesW with CancelIoEx,
// which waits for a kernel APC on the thread that issued the read. Windows
// doesn't deliver that APC while the thread is blocked in synchronous I/O,
// so the read must not be issued from the caller's thread: an LSP server's
// stdin reader may later block on that same thread.
func TestWindowsCloseWhileWatchingThreadBlockedInSynchronousRead(t *testing.T) {
	t.Parallel()

	var pipeR, pipeW windows.Handle
	if err := windows.CreatePipe(&pipeR, &pipeW, nil, 0); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = windows.CloseHandle(pipeR)
		_ = windows.CloseHandle(pipeW)
	})

	dir := t.TempDir()
	type watchResult struct {
		watch Watch
		err   error
	}
	watching := make(chan watchResult, 1)
	readDone := make(chan error, 1)
	go func() {
		// Watch, then block in a synchronous read, on the same OS thread.
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		watch, err := Windows().WatchDirectory(dir, func([]Event, error) {})
		watching <- watchResult{watch, err}
		if err != nil {
			return
		}
		var buf [1]byte
		var n uint32
		readDone <- windows.ReadFile(pipeR, buf[:], &n, nil)
	}()
	res := <-watching
	if res.err != nil {
		t.Fatal(res.err)
	}
	unblockRead := func() {
		var n uint32
		if err := windows.WriteFile(pipeW, []byte{0}, &n, nil); err != nil {
			t.Fatal(err)
		}
		if err := <-readDone; err != nil {
			t.Fatal(err)
		}
	}

	// There's no way to observe the goroutine entering ReadFile; give it
	// time to get there.
	time.Sleep(100 * time.Millisecond)

	closed := make(chan error, 1)
	go func() { closed <- res.watch.Close() }()
	select {
	case err := <-closed:
		unblockRead()
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(10 * time.Second):
		unblockRead()
		t.Fatal("Close hung while the thread that called WatchDirectory was blocked in a synchronous read")
	}
}
