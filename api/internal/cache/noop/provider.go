// Package noop implements cache.Provider by keeping nothing. It suits a server
// with little memory, and telling whether the cache is behind a problem.
package noop

import (
	"context"

	"github.com/docqet/docqet/api/internal/cache"
	"github.com/docqet/docqet/api/internal/state"
)

// Provider is the implementation of cache.Provider that keeps nothing.
type Provider struct{}

var _ cache.Provider = Provider{}

// NewProvider returns a Provider.
func NewProvider() Provider {
	return Provider{}
}

func (Provider) Name() cache.ProviderName {
	return cache.ProviderNoop
}

func (Provider) Get(context.Context, string) (*state.State, bool) {
	return nil, false
}

func (Provider) Put(context.Context, string, *state.State) {}
