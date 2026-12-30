package cache_test

import (
	"testing"

	"github.com/docqet/docqet/api/internal/cache/memory"
	"github.com/docqet/docqet/api/internal/cache/noop"
	"github.com/docqet/docqet/api/internal/state"
)

func TestMemoryForgetsWhatWasReadLongestAgo(t *testing.T) {
	ctx, p := t.Context(), memory.NewProvider(2)
	a, b, c := &state.State{}, &state.State{}, &state.State{}
	p.Put(ctx, "a", a)
	p.Put(ctx, "b", b)
	if got, ok := p.Get(ctx, "a"); !ok || got != a {
		t.Errorf("Get(a) = %p, %v, want what was put", got, ok)
	}
	p.Put(ctx, "c", c)
	if _, ok := p.Get(ctx, "b"); ok {
		t.Error("Get(b) found it, want it forgotten: a was read since")
	}
	for hash, want := range map[string]*state.State{"a": a, "c": c} {
		if got, ok := p.Get(ctx, hash); !ok || got != want {
			t.Errorf("Get(%s) = %p, %v, want it kept", hash, got, ok)
		}
	}
}

func TestNoopKeepsNothing(t *testing.T) {
	p := noop.NewProvider()
	p.Put(t.Context(), "a", &state.State{})
	if _, ok := p.Get(t.Context(), "a"); ok {
		t.Error("Get found it, want nothing kept")
	}
}
