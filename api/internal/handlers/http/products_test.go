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

// Searching finds docs of any kind in every project showing, a shared doc by
// any project's words for it, best first, and says where each matched.
// docqet:verifies capability:search-the-docs
func TestAProductIsSearched(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel,
		Features:     []state.Feature{{ID: "front-desk", File: "f.md", Name: "Front desk", Body: "Where a deposit is taken."}},
		Capabilities: []state.Capability{{ID: "check-out", File: "c.md", Name: "Check out", Stability: "alpha"}},
	}
	billing := &state.State{
		Project: state.Ident{ID: "hotel-billing", Name: "Hotel Billing"}, Product: hotel,
		Contributions: []state.Contribution{{To: "capability:check-out", File: "c.md", Body: "The minibar is billed."}},
		Capabilities:  []state.Capability{{ID: "refunds", File: "r.md", Name: "Refund a guest", Description: "Gives back a deposit.", Stability: "alpha"}},
		Gaps:          []state.Gap{{ID: "split", File: "g.md", Name: "A deposit can't be split", Kind: "product", On: []string{"capability:refunds"}, Impact: "inconvenient", Likelihood: "certain", Reach: "few"}},
	}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings, billing}, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)

	for q, want := range map[string][]string{
		"DEPOS":         {"gap:hotel-billing/split:name", "capability:refunds:description", "feature:front-desk:body"},
		"minibar":       {"capability:check-out:body"},
		"hotel+billing": {"project:hotel-billing:name"},
		"spa":           {},
	} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/products/hotel/search?q="+q, nil))
		var results []SearchResultResource
		if err := json.Unmarshal(w.Body.Bytes(), &results); w.Code != http.StatusOK || err != nil {
			t.Fatalf("?q=%s = %d, %v: %s", q, w.Code, err, w.Body)
		}
		got := []string{}
		for _, x := range results {
			got = append(got, x.Kind+":"+x.ID+":"+x.Match)
		}
		if !slices.Equal(got, want) {
			t.Errorf("?q=%s = %v, want %v", q, got, want)
		}
	}

	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/products/hotel/search?q=", nil))
	if w.Code != http.StatusBadRequest {
		t.Errorf("searching for nothing = %d, want 400", w.Code)
	}
}

// Every gap showing is listed, each with what it's on, its risk, and the
// outcomes it leaves unmet at the level of the capability it's on.
// docqet:verifies capability:view-gaps
func TestAProductsGapsAreListed(t *testing.T) {
	gap := func(id, capability string) state.Gap {
		return state.Gap{
			ID: id, File: id + ".md", Name: id, Kind: "product", On: []string{"capability:" + capability},
			Affects: []string{"outcome:usability/beta/everyone"}, Impact: "blocking", Likelihood: "certain", Reach: "all",
		}
	}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: &state.Ident{ID: "hotel", Name: "Hotel"},
		Rubric: state.Rubric{Qualities: []state.Quality{{ID: "usability", Levels: []state.Level{{Level: "beta", Outcomes: []state.Outcome{{ID: "outcome:usability/beta/everyone", Level: "beta"}}}}}}},
		Capabilities: []state.Capability{
			{ID: "room-booking", File: "room-booking.md", Name: "Book a room", Stability: "beta"},
			{ID: "waitlist", File: "waitlist.md", Name: "Waitlist a guest", Stability: "prototype"},
		},
		Gaps: []state.Gap{gap("early", "waitlist"), gap("needs-a-mouse", "room-booking")},
	}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings}, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/products/hotel/gaps", nil))
	var gaps []GapResource
	if err := json.Unmarshal(w.Body.Bytes(), &gaps); w.Code != http.StatusOK || err != nil {
		t.Fatalf("GET gaps = %d, %v: %s", w.Code, err, w.Body)
	}

	got := map[string]GapResource{}
	for _, g := range gaps {
		got[g.ID] = g
	}
	early, mouse := got["hotel-bookings/early"], got["hotel-bookings/needs-a-mouse"]
	if len(gaps) != 2 || len(early.On) != 1 || early.On[0] != "capability:waitlist" || len(mouse.On) != 1 || mouse.On[0] != "capability:room-booking" {
		t.Fatalf("gaps = %+v, want both, each on its capability", gaps)
	}
	if mouse.Impact != "blocking" || mouse.Likelihood != "certain" || mouse.Reach != "all" || mouse.Risk.Score <= 0 {
		t.Errorf("needs-a-mouse = %+v, want its ratings and a risk", mouse)
	}
	if len(mouse.Unmet) != 1 || mouse.Unmet[0].Capability != "room-booking" || len(early.Unmet) != 0 {
		t.Errorf("unmet = %+v and %+v, want the outcome unmet only on the capability whose level expects it", mouse.Unmet, early.Unmet)
	}
}

