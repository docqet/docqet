package derive

import (
	"cmp"
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// StableDependencies is the outcome a capability's level expects from
// Alpha: that it depends on nothing less stable than itself.
const StableDependencies = "outcome:security/alpha/stable-dependencies"

// DependencyImpact and DependencyReach are what a change in a capability
// it depends on would cost one depending on it: a little, for most who use
// it. Nobody rates them, so every unstable dependency has the same.
const (
	DependencyImpact = "inconvenient"
	DependencyReach  = "most"
)

// DependencyLikelihoods is how likely a capability is to change under one
// depending on it, by its level: a draft isn't built yet, a Prototype may
// change at any time, an Alpha may still break, and a Beta stays
// non-breaking.
var DependencyLikelihoods = map[string]string{
	combine.Draft: "certain",
	"prototype":   "expected",
	"alpha":       "possible",
	"beta":        "unlikely",
}

// UnstableDependency is a capability, On, that one at Alpha or later,
// Capability, depends on while it's at a lower level, with what's at stake
// in it there: scored as a gap is, with the fixed impact and reach, and
// the likelihood of On's level.
type UnstableDependency struct {
	Capability *combine.Capability
	On         *combine.Capability
	Likelihood string
	Risk       RiskOn
}

// DependsOn returns the capabilities a capability depends on that are
// known, in the order it names them.
func DependsOn(p *combine.Product, c *combine.Capability) []*combine.Capability {
	return CapabilitiesByID(p, c.DependsOn)
}

// UnstableDependenciesOf returns each capability a capability depends on at
// a lower level than its own, riskiest first. A Prototype or a draft claims
// nothing about what it depends on, so it has none.
// docqet:implements capability:score-risk
func UnstableDependenciesOf(p *combine.Product, c *combine.Capability) []UnstableDependency {
	return unstableDependenciesAt(p, c, nil)
}

// unstableDependenciesAt is UnstableDependenciesOf with some capabilities,
// by ID, taken at another level, as if they were promoted.
func unstableDependenciesAt(p *combine.Product, c *combine.Capability, levels map[string]string) []UnstableDependency {
	if combine.Rank(c.Stability) < combine.Rank("alpha") {
		return nil
	}
	var out []UnstableDependency
	for _, on := range DependsOn(p, c) {
		level := on.Stability
		if l, ok := levels[on.ID]; ok {
			level = l
		}
		if combine.Rank(level) >= combine.Rank(c.Stability) {
			continue
		}
		likelihood := DependencyLikelihoods[level]
		r := rated{impact: DependencyImpact, likelihood: likelihood, reach: DependencyReach, affects: []string{StableDependencies}}
		out = append(out, UnstableDependency{Capability: c, On: on, Likelihood: likelihood, Risk: scoreRatedOn(p, r, c)})
	}
	slices.SortStableFunc(out, func(a, b UnstableDependency) int { return cmp.Compare(b.Risk.Raw, a.Risk.Raw) })
	return out
}

func dependencyKey(d UnstableDependency) string {
	return "depends-on:" + state.DocRef(state.TypeCapability, d.On.ID)
}
