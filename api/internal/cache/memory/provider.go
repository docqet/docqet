// Package memory implements cache.Provider in the process's own memory. Each
// running server has its own, and keeps states already parsed, so what it
// holds costs nothing to read.
package memory

import (
	"container/list"
	"context"
	"sync"

	"github.com/docqet/docqet/api/internal/cache"
	"github.com/docqet/docqet/api/internal/state"
)

// Provider is the in-memory implementation of cache.Provider. Once it's full,
// it forgets the state read longest ago, such as one a later commit replaced.
type Provider struct {
	max int

	mu     sync.Mutex
	recent *list.List // of *entry, the last read first
	byHash map[string]*list.Element
}

type entry struct {
	hash  string
	state *state.State
}

var _ cache.Provider = (*Provider)(nil)

// NewProvider returns an empty Provider that keeps at most maxStates states.
func NewProvider(maxStates int) *Provider {
	return &Provider{max: maxStates, recent: list.New(), byHash: map[string]*list.Element{}}
}

func (p *Provider) Name() cache.ProviderName {
	return cache.ProviderMemory
}

func (p *Provider) Get(_ context.Context, hash string) (*state.State, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	e, ok := p.byHash[hash]
	if !ok {
		return nil, false
	}
	p.recent.MoveToFront(e)
	return e.Value.(*entry).state, true
}

func (p *Provider) Put(_ context.Context, hash string, st *state.State) {
	p.mu.Lock()
	defer p.mu.Unlock()
	// Two reads that both missed put the same state, so either will do.
	if e, ok := p.byHash[hash]; ok {
		p.recent.MoveToFront(e)
		return
	}
	p.byHash[hash] = p.recent.PushFront(&entry{hash: hash, state: st})
	for p.recent.Len() > p.max {
		oldest := p.recent.Back()
		p.recent.Remove(oldest)
		delete(p.byHash, oldest.Value.(*entry).hash)
	}
}
