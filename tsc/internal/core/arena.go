package core

import (
	"slices"
	"unsafe"
)

// Arena allocator

type Arena[T any] struct {
	data []T
}

// Allocate a single element at a stable address. Small chunks bound the unused
// capacity and unrelated values retained by a surviving pointer into a chunk.
func (a *Arena[T]) New() *T {
	if len(a.data) == cap(a.data) {
		nextSize := nextArenaSize[T](cap(a.data))
		// Use the same trick as slices.Concat; Grow rounds up to the next size class.
		a.data = slices.Grow[[]T](nil, nextSize)
	}
	index := len(a.data)
	a.data = a.data[:index+1]
	return &a.data[index]
}

// Allocate a slice of the given size in the arena. If the requested size is beyond the capacity of the arena
// and an arena of the next size up still wouldn't fit the slice, make a separate memory allocation for the slice.
// Otherwise, grow the arena if necessary and allocate a slice out of it. The length and capacity of the resulting
// slice are equal to the given size.
func (a *Arena[T]) NewSlice(size int) []T {
	if size == 0 {
		return nil
	}
	if len(a.data)+size > cap(a.data) {
		nextSize := nextArenaSize[T](cap(a.data))
		if size > nextSize {
			return make([]T, size)
		}
		// Use the same trick as slices.Concat; Grow rounds up to the next size class.
		a.data = slices.Grow[[]T](nil, nextSize)
	}
	newLen := len(a.data) + size
	slice := a.data[len(a.data):newLen:newLen]
	a.data = a.data[:newLen]
	return slice
}

func (a *Arena[T]) NewSlice1(t T) []T {
	slice := a.NewSlice(1)
	slice[0] = t
	return slice
}

func (a *Arena[T]) Clone(t []T) []T {
	if len(t) == 0 {
		return nil
	}
	slice := a.NewSlice(len(t))
	copy(slice, t)
	return slice
}

func nextArenaSize[T any](size int) int {
	// Target 512 bytes before allocator size-class rounding, with at least one
	// value. A surviving interior pointer retains and scans the whole chunk.
	maxSize := max(512/max(int(unsafe.Sizeof(*new(T))), 1), 1)
	size = max(size, 1)
	size = min(size*2, 256, maxSize)
	return size
}

// LargeArena allocates elements in larger chunks (up to 32 KiB) for arenas whose
// elements all share a single lifetime (e.g. a Checker or a SourceFile).
type LargeArena[T any] struct {
	data []T
}

func (a *LargeArena[T]) New() *T {
	if len(a.data) == cap(a.data) {
		nextSize := nextLargeArenaSize[T](cap(a.data))
		a.data = slices.Grow[[]T](nil, nextSize)
	}
	index := len(a.data)
	a.data = a.data[:index+1]
	return &a.data[index]
}

func (a *LargeArena[T]) NewSlice(size int) []T {
	if size == 0 {
		return nil
	}
	if len(a.data)+size > cap(a.data) {
		nextSize := nextLargeArenaSize[T](cap(a.data))
		if size > nextSize {
			return make([]T, size)
		}
		a.data = slices.Grow[[]T](nil, nextSize)
	}
	newLen := len(a.data) + size
	slice := a.data[len(a.data):newLen:newLen]
	a.data = a.data[:newLen]
	return slice
}

func (a *LargeArena[T]) NewSlice1(t T) []T {
	slice := a.NewSlice(1)
	slice[0] = t
	return slice
}

func (a *LargeArena[T]) Clone(t []T) []T {
	if len(t) == 0 {
		return nil
	}
	slice := a.NewSlice(len(t))
	copy(slice, t)
	return slice
}

const (
	largeArenaMaxChunkBytes = 32 * 1024
	largeArenaMinChunkElems = 4
	largeArenaInitElems     = 8
)

func nextLargeArenaSize[T any](size int) int {
	elemSize := max(int(unsafe.Sizeof(*new(T))), 1)
	maxSize := max(largeArenaMaxChunkBytes/elemSize, largeArenaMinChunkElems)
	if size == 0 {
		return min(largeArenaInitElems, maxSize)
	}
	return min(size*2, maxSize)
}
