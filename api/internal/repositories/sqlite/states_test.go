//go:build integration

package sqlite_test

import (
	"context"
	"path/filepath"
	"slices"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/state"
)

// Two products can each have a project with the same ID, even at the same
// commit of one repository, and neither's states are the other's.
func TestProjectsAreKeptByProduct(t *testing.T) {
	ctx := context.Background()
	db, err := database.Open(ctx, database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(ctx, db, database.SQLite); err != nil {
		t.Fatal(err)
	}

	states := sqlite.NewStateRepository(db)
	hotel := state.ProjectKey{Product: "hotel", Project: "ui"}
	museum := state.ProjectKey{Product: "museum", Project: "ui"}
	at := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
	for i, key := range []state.ProjectKey{museum, hotel} {
		hash := "hash-" + key.Product
		if err := states.PutState(ctx, hash, []byte("{}")); err != nil {
			t.Fatal(err)
		}
		created, err := states.UpsertCommit(ctx, repositories.AppliedCommit{
			Key: key, SHA: "abc123", CommittedAt: at.Add(time.Duration(i) * time.Hour), AppliedAt: at, StateHash: hash,
		})
		if err != nil || !created {
			t.Fatalf("UpsertCommit for %s = %v, %v, want it created", key, created, err)
		}
	}

	for _, key := range []state.ProjectKey{hotel, museum} {
		latest, err := states.GetLatestCommit(ctx, key)
		if err != nil || latest.Key != key || latest.StateHash != "hash-"+key.Product {
			t.Errorf("GetLatestCommit(%s) = %+v, %v, want its own", key, latest, err)
		}
		commit, err := states.GetCommit(ctx, key, "abc123")
		if err != nil || commit.Key != key || commit.StateHash != "hash-"+key.Product {
			t.Errorf("GetCommit(%s) = %+v, %v, want its own", key, commit, err)
		}
	}
	projects, err := states.ListProjects(ctx)
	if err != nil || !slices.Equal(projects, []state.ProjectKey{hotel, museum}) {
		t.Errorf("ListProjects = %v, %v, want both", projects, err)
	}
}
