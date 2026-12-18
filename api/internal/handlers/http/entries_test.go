package http

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// An entry says what it is, what's within it and what uses it, and has no
// figures, as a concept has none.
// docqet:verifies capability:view-entries
func TestEntryRoutes(t *testing.T) {
	ref := func(s string) *string { return &s }
	topic := ref("concept:topic")
	st := &state.State{
		Project:     state.Ident{ID: "games", Name: "Games"},
		Concepts:    []state.Concept{{ID: "topic"}},
		Initiatives: []state.Initiative{{ID: "first-year"}},
		Entries: []state.Entry{
			{ID: "math", Is: topic, Within: ref("entry:carrying")}, // a loop, which check reports and nothing hangs on
			{ID: "addition", Is: topic, Within: ref("entry:math")},
			{ID: "carrying", Is: topic, Within: ref("entry:addition")},
			{ID: "reading", Is: topic},
		},
		Capabilities: []state.Capability{{ID: "race", Stability: "draft", Entries: []string{"entry:carrying"}, Initiatives: []string{"initiative:first-year"}}},
	}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{st}, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.NewTextHandler(io.Discard, nil)), reads).RegisterRoutes(r)
	get := func(path string, into any) int {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if err := json.Unmarshal(w.Body.Bytes(), into); err != nil {
			t.Fatalf("GET %s: %v", path, err)
		}
		return w.Code
	}

	var carrying EntryResource
	if code := get("/products/games/entries/carrying", &carrying); code != http.StatusOK {
		t.Fatalf("GET carrying = %d, want 200", code)
	}
	if carrying.Is == nil || *carrying.Is != "topic" || carrying.Within == nil || *carrying.Within != "addition" ||
		!reflect.DeepEqual(carrying.Parts, []string{"math"}) || !reflect.DeepEqual(carrying.Capabilities, []string{"race"}) {
		t.Errorf("carrying = %+v, want a topic within addition, with math within it, used by race", carrying)
	}

	var race CapabilityResource
	if code := get("/products/games/capabilities/race", &race); code != http.StatusOK || !reflect.DeepEqual(race.Entries, []string{"carrying"}) {
		t.Errorf("race = %d %+v, want it using carrying", code, race.Entries)
	}
	var fields map[string]any
	get("/products/games/entries/reading", &fields)
	if _, ok := fields["readiness"]; ok {
		t.Errorf("reading has a readiness, want none")
	}
	var missing map[string]any
	if code := get("/products/games/entries/gone", &missing); code != http.StatusNotFound {
		t.Errorf("GET an entry that isn't there = %d, want 404", code)
	}
}
