package derive_test

import (
	"testing"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/index"
	"github.com/docqet/docqet/internal/state"
)

// product returns a product of capabilities, each by ID at its level,
// depending on those dependsOn lists for it.
func product(t *testing.T, levels map[string]string, dependsOn map[string][]string) *combine.Product {
	t.Helper()
	r, err := index.Rubric()
	if err != nil {
		t.Fatal(err)
	}
	st := &state.State{Rubric: r}
	for id, level := range levels {
		st.Capabilities = append(st.Capabilities, state.Capability{
			ID: id, File: id + ".md", Name: id, Stability: level, DependsOn: dependsOn[id],
		})
	}
	return combine.Combine([]*state.State{st})
}

// docqet:verifies capability:score-risk
func TestUnstableDependencies(t *testing.T) {
	tests := []struct {
		name      string
		level, on string
		want      int // its score, or -1 for none
	}{
		{name: "an Alpha on a Prototype", level: "alpha", on: "prototype", want: 22},
		{name: "a Beta on a Prototype", level: "beta", on: "prototype", want: 36},
		{name: "a Beta on an Alpha", level: "beta", on: "alpha", want: 22},
		{name: "a GA on a Prototype", level: "ga", on: "prototype", want: 56},
		{name: "a GA on an Alpha", level: "ga", on: "alpha", want: 42},
		{name: "a GA on a Beta", level: "ga", on: "beta", want: 18},
		{name: "an Alpha on a draft", level: "alpha", on: "draft", want: 32},
		{name: "on the same level", level: "beta", on: "beta", want: -1},
		{name: "on a higher level", level: "alpha", on: "ga", want: -1},
		{name: "a Prototype claims nothing about it", level: "prototype", on: "draft", want: -1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := product(t, map[string]string{"check-in": tt.level, "room-booking": tt.on}, map[string][]string{"check-in": {"capability:room-booking"}})
			c := p.Capability("check-in")
			deps := derive.UnstableDependenciesOf(p, c)
			if tt.want < 0 {
				if len(deps) != 0 {
					t.Fatalf("unstable dependencies = %d, want none", len(deps))
				}
				return
			}
			if len(deps) != 1 {
				t.Fatalf("unstable dependencies = %d, want 1", len(deps))
			}
			if got := deps[0].Risk.Score; got != tt.want {
				t.Errorf("score = %d, want %d", got, tt.want)
			}
			if !deps[0].Risk.Claim {
				t.Error("it doesn't break stable-dependencies, want it to")
			}

			e := derive.ExposureOf(p, []*combine.Capability{c})
			if e.Score == nil || int(*e.Score+0.5) != tt.want {
				t.Errorf("exposure = %v, want %d, its one dependency's score", e.Score, tt.want)
			}
			for _, q := range p.Rubric.Qualities {
				for _, o := range derive.OutcomesOf(&q) {
					if o.ID == derive.StableDependencies {
						if s := derive.OutcomeStandingOf(p, c, o).Standing; s != derive.StandingDependency {
							t.Errorf("stable-dependencies stands %q, want %q", s, derive.StandingDependency)
						}
					}
				}
			}
		})
	}
}

// Promoting what a capability depends on is a step that lowers its
// exposure, and an unstable dependency is never a step of its own.
// docqet:verifies capability:find-the-next-step
func TestPromotingWhatIsDependedOn(t *testing.T) {
	p := product(t, map[string]string{"check-in": "beta", "room-booking": "alpha"}, map[string][]string{"check-in": {"capability:room-booking"}})
	r := derive.ReadinessOf(p, p.Capabilities, derive.ByStep)
	var promoteBooking *derive.Step
	for i, s := range r.Steps {
		if s.Kind == derive.Close || s.Kind == derive.Answer {
			t.Errorf("step %d closes or answers something, want only promotions", i)
		}
		if s.Kind == derive.Promote && s.Capability.ID == "room-booking" {
			promoteBooking = &r.Steps[i]
		}
	}
	if promoteBooking == nil {
		t.Fatal("no step promotes room-booking")
	}
	if promoteBooking.Exposure != 0 {
		t.Errorf("exposure after promoting room-booking = %v, want 0: check-in no longer depends on anything less stable", promoteBooking.Exposure)
	}
}
