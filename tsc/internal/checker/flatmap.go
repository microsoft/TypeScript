package checker

const (
	flatMapHashMul32            = 0x9e3779b9
	flatMapHashMul64            = 0x9e3779b97f4a7c15
	flatTypeMapInitSlots        = 8
	flatCachedTypeMapInitSlots  = 64
	clearableU32SetInitSlots    = 64
	clearableU32SetMaxPoolSlots = 8192
)

func hashFlatKey64(k uint64) uint64 {
	h := k * flatMapHashMul64
	return h ^ (h >> 32)
}

func hashFlatKey32(k uint32) uint32 {
	h := k * flatMapHashMul32
	return h ^ (h >> 16)
}

// flatTypeMap is a open-addressing hash table mapping CacheHashKey -> *Type.
// CacheHashKey is already a 128-bit xxh3 hash, so slot = key.Lo & mask needs zero hashing.
type flatTypeEntry struct {
	lo  uint64
	hi  uint64
	val *Type
}

type flatTypeMap struct {
	slots []flatTypeEntry
	count int
}

func (m *flatTypeMap) get(key CacheHashKey) *Type {
	slots := m.slots
	if len(slots) == 0 {
		return nil
	}
	mask := uint64(len(slots) - 1)
	for slot := key.Lo & mask; ; slot = (slot + 1) & mask {
		e := &slots[slot]
		if e.val == nil {
			return nil
		}
		if e.lo == key.Lo && e.hi == key.Hi {
			return e.val
		}
	}
}

func (m *flatTypeMap) lookup(key CacheHashKey) (*Type, bool) {
	slots := m.slots
	if len(slots) == 0 {
		return nil, false
	}
	mask := uint64(len(slots) - 1)
	for slot := key.Lo & mask; ; slot = (slot + 1) & mask {
		e := &slots[slot]
		if e.val == nil {
			return nil, false
		}
		if e.lo == key.Lo && e.hi == key.Hi {
			return e.val, true
		}
	}
}

func (m *flatTypeMap) set(key CacheHashKey, val *Type) {
	if val == nil {
		return
	}
	if len(m.slots) == 0 {
		m.slots = make([]flatTypeEntry, flatTypeMapInitSlots)
	} else if (m.count+1)*4 >= len(m.slots)*3 {
		m.grow()
	}
	slots := m.slots
	mask := uint64(len(slots) - 1)
	for slot := key.Lo & mask; ; slot = (slot + 1) & mask {
		e := &slots[slot]
		if e.val == nil {
			*e = flatTypeEntry{lo: key.Lo, hi: key.Hi, val: val}
			m.count++
			return
		}
		if e.lo == key.Lo && e.hi == key.Hi {
			e.val = val
			return
		}
	}
}

func (m *flatTypeMap) grow() {
	old := m.slots
	newSize := uint64(len(old) * 2)
	newMask := newSize - 1
	newSlots := make([]flatTypeEntry, newSize)
	for i := range old {
		e := old[i]
		if e.val == nil {
			continue
		}
		for slot := e.lo & newMask; ; slot = (slot + 1) & newMask {
			if newSlots[slot].val == nil {
				newSlots[slot] = e
				break
			}
		}
	}
	m.slots = newSlots
}

func (m *flatTypeMap) isInit() bool {
	return len(m.slots) != 0
}

// flatCachedTypeMap is a open-addressing map from CachedTypeKey -> *Type.
// Key is packed into uint64: (uint64(kind)<<32 | uint64(typeId)) + 1 (always non-zero).
type flatCachedTypeEntry struct {
	key uint64
	val *Type
}

type flatCachedTypeMap struct {
	slots []flatCachedTypeEntry
	count int
}

func packCachedTypeKey(k CachedTypeKey) uint64 {
	return ((uint64(k.kind) << 32) | uint64(k.typeId)) + 1
}

func (m *flatCachedTypeMap) get(k CachedTypeKey) *Type {
	slots := m.slots
	if len(slots) == 0 {
		return nil
	}
	pk := packCachedTypeKey(k)
	mask := uint64(len(slots) - 1)
	h := hashFlatKey64(pk)
	for slot := h & mask; ; slot = (slot + 1) & mask {
		e := &slots[slot]
		if e.key == 0 {
			return nil
		}
		if e.key == pk {
			return e.val
		}
	}
}

