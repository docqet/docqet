package derive

import (
	"cmp"
	"math"
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// Exposure is aggregated risk: what the gaps and rated decisions still open
// on some capabilities, and the less stable capabilities they depend on, put
// at stake together. Score is on risk's scale, 0 to
// 100, unrounded, or nil with nothing started. Capabilities is how many
// started ones it's worked out from. Band is the verdict it falls in, nil
// with nothing started. Unacceptable is whether any gap or decision is
// unacceptable on one of them, for readers to point out: it never changes
// the band. ExposedTo is what each of them is exposed to, those adding
// most to it first: one with nothing open on it isn't listed.
type Exposure struct {
	Score        *float64
	Capabilities int
	Band         *Verdict
	Unacceptable bool
	ExposedTo    []CapabilityExposure
}

// CapabilityExposure is what one started capability is exposed to: every
// gap, rated decision and unstable dependency on it, Open, riskiest first; Score, its exposure,
// led by the riskiest, 0 to 100, unrounded; and Weight, its weight in risk, which says
// how much it counts among others.
type CapabilityExposure struct {
	Capability *combine.Capability
	Open       []OpenOn
	Score      float64
	Weight     float64
}

// OpenOn is one gap, rated decision or unstable dependency on a
// capability, Gap, Decision or Dependency, with its raw score and its score
// there.
type OpenOn struct {
	Gap        *combine.Gap
	Decision   *combine.Decision
	Dependency *UnstableDependency
	Raw        float64
	Score      int
}

// exposedTo is one gap, rated decision or unstable dependency scored on a
// capability, by its key: its reference, or for a dependency, depends-on:
// and the reference of what it depends on.
type exposedTo struct {
	key        string
	gap        *combine.Gap
	decision   *combine.Decision
	dependency *UnstableDependency
	on         RiskOn
}

// exposedOn returns every gap, rated decision and unstable dependency
// scored on a capability, riskiest first: its own gaps and those of what
// it's built on, then the rated decisions that count on it, then what it
// depends on at a lower level, among equals. levels takes some
// capabilities, by ID, at another level, as if they were promoted.
func exposedOn(p *combine.Product, c *combine.Capability, levels map[string]string) []exposedTo {
	var out []exposedTo
	for _, g := range GapsOn(p, c) {
		out = append(out, exposedTo{key: GapRef(g), gap: g, on: scoreOn(p, g, c)})
	}
	for _, d := range DecisionsOn(p, c) {
		if d.Rated() {
			out = append(out, exposedTo{key: decisionRef(d), decision: d, on: scoreRatedOn(p, decisionRated(d), c)})
		}
	}
	for _, d := range unstableDependenciesAt(p, c, levels) {
		out = append(out, exposedTo{key: dependencyKey(d), dependency: &d, on: d.Risk})
	}
	slices.SortStableFunc(out, func(a, b exposedTo) int { return cmp.Compare(b.on.Raw, a.on.Raw) })
	return out
}

// dependencyOn returns the ID of the capability an unstable dependency is
// on, or "" for a gap or decision.
func (e exposedTo) dependencyOn() string {
	if e.dependency == nil {
		return ""
	}
	return e.dependency.On.ID
}

func decisionRef(d *combine.Decision) string { return state.DocRef(state.TypeDecision, d.ID) }

// capabilityShare is what one started capability adds to its group's
// maturity and exposure: its level's score and weight in maturity, its
// weight in risk, and every gap and rated decision open on it, riskiest
// first.
type capabilityShare struct {
	capability       *combine.Capability
	score, matWeight float64
	weight           float64
	open             []exposedTo
}

// exposure is the capability's exposure, 0 to 1, led by its riskiest gap or
// decision: that one's score, and its verdict its band, with the others
// filling the rest of that band toward its top, by their scores combined, 1
// − Π(1 − score), and never past it. One alone is its own score, one scored
// 0 adds nothing, and it's never in a worse verdict than the riskiest.
// Scores are unrounded.
func (c capabilityShare) exposure() float64 {
	if len(c.open) == 0 {
		return 0
	}
	riskiest := scaled(c.open[0].on.Raw)
	left := 1.0
	for _, e := range c.open[1:] {
		left *= 1 - scaled(e.on.Raw)/100
	}
	return (riskiest + max(0, bandTop(riskiest)-riskiest)*(1-left)) / 100
}

// bandTop returns where the verdict an unrounded score falls in ends: just
// short of where the next starts, so anything below it rounds into the same
// verdict, or 100 for unacceptable.
func bandTop(score float64) float64 {
	switch VerdictOf(int(math.Round(score))) {
	case Acceptable:
		return float64(VerdictFrom[Tolerable]) - 0.5
	case Tolerable:
		return float64(VerdictFrom[Unacceptable]) - 0.5
	}
	return 100
}

// without returns the share with a gap or decision, by its key, closed or
// answered.
func (c capabilityShare) without(key string) capabilityShare {
	c.open = slices.DeleteFunc(slices.Clone(c.open), func(e exposedTo) bool { return e.key == key })
	return c
}

// shareOfCapability returns what a started capability adds, at its level,
// or false for a draft, which adds nothing.
func shareOfCapability(p *combine.Product, c *combine.Capability) (capabilityShare, bool) {
	return shareAt(p, c, nil)
}

// shareAt is shareOfCapability with some capabilities, by ID, taken at
// another level, as if they were promoted: the capability itself, and what
// it depends on.
func shareAt(p *combine.Product, c *combine.Capability, levels map[string]string) (capabilityShare, bool) {
	if l, ok := levels[c.ID]; ok && l != c.Stability {
		at := *c
		at.Stability = l
		c = &at
	}
	s, ok := MaturityLevels[c.Stability]
	if !ok {
		return capabilityShare{}, false
	}
	return capabilityShare{
		capability: c,
		score:      float64(s.Score),
		matWeight:  float64(s.Weight),
		weight:     RiskWeights[c.Stability],
		open:       exposedOn(p, c, levels),
	}, true
}

// sharesOf returns what each started capability adds, in order.
func sharesOf(p *combine.Product, capabilities []*combine.Capability) []capabilityShare {
	var parts []capabilityShare
	for _, c := range capabilities {
		if part, ok := shareOfCapability(p, c); ok {
			parts = append(parts, part)
		}
	}
	return parts
}

// ExposureOf returns the exposure of some capabilities, as of a feature,
// area, project or persona. A capability's exposure is led by the riskiest
// gap, rated decision or unstable dependency on it: its own gap, one that
// counts on it, one on what it's built on, or a capability it depends on at
// a lower level: that one's score, with the others filling its verdict's
// band toward its top, never past it. It counts with its level's weight in
// risk. Drafts don't count. Several are averaged, and the band is the
// verdict the rounded average falls in, so it always agrees with the score:
// one bad capability among many is a small share, which Unacceptable and
// ExposedTo still point out.
// docqet:implements capability:roll-up-exposure
func ExposureOf(p *combine.Product, capabilities []*combine.Capability) Exposure {
	return exposureOf(sharesOf(p, capabilities))
}

func exposureOf(parts []capabilityShare) Exposure {
	e := Exposure{Capabilities: len(parts)}
	exposed, weights := 0.0, 0.0
	for _, c := range parts {
		exposed += c.weight * c.exposure()
		weights += c.weight
		if len(c.open) == 0 {
			continue
		}
		x := CapabilityExposure{Capability: c.capability, Score: c.exposure() * 100, Weight: c.weight}
		for _, o := range c.open {
			if o.on.Raw > 0 && VerdictOf(o.on.Score) == Unacceptable {
				e.Unacceptable = true
			}
			x.Open = append(x.Open, OpenOn{Gap: o.gap, Decision: o.decision, Dependency: o.dependency, Raw: o.on.Raw, Score: o.on.Score})
		}
		e.ExposedTo = append(e.ExposedTo, x)
	}
	slices.SortStableFunc(e.ExposedTo, func(a, b CapabilityExposure) int {
		return cmp.Compare(b.Weight*b.Score, a.Weight*a.Score)
	})
	if weights == 0 {
		return e
	}
	score := exposed / weights * 100
	e.Score = &score
	// docqet:tradeoff tradeoff:exposure-averages-the-whole
	band := VerdictOf(int(math.Round(score)))
	e.Band = &band
	return e
}
