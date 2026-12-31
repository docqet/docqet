package services

import (
	"context"
	"encoding/json"
	"reflect"
	"sync"
	"testing"

	"github.com/docqet/docqet/api/internal/cache/memory"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
)

// A state is read back as it was stored, and so is one stored before states
// were gzipped, with the rubric they carried then.
func TestStoredStatesAreRead(t *testing.T) {
	st := &state.State{Docqet: state.Version, Project: state.Ident{ID: "hotel", Name: "Hotel"}, Capabilities: []state.Capability{{ID: "check-in", File: "check-in.md"}}}
	_, packed, err := packState(st)
	if err != nil {
		t.Fatal(err)
	}
	plain, err := json.Marshal(struct {
		*state.State
		Rubric map[string]any `json:"rubric"`
	}{st, map[string]any{"kinds": []any{}}})
	if err != nil {
		t.Fatal(err)
	}
	for name, body := range map[string][]byte{"gzipped": packed, "plain": plain} {
		if got, err := unpackState(body); err != nil || !reflect.DeepEqual(got, st) {
			t.Errorf("%s = %+v, %v, want %+v", name, got, err, st)
		}
	}
}

// storedTwice is a repository of two projects, which counts how often it's
// asked for states.
type storedTwice struct {
	repositories.StateRepository
	commits []repositories.AppliedCommit
	bodies  map[string][]byte
	asked   int
}

func (r *storedTwice) ListLatestCommits(context.Context) ([]repositories.AppliedCommit, error) {
	return r.commits, nil
}

func (r *storedTwice) ListStates(_ context.Context, hashes []string) (map[string][]byte, error) {
	r.asked++ // Unguarded, so the race detector sees two reads loading at once.
	got := map[string][]byte{}
	for _, h := range hashes {
		got[h] = r.bodies[h]
	}
	return got, nil
}

// The first reads after a restart, all at once, load every state in one query.
func TestStatesAreLoadedOnce(t *testing.T) {
	repo := &storedTwice{bodies: map[string][]byte{}}
	for _, id := range []string{"billing", "bookings"} {
		hash, body, err := packState(&state.State{Project: state.Ident{ID: id}})
		if err != nil {
			t.Fatal(err)
		}
		repo.bodies[hash] = body
		repo.commits = append(repo.commits, repositories.AppliedCommit{Key: state.ProjectKey{Product: "hotel", Project: id}, SHA: id, StateHash: hash})
	}
	s := NewStateService(repo, nil, memory.NewProvider(2))
	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() {
			latest, err := s.ListLatest(t.Context())
			if err != nil || len(latest) != 2 || latest[0].State.Project.ID != "billing" || latest[1].State.Commit != "bookings" {
				t.Errorf("ListLatest = %+v, %v, want billing's and bookings' states", latest, err)
			}
		})
	}
	wg.Wait()
	if repo.asked != 1 {
		t.Errorf("asked for states %d times, want once", repo.asked)
	}

	before, err := s.Revision(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if again, _ := s.Revision(t.Context()); again != before {
		t.Error("Revision changed with nothing applied")
	}
	repo.commits = repo.commits[:1]
	if after, _ := s.Revision(t.Context()); after == before {
		t.Error("Revision is the same with a project removed")
	}
}
