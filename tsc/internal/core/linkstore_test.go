package core

import "testing"

func TestPagedLinkStoreHighBaseKey(t *testing.T) {
	t.Parallel()

	var store PagedLinkStore[int]
	const base = uint64(100_007) * LinkPageSize // non-aligned page beyond the 16M window from 0

	if store.TryGet(base) != nil || store.Has(base) {
		t.Fatal("expected empty store lookup to return nil")
	}

	v1 := store.Get(base + 5)
	if v1 == nil {
		t.Fatal("expected non-nil link at high base key")
	}
	*v1 = 42

	// An earlier page within the 16-page aligned base window resolves in the paged store.
	sameWindow := ((base >> LinkPageShift) &^ linkBasePageMask) << LinkPageShift
	if sameWindow >= base {
		t.Fatalf("expected sameWindow (%d) < base (%d)", sameWindow, base)
	}
	v0 := store.Get(sameWindow)
	if v0 == nil {
		t.Fatal("expected non-nil link at aligned base page")
	}
	*v0 = 7

	if got := store.TryGet(base + 5); got != v1 || *got != 42 {
		t.Fatalf("TryGet(base+5) = %v, want %v (42)", got, v1)
	}
	if got := store.TryGet(sameWindow); got != v0 || *got != 7 {
		t.Fatalf("TryGet(sameWindow) = %v, want %v (7)", got, v0)
	}
	if len(store.pages) > linkBasePageMask+1 {
		t.Fatalf("len(pages) = %d, want <= %d", len(store.pages), linkBasePageMask+1)
	}

	// Keys outside [basePage, basePage+maxLinkPageCount) return nil for map fallback.
	below := sameWindow - LinkPageSize
	if store.Get(below) != nil || store.TryGet(below) != nil {
		t.Fatal("expected key below base window to return nil")
	}
	above := sameWindow + maxLinkPageCount*LinkPageSize
	if store.Get(above) != nil || store.TryGet(above) != nil {
		t.Fatal("expected key above page window to return nil")
	}
}
