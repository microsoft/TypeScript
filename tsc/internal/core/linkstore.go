package core

import (
	"slices"
)

// Links store

type LinkStore[K comparable, V any] struct {
	entries map[K]*V
	arena   Arena[V]
}

func (s *LinkStore[K, V]) Get(key K) *V {
	value := s.entries[key]
	if value != nil {
		return value
	}
	if s.entries == nil {
		s.entries = make(map[K]*V)
	}
	value = s.arena.New()
	s.entries[key] = value
	return value
}

func (s *LinkStore[K, V]) Has(key K) bool {
	_, ok := s.entries[key]
	return ok
}

func (s *LinkStore[K, V]) TryGet(key K) *V {
	return s.entries[key]
}

const (
	LinkPageShift = 6
	LinkPageSize  = 1 << LinkPageShift
	LinkPageMask  = LinkPageSize - 1
)

// PagedLinkStore implements a sparse-array-like structure for storing elements keyed by dense uint64 keys.
// Elements are stored directly inline in fixed-size value pages of 64 entries, avoiding per-entry
// pointer indirection and separate arena allocations.

type pagedLinkPage[V any] struct {
	present uint64 // bitmask of initialized slots
	values  [LinkPageSize]V
}

type PagedLinkStore[V any] struct {
	pages []*pagedLinkPage[V]
}

func (s *PagedLinkStore[V]) Get(key uint64) *V {
	pageIndex := key >> LinkPageShift
	if int(pageIndex) >= len(s.pages) {
		s.pages = slices.Grow(s.pages, int(pageIndex)-len(s.pages)+1)[:pageIndex+1]
	}
	page := s.pages[pageIndex]
	if page == nil {
		page = new(pagedLinkPage[V])
		s.pages[pageIndex] = page
	}
	slot := key & LinkPageMask
	page.present |= uint64(1) << slot
	return &page.values[slot]
}

func (s *PagedLinkStore[V]) Has(key uint64) bool {
	pageIndex := key >> LinkPageShift
	if int(pageIndex) < len(s.pages) {
		if page := s.pages[pageIndex]; page != nil {
			return page.present&(uint64(1)<<(key&LinkPageMask)) != 0
		}
	}
	return false
}

func (s *PagedLinkStore[V]) TryGet(key uint64) *V {
	pageIndex := key >> LinkPageShift
	if int(pageIndex) < len(s.pages) {
		if page := s.pages[pageIndex]; page != nil {
			slot := key & LinkPageMask
			if page.present&(uint64(1)<<slot) != 0 {
				return &page.values[slot]
			}
		}
	}
	return nil
}
