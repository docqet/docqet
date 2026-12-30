package combine

import (
	"slices"
	"testing"

	"github.com/docqet/docqet/api/internal/state"
)

// project is a state of one project of the hotel product, or of none when
// product is false.
func project(id string, product bool) *state.State {
	st := &state.State{Project: state.Ident{ID: id, Name: id}}
	if product {
		st.Product = &state.Ident{ID: "hotel", Name: "Hotel"}
	}
	return st
}

//go:fix inline
func capability(id, stability string) state.Capability {
	return state.Capability{ID: id, File: id + ".md", Name: id, Stability: stability, Evidence: state.Evidence{}}
}

// docqet:verifies capability:see-each-projects-part
func TestDeclaredOnce(t *testing.T) {
	bookings := project("hotel-bookings", true)
	checkOut := capability("check-out", "ga")
	checkOut.Feature = new("feature:front-desk")
	bookings.Capabilities = []state.Capability{checkOut}
	bookings.Features = []state.Feature{{ID: "front-desk", File: "f.md", Name: "Front desk", Solves: []state.Claim{{Problem: "problem:guests-leave-owing"}}}}
	bookings.Problems = []state.Problem{{ID: "guests-leave-owing", File: "p.md", Name: "Guests leave owing", Personas: []string{"persona:clerk"}}}

	billing := project("hotel-billing", true)
	again := capability("check-out", "alpha")
	again.Name = "Another name"
	billing.Capabilities = []state.Capability{again}
	billing.Contributions = []state.Contribution{{File: "contributions/check-out.md", To: "capability:check-out", Body: "The bill is settled."}}
	billing.Elsewhere = []state.Elsewhere{{Ref: "capability:check-out", Evidence: state.Evidence{
		Implements: []state.Place{{File: "src/pay.ts", Line: 3, End: 9}},
	}}}

	// Whatever order they're given in, the first by ID declares it.
	for _, states := range [][]*state.State{{bookings, billing}, {billing, bookings}} {
		p := Combine(states)
		cp := p.Capability("check-out")
		if cp.Project != "hotel-billing" || cp.Stability != "alpha" || cp.Name != "Another name" {
			t.Errorf("check-out is %s's, %s, %q: want the first project by ID's declaration", cp.Project, cp.Stability, cp.Name)
		}
		if n := len(p.Capabilities); n != 1 {
			t.Errorf("%d capabilities, want one", n)
		}
	}

	// Without billing's declaration, its contribution and evidence join
	// bookings' capability, labelled with the project.
	billing.Capabilities = nil
	p := Combine([]*state.State{bookings, billing})
	cp := p.Capability("check-out")
	if cp.Stability != "ga" {
		t.Errorf("stability = %s, want the declaration's, ga", cp.Stability)
	}
	if len(cp.From) != 2 || cp.From[0].Project != "hotel-bookings" || cp.From[1].Project != "hotel-billing" || cp.From[1].Body != "The bill is settled." {
		t.Errorf("from = %+v, want the declaration, then billing's contribution", cp.From)
	}
	if len(cp.Evidence.Implements) != 1 || cp.Evidence.Implements[0].Project != "hotel-billing" {
		t.Errorf("evidence = %+v, want billing's place, labelled", cp.Evidence.Implements)
	}
	if !slices.Equal(cp.Solves, []string{"guests-leave-owing"}) || !slices.Equal(cp.Personas, []string{"clerk"}) {
		t.Errorf("solves %v for %v, want its feature's problem and its personas", cp.Solves, cp.Personas)
	}
}

// docqet:verifies capability:see-each-projects-part
func TestSolvesAcrossProjects(t *testing.T) {
	bookings := project("hotel-bookings", true)
	bookings.Features = []state.Feature{{ID: "front-desk", File: "f.md", Name: "Front desk", Solves: []state.Claim{
		{Problem: "problem:guests-queue", Through: []string{"capability:check-in"}},
		{Problem: "problem:guests-leave-owing", Through: []string{"capability:split-bills"}},
	}}}
	bookings.Problems = []state.Problem{{ID: "guests-leave-owing", File: "p.md", Name: "Guests leave owing", Personas: []string{"persona:guest"}}}
	billing := project("hotel-billing", true)
	split := capability("split-bills", "beta")
	split.Feature = new("feature:front-desk")
	billing.Capabilities = []state.Capability{split}

	cp := Combine([]*state.State{bookings, billing}).Capability("split-bills")
	if !slices.Equal(cp.Solves, []string{"guests-leave-owing"}) || !slices.Equal(cp.Personas, []string{"guest"}) {
		t.Errorf("split-bills solves %v for %v, want what bookings' feature says it solves through it", cp.Solves, cp.Personas)
	}
}

