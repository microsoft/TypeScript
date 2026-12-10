package core

import (
	"context"
	"runtime"
	"sync"
	"sync/atomic"
	"time"

	"golang.org/x/sync/errgroup"
)

type WorkGroup interface {
	// Queue queues a function to run. It may be invoked immediately, or deferred until RunAndWait.
	// It is not safe to call Queue after RunAndWait has returned.
	Queue(fn func())

	// RunAndWait runs all queued functions, blocking until they have all completed.
	RunAndWait()
}

// A concurrency of 1 runs the functions on the goroutine that calls RunAndWait; 0 means no limit.
func NewWorkGroup(concurrency int) WorkGroup {
	switch concurrency {
	case 0:
		return &parallelWorkGroup{semaphore: UnlimitedSemaphore{}}
	case 1:
		return &singleThreadedWorkGroup{}
	}
	return &parallelWorkGroup{semaphore: NewLimitedSemaphore(concurrency)}
}

func WorkGroupConcurrency(singleThreaded bool) int {
	if singleThreaded {
		return 1
	}
	return 0
}

type parallelWorkGroup struct {
	done      atomic.Bool
	wg        sync.WaitGroup
	semaphore Semaphore
}

var _ WorkGroup = (*parallelWorkGroup)(nil)

func (w *parallelWorkGroup) Queue(fn func()) {
	if w.done.Load() {
		panic("Queue called after RunAndWait returned")
	}

	w.wg.Go(func() {
		// Running functions call Queue, so waiting for a slot there would deadlock at the limit.
		defer w.semaphore.Acquire()()
		fn()
	})
}

func (w *parallelWorkGroup) RunAndWait() {
	defer w.done.Store(true)
	w.wg.Wait()
}

type singleThreadedWorkGroup struct {
	done  atomic.Bool
	fnsMu sync.Mutex
	fns   []func()
}

var _ WorkGroup = (*singleThreadedWorkGroup)(nil)

func (w *singleThreadedWorkGroup) Queue(fn func()) {
	if w.done.Load() {
		panic("Queue called after RunAndWait returned")
	}

	w.fnsMu.Lock()
	defer w.fnsMu.Unlock()
	w.fns = append(w.fns, fn)
}

func (w *singleThreadedWorkGroup) RunAndWait() {
	defer w.done.Store(true)
	for {
		fn := w.pop()
		if fn == nil {
			return
		}
		fn()
	}
}

func (w *singleThreadedWorkGroup) pop() func() {
	w.fnsMu.Lock()
	defer w.fnsMu.Unlock()
	if len(w.fns) == 0 {
		return nil
	}
	end := len(w.fns) - 1
	fn := w.fns[end]
	w.fns[end] = nil // Allow GC
	w.fns = w.fns[:end]
	return fn
}

// ThrottleGroup is like errgroup.Group but with global concurrency limiting via a semaphore.
type ThrottleGroup struct {
	semaphore chan struct{}
	group     *errgroup.Group
}

// NewThrottleGroup creates a new ThrottleGroup with the given context and semaphore for concurrency limiting.
func NewThrottleGroup(ctx context.Context, semaphore chan struct{}) *ThrottleGroup {
	g, _ := errgroup.WithContext(ctx)
	return &ThrottleGroup{
		semaphore: semaphore,
		group:     g,
	}
}

// Go runs the given function in a new goroutine, but first acquires a slot from the semaphore.
// The semaphore slot is released when the function completes.
func (tg *ThrottleGroup) Go(fn func() error) {
	tg.group.Go(func() error {
		// Acquire semaphore slot - this will block until a slot is available
		tg.semaphore <- struct{}{}
		defer func() {
			// Release semaphore slot when done
			<-tg.semaphore
		}()
		return fn()
	})
}

// Wait waits for all goroutines to complete and returns the first error encountered, if any.
func (tg *ThrottleGroup) Wait() error {
	return tg.group.Wait()
}

const workerPoolIdleTimeout = 10 * time.Second

// WorkerPool runs submitted functions concurrently while retaining up to
// maxIdle idle worker goroutines so their grown stacks can be reused across
// subsequent tasks. Tasks beyond the idle pool spawn new workers immediately
// so Go never blocks waiting for a worker. Idle workers exit after
// workerPoolIdleTimeout of inactivity.
type WorkerPool struct {
	tasks       chan func()
	wg          sync.WaitGroup
	maxIdle     int32
	idleWorkers atomic.Int32
}

// NewWorkerPool creates a WorkerPool that retains up to maxIdle idle worker
// goroutines. If maxIdle <= 0, runtime.GOMAXPROCS(0) is used.
func NewWorkerPool(maxIdle int) *WorkerPool {
	if maxIdle <= 0 {
		maxIdle = max(runtime.GOMAXPROCS(0), 1)
	}
	return &WorkerPool{
		maxIdle: int32(maxIdle),
		tasks:   make(chan func()),
	}
}

// Go submits fn to an idle worker if one is available, or spawns a new worker
// goroutine to run it. It must not be called concurrently with or after Close.
func (p *WorkerPool) Go(fn func()) {
	select {
	case p.tasks <- fn:
		return
	default:
		p.wg.Go(func() {
			p.runWorker(fn)
		})
	}
}

func (p *WorkerPool) runWorker(fn func()) {
	fn()
	var timer *time.Timer
	for {
		select {
		case task, ok := <-p.tasks:
			if !ok {
				return
			}
			task()
		default:
			if p.idleWorkers.Add(1) > p.maxIdle {
				p.idleWorkers.Add(-1)
				return
			}
			if timer == nil {
				timer = time.NewTimer(workerPoolIdleTimeout)
			} else {
				timer.Reset(workerPoolIdleTimeout)
			}
			select {
			case task, ok := <-p.tasks:
				timer.Stop()
				p.idleWorkers.Add(-1)
				if !ok {
					return
				}
				task()
			case <-timer.C:
				p.idleWorkers.Add(-1)
				return
			}
		}
	}
}

// Close stops all idle workers and waits for all active workers to finish.
// It must be called at most once, after all calls to Go have returned.
func (p *WorkerPool) Close() {
	close(p.tasks)
	p.wg.Wait()
}
