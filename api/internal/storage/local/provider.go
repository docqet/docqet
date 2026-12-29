// Package local implements storage.Provider as files in a directory on the
// local disk, so objects survive a restart. Only servers sharing the directory
// see each other's objects, so it suits a single server with a disk that's
// kept, not several of them.
package local

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"

	"github.com/docqet/docqet/api/internal/storage"
)

// Provider is the local-disk implementation of storage.Provider. Each key is
// a path under its root directory.
type Provider struct {
	root *os.Root
}

var _ storage.Provider = (*Provider)(nil)

// NewProvider returns a Provider keeping objects under dir, which it creates
// if it is missing.
func NewProvider(dir string) (*Provider, error) {
	if dir == "" {
		return nil, errors.New("local: a directory is required")
	}
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, fmt.Errorf("local: create %s: %w", dir, err)
	}
	// An os.Root refuses any path that would leave it, through ".." or a
	// symlink, so a key can't reach outside dir.
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, fmt.Errorf("local: open %s: %w", dir, err)
	}
	return &Provider{root: root}, nil
}

func (p *Provider) Name() storage.ProviderName {
	return storage.ProviderLocal
}

// Put writes to a temporary file beside the object's and renames it into
// place, so a reader sees the old object or the whole new one, never part of
// it.
func (p *Provider) Put(_ context.Context, key string, body io.ReadSeeker, size int64, _ string) (err error) {
	path := filepath.FromSlash(key)
	if err := p.root.MkdirAll(filepath.Dir(path), 0o750); err != nil {
		return fmt.Errorf("local: create directory for %s: %w", key, err)
	}

	temp := path + ".partial"
	f, err := p.root.OpenFile(temp, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0o640)
	if err != nil {
		return fmt.Errorf("local: create %s: %w", key, err)
	}
	defer func() {
		if err != nil {
			_ = p.root.Remove(temp)
		}
	}()

	written, err := io.Copy(f, io.LimitReader(body, size))
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return fmt.Errorf("local: write %s: %w", key, err)
	}
	if written != size {
		return fmt.Errorf("local: wrote %d bytes of %d to %s", written, size, key)
	}
	if err := p.root.Rename(temp, path); err != nil {
		return fmt.Errorf("local: store %s: %w", key, err)
	}
	return nil
}

func (p *Provider) Get(_ context.Context, key string) (io.ReadCloser, error) {
	f, err := p.root.Open(filepath.FromSlash(key))
	if errors.Is(err, fs.ErrNotExist) {
		return nil, storage.ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("local: open %s: %w", key, err)
	}
	return f, nil
}

func (p *Provider) Delete(_ context.Context, key string) error {
	err := p.root.Remove(filepath.FromSlash(key))
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("local: delete %s: %w", key, err)
	}
	return nil
}
