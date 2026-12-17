package http

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies capability:view-components
func TestScopedDocRoutes(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	project := func(id string) *state.State {
		return &state.State{
			Project: state.Ident{ID: id, Name: id}, Product: hotel,
			Components: []state.Component{{ID: "ledger", File: id + "/ledger.md", Name: "Ledger of " + id}},
			Gaps:       []state.Gap{{ID: "slow", File: "slow.md", Name: "Slow in " + id, Kind: "technical", On: []string{"component:ledger"}}},
		}
	}
	states := []*state.State{project("hotel-bookings"), project("hotel-billing")}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return states, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.NewTextHandler(io.Discard, nil)), reads).RegisterRoutes(r)

	get := func(path string) (int, map[string]any) {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		var body map[string]any
		_ = json.Unmarshal(w.Body.Bytes(), &body)
		return w.Code, body
	}
	for path, name := range map[string]string{
		"/products/hotel/components/hotel-billing/ledger":  "Ledger of hotel-billing",
		"/products/hotel/components/hotel-bookings/ledger": "Ledger of hotel-bookings",
		"/products/hotel/gaps/hotel-billing/slow":          "Slow in hotel-billing",
	} {
		code, body := get(path)
		if code != http.StatusOK || body["name"] != name {
			t.Errorf("GET %s = %d %v, want %q", path, code, body["name"], name)
		}
	}
	if code, _ := get("/products/hotel/components/ledger"); code != http.StatusNotFound {
		t.Errorf("GET a component by its ID alone in a product of two = %d, want 404: which project's isn't said", code)
	}
}
