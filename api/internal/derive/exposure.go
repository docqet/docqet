package derive

import (
	"cmp"
	"math"
	"slices"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/state"
)

// Exposure is aggregated risk: what the gaps and rated decisions still open
// on some capabilities put at stake together. Score is on risk's scale, 0 to
// 100, unrounded, or nil with nothing started: the share at stake of each
// capability, weighed by what its level declares, turned back onto the
// scale. Capabilities
// is how many started ones it's worked out from. Band is the verdict it
// falls in, nil with nothing started. Unacceptable is whether any gap or
// decision is unacceptable on one of them, for readers to point out: it
// never changes the band. ExposedTo is what each of them is exposed to,
// those adding most to it first: one with nothing open on it isn't listed.
type Exposure struct {
	Score        *float64
	Capabilities int
	Band         *Verdict
	Unacceptable bool
	ExposedTo    []CapabilityExposure
}

// CapabilityExposure is what one started capability is exposed to: every
// gap and rated decision on it, Open, riskiest first; Share, the share of
// what it earns they put at stake together, 0 to 1, led by the riskiest;
// Score, that share on risk's scale, unrounded; and Declared, what its level
// declares, which is what it weighs among others.
type CapabilityExposure struct {
	Capability *combine.Capability
	Open       []OpenOn
	Score      float64
	Share      float64
	Declared   float64
}

// OpenOn is one gap or rated decision on a capability, Gap or Decision,
// with its score, unrounded, the same wherever it shows.
type OpenOn struct {
	Gap      *combine.Gap
	Decision *combine.Decision
	Score    float64
}

// exposedTo is one gap or rated decision scored on a capability, by its
// key, its reference.
type exposedTo struct {
	key      string
	gap      *combine.Gap
	decision *combine.Decision
	score    float64
}

// exposedOn returns every gap and rated decision on a capability, riskiest
// first: its own gaps and those of what it's built on, then the rated
// decisions that count on it, among equals.
func exposedOn(p *combine.Product, c *combine.Capability) []exposedTo {
	var out []exposedTo
	for _, g := range GapsOn(p, c) {
		out = append(out, exposedTo{key: GapRef(g), gap: g, score: severity(g.Impact, g.Likelihood, g.Reach)})
	}
	for _, d := range DecisionsOn(p, c) {
		if d.Rated() {
			out = append(out, exposedTo{key: decisionRef(d), decision: d, score: severity(*d.Impact, *d.Likelihood, *d.Reach)})
		}
	}
	slices.SortStableFunc(out, func(a, b exposedTo) int { return cmp.Compare(b.score, a.score) })
	return out
}

func decisionRef(d *combine.Decision) string { return state.DocRef(state.TypeDecision, d.ID) }

// capabilityShare is what one started capability adds to its group's
// maturity, exposure and readiness: every gap and rated decision open on it,
// riskiest first, the outcomes its level expects that what's open on it
// leaves short, and how many outcomes the rubric first expects at each
// level.
type capabilityShare struct {
	capability *combine.Capability
	open       []exposedTo
	short      []shortfall
	first      map[string]int
}

// earned is what the capability earns of what its level declares, 0 to 100.
func (c capabilityShare) earned() float64 {
	return earned(c.capability.Stability, c.first, c.short)
}

// declared is what the capability's level declares, as if every outcome it
// expects were met.
func (c capabilityShare) declared() float64 {
	return Declared[c.capability.Stability]
}

// share is the share of what the capability earns that what's open on it
// puts at stake, 0 to 1, led by its riskiest gap or decision: every one of
// them, the riskiest too, takes its share of what's left of the riskiest's
// verdict's band, top × (1 − Π(1 − share ÷ top)). One alone is its own
// share, it never reaches the band's top, so it's never in a worse verdict
// than the riskiest, and each one adds something, so closing any of them
// takes something off.
// docqet:implements rule:riskiest-leads-exposure rule:lowering-risk-raises-readiness
func (c capabilityShare) share() float64 {
	if len(c.open) == 0 {
		return 0
	}
	top := bandTop(c.open[0].score)
	left := 1.0
	for _, e := range c.open {
		left *= 1 - AtStake(e.score)/top
	}
	return top * (1 - left)
}

