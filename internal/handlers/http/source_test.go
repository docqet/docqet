package http

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/internal/state"
)

func TestSourceHandlerServesOnlyFilesWithPlaces(t *testing.T) {
	dir := t.TempDir()
	write := func(name, text string) {
		t.Helper()
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("src/stay.go", "func stay() {}\n")
	write("src/other.go", "func other() {}\n")
	write(".env", "SECRET=x\n")
	outside := filepath.Join(t.TempDir(), "outside.go")
	if err := os.WriteFile(outside, []byte("outside"), 0o644); err != nil {
		t.Fatal(err)
	}
	// A place naming a path out of the folder is still refused: the folder is
	// opened as a root, so nothing outside it can be read.
	escape, err := filepath.Rel(dir, outside)
	if err != nil {
		t.Fatal(err)
	}

	st := &state.State{
		Project:   state.Ident{ID: "hotel", Name: "Hotel"},
		IndexedAt: "2999-01-01T00:00:00Z",
		Rules: []state.Rule{{ID: "minimum-stay", Evidence: state.Evidence{
			Implements: []state.Place{{File: "src/stay.go", Line: 1, End: 1}},
		}}},
		Gaps: []state.Gap{{ID: "g", Places: []state.Place{{File: escape, Line: 1, End: 1}}}},
	}
	h, err := NewSourceHandler(dir, func(context.Context) ([]*state.State, error) { return []*state.State{st}, nil })
	if err != nil {
		t.Fatal(err)
	}
	r := chi.NewRouter()
	h.RegisterRoutes(r)

	tests := []struct {
		name       string
		path       string
		wantStatus int
		wantText   string
	}{
		{name: "it's there", path: "/source", wantStatus: http.StatusNoContent},
		{name: "a file with a place", path: "/source/hotel/src/stay.go", wantStatus: http.StatusOK, wantText: "func stay() {}\n"},
		{name: "a file with none", path: "/source/hotel/src/other.go", wantStatus: http.StatusNotFound},
		{name: "a file nothing names", path: "/source/hotel/.env", wantStatus: http.StatusNotFound},
		{name: "another project", path: "/source/billing/src/stay.go", wantStatus: http.StatusNotFound},
		{name: "a place outside the folder", path: "/source/hotel/" + escape, wantStatus: http.StatusNotFound},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			req := httptest.NewRequest(http.MethodGet, "/", nil)
			req.URL.Path = tt.path
			r.ServeHTTP(rec, req)
			if rec.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d: %s", rec.Code, tt.wantStatus, rec.Body.String())
			}
			if tt.wantText == "" {
				return
			}
			var got SourceFileResource
			if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
				t.Fatal(err)
			}
			if got.Text != tt.wantText || got.Changed {
				t.Errorf("got %+v, want text %q, unchanged", got, tt.wantText)
			}
		})
	}
}
