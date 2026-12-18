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
	if s.entries == nil {
		return nil
	}
	return s.entries[key]
}

const (
	LinkPageShift    = 8
	LinkPageSize     = 1 << LinkPageShift
	LinkPageMask     = LinkPageSize - 1
	linkBasePageMask = 15      // align basePage down to 16-page boundaries (4,096 keys)
	maxLinkPageCount = 0x10000 // 65,536 pages = 16M keys
)

// PagedLinkStore implements a sparse-array-like structure for storing elements keyed by dense uint64 keys.
// Elements are allocated in an arena, element references are stored in fixed-size pages of 256 entries, and
// an index of pages is maintained in a growable list anchored at the first inserted page's aligned base.

type PagedLinkStore[V any] struct {
	basePage uint64
	pages    []*[LinkPageSize]*V
	arena    Arena[V]
}

// Get returns the link for key, or nil if key falls outside the store's page window.
func (s *PagedLinkStore[V]) Get(key uint64) *V {
	pageIndex := key >> LinkPageShift
	idx := pageIndex - s.basePage
	if idx >= uint64(len(s.pages)) {
		if len(s.pages) == 0 {
			s.basePage = pageIndex &^ linkBasePageMask
			idx = pageIndex - s.basePage
		}
		if idx >= maxLinkPageCount {
			return nil
		}
		// Grow the length of the list to idx+1
		s.pages = slices.Grow(s.pages, int(idx)-len(s.pages)+1)[:idx+1]
	}
	page := s.pages[idx]
	if page == nil {
		page = new([LinkPageSize]*V)
		s.pages[idx] = page
	}
	link := page[key&LinkPageMask]
	if link == nil {
		link = s.arena.New()
		page[key&LinkPageMask] = link
	}
	return link
}

func (s *PagedLinkStore[V]) Has(key uint64) bool {
	return s.TryGet(key) != nil
}

func (s *PagedLinkStore[V]) TryGet(key uint64) *V {
	idx := (key >> LinkPageShift) - s.basePage
	if idx < uint64(len(s.pages)) {
		if page := s.pages[idx]; page != nil {
			return page[key&LinkPageMask]
		}
	}
	return nil
}