// bandTop returns the share at stake where the verdict a score falls in
// ends: just short of where the next starts, so anything below it rounds
// into the same verdict, or all of it for unacceptable.
func bandTop(score float64) float64 {
	switch VerdictOf(int(math.Round(score))) {
	case Acceptable:
		return AtStake(float64(VerdictFrom[Tolerable]) - 0.5)
	case Tolerable:
		return AtStake(float64(VerdictFrom[Unacceptable]) - 0.5)
	}
	return 1
}

// without returns the share with a gap or decision, by its key, closed or
// answered: off what it's exposed to, and off every outcome it left short.
func (c capabilityShare) without(key string) capabilityShare {
	c.open = slices.DeleteFunc(slices.Clone(c.open), func(e exposedTo) bool { return e.key == key })
	short := make([]shortfall, 0, len(c.short))
	for _, s := range c.short {
		s.by = slices.DeleteFunc(slices.Clone(s.by), func(e exposedTo) bool { return e.key == key })
		short = append(short, s)
	}
	c.short = short
	return c
}

// settled returns the share with nothing open on it: nothing exposed, and
// every outcome met.
func (c capabilityShare) settled() capabilityShare {
	c.open, c.short = nil, nil
	return c
}

// shareOfCapability returns what a started capability adds, at its level,
// or false for a draft, which adds nothing.
func shareOfCapability(p *combine.Product, c *combine.Capability) (capabilityShare, bool) {
	return shareAt(p, c, c.Stability)
}

// shareAt is shareOfCapability with the capability taken at another level,
// as if it were promoted.
func shareAt(p *combine.Product, c *combine.Capability, level string) (capabilityShare, bool) {
	if level != c.Stability {
		at := *c
		at.Stability = level
		c = &at
	}
	if _, ok := Declared[c.Stability]; !ok {
		return capabilityShare{}, false
	}
	return capabilityShare{
		capability: c,
		open:       exposedOn(p, c),
		short:      shortfallsOf(p, c),
		first:      firstExpected(p.Rubric),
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
// gap or rated decision on it, its own, one that counts on it, or one on
// what it's built on: that one's share at stake, with the others filling
// its verdict's band toward its top, never reaching it. Drafts don't count.
// Several capabilities' shares are averaged, each weighed by what its level
// declares, so risk counts for more on stable work, and turned back onto
// risk's scale, and the band is the verdict
// the rounded score falls in, so it always agrees with the score: one bad
// capability among many is a small share, which Unacceptable and ExposedTo
// still point out.
// docqet:implements capability:roll-up-exposure
func ExposureOf(p *combine.Product, capabilities []*combine.Capability) Exposure {
	return exposureOf(sharesOf(p, capabilities))
}

// docqet:implements rule:risk-weighs-more-on-stable-work rule:roll-ups-come-from-capabilities
func exposureOf(parts []capabilityShare) Exposure {
	e := Exposure{Capabilities: len(parts)}
	exposed, weights := 0.0, 0.0
	for _, c := range parts {
		share, declared := c.share(), c.declared()
		exposed += declared * share
		weights += declared
		if len(c.open) == 0 {
			continue
		}
		x := CapabilityExposure{Capability: c.capability, Score: scoreOf(share), Share: share, Declared: declared}
		for _, o := range c.open {
			if VerdictOf(int(math.Round(o.score))) == Unacceptable {
				e.Unacceptable = true
			}
			x.Open = append(x.Open, OpenOn{Gap: o.gap, Decision: o.decision, Score: o.score})
		}
		e.ExposedTo = append(e.ExposedTo, x)
	}
	slices.SortStableFunc(e.ExposedTo, func(a, b CapabilityExposure) int {
		return cmp.Compare(b.Declared*b.Share, a.Declared*a.Share)
	})
	if weights == 0 {
		return e
	}
	score := scoreOf(exposed / weights)
	e.Score = &score
	// docqet:tradeoff tradeoff:exposure-averages-the-whole
	band := VerdictOf(int(math.Round(score)))
	e.Band = &band
	return e
}
