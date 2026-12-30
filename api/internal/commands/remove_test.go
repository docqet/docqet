package commands

import (
	"errors"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies capability:remove-a-project
func TestRemoveTakesAProjectOffTheServer(t *testing.T) {
	p := newUpdatesProject(t)
	p.commit("app", "README.md", "Start")
	p.must("apply")
	srv, key := client.New(p.server, nil), state.ProjectKey{Product: "desk", Project: "desk"}

	out, err := p.docqet("remove", "desk/desk")
	if err == nil || !strings.Contains(err.Error(), "nothing was removed") {
		t.Fatalf("remove without --yes = %v, want it to say nothing was removed: %s", err, out)
	}
	if _, err := srv.GetProject(t.Context(), key); err != nil {
		t.Fatalf("without --yes, the project = %v, want it still there", err)
	}

	p.must("remove", "desk/desk", "--yes")
	if _, err := srv.GetProject(t.Context(), key); !errors.Is(err, client.ErrNotFound) {
		t.Errorf("once removed, the project = %v, want it not found", err)
	}
	if projects, err := srv.ListProductProjects(t.Context(), "desk"); !errors.Is(err, client.ErrNotFound) {
		t.Errorf("once removed, its product = %v, %v, want it not found", projects, err)
	}
}
