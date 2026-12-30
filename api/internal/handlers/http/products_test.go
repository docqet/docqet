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

// docqet:verifies capability:view-a-product rule:declared-once
func TestAProductsProjectsShowTogether(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	project := func(id, capability string) *state.State {
		return &state.State{
			Project: state.Ident{ID: id, Name: id}, Product: hotel,
			Capabilities: []state.Capability{
				{ID: "check-out", File: id + "/check-out.md", Name: "Check out, by " + id, Stability: "alpha"},
				{ID: capability, File: id + "/" + capability + ".md", Name: capability, Stability: "alpha"},
			},
		}
	}
	states := []*state.State{project("hotel-bookings", "room-booking"), project("hotel-billing", "send-invoice")}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return states, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)
	get := func(path string, into any) {
		t.Helper()
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if w.Code != http.StatusOK {
			t.Fatalf("GET %s = %d: %s", path, w.Code, w.Body)
		}
		if err := json.Unmarshal(w.Body.Bytes(), into); err != nil {
			t.Fatal(err)
		}
	}

	var products []ProductResource
	get("/products", &products)
	if len(products) != 1 || len(products[0].Projects) != 2 {
		t.Errorf("products = %+v, want hotel alone, with both projects", products)
	}
	var projects []ProductProjectResource
	get("/products/hotel/projects", &projects)
	if len(projects) != 2 {
		t.Errorf("hotel's projects = %+v, want both", projects)
	}

	var capabilities []CapabilityResource
	get("/products/hotel/capabilities", &capabilities)
	names := map[string]string{}
	for _, c := range capabilities {
		names[c.ID] = c.Name
	}
	if len(capabilities) != 3 || names["check-out"] != "Check out, by hotel-billing" {
		t.Errorf("capabilities = %v, want three, check-out once, as the first project by ID declares it", names)
	}

	var findings []FindingResource
	get("/products/hotel/findings", &findings)
	files := map[string]bool{}
	for _, f := range findings {
		if f.Type == state.DuplicateID && f.Subject == "capability:check-out" {
			files[f.File] = true
		}
	}
	if len(files) != 2 || !files["hotel-billing/check-out.md"] || !files["hotel-bookings/check-out.md"] {
		t.Errorf("check-out is a duplicate in %v, want it in both projects", files)
	}
}
