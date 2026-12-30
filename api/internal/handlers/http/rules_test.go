package http

import (
	"context"
	"encoding/json"
	"log/slog"
	"maps"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// A rule is read with its kind, its source and how everything that follows it
// stands on it, whichever of the product's projects that's in.
// docqet:verifies capability:view-rules capability:see-which-features-keep-to-an-areas-rules
func TestRulesSayHowTheirFollowersStand(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	law, area, feature := "Tax law", "guest-stays", "reservations"
	follows := []string{"rule:no-double-booking"}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel,
		Areas:    []state.Area{{ID: area, File: "guest-stays.md", Name: "Guest stays", Rules: follows}},
		Features: []state.Feature{{ID: feature, File: "reservations.md", Name: "Reservations", Area: &area}},
		Rules: []state.Rule{
			{ID: "no-double-booking", File: "a.md", Name: "A room can't be double-booked", Kind: state.KindProduct, Source: &law,
				Evidence: state.Evidence{Verifies: []state.Place{{File: "booking.test.ts", Line: 1, End: 2, Scope: []string{"capability:room-booking"}}}}},
			{ID: "only-the-ledger-writes", File: "b.md", Name: "Only the ledger writes to a bill", Kind: state.KindTechnical},
		},
		Capabilities: []state.Capability{{ID: "room-booking", File: "c.md", Name: "Book a room", Stability: "alpha", Feature: &feature, Rules: follows}},
		Components:   []state.Component{{ID: "ledger", File: "d.md", Name: "Ledger", Rules: []string{"rule:only-the-ledger-writes"}}},
	}
	billing := &state.State{
		Project: state.Ident{ID: "hotel-billing", Name: "Hotel Billing"}, Product: hotel,
		Capabilities: []state.Capability{
			{ID: "group-bill", File: "e.md", Name: "Bill a group", Stability: "alpha", Rules: follows},
			{ID: "move-a-stay", File: "f.md", Name: "Move a stay", Stability: "alpha", Rules: follows},
		},
		Gaps: []state.Gap{{ID: "moves-overlap", File: "g.md", Name: "Moves can overlap", Kind: state.KindProduct, On: []string{"capability:move-a-stay"}, Affects: follows}},
	}
	states := []*state.State{bookings, billing}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return states, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)
	get := func(path string, into any) int {
		t.Helper()
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if w.Code == http.StatusOK {
			if err := json.Unmarshal(w.Body.Bytes(), into); err != nil {
				t.Fatal(err)
			}
		}
		return w.Code
	}

	var rules []RuleResource
	if code := get("/products/hotel/rules", &rules); code != http.StatusOK {
		t.Fatalf("GET the rules = %d, want 200", code)
	}
	kinds := map[string]string{}
	for _, rule := range rules {
		kinds[rule.ID] = rule.Kind
	}
	if want := map[string]string{"no-double-booking": "product", "only-the-ledger-writes": "technical"}; !maps.Equal(kinds, want) {
		t.Errorf("rules = %v, want %v", kinds, want)
	}

	var rule RuleResource
	if code := get("/products/hotel/rules/no-double-booking", &rule); code != http.StatusOK {
		t.Fatalf("GET a rule = %d, want 200", code)
	}
	if rule.Source == nil || *rule.Source != law {
		t.Errorf("source = %v, want %q", rule.Source, law)
	}
	want := map[string]string{
		"capability:room-booking": "evidence",
		"capability:group-bill":   "trust",
		"capability:move-a-stay":  "gap",
		"feature:reservations":    "evidence",
	}
	if !maps.Equal(rule.Standings, want) {
		t.Errorf("standings = %v, want %v", rule.Standings, want)
	}

	if code := get("/products/hotel/rules/no-such-rule", &rule); code != http.StatusNotFound {
		t.Errorf("GET a rule there isn't = %d, want 404", code)
	}
}
