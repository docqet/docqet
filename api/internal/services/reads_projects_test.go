package services

import (
	"context"
	"slices"
	"testing"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies capability:see-each-projects-part
func TestViewOfOneProjectHasWhatItContributesTo(t *testing.T) {
	hotel := &state.Ident{ID: "hotel", Name: "Hotel"}
	evidence := func(file string) state.Evidence {
		return state.Evidence{Implements: []state.Place{{File: file, Line: 1, End: 2}}}
	}
	bookings := &state.State{
		Project: state.Ident{ID: "hotel-bookings", Name: "Hotel Bookings"}, Product: hotel,
		Capabilities: []state.Capability{
			{ID: "check-out", File: "check-out.md", Name: "Check out", Stability: "beta", Evidence: evidence("src/desk.ts")},
			{ID: "room-booking", File: "room-booking.md", Name: "Book a room", Stability: "ga"},
		},
	}
	billing := &state.State{
		Project: state.Ident{ID: "hotel-billing", Name: "Hotel Billing"}, Product: hotel,
		Capabilities:  []state.Capability{{ID: "send-invoice", File: "send-invoice.md", Name: "Send an invoice", Stability: "alpha"}},
		Contributions: []state.Contribution{{File: "contributions/check-out.md", To: "capability:check-out", Body: "The bill is settled."}},
		Elsewhere:     []state.Elsewhere{{Ref: "capability:check-out", Evidence: evidence("src/pay.ts")}},
	}
	reads := NewReadService(func(context.Context) ([]*state.State, error) { return []*state.State{bookings, billing}, nil })

	v, err := reads.View(t.Context(), "hotel", Scope{Projects: []string{"hotel-billing"}})
	if err != nil {
		t.Fatal(err)
	}
	ids := func(caps []*combine.Capability) []string {
		var out []string
		for _, c := range caps {
			out = append(out, c.ID)
		}
		slices.Sort(out)
		return out
	}
	if got, want := ids(v.Capabilities), []string{"check-out", "send-invoice"}; !slices.Equal(got, want) {
		t.Fatalf("billing's view has %v, want %v: its own and what it contributes to", got, want)
	}
	c := v.Capability("check-out")
	if c.Project != "hotel-bookings" || c.Stability != "beta" {
		t.Errorf("check-out is %s's, at %s, want it as bookings declares it", c.Project, c.Stability)
	}
	if len(c.From) != 2 || c.From[1].Project != "hotel-billing" || c.From[1].Body != "The bill is settled." {
		t.Errorf("check-out is from %+v, want bookings' declaration, then billing's part", c.From)
	}
	if got := c.Evidence.Implements; len(got) != 1 || got[0].Project != "hotel-billing" {
		t.Errorf("check-out's evidence = %+v, want billing's alone", got)
	}

	whole, err := reads.View(t.Context(), "hotel", Scope{})
	if err != nil {
		t.Fatal(err)
	}
	part, err := whole.Within("project:hotel-billing")
	if err != nil {
		t.Fatal(err)
	}
	if got, want := ids(part), []string{"check-out", "send-invoice"}; !slices.Equal(got, want) {
		t.Errorf("billing's part of the product = %v, want %v", got, want)
	}
}