func (m *flatCachedTypeMap) lookup(k CachedTypeKey) (*Type, bool) {
	slots := m.slots
	if len(slots) == 0 {
		return nil, false
	}
	pk := packCachedTypeKey(k)
	mask := uint64(len(slots) - 1)
	h := hashFlatKey64(pk)
	for slot := h & mask; ; slot = (slot + 1) & mask {
		e := &slots[slot]
		if e.key == 0 {
			return nil, false
		}
		if e.key == pk {
			return e.val, true
		}
	}
}

func (m *flatCachedTypeMap) set(k CachedTypeKey, val *Type) {
	if len(m.slots) == 0 {
		m.slots = make([]flatCachedTypeEntry, flatCachedTypeMapInitSlots)
	} else if (m.count+1)*4 >= len(m.slots)*3 {
		m.grow()
	}
	pk := packCachedTypeKey(k)
	slots := m.slots
	mask := uint64(len(slots) - 1)
	h := hashFlatKey64(pk)
	for slot := h & mask; ; slot = (slot + 1) & mask {
		e := &slots[slot]
		if e.key == 0 {
			*e = flatCachedTypeEntry{key: pk, val: val}
			m.count++
			return
		}
		if e.key == pk {
			e.val = val
			return
		}
	}
}

func (m *flatCachedTypeMap) grow() {
	old := m.slots
	newSize := uint64(len(old) * 2)
	newMask := newSize - 1
	newSlots := make([]flatCachedTypeEntry, newSize)
	for i := range old {
		e := old[i]
		if e.key == 0 {
			continue
		}
		h := hashFlatKey64(e.key)
		for slot := h & newMask; ; slot = (slot + 1) & newMask {
			if newSlots[slot].key == 0 {
				newSlots[slot] = e
				break
			}
		}
	}
	m.slots = newSlots
}

// clearableU32Set is a open-addressing uint32 set with O(1) generation clear.
type clearableU32Slot struct {
	key uint32
	gen uint32
}

type clearableU32Set struct {
	slots []clearableU32Slot
	count int
	gen   uint32
	next  *clearableU32Set
}

func (s *clearableU32Set) add(key uint32) bool {
	if len(s.slots) == 0 {
		s.slots = make([]clearableU32Slot, clearableU32SetInitSlots)
		s.gen = 1
	} else if (s.count+1)*4 >= len(s.slots)*3 {
		s.grow()
	}
	mask := uint32(len(s.slots) - 1)
	gen := s.gen
	for slot := hashFlatKey32(key) & mask; ; slot = (slot + 1) & mask {
		e := &s.slots[slot]
		if e.gen != gen {
			*e = clearableU32Slot{key: key, gen: gen}
			s.count++
			return true
		}
		if e.key == key {
			return false
		}
	}
}

func (s *clearableU32Set) has(key uint32) bool {
	if s.count == 0 {
		return false
	}
	mask := uint32(len(s.slots) - 1)
	gen := s.gen
	for slot := hashFlatKey32(key) & mask; ; slot = (slot + 1) & mask {
		e := &s.slots[slot]
		if e.gen != gen {
			return false
		}
		if e.key == key {
			return true
		}
	}
}

func (s *clearableU32Set) grow() {
	old := s.slots
	oldGen := s.gen
	newSize := uint32(max(len(old)*2, clearableU32SetInitSlots))
	newMask := newSize - 1
	newSlots := make([]clearableU32Slot, newSize)
	for i := range old {
		if old[i].gen != oldGen {
			continue
		}
		k := old[i].key
		for slot := hashFlatKey32(k) & newMask; ; slot = (slot + 1) & newMask {
			if newSlots[slot].gen == 0 {
				newSlots[slot] = clearableU32Slot{key: k, gen: 1}
				break
			}
		}
	}
	s.slots = newSlots
	s.gen = 1
}

func (s *clearableU32Set) clear() {
	if s.count == 0 {
		return
	}
	s.count = 0
	s.gen++
	if s.gen == 0 {
		clear(s.slots)
		s.gen = 1
	}
}

func (c *Checker) getTempU32Set() *clearableU32Set {
	s := c.freeU32Sets
	if s == nil {
		return &clearableU32Set{}
	}
	c.freeU32Sets = s.next
	s.next = nil
	return s
}

func (c *Checker) putTempU32Set(s *clearableU32Set) {
	capSlots := len(s.slots)
	s.clear()
	if capSlots > clearableU32SetMaxPoolSlots {
		return
	}
	s.next = c.freeU32Sets
	c.freeU32Sets = s
}
