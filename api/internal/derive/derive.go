// Package derive works out the figures nobody writes down from a combined
// product: maturity and its bands, each gap's risk and verdict, exposure,
// readiness, and its steps. They're the understanding area's
// concepts, worked out as the UI works them out, with its numbers. It's pure: what it returns
// depends only on the product it's given.
//
// A figure for some capabilities, such as an area's or a persona's
// readiness, takes the capabilities it counts, so what's showing is decided
// before it: by which projects and initiative were combined, and by which
// capabilities are passed in.
package derive

import (
	"slices"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/state"
)

// started reports whether level is a stability level, not a draft. Only
// started capabilities count toward a figure.
// docqet:implements rule:drafts-claim-nothing
func started(level string) bool {
	return combine.Rank(level) > 0
}

// AppliesAt reports whether an expected outcome applies at level: from its
// own level up, through Until where it has one. A draft claims none.
func AppliesAt(o state.Outcome, level string) bool {
	if !started(level) {
		return false
	}
	r := combine.Rank(level)
	return combine.Rank(o.Level) <= r && (o.Until == nil || combine.Rank(*o.Until) >= r)
}

// NextLevel returns the level after level: Prototype after a draft, or ""
// after GA.
func NextLevel(level string) string {
	r := max(combine.Rank(level), 0)
	if r < len(state.Levels) {
		return state.Levels[r]
	}
	return ""
}

// OutcomesOf returns every outcome of a quality, in level order.
func OutcomesOf(q *state.Quality) []state.Outcome {
	var outcomes []state.Outcome
	for _, l := range q.Levels {
		outcomes = append(outcomes, l.Outcomes...)
	}
	return outcomes
}

// ExpectedOutcome returns an expected outcome by its reference,
// outcome:<quality>/<level>/<id>, with its quality, or nils when the rubric
// has none.
func ExpectedOutcome(rubric *state.Rubric, id string) (*state.Outcome, *state.Quality) {
	if rubric == nil {
		return nil, nil
	}
	for qi := range rubric.Qualities {
		q := &rubric.Qualities[qi]
		for li := range q.Levels {
			for oi := range q.Levels[li].Outcomes {
				if o := &q.Levels[li].Outcomes[oi]; o.ID == id {
					return o, q
				}
			}
		}
	}
	return nil, nil
}

// CapabilitiesByID returns the capabilities with ids, in the order given,
// leaving out any not showing.
func CapabilitiesByID(p *combine.Product, ids []string) []*combine.Capability {
	var out []*combine.Capability
	for _, id := range ids {
		if c := p.Capability(id); c != nil {
			out = append(out, c)
		}
	}
	return out
}

// AreaCapabilities returns every capability in an area's features, each
// once.
func AreaCapabilities(p *combine.Product, a *combine.Area) []*combine.Capability {
	var ids []string
	for _, id := range a.Features {
		if f := p.Feature(id); f != nil {
			ids = appendNew(ids, f.Capabilities...)
		}
	}
	return CapabilitiesByID(p, ids)
}

// PersonaCapabilities returns the capabilities a persona uses: what a
// figure for the persona counts.
func PersonaCapabilities(p *combine.Product, persona *combine.Persona) []*combine.Capability {
	return CapabilitiesByID(p, persona.Capabilities)
}

// ProblemCapabilities returns the capabilities that solve a problem: what a
// figure for the problem counts.
func ProblemCapabilities(p *combine.Product, problem *combine.Problem) []*combine.Capability {
	return CapabilitiesByID(p, problem.Capabilities)
}

// EntryCapabilities returns the capabilities that use an entry or anything
// within it, at any depth.
// docqet:implements capability:view-entries
func EntryCapabilities(p *combine.Product, entry *combine.Entry) []*combine.Capability {
	var ids []string
	seen := map[string]bool{}
	next := []string{entry.ID}
	for len(next) > 0 {
		e := p.Entry(next[0])
		next = next[1:]
		if e == nil || seen[e.ID] {
			continue
		}
		seen[e.ID] = true
		ids = appendNew(ids, e.Capabilities...)
		next = append(next, e.Parts...)
	}
	return CapabilitiesByID(p, ids)
}

// PersonaCapabilitiesIn returns the capabilities in a feature a persona
// uses: what a figure for the feature, for that persona, counts.
func PersonaCapabilitiesIn(p *combine.Product, persona *combine.Persona, f *combine.Feature) []*combine.Capability {
	var ids []string
	for _, id := range f.Capabilities {
		if slices.Contains(persona.Capabilities, id) {
			ids = append(ids, id)
		}
	}
	return CapabilitiesByID(p, ids)
}

// appendNew appends what isn't in list yet, keeping the order.
func appendNew(list []string, ids ...string) []string {
	for _, id := range ids {
		if !slices.Contains(list, id) {
			list = append(list, id)
		}
	}
	return list
}
