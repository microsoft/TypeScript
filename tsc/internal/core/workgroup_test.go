package core_test

import (
	"context"
	"runtime"
	"sync"
	"sync/atomic"
	"testing"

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

func TestParallelFor(t *testing.T) {
	t.Parallel()
	const n = 200
	seen := make([]atomic.Int32, n)
	core.ParallelFor(t.Context(), n, 4, func(i int) {
		seen[i].Add(1)
	})
	for i := range n {
		assert.Equal(t, seen[i].Load(), int32(1))
	}

	var sequential []int
	core.ParallelFor(t.Context(), 5, 1, func(i int) {
		sequential = append(sequential, i)
	})
	assert.DeepEqual(t, sequential, []int{0, 1, 2, 3, 4})

	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	var ran atomic.Int32
	core.ParallelFor(ctx, 10, 4, func(i int) {
		ran.Add(1)
	})
	assert.Equal(t, ran.Load(), int32(0))
}
