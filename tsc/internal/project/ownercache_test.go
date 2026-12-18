package project

import (
	"sync"
	"sync/atomic"
	"testing"
)

func TestOwnerCacheRepeatedReleaseKeepsNewerEntry(t *testing.T) {
	t.Parallel()
	cache := NewOwnerCache(func(key string, _ struct{}) string { return key }, nil)

	// owner 9 is never added, like the second release of one config by one snapshot
	var stop atomic.Bool
	var wg sync.WaitGroup
	for range 3 {
		wg.Go(func() {
			for !stop.Load() {
				cache.Release("base", 9)
			}
		})
	}
	defer wg.Wait()
	defer stop.Store(true)

	for round := range 20000 {
		cache.LoadAndAcquire("base", 1, struct{}{})
		cache.Release("base", 1)
		cache.LoadAndAcquire("base", 2, struct{}{})
		if !cache.Has("base") {
			t.Fatalf("round %d: owner 2 still holds \"base\" but its entry is gone", round)
		}
		cache.Release("base", 2)
	}
}