// A capability no claim relies on is for no problem. One named beside a draft
// isn't, though only the draft solves the problem, as check has it.
// docqet:verifies capability:see-what-is-for-no-problem
func TestForNoProblem(t *testing.T) {
	bookings := project("hotel-bookings", true)
	bookings.Features = []state.Feature{{ID: "front-desk", File: "f.md", Name: "Front desk", Solves: []state.Claim{
		{Problem: "problem:guests-queue", Through: []string{"capability:check-in", "capability:kiosk"}},
	}}}
	in := func(id, stability string) state.Capability {
		c := state.Capability{ID: id, File: id + ".md", Name: id, Stability: stability, Evidence: state.Evidence{}}
		c.Feature = new("feature:front-desk")
		return c
	}
	loose := capability("loose", "beta")
	loose.Feature = nil
	bookings.Capabilities = []state.Capability{in("check-in", "beta"), in("kiosk", "draft"), in("left-out", "beta"), loose}

	p := Combine([]*state.State{bookings})
	for id, want := range map[string]bool{"check-in": false, "kiosk": false, "left-out": true, "loose": true} {
		if got := p.ForNoProblem(p.Capability(id)); got != want {
			t.Errorf("%s is for no problem: %v, want %v", id, got, want)
		}
	}
}

func TestScopedToTheirProject(t *testing.T) {
	ledger := func() []state.Component {
		return []state.Component{
			{ID: "ledger", File: "ledger.md", Name: "Ledger", Within: new("component:server")},
			{ID: "server", File: "server.md", Name: "Server"},
		}
	}
	a, b := project("a", true), project("b", true)
	a.Components, b.Components = ledger(), ledger()
	a.Gaps = []state.Gap{{ID: "slow", File: "gap.md", Name: "Slow", On: []string{"component:ledger"}}}
	b.Findings = []state.Finding{{Type: state.InvalidFrontmatter, Subject: "component:ledger"}}

	p := Combine([]*state.State{a, b})
	if len(p.Components) != 4 {
		t.Fatalf("%d components, want each project's two", len(p.Components))
	}
	for _, key := range []string{"a/ledger", "b/ledger"} {
		c := p.Technical("component:" + key)
		if c == nil {
			t.Fatalf("no component:%s", key)
		}
		if want := key[:1] + "/server"; c.Within != want {
			t.Errorf("%s is within %s, want %s", key, c.Within, want)
		}
	}
	if gaps := p.Technical("component:a/ledger").Gaps; !slices.Equal(gaps, []string{"a/slow"}) {
		t.Errorf("a's ledger has gaps %v, want a/slow", gaps)
	}
	if gaps := p.Technical("component:b/ledger").Gaps; len(gaps) != 0 {
		t.Errorf("b's ledger has gaps %v, want none: a's gap is on a's", gaps)
	}
	if g := p.Gap("a/slow"); g == nil || !slices.Equal(g.On, []string{"component:a/ledger"}) {
		t.Errorf("gap a/slow = %+v, want it on component:a/ledger", g)
	}
	if f := p.Findings[0]; f.Subject != "component:b/ledger" {
		t.Errorf("finding on %s, want component:b/ledger", f.Subject)
	}

	// A project of no product keeps bare keys.
	alone := project("alone", false)
	alone.Components = ledger()
	if c := Combine([]*state.State{alone}).Technical("component:ledger"); c == nil || c.Within != "server" {
		t.Errorf("a project of its own has %+v, want component:ledger within server", c)
	}

	// Narrowing keeps each project's apart.
	a.Capabilities, b.Capabilities = []state.Capability{capability("x", "beta")}, []state.Capability{capability("y", "beta")}
	a.Components[0].Capabilities = []string{"capability:x"}
	b.Components[0].Capabilities = []string{"capability:y"}
	narrowed := Narrow([]*state.State{a, b}, Scope{Initiative: NoInitiative})
	for _, st := range narrowed {
		if len(st.Components) != 2 {
			t.Errorf("%s keeps %d components, want its ledger and the server it's within", st.Project.ID, len(st.Components))
		}
	}
}

