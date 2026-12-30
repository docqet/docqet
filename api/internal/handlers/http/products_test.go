package http

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"slices"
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

// docqet:verifies capability:narrow-to-areas capability:narrow-to-features
// docqet:verifies capability:narrow-to-personas capability:narrow-to-an-initiative
func TestAProductIsNarrowedToAScope(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	capability := func(id, feature, level, usedBy string, initiatives ...string) state.Capability {
		return state.Capability{ID: id, File: id + ".md", Name: id, Stability: level, Feature: new("feature:" + feature), UsedBy: []string{"persona:" + usedBy}, Initiatives: initiatives}
	}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel,
		Areas:       []state.Area{{ID: "stays", File: "stays.md", Name: "Stays"}, {ID: "money", File: "money.md", Name: "Money"}},
		Features:    []state.Feature{{ID: "rooms", File: "rooms.md", Name: "Rooms", Area: new("area:stays")}, {ID: "bills", File: "bills.md", Name: "Bills", Area: new("area:money")}},
		Personas:    []state.Persona{{ID: "clerk", File: "clerk.md", Name: "Clerk"}, {ID: "manager", File: "manager.md", Name: "Manager"}},
		Initiatives: []state.Initiative{{ID: "mvp", File: "mvp.md", Name: "MVP"}, {ID: "summer", File: "summer.md", Name: "Summer"}},
		Capabilities: []state.Capability{
			capability("book", "rooms", "ga", "clerk", "initiative:mvp", "initiative:summer"),
			capability("search", "rooms", "prototype", "manager"),
			capability("bill", "bills", "prototype", "manager", "initiative:mvp"),
		},
	}
	other := &state.State{Project: state.Ident{ID: "hotel-site", Name: "Hotel Site"}, Product: hotel}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings, other}, nil })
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

	for query, want := range map[string]struct{ capabilities, initiatives []string }{
		"":                            {[]string{"bill", "book", "search"}, []string{"mvp", "summer"}},
		"?area=stays":                 {[]string{"book", "search"}, []string{"mvp", "summer"}},
		"?feature=bills":              {[]string{"bill"}, []string{"mvp"}},
		"?persona=manager":            {[]string{"bill", "search"}, []string{"mvp"}},
		"?initiative=mvp":             {[]string{"bill", "book"}, []string{"mvp"}},
		"?initiative=any":             {[]string{"bill", "book"}, []string{"mvp", "summer"}},
		"?initiative=none":            {[]string{"search"}, []string{}},
		"?area=stays&initiative=mvp":  {[]string{"book"}, []string{"mvp"}},
		"?area=stays&persona=manager": {[]string{"search"}, []string{}},
	} {
		var capabilities []CapabilityResource
		var initiatives []InitiativeResource
		if code := get("/products/hotel/capabilities"+query, &capabilities); code != http.StatusOK {
			t.Fatalf("capabilities%s = %d", query, code)
		}
		if code := get("/products/hotel/initiatives"+query, &initiatives); code != http.StatusOK {
			t.Fatalf("initiatives%s = %d", query, code)
		}
		ids, showing := []string{}, []string{}
		for _, i := range initiatives {
			showing = append(showing, i.ID)
		}
		for _, c := range capabilities {
			ids = append(ids, c.ID)
			for _, i := range c.Initiatives {
				if !slices.Contains(showing, i) {
					t.Errorf("%s: %s names %s, which isn't in scope", query, c.ID, i)
				}
			}
		}
		slices.Sort(ids)
		slices.Sort(showing)
		if !slices.Equal(ids, want.capabilities) || !slices.Equal(showing, want.initiatives) {
			t.Errorf("%s: capabilities %v and initiatives %v, want %v and %v", query, ids, showing, want.capabilities, want.initiatives)
		}
	}

	for _, query := range []string{"area=nope", "feature=nope", "persona=nope", "initiative=nope"} {
		if code := get("/products/hotel/capabilities?"+query, nil); code != http.StatusBadRequest {
			t.Errorf("?%s = %d, want 400, not the whole product", query, code)
		}
	}

	var whole, narrowed ProductResource
	get("/products/hotel", &whole)
	get("/products/hotel?feature=bills", &narrowed)
	of := func(p ProductResource) *MaturityResource { return p.Projects[0].Maturity }
	if of(whole) == nil || of(narrowed) == nil || of(whole).Percent <= of(narrowed).Percent {
		t.Errorf("bookings' maturity = %+v, and %+v through bills, want it to count only bills, which is less mature", of(whole), of(narrowed))
	}
}
