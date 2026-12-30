// Package cache defines the boundary between the server and what keeps the
// states it has read, so a read doesn't fetch and parse them from the database
// again. Concrete implementations live in sub-packages, one per backend, and
// only they know how a state is kept.
//
// A state is kept by its hash, and what's under a hash never changes, so
// nothing here goes out of date and nothing has to be cleared when a project is
// applied. Which state is a project's latest is never cached: that's the
// database's to say, on every read.
package cache

import (
	"context"

	"github.com/docqet/docqet/api/internal/state"
)

// ProviderName identifies a cache a Provider implementation exists for, as
// CACHE_PROVIDER names it.
type ProviderName string

// ProviderMemory identifies the in-process cache, private to each running
// server and lost on restart.
const ProviderMemory ProviderName = "memory"

// ProviderNoop identifies the cache that keeps nothing, so every read goes to
// the database.
const ProviderNoop ProviderName = "noop"

// Provider keeps states by the hash they're stored under. It may forget any of
// them at any time. A provider that fails answers as if it held nothing,
// rather than failing the read, since the database has every state.
type Provider interface {
	// Name identifies the provider.
	Name() ProviderName

	// Get returns the state kept under hash, and whether there is one. Reads
	// going on at once share it, so the caller never changes it, or anything
	// in it.
	Get(ctx context.Context, hash string) (*state.State, bool)

	// Put keeps st under hash. The caller never changes it after.
	Put(ctx context.Context, hash string, st *state.State)
}
