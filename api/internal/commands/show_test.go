package commands

import (
	"testing"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/state"
)

// Evidence that's all in one project still says which, since it may not be
// the project that declares the doc.
// docqet:verifies capability:see-each-projects-part
func TestShowSaysWhichProjectEvidenceIsIn(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel,
		Capabilities: []state.Capability{{ID: "check-out", File: "check-out.md", Name: "Check out", Stability: "alpha"}},
	}
	billing := &state.State{
		Project: state.Ident{ID: "hotel-billing", Name: "Hotel Billing"}, Product: hotel,
		Contributions: []state.Contribution{{File: "check-out.md", To: "capability:check-out", Body: "The bill is settled."}},
		Elsewhere:     []state.Elsewhere{{Ref: "capability:check-out", Evidence: state.Evidence{Implements: []state.Place{{File: "src/pay.ts", Line: 3, End: 9}}}}},
	}

	s, err := showOf(combine.Combine([]*state.State{bookings, billing}), "capability:check-out")
	if err != nil {
		t.Fatal(err)
	}
	if got := s.Evidence.Implements; len(got) != 1 || got[0].Project != "hotel-billing" {
		t.Errorf("evidence = %+v, want billing's place, saying it's billing's", got)
	}
	if len(s.Contributions) != 1 || s.Contributions[0].Project != "hotel-billing" {
		t.Errorf("contributions = %+v, want billing's", s.Contributions)
	}

	// On its own, a project's evidence can only be its own, so nothing says so.
	bookings.Capabilities[0].Evidence.Implements = []state.Place{{File: "src/desk.ts", Line: 1, End: 2}}
	s, err = showOf(combine.Combine([]*state.State{bookings}), "capability:check-out")
	if err != nil {
		t.Fatal(err)
	}
	if got := s.Evidence.Implements; len(got) != 1 || got[0].Project != "" {
		t.Errorf("evidence of a project alone = %+v, want no project named", got)
	}
}
