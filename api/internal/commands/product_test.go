package commands

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies capability:see-each-projects-part
func TestFetchProduct(t *testing.T) {
	rubric, err := index.Rubric()
	if err != nil {
		t.Fatal(err)
	}
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	bookings := &state.State{Docqet: state.Version, Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel, Commit: "a71c0de", Rubric: rubric}
	billing := &state.State{Docqet: state.Version, Project: state.Ident{ID: "hotel-billing", Name: "Hotel Billing"}, Product: hotel}

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/v1/products/hotel/projects":
			_ = json.NewEncoder(w).Encode([]client.ProductProject{{ID: "hotel-billing"}, {ID: "hotel-bookings", Commit: "a71c0de"}})
		case "/api/v1/products/hotel/projects/hotel-bookings/state":
			_ = json.NewEncoder(w).Encode(bookings)
		default:
			http.NotFound(w, r)
		}
	}))
	dir := filepath.Join(t.TempDir(), "product")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	// A copy kept for a project that's left the product goes.
	if err := os.WriteFile(filepath.Join(dir, "hotel-old.json"), []byte("{}"), 0o644); err != nil {
		t.Fatal(err)
	}

	others, err := fetchProduct(context.Background(), client.New(srv.URL, nil), billing, dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(others) != 1 || others[0].Project.ID != "hotel-bookings" {
		t.Fatalf("fetched %d states, want hotel-bookings' alone, never this project's", len(others))
	}
	entries, _ := os.ReadDir(dir)
	if len(entries) != 1 || entries[0].Name() != "hotel-bookings.json" {
		t.Errorf("kept %v, want hotel-bookings.json alone", entries)
	}

	// With the server gone, the kept copy is read instead.
	srv.Close()
	_, err = fetchProduct(context.Background(), client.New(srv.URL, nil), billing, dir)
	var unreachable *unreachableError
	if !errors.As(err, &unreachable) {
		t.Fatalf("fetching from a server that's gone gave %v, want it unreachable", err)
	}
	kept, _, err := readKept(dir, "hotel-billing")
	if err != nil || len(kept) != 1 || kept[0].Commit != "a71c0de" {
		t.Errorf("kept = %v, %v, want hotel-bookings at a71c0de", kept, err)
	}
}

// A server's word for a project's ID is a file's name here, so one that isn't
// the ID of the state it gives, such as a path out of the folder, is refused.
func TestFetchProductKeepsNothingOutsideItsFolder(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	billing := &state.State{Docqet: state.Version, Project: state.Ident{ID: "hotel-billing", Name: "Hotel Billing"}, Product: hotel}
	rubric, err := index.Rubric()
	if err != nil {
		t.Fatal(err)
	}
	bookings := &state.State{Docqet: state.Version, Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel, Commit: "a71c0de", Rubric: rubric}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v1/products/hotel/projects" {
			_ = json.NewEncoder(w).Encode([]client.ProductProject{{ID: "../../stolen"}})
			return
		}
		_ = json.NewEncoder(w).Encode(bookings)
	}))
	t.Cleanup(srv.Close)

	root := t.TempDir()
	_, err = fetchProduct(t.Context(), client.New(srv.URL, nil), billing, filepath.Join(root, ".docqet", "product"))
	if err == nil || !strings.Contains(err.Error(), "the server gave the state of") {
		t.Errorf("fetching a project whose ID is a path = %v, want it refused", err)
	}
	if _, err := os.Stat(filepath.Join(root, "stolen.json")); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("a file was written outside the folder: %v", err)
	}
}

func TestSourceLine(t *testing.T) {
	s := source{When: "working-tree", Commit: "4f2c9e1aaa", Product: "hotel", Projects: []sourceProject{
		{ID: "hotel-billing", From: "working-tree"}, {ID: "hotel-bookings", From: "server"},
	}}
	if got, want := s.line(), "hotel product · hotel-billing working tree (4f2c9e1), with hotel-bookings from the server"; got != want {
		t.Errorf("line = %q, want %q", got, want)
	}
	s.Kept = "3h0m0s"
	if got := s.line(); !strings.Contains(got, "as kept 3h0m0s ago") {
		t.Errorf("line = %q, want it to say how old the kept copies are", got)
	}
}
