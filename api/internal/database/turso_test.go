//go:build integration

package database_test

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/state"
)

// TestTursoMigratesAndStores opens a libSQL server as the turso provider,
// runs the migrations in Turso's dialect, then stores and reads back a state
// and its commit, in one transaction, through the SQLite repositories the
// server uses for Turso. The server is compose.yml's libsql service, at
// TEST_TURSO_URL.
func TestTursoMigratesAndStores(t *testing.T) {
	url := os.Getenv("TEST_TURSO_URL")
	if url == "" {
		t.Fatal("TEST_TURSO_URL is unset: run `docker compose up -d --wait libsql` and set it to http://127.0.0.1:8091")
	}
	ctx := context.Background()
	// The local server checks no token, but the provider needs one.
	db, err := database.Open(ctx, database.Config{Provider: database.Turso, URL: url, AuthToken: "unchecked"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })

	if _, _, err := database.Migrate(ctx, db, database.Turso); err != nil {
		t.Fatalf("Migrate: %v", err)
	}
	if err := database.CheckMigrated(ctx, db, database.Turso); err != nil {
		t.Fatalf("CheckMigrated after Migrate: %v", err)
	}

	// A project and state of this run's own, so the suite can run again on
	// the same server.
	run := time.Now().UTC().Format("20060102T150405.000000000")
	states := sqlite.NewStateRepository(db)
	commit := repositories.AppliedCommit{
		Key:         state.ProjectKey{Product: "product-" + run, Project: "ui"},
		SHA:         "abc123",
		Parents:     []string{"def456"},
		CommittedAt: time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC),
		AppliedAt:   time.Date(2026, 12, 1, 9, 1, 0, 0, time.UTC),
		StateHash:   "hash-" + run,
		IndexedAt:   "abc123",
	}
	err = sqlite.NewUnitOfWork(db).Do(ctx, func(ctx context.Context) error {
		if err := states.PutState(ctx, commit.StateHash, []byte(`{"docs":[]}`)); err != nil {
			return err
		}
		_, err := states.UpsertCommit(ctx, commit)
		return err
	})
	if err != nil {
		t.Fatalf("storing a state and its commit: %v", err)
	}

	bodies, err := states.ListStates(ctx, []string{commit.StateHash, "none"})
	if err != nil {
		t.Fatalf("ListStates: %v", err)
	}
	if len(bodies) != 1 || string(bodies[commit.StateHash]) != `{"docs":[]}` {
		t.Errorf("ListStates = %s, want the body stored", bodies)
	}
	got, err := states.GetLatestCommit(ctx, commit.Key)
	if err != nil {
		t.Fatalf("GetLatestCommit: %v", err)
	}
	if got.SHA != commit.SHA || got.StateHash != commit.StateHash || !got.CommittedAt.Equal(commit.CommittedAt) {
		t.Errorf("GetLatestCommit = %+v, want %+v", got, commit)
	}

	// libSQL's server enforces foreign keys without SQLite's pragma.
	orphan := commit
	orphan.SHA, orphan.StateHash = "orphan", "missing-"+run
	if _, err := states.UpsertCommit(ctx, orphan); err == nil {
		t.Error("UpsertCommit with a state that isn't stored succeeded, want a foreign key error")
	}
}
