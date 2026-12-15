//go:build integration

package database

import (
	"context"
	"path/filepath"
	"testing"
)

// Commits stored when a project's ID alone named it are kept under the
// product it was last part of, or under its own ID when it was in none.
func TestMigrateKeysCommitsByProduct(t *testing.T) {
	ctx := context.Background()
	db, err := Open(ctx, Config{Provider: SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	p, err := provider(db, SQLite)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := p.UpTo(ctx, 2); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(ctx, `
		INSERT INTO states (hash, body) VALUES ('h', x'7b7d');
		INSERT INTO commits (project, sha, product, parents, committed_at, applied_at, state_hash, indexed_at) VALUES
			('ui', 'a', '', '[]', '2026-12-01', '2026-12-03', 'h', ''),
			('ui', 'b', 'hotel', '[]', '2026-12-02', '2026-12-02', 'h', ''),
			('docqet', 'c', '', '[]', '2026-12-01', '2026-12-01', 'h', '');`); err != nil {
		t.Fatal(err)
	}

	if _, err := p.Up(ctx); err != nil {
		t.Fatal(err)
	}
	for sha, want := range map[string]string{"a": "hotel/ui", "b": "hotel/ui", "c": "docqet/docqet"} {
		var got string
		if err := db.QueryRowContext(ctx, `SELECT product || '/' || project FROM commits WHERE sha = ?`, sha).Scan(&got); err != nil || got != want {
			t.Errorf("commit %s is %q, %v, want %q", sha, got, err, want)
		}
	}

	if _, err := p.DownTo(ctx, 2); err != nil {
		t.Errorf("undoing it: %v", err)
	}
}
