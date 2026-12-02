package derive

import (
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// DecisionsByID returns the open decisions with ids, in order. Any that
// isn't there is left out.
func DecisionsByID(p *combine.Product, ids []string) []*combine.Decision {
	var out []*combine.Decision
	for _, id := range ids {
		if d := p.Decision(id); d != nil {
			out = append(out, d)
		}
	}
	return out
}

// DecisionsAffecting returns the open decisions that affect a gap or
// tradeoff, by its reference: what it waits on, or what reopens it.
// Affecting it never gives a decision risk.
func DecisionsAffecting(p *combine.Product, ref string) []*combine.Decision {
	var out []*combine.Decision
	for _, d := range p.Decisions {
		if slices.Contains(d.Affects, ref) {
			out = append(out, d)
		}
	}
	return out
}

// DecisionsOn returns the open decisions scored on a capability: its own,
// its feature's, its feature's area's, those of the mechanisms and
// components it's built on, and those of the personas, problems and
// constraints it serves, solves and follows, each once. Rated or not.
func DecisionsOn(p *combine.Product, c *combine.Capability) []*combine.Decision {
	ids := slices.Clone(c.Decisions)
	if c.Feature != nil {
		if f := p.Feature(*c.Feature); f != nil {
			ids = appendNew(ids, f.Decisions...)
			if f.Area != nil {
				if a := p.Area(*f.Area); a != nil {
					ids = appendNew(ids, a.Decisions...)
				}
			}
		}
	}
	for _, t := range BuiltOn(p, c) {
		ids = appendNew(ids, t.Decisions...)
	}
	for _, id := range c.Personas {
		if x := p.Persona(id); x != nil {
			ids = appendNew(ids, x.Decisions...)
		}
	}
	for _, id := range c.Solves {
		if x := p.Problem(id); x != nil {
			ids = appendNew(ids, x.Decisions...)
		}
	}
	for _, id := range c.Constraints {
		if x := p.Constraint(id); x != nil {
			ids = appendNew(ids, x.Decisions...)
		}
	}
	return DecisionsByID(p, ids)
}

// decisionRated is a rated decision's ratings, as a gap's are.
func decisionRated(d *combine.Decision) rated {
	return rated{impact: *d.Impact, likelihood: *d.Likelihood, reach: *d.Reach, affects: d.Affects}
}

// DecisionRiskOf returns what's at stake in an open decision's answer
// changing what people rely on now, scored on each capability the docs it's
// on cover, as a gap's risk is: the same scale, read about the change. It's
// nil for a decision that isn't rated, which has no risk.
// docqet:implements capability:score-risk
func DecisionRiskOf(p *combine.Product, d *combine.Decision) *Risk {
	if !d.Rated() {
		return nil
	}
	r := decisionRated(d)
	var on []RiskOn
	for _, c := range Covers(p, d.On) {
		on = append(on, scoreRatedOn(p, r, c))
	}
	risk := riskFrom(r, on)
	return &risk
}

// DecisionSpread is how the open decisions on some capabilities spread
// across the verdicts: how many rated ones fall in each, each at its
// highest score on those capabilities, as a gap's is in Across, and how
// many aren't rated, which have no risk.
type DecisionSpread struct {
	Counts  map[Verdict]int
	Unrated int
}

// DecisionSpreadOn returns how the open decisions on some capabilities
// spread across the verdicts: those scored on each, as DecisionsOn says,
// each counted once.
func DecisionSpreadOn(p *combine.Product, capabilities []*combine.Capability) DecisionSpread {
	within := map[string]bool{}
	for _, c := range capabilities {
		within[c.ID] = true
	}
	s := DecisionSpread{Counts: map[Verdict]int{}}
	for _, v := range Verdicts {
		s.Counts[v] = 0
	}
	seen := map[string]bool{}
	for _, c := range capabilities {
		for _, d := range DecisionsOn(p, c) {
			if seen[d.ID] {
				continue
			}
			seen[d.ID] = true
			risk := DecisionRiskOf(p, d)
			if risk == nil {
				s.Unrated++
				continue
			}
			score := 0
			for _, o := range risk.On {
				if within[o.Capability.ID] {
					score = o.Score
					break
				}
			}
			s.Counts[VerdictOf(score)]++
		}
	}
	return s
}

// GapRef and TradeoffRef are a gap's and a tradeoff's references, as a
// decision's affects names them.
func GapRef(g *combine.Gap) string { return state.DocRef(state.TypeGap, g.ID) }

// TradeoffRef is a tradeoff's reference.
func TradeoffRef(t *combine.Tradeoff) string { return state.DocRef(state.TypeTradeoff, t.ID) }
