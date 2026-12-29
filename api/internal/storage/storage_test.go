package storage_test

import (
	"bytes"
	"errors"
	"io"
	"testing"

	"github.com/docqet/docqet/api/internal/storage"
	"github.com/docqet/docqet/api/internal/storage/local"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

func TestMemory(t *testing.T) { keepsBytes(t, memory.NewProvider()) }

func TestLocal(t *testing.T) {
	p, err := local.NewProvider(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	keepsBytes(t, p)
	if err := p.Put(t.Context(), "../outside", bytes.NewReader([]byte("x")), 1, "text/plain"); err == nil {
		t.Error("Put outside its directory = nil, want an error")
	}
}

// keepsBytes checks what every provider promises.
func keepsBytes(t *testing.T, p storage.Provider) {
	t.Helper()
	ctx := t.Context()
	const key = "objects/a"
	for _, content := range []string{"first", "and what replaces it"} {
		if err := p.Put(ctx, key, bytes.NewReader([]byte(content)), int64(len(content)), "image/png"); err != nil {
			t.Fatalf("Put: %v", err)
		}
		body, err := p.Get(ctx, key)
		if err != nil {
			t.Fatalf("Get: %v", err)
		}
		got, err := io.ReadAll(body)
		_ = body.Close()
		if err != nil || string(got) != content {
			t.Errorf("Get = %q, %v, want %q", got, err, content)
		}
	}
	for range 2 {
		if err := p.Delete(ctx, key); err != nil {
			t.Errorf("Delete, there or not: %v", err)
		}
	}
	if _, err := p.Get(ctx, key); !errors.Is(err, storage.ErrNotFound) {
		t.Errorf("Get of nothing = %v, want ErrNotFound", err)
	}
}
