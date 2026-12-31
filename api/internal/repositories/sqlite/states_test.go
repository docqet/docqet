//go:build integration

package sqlite_test

import (
	"context"
	"path/filepath"
	"reflect"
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
		// An earlier commit, which neither project's latest should be.
		if err := states.PutState(ctx, "older", []byte("{}")); err != nil {
			t.Fatal(err)
		}
		if _, err := states.UpsertCommit(ctx, repositories.AppliedCommit{Key: key, SHA: "older", CommittedAt: at.Add(-time.Hour), AppliedAt: at.Add(time.Hour), StateHash: "older"}); err != nil {
			t.Fatal(err)
		}
		hash := "hash-" + key.Product
		if err := states.PutState(ctx, hash, []byte("{}")); err != nil {
			t.Fatal(err)
		}
		created, err := states.UpsertCommit(ctx, repositories.AppliedCommit{
			Key: key, SHA: "abc123", CommittedAt: at.Add(time.Duration(i) * time.Hour), AppliedAt: at, StateHash: hash, IndexedBy: "v1.0.0",
		})
		if err != nil || !created {
			t.Fatalf("UpsertCommit for %s = %v, %v, want it created", key, created, err)
		}
	}

	var latests []repositories.AppliedCommit
	for _, key := range []state.ProjectKey{hotel, museum} {
		latest, err := states.GetLatestCommit(ctx, key)
		if err != nil || latest.Key != key || latest.StateHash != "hash-"+key.Product {
			t.Errorf("GetLatestCommit(%s) = %+v, %v, want its own", key, latest, err)
		}
		latests = append(latests, latest)
		commit, err := states.GetCommit(ctx, key, "abc123")
		if err != nil || commit.Key != key || commit.StateHash != "hash-"+key.Product || commit.IndexedBy != "v1.0.0" {
			t.Errorf("GetCommit(%s) = %+v, %v, want its own", key, commit, err)
		}
	}
	if got, err := states.ListLatestCommits(ctx); err != nil || !reflect.DeepEqual(got, latests) {
		t.Errorf("ListLatestCommits = %+v, %v, want %+v", got, err, latests)
	}
}

// Two commits can be made at the same moment, as a rebase makes them. Sending the
// first of them again doesn't make it the latest.
// docqet:verifies rule:applying-twice-changes-nothing
func TestSendingACommitAgainLeavesTheLatest(t *testing.T) {
	ctx := t.Context()
	db, err := database.Open(ctx, database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(ctx, db, database.SQLite); err != nil {
		t.Fatal(err)
	}
	states := sqlite.NewStateRepository(db)
	if err := states.PutState(ctx, "h", []byte("{}")); err != nil {
		t.Fatal(err)
	}
	project := state.ProjectKey{Product: "hotel", Project: "ui"}
	at := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
	for i, sha := range []string{"a", "b", "a"} {
		if _, err := states.UpsertCommit(ctx, repositories.AppliedCommit{Key: project, SHA: sha, CommittedAt: at, AppliedAt: at.Add(time.Duration(i) * time.Minute), StateHash: "h"}); err != nil {
			t.Fatal(err)
		}
	}
	if latest, err := states.GetLatestCommit(ctx, project); err != nil || latest.SHA != "b" {
		t.Errorf("GetLatestCommit = %s, %v, want b", latest.SHA, err)
	}
	if latests, err := states.ListLatestCommits(ctx); err != nil || len(latests) != 1 || latests[0].SHA != "b" {
		t.Errorf("ListLatestCommits = %+v, %v, want b", latests, err)
	}

	// Unless it's sent as committed later than the rest.
	if _, err := states.UpsertCommit(ctx, repositories.AppliedCommit{Key: project, SHA: "a", CommittedAt: at.Add(time.Hour), AppliedAt: at, StateHash: "h"}); err != nil {
		t.Fatal(err)
	}
	if latests, err := states.ListLatestCommits(ctx); err != nil || len(latests) != 1 || latests[0].SHA != "a" {
		t.Errorf("ListLatestCommits = %+v, %v, want a", latests, err)
	}

	// A commit sent after its child, committed at the same moment, isn't the latest.
	later := at.Add(2 * time.Hour)
	for i, c := range []repositories.AppliedCommit{{SHA: "d", Parents: []string{"c"}}, {SHA: "c", Parents: []string{"b"}}} {
		c.Key, c.CommittedAt, c.AppliedAt, c.StateHash = project, later, later.Add(time.Duration(i)*time.Minute), "h"
		if _, err := states.UpsertCommit(ctx, c); err != nil {
			t.Fatal(err)
		}
	}
	if latest, err := states.GetLatestCommit(ctx, project); err != nil || latest.SHA != "d" {
		t.Errorf("GetLatestCommit = %s, %v, want d, not its parent", latest.SHA, err)
	}
}

func TestListStates(t *testing.T) {
	ctx := t.Context()
	db, err := database.Open(ctx, database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = db.Close() }()
	if _, _, err := database.Migrate(ctx, db, database.SQLite); err != nil {
		t.Fatal(err)
	}
	states := sqlite.NewStateRepository(db)
	for _, body := range []string{`{"a":1}`, `{"a":2}`} {
		if err := states.PutState(ctx, "h1", []byte(body)); err != nil {
			t.Fatal(err)
		}
	}
	want := map[string][]byte{"h1": []byte(`{"a":1}`)}
	if got, err := states.ListStates(ctx, []string{"h1", "none"}); err != nil || !reflect.DeepEqual(got, want) {
		t.Errorf("ListStates = %s, %v, want %s", got, err, want)
	}
}