// docqet:verifies capability:contribute-to-a-shared-doc
func TestSettle(t *testing.T) {
	bookings := project("hotel-bookings", true)
	bookings.Features = []state.Feature{{ID: "front-desk", File: "f.md", Name: "Front desk", Solves: []state.Claim{{Problem: "problem:x"}}}}
	bookings.Rules = []state.Rule{
		{ID: "closed-bills", File: "r.md", Name: "Closed bills", Kind: state.KindProduct},
		{ID: "data-stays-here", File: "d.md", Name: "Guests' data stays in one country", Kind: state.KindTechnical},
		{ID: "quiet-hours", File: "q.md", Name: "Quiet hours", Kind: state.KindProduct},
	}
	bookings.Personas = []state.Persona{{ID: "clerk", File: "clerk.md", Name: "Clerk"}}
	bookings.Findings = []state.Finding{
		{Type: state.FollowedElsewhere, Subject: "rule:closed-bills"},
		{Type: state.FollowedElsewhere, Subject: "rule:quiet-hours"},
		{Type: state.KeptByNothing, Subject: "rule:data-stays-here"},
	}

	billing := project("hotel-billing", true)
	checkOut := capability("check-out", "alpha")
	checkOut.Feature = new("feature:front-desk")
	checkOut.Rules = []string{"rule:closed-bills"}
	billing.Capabilities = []state.Capability{checkOut}
	billing.Mechanisms = []state.Mechanism{{ID: "deployment", File: "m.md", Name: "Deployment", Applies: "project", Rules: []string{"rule:data-stays-here"}}}
	billing.Personas = []state.Persona{{ID: "clerk", File: "people/clerk.md", Name: "Clerk"}}
	billing.Contributions = []state.Contribution{{File: "c.md", To: "capability:nowhere", Body: "Ours."}}
	billing.Findings = []state.Finding{
		{Type: state.DefinedElsewhere, Subject: "capability:check-out", Target: "feature:front-desk", Message: "within lists feature:front-desk, which this project doesn't declare: check --product finds it."},
		{Type: state.DefinedElsewhere, Subject: "capability:check-out", Target: "rule:gone", Message: "follows lists rule:gone, which this project doesn't declare: check --product finds it."},
		{Type: state.SolvesNoProblem, Subject: "capability:check-out", Message: "Its feature isn't declared here."},
	}

	settled := Settle([]*state.State{bookings, billing})
	byType := func(st *state.State) map[string][]state.Finding {
		out := map[string][]state.Finding{}
		for _, f := range st.Findings {
			out[f.Type] = append(out[f.Type], f)
		}
		return out
	}
	billingFound, bookingsFound := byType(settled[0]), byType(settled[1])
	if settled[0].Project.ID != "hotel-billing" {
		t.Fatalf("settled in the order %s, …, want the projects' IDs'", settled[0].Project.ID)
	}

	if got := billingFound[state.DefinedElsewhere]; len(got) != 0 {
		t.Errorf("defined-elsewhere left: %+v", got)
	}
	unknown := billingFound[state.UnknownID]
	if len(unknown) != 2 ||
		unknown[0].Message != "follows lists rule:gone, which no project of the product declares." ||
		unknown[1].Subject != "capability:nowhere" {
		t.Errorf("unknown-id = %+v, want rule:gone and the contribution to capability:nowhere", unknown)
	}
	if got := billingFound[state.SolvesNoProblem]; len(got) != 0 {
		t.Errorf("solves-no-problem left: %+v, but bookings' feature relies on it", got)
	}
	if got := bookingsFound[state.FollowedElsewhere]; len(got) != 0 {
		t.Errorf("followed-elsewhere left: %+v", got)
	}
	if got := bookingsFound[state.UnlinkedRule]; len(got) != 1 || got[0].Subject != "rule:quiet-hours" {
		t.Errorf("unlinked-rule = %+v, want only rule:quiet-hours: billing's capability follows rule:closed-bills", got)
	}
	if got := bookingsFound[state.KeptByNothing]; len(got) != 0 {
		t.Errorf("kept-by-nothing left: %+v, but billing's mechanism follows it", got)
	}
	for _, found := range []map[string][]state.Finding{billingFound, bookingsFound} {
		if got := found[state.DuplicateID]; len(got) != 1 || got[0].Subject != "persona:clerk" {
			t.Errorf("duplicate-id = %+v, want persona:clerk in each project declaring it", got)
		}
	}
	if len(billing.Findings) != 3 {
		t.Errorf("Settle changed the states it was given")
	}
}

