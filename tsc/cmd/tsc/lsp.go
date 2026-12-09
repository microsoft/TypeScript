package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/bundled"
	"github.com/microsoft/TypeScript/tsc/internal/core"
	"github.com/microsoft/TypeScript/tsc/internal/lsp"
	"github.com/microsoft/TypeScript/tsc/internal/pprof"
	"github.com/microsoft/TypeScript/tsc/internal/tspath"
	"github.com/microsoft/TypeScript/tsc/internal/vfs/osvfs"
)

type lspFlags struct {
	stdio           bool
	pprofDir        string
	pipe            string
	socket          string
	clientProcessID int
	runExternalCode bool
}

func parseLSPFlags(args []string) (lspFlags, error) {
	flags := flag.NewFlagSet("lsp", flag.ContinueOnError)
	result := lspFlags{}
	flags.BoolVar(&result.stdio, "stdio", false, "use stdio for communication")
	flags.StringVar(&result.pprofDir, "pprofDir", "", "Generate pprof CPU/memory profiles to the given directory.")
	flags.StringVar(&result.pipe, "pipe", "", "use named pipe for communication")
	flags.StringVar(&result.socket, "socket", "", "use socket for communication")
	flags.IntVar(&result.clientProcessID, "clientProcessId", 0, "use the given PID for the parent process watchdog")
	flags.BoolVar(&result.runExternalCode, "runExternalCode", false, "allow projects to execute configured external plugins")
	if err := flags.Parse(args); err != nil {
		return lspFlags{}, err
	}
	return result, nil
}

func runLSP(ctx context.Context, args []string) int {
	flags, err := parseLSPFlags(args)
	if err != nil {
		return 2
	}

	if !flags.stdio {
		fmt.Fprintln(os.Stderr, "only stdio is supported")
		return 1
	}

	if flags.pprofDir != "" {
		fmt.Fprintf(os.Stderr, "pprof profiles will be written to: %v\n", flags.pprofDir)
		profileSession := pprof.BeginProfiling(flags.pprofDir, os.Stderr)
		defer profileSession.Stop()
	}

	fs := bundled.WrapFS(osvfs.FS())
	defaultLibraryPath := bundled.LibPath()
	typingsLocation := osvfs.GetGlobalTypingsCacheLocation()
	cwd := tspath.RootedDirectoryPathFromAbsolute(core.Must(getCurrentDirectory()))

	ctx, stop := context.WithCancel(ctx)
	defer stop()

	s := lsp.NewServer(&lsp.ServerOptions{
		In:                 lsp.ToReader(stdioStdin),
		Out:                lsp.ToWriter(os.Stdout),
		Err:                os.Stderr,
		Cwd:                cwd,
		FS:                 fs,
		DefaultLibraryPath: defaultLibraryPath,
		TypingsLocation:    typingsLocation,
		NpmInstall:         getNpmInstall(),
		Spawn:              getLSPSpawn(),
		ProgressDelay:      250 * time.Millisecond,
		SetParentProcessID: newParentProcessWatchdog(ctx, stop, flags.clientProcessID),
		RunExternalCode:    flags.runExternalCode,
	})

	if err := s.Run(ctx); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	return 0
}

// newParentProcessWatchdog returns a SetParentProcessID callback if the platform
// supports process-alive checking and no client process ID override was provided,
// or nil otherwise.
func newParentProcessWatchdog(ctx context.Context, stop context.CancelFunc, clientProcessID int) func(int) {
	if !processAliveSupported {
		return nil
	}
	if clientProcessID > 0 {
		startParentProcessWatchdog(ctx, stop, clientProcessID)
		return nil
	}
	return func(parentPID int) {
		startParentProcessWatchdog(ctx, stop, parentPID)
	}
}

// startParentProcessWatchdog starts a goroutine that monitors the parent process
// and cancels the context if the parent dies. This prevents orphaned language
// server processes when the editor crashes or is killed.
func startParentProcessWatchdog(ctx context.Context, stop context.CancelFunc, parentPID int) {
	if parentPID <= 0 {
		return
	}
	go func() {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if !isProcessAlive(parentPID) {
					fmt.Fprintf(os.Stderr, "Parent process %d has exited, shutting down.\n", parentPID)
					stop()
					return
				}
			}
		}
	}()
}
