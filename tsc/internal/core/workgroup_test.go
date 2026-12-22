package core_test

import (
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"gotest.tools/v3/assert"
)

func TestWorkGroupPanic(t *testing.T) {
	t.Parallel()
	for _, concurrency := range []int{0, 1, 2} {
		t.Run(strconv.Itoa(concurrency), func(t *testing.T) {
			t.Parallel()
			synctest.Test(t, func(t *testing.T) {
				wg := core.NewWorkGroup(concurrency)
				completed := make(chan struct{})
				release := make(chan struct{})
				wg.Queue(func() {
					wg.Queue(func() { panic("worker failed") })
					<-release
					close(completed)
				})
				result := make(chan any, 1)
				go func() {
					defer func() { result <- recover() }()
					wg.RunAndWait()
				}()
				synctest.Wait()
				assert.Equal(t, len(result), 0, "RunAndWait returned before all workers finished")
				close(release)
				recovered := <-result
				if concurrency == 1 {
					assert.Equal(t, recovered, any("worker failed"))
				} else {
					workerPanic, ok := recovered.(*core.WorkerPanicError)
					assert.Assert(t, ok, "expected *core.WorkerPanicError, got %T", recovered)
					assert.Equal(t, workerPanic.Value, any("worker failed"))
					// The stack is the panicking worker's, not RunAndWait's caller's.
					assert.Assert(t, strings.Contains(string(workerPanic.Stack), "TestWorkGroupPanic.func1.1.1.1()"), string(workerPanic.Stack))
				}
				<-completed
			})
		})
	}
}

func TestWorkGroupConcurrencyLimit(t *testing.T) {
	t.Parallel()
	const limit = 3
	const depth = 2
	const children = 4
	wg := core.NewWorkGroup(limit)
	var running, maxRunning, completed atomic.Int32
	var allRootsRunning sync.WaitGroup
	allRootsRunning.Add(limit)
	var queue func(remaining int)
	queue = func(remaining int) {
		wg.Queue(func() {
			now := running.Add(1)
			for {
				seen := maxRunning.Load()
				if now <= seen || maxRunning.CompareAndSwap(seen, now) {
					break
				}
			}
			if remaining == depth {
				allRootsRunning.Done()
				allRootsRunning.Wait()
			}
			if remaining > 0 {
				for range children {
					queue(remaining - 1)
				}
			}
			runtime.Gosched()
			running.Add(-1)
			completed.Add(1)
		})
	}
	for range limit {
		queue(depth)
	}
	wg.RunAndWait()
	assert.Equal(t, completed.Load(), int32(limit*(1+children+children*children)))
	assert.Equal(t, maxRunning.Load(), int32(limit))
}