// How ready something is, and why, reads the same for the product and for
// each thing its capabilities are in: maturity from their levels, less what
// the open gap puts at stake, with the steps that would raise it, most first.
// The draft counts nothing.
// docqet:verifies capability:view-readiness capability:work-out-maturity
// docqet:verifies capability:roll-up-exposure capability:find-the-next-step
func TestReadinessIsServedForEachThing(t *testing.T) {
	feature, area := "stays", "guest-stays"
	capability := func(id, stability string) state.Capability {
		return state.Capability{
			ID: id, File: id + ".md", Name: id, Stability: stability, Feature: &feature,
			UsedBy: []string{"persona:clerk"}, Initiatives: []string{"initiative:opening"},
		}
	}
	all := []string{"check-in", "waitlist", "late-check-out"}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: &state.Ident{ID: "hotel", Name: "Hotel"},
		Areas:        []state.Area{{ID: area, File: "guest-stays.md", Name: "Guest stays", Features: []string{feature}}},
		Features:     []state.Feature{{ID: feature, File: "stays.md", Name: "Stays", Area: &area, Capabilities: all}},
		Personas:     []state.Persona{{ID: "clerk", File: "clerk.md", Name: "Clerk", Capabilities: all}},
		Initiatives:  []state.Initiative{{ID: "opening", File: "opening.md", Name: "Opening", Capabilities: all}},
		Capabilities: []state.Capability{capability("check-in", "ga"), capability("waitlist", "prototype"), capability("late-check-out", "draft")},
		Gaps:         []state.Gap{{ID: "slow", File: "slow.md", Name: "Slow", Kind: "product", On: []string{"capability:check-in"}, Impact: "damaging", Likelihood: "possible", Reach: "all"}},
	}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings}, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)

	for _, path := range []string{
		"/status", "/status?for=area:guest-stays", "/status?for=feature:stays", "/status?for=persona:clerk", "/status?for=initiative:opening",
		"/areas/guest-stays", "/features/stays", "/personas/clerk", "/initiatives/opening",
	} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/products/hotel"+path, nil))
		var got struct {
			Maturity  *MaturityResource `json:"maturity"`
			Readiness ReadinessResource `json:"readiness"`
			Exposure  ExposureResource  `json:"exposure"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &got); w.Code != http.StatusOK || err != nil {
			t.Fatalf("GET %s = %d, %v: %s", path, w.Code, err, w.Body)
		}
		// GA earns 100 and Prototype 15, so 57.5 between them. A risk of 50 puts
		// a quarter of GA's 100 at stake, 12.5 between them.
		m, e, ready := got.Maturity, got.Exposure, got.Readiness
		if m == nil || m.Percent != 58 || m.Declared != 58 {
			t.Errorf("%s: maturity = %+v, want 58, all its levels declare", path, m)
		}
		if e.Score == nil || int(*e.Score+0.5) != 47 || e.Band == nil || *e.Band != "tolerable" || len(e.ExposedTo) != 1 || e.ExposedTo[0].Capability != "check-in" {
			t.Errorf("%s: exposure = %+v, want 47, tolerable, from check-in", path, e)
		}
		if ready.Percent == nil || *ready.Percent != 45 || *ready.LevelsToGo != 42.5 || *ready.OutcomesUnmet != 0 || *ready.AtStake != 12.5 {
			t.Errorf("%s: readiness = %+v, want 45: 42.5 short of GA, none unmet and 12.5 at stake", path, ready)
		}
		if ready.Started != 2 || len(ready.NotStarted) != 1 || ready.NotStarted[0] != "late-check-out" {
			t.Errorf("%s: %d started, %v not, want two, and the draft not", path, ready.Started, ready.NotStarted)
		}
		steps := ready.Steps
		if len(steps) < 2 || steps[0].Kind != "close" || steps[0].Gap == nil || *steps[0].Gap != "hotel-bookings/slow" || steps[0].Gain != 12.5 {
			t.Errorf("%s: steps = %+v, want closing the gap first, adding 12.5", path, steps)
			continue
		}
		if s := steps[1]; s.Kind != "promote" || s.Capability == nil || *s.Capability != "waitlist" || *s.To != "alpha" || s.Gain <= 0 || s.Gain >= 12.5 {
			t.Errorf("%s: second step = %+v, want promoting waitlist to Alpha, adding less", path, s)
		}
	}
}

// Gaps and decisions are listed riskiest first, each with its risk and what
// it counts on, a draft among them. A decision that isn't rated has none.
// docqet:verifies capability:score-risk rule:risk-is-its-ratings
func TestGapsAndDecisionsAreListedByRisk(t *testing.T) {
	rated := func(s string) *string { return &s }
	on := []string{"capability:room-booking"}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: &state.Ident{ID: "hotel", Name: "Hotel"},
		Capabilities: []state.Capability{
			{ID: "room-booking", File: "room-booking.md", Name: "Book a room", Stability: "beta"},
			{ID: "waitlist", File: "waitlist.md", Name: "Waitlist a guest", Stability: "draft"},
		},
		Gaps: []state.Gap{
			{ID: "minor", File: "minor.md", Name: "Minor", Kind: "product", On: on, Impact: "inconvenient", Likelihood: "certain", Reach: "some"},
			{ID: "major", File: "major.md", Name: "Major", Kind: "product", On: append([]string{"capability:waitlist"}, on...), Impact: "damaging", Likelihood: "certain", Reach: "all"},
		},
		Decisions: []state.Decision{
			{ID: "a-name", File: "a-name.md", Name: "A name", Kind: "product", On: on, Question: "What is it called?"},
			{ID: "who-pays", File: "who-pays.md", Name: "Who pays", Kind: "product", On: on, Question: "Who pays?", Impact: rated("damaging"), Likelihood: rated("possible"), Reach: rated("all")},
		},
	}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings}, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)
	get := func(path string, into any) {
		t.Helper()
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if err := json.Unmarshal(w.Body.Bytes(), into); w.Code != http.StatusOK || err != nil {
			t.Fatalf("GET %s = %d, %v: %s", path, w.Code, err, w.Body)
		}
	}

	var gaps []GapResource
	get("/products/hotel/gaps?sort=risk", &gaps)
	if len(gaps) != 2 || gaps[0].ID != "hotel-bookings/major" {
		t.Fatalf("gaps = %+v, want both, major first", gaps)
	}
	if major := gaps[0].Risk; major.Score != 100 || major.Verdict != "unacceptable" || len(major.On) != 2 || major.Started != 1 {
		t.Errorf("major's risk = %+v, want 100, unacceptable, on two capabilities, one started", major)
	}
	if minor := gaps[1].Risk; minor.Score != 20 || minor.Verdict != "acceptable" {
		t.Errorf("minor's risk = %+v, want 20, acceptable", minor)
	}

	var decisions []DecisionResource
	get("/products/hotel/decisions", &decisions)
	if len(decisions) != 2 || decisions[0].Name != "Who pays" {
		t.Fatalf("decisions = %+v, want both, the rated one first", decisions)
	}
	if pays := decisions[0].Risk; pays == nil || pays.Score != 50 || pays.Verdict != "tolerable" {
		t.Errorf("who-pays's risk = %+v, want 50, tolerable", pays)
	}
	if decisions[1].Risk != nil {
		t.Errorf("a-name's risk = %+v, want none: it isn't rated", decisions[1].Risk)
	}
}

// Where a capability stands on each outcome is said for every outcome in the
// rubric: those its level expects, held or not and what says so, and those it
// doesn't, which a draft's never does.
// docqet:verifies capability:view-level-claims rule:drafts-claim-nothing
// docqet:verifies capability:view-the-rubric
func TestACapabilityStandsOnTheRubric(t *testing.T) {
	outcome := func(level, id string) state.Outcome {
		return state.Outcome{ID: "outcome:usability/" + level + "/" + id, Level: level}
	}
	rubric := state.Rubric{Kinds: []state.Kind{}, Qualities: []state.Quality{{ID: "usability", Levels: []state.Level{
		{Level: "alpha", Outcomes: []state.Outcome{outcome("alpha", "short"), outcome("alpha", "by-choice"), outcome("alpha", "asked"), outcome("alpha", "shown"), outcome("alpha", "trusted")}},
		{Level: "beta", Outcomes: []state.Outcome{outcome("beta", "later")}},
	}}}}
	on := []string{"capability:room-booking"}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: &state.Ident{ID: "hotel", Name: "Hotel"},
		Rubric: rubric,
		Capabilities: []state.Capability{
			{ID: "room-booking", File: "room-booking.md", Name: "Book a room", Stability: "alpha"},
			{ID: "waitlist", File: "waitlist.md", Name: "Waitlist a guest", Stability: "draft"},
		},
		Gaps:       []state.Gap{{ID: "falls-short", File: "falls-short.md", Name: "Falls short", Kind: "product", On: on, Affects: []string{"outcome:usability/alpha/short"}, Impact: "damaging", Likelihood: "certain", Reach: "all"}},
		Tradeoffs:  []state.Tradeoff{{ID: "chosen", File: "chosen.md", Name: "Chosen", Kind: "product", On: on, Affects: []string{"outcome:usability/alpha/by-choice"}}},
		Decisions:  []state.Decision{{ID: "unanswered", File: "unanswered.md", Name: "Unanswered", Kind: "product", On: on, Affects: []string{"outcome:usability/alpha/asked"}}},
		Mechanisms: []state.Mechanism{{ID: "guidance", File: "guidance.md", Name: "Guidance", Applies: "project", Capabilities: on, Meets: []string{"outcome:usability/alpha/shown"}}},
	}
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings}, nil })
	r := chi.NewRouter()
	NewProductsHandler(slog.New(slog.DiscardHandler), reads).RegisterRoutes(r)
	get := func(path string, into any) {
		t.Helper()
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if err := json.Unmarshal(w.Body.Bytes(), into); w.Code != http.StatusOK || err != nil {
			t.Fatalf("GET %s = %d, %v: %s", path, w.Code, err, w.Body)
		}
	}

	var served state.Rubric
	get("/products/hotel/rubric", &served)
	if len(served.Qualities) != 1 || len(served.Qualities[0].Levels) != 2 || len(served.Qualities[0].Levels[0].Outcomes) != 5 {
		t.Errorf("rubric = %+v, want its quality, with what each level expects", served)
	}

	var capabilities []CapabilityResource
	get("/products/hotel/capabilities", &capabilities)
	got := map[string]map[string]OutcomeStandingResource{}
	for _, c := range capabilities {
		got[c.ID] = map[string]OutcomeStandingResource{}
		for _, o := range c.Outcomes {
			got[c.ID][o.Outcome] = o
		}
	}
	for id, want := range map[string]string{
		"alpha/short": "gap", "alpha/by-choice": "tradeoff", "alpha/asked": "open", "alpha/shown": "evidence", "alpha/trusted": "trust", "beta/later": "not-expected",
	} {
		if o := got["room-booking"]["outcome:usability/"+id]; o.Standing != want {
			t.Errorf("room-booking's %s = %q, want %q", id, o.Standing, want)
		}
		if o := got["waitlist"]["outcome:usability/"+id]; o.Standing != "not-expected" {
			t.Errorf("waitlist's %s = %q, want not-expected: it's a draft", id, o.Standing)
		}
	}
	if short := got["room-booking"]["outcome:usability/alpha/short"]; len(short.Gaps) != 1 {
		t.Errorf("short = %+v, want the gap that says it isn't held", short)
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