// Narrowing to a persona keeps what they use, and leaves out what only
// serves them, through a problem they have.
// docqet:verifies capability:narrow-to-personas
func TestNarrowToPersonas(t *testing.T) {
	st := project("hotel", false)
	st.Personas = []state.Persona{{ID: "clerk", File: "clerk.md", Name: "Maria"}, {ID: "manager", File: "manager.md", Name: "Ana"}}
	st.Problems = []state.Problem{{ID: "full-nights", File: "p.md", Name: "Full nights", Personas: []string{"persona:clerk", "persona:manager"}}}
	st.Features = []state.Feature{{ID: "stays", File: "f.md", Name: "Stays", Solves: []state.Claim{{Problem: "problem:full-nights"}}}}
	booking, rates := capability("room-booking", "beta"), capability("rate-calendar", "alpha")
	booking.Feature, rates.Feature = new("feature:stays"), new("feature:stays")
	booking.Solves, rates.Solves = []string{"problem:full-nights"}, []string{"problem:full-nights"}
	booking.UsedBy, rates.UsedBy = []string{"persona:clerk"}, []string{"persona:manager"}
	st.Capabilities = []state.Capability{booking, rates}

	p := Combine(Narrow([]*state.State{st}, Scope{Personas: []string{"clerk"}}))
	var kept []string
	for _, c := range p.Capabilities {
		kept = append(kept, c.ID)
	}
	if !slices.Equal(kept, []string{"room-booking"}) {
		t.Errorf("narrowed to the clerk, %v stay, want only room booking, which they use", kept)
	}
	if clerk := p.Persona("clerk"); clerk == nil || !slices.Equal(clerk.Capabilities, []string{"room-booking"}) {
		t.Errorf("the clerk is %+v, want them showing, using room booking", clerk)
	}
	if p.Persona("manager") != nil {
		t.Errorf("the manager shows, want only the persona chosen")
	}
}

// docqet:verifies capability:narrow-to-an-initiative capability:view-rules
func TestNarrowKeepsTechnicalRulesFollowed(t *testing.T) {
	st := project("hotel-billing", false)
	bill := capability("bill-a-stay", "alpha")
	bill.Initiatives = []string{"initiative:mvp"}
	st.Initiatives = []state.Initiative{{ID: "mvp", File: "i.md", Name: "MVP"}}
	st.Capabilities = []state.Capability{bill, capability("refund", "alpha")}
	st.Concepts = []state.Concept{{ID: "bill", File: "c.md", Name: "Bill"}}
	st.Components = []state.Component{
		{ID: "ledger", File: "l.md", Name: "Ledger", Capabilities: []string{"capability:bill-a-stay"}, Rules: []string{"rule:only-the-ledger-writes"}},
		{ID: "refunds", File: "f.md", Name: "Refunds", Capabilities: []string{"capability:refund"}, Rules: []string{"rule:refunds-run-once"}},
	}
	st.Rules = []state.Rule{
		{ID: "only-the-ledger-writes", File: "a.md", Name: "Only the ledger writes", Kind: state.KindTechnical, Concepts: []string{"concept:bill"}},
		{ID: "refunds-run-once", File: "b.md", Name: "Refunds run once", Kind: state.KindTechnical},
	}
	p := Combine(Narrow([]*state.State{st}, Scope{Initiative: "mvp"}))
	if len(p.Rules) != 1 || p.Rules[0].ID != "only-the-ledger-writes" {
		t.Fatalf("rules = %+v, want only the one a component left in follows", p.Rules)
	}
	if got := p.Rules[0].Components; len(got) != 1 || got[0] != "ledger" {
		t.Errorf("followed by %v, want the ledger", got)
	}
	if len(p.Concepts) != 1 {
		t.Errorf("%d concepts, want the one the rule uses", len(p.Concepts))
	}
}
