// Package memory implements storage.Provider in the process's own memory.
// Each running server has its own, so servers don't see each other's objects,
// and everything is lost on restart. It suits tests and a throwaway run.
package memory

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"sync"

	"github.com/docqet/docqet/api/internal/storage"
)

// Provider is the in-memory implementation of storage.Provider.
type Provider struct {
	mu      sync.Mutex
	objects map[string][]byte
}

var _ storage.Provider = (*Provider)(nil)

// NewProvider returns an empty Provider.
func NewProvider() *Provider {
	return &Provider{objects: make(map[string][]byte)}
}

func (p *Provider) Name() storage.ProviderName {
	return storage.ProviderMemory
}

func (p *Provider) Put(_ context.Context, key string, body io.ReadSeeker, size int64, _ string) error {
	data, err := io.ReadAll(io.LimitReader(body, size))
	if err != nil {
		return fmt.Errorf("memory: read object: %w", err)
	}
	if int64(len(data)) != size {
		return fmt.Errorf("memory: read %d bytes of %d", len(data), size)
	}

	p.mu.Lock()
	defer p.mu.Unlock()
	p.objects[key] = data
	return nil
}

func (p *Provider) Get(_ context.Context, key string) (io.ReadCloser, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	data, ok := p.objects[key]
	if !ok {
		return nil, storage.ErrNotFound
	}
	// Put never changes a stored slice, only replaces it, so readers can
	// share it.
	return io.NopCloser(bytes.NewReader(data)), nil
}

func (p *Provider) Delete(_ context.Context, key string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	delete(p.objects, key)
	return nil
}
