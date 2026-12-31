//go:build integration

package postgres_test

import (
	"errors"
	"reflect"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/postgres"
	"github.com/docqet/docqet/api/internal/state"
)

// Two commits can be made at the same moment, as a rebase makes them. Sending the
// first of them again doesn't make it the latest.
// docqet:verifies rule:applying-twice-changes-nothing
func TestSendingACommitAgainLeavesTheLatest(t *testing.T) {
	ctx, db := t.Context(), open(t)
	states := postgres.NewStateRepository(db)
	must(t, states.PutState(ctx, "h", []byte("{}")))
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

func TestStates(t *testing.T) {
	ctx, db := t.Context(), open(t)
	states := postgres.NewStateRepository(db)

	must(t, states.PutState(ctx, "h1", []byte(`{"a":1}`)))
	must(t, states.PutState(ctx, "h1", []byte(`{"a":2}`)))
	must(t, states.PutState(ctx, "h2", []byte(`{}`)))
	if body, err := states.GetState(ctx, "h1"); err != nil || string(body) != `{"a":1}` {
		t.Errorf("GetState = %s, %v, want the first body stored", body, err)
	}
	if _, err := states.GetState(ctx, "none"); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("GetState of none = %v, want ErrNotFound", err)
	}

	first := repositories.AppliedCommit{Key: project, SHA: "a", Parents: []string{}, CommittedAt: at, AppliedAt: at, StateHash: "h1", IndexedAt: "a"}
	second := repositories.AppliedCommit{Key: project, SHA: "b", Parents: []string{"a"}, CommittedAt: at.Add(time.Hour), AppliedAt: at, StateHash: "h2", IndexedAt: "b"}
	// "Hotel" is before "hotel" in the "C" collation, and after it in most others.
	other := first
	other.Key = state.ProjectKey{Product: "Hotel", Project: "ui"}
	for _, c := range []repositories.AppliedCommit{second, first, other} {
		if created, err := states.UpsertCommit(ctx, c); err != nil || !created {
			t.Fatalf("UpsertCommit(%s) = %v, %v, want it created", c.SHA, created, err)
		}
	}
	// Sent again, a commit has its new state, but was applied when it first was.
	again := first
	again.AppliedAt, again.StateHash = at.Add(time.Minute), "h2"
	if created, err := states.UpsertCommit(ctx, again); err != nil || created {
		t.Errorf("UpsertCommit again = %v, %v, want it replaced", created, err)
	}
	first.StateHash = "h2"
	if got, err := states.GetCommit(ctx, project, "a"); err != nil || !reflect.DeepEqual(got, first) {
		t.Errorf("GetCommit = %+v, %v, want %+v", got, err, first)
	}
	if got, err := states.GetLatestCommit(ctx, project); err != nil || !reflect.DeepEqual(got, second) {
		t.Errorf("GetLatestCommit = %+v, %v, want %+v", got, err, second)
	}
	if _, err := states.GetCommit(ctx, project, "none"); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("GetCommit of none = %v, want ErrNotFound", err)
	}
	if got, err := states.ListLatestCommits(ctx); err != nil || !reflect.DeepEqual(got, []repositories.AppliedCommit{other, second}) {
		t.Errorf("ListLatestCommits = %+v, %v, want %+v and %+v", got, err, other, second)
	}
	orphan := first
	orphan.SHA, orphan.StateHash = "c", "missing"
	if _, err := states.UpsertCommit(ctx, orphan); err == nil {
		t.Error("UpsertCommit with a state that isn't stored succeeded, want a foreign key error")
	}

	must(t, states.DeleteCommits(ctx, project))
	must(t, states.DeleteUnusedStates(ctx))
	if err := states.DeleteCommits(ctx, project); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("DeleteCommits again = %v, want ErrNotFound", err)
	}
	if _, err := states.GetState(ctx, "h2"); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("an unused state = %v, want it deleted", err)
	}
	if _, err := states.GetState(ctx, "h1"); err != nil {
		t.Errorf("a state another project uses: %v, want it kept", err)
	}
}
