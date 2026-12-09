package core_test

import (
	"runtime"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"github.com/microsoft/TypeScript/tsc/internal/core"
	"gotest.tools/v3/assert"
)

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

func TestWorkerPoolConcurrentAndReuse(t *testing.T) {
	t.Parallel()
	synctest.Test(t, func(t *testing.T) {
		pool := core.NewWorkerPool(2)
		const concurrent = 6
		started := make(chan struct{}, concurrent)
		release := make(chan struct{})
		for range concurrent {
			pool.Go(func() {
				started <- struct{}{}
				<-release
			})
		}
		for range concurrent {
			<-started
		}
		close(release)
		synctest.Wait()

		// Sequential tasks reuse the retained idle workers and complete cleanly on Close.
		var ran atomic.Int32
		for range 5 {
			done := make(chan struct{})
			pool.Go(func() {
				ran.Add(1)
				close(done)
			})
			<-done
		}

		// After the idle timeout elapses, parked workers exit and new tasks spawn fresh workers.
		time.Sleep(11 * time.Second)
		synctest.Wait()

		done := make(chan struct{})
		pool.Go(func() {
			ran.Add(1)
			close(done)
		})
		<-done

		pool.Close()
		assert.Equal(t, ran.Load(), int32(6))
	})
}

func TestWorkerPoolIdleTimeout(t *testing.T) {
	t.Parallel()
	synctest.Test(t, func(t *testing.T) {
		pool := core.NewWorkerPool(2)
		done := make(chan struct{})
		pool.Go(func() { close(done) })
		<-done

		// The synctest bubble returns cleanly only after the idle worker exits on timeout.
		time.Sleep(11 * time.Second)
	})
}
