package derive

import (
	"cmp"
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// RiskBand is a quarter of the exposure scale: how much the gaps and rated
// decisions still open on some capabilities put at stake.
type RiskBand struct {
	ID   string
	From float64
	Name string
	Says string
}

// RiskBands are exposure's quarters, from the lowest.
var RiskBands = []RiskBand{
	{ID: "low", From: 0, Name: "Low", Says: "Little is at stake in what's open on it."},
	{ID: "minor", From: 25, Name: "Minor", Says: "What's open on it could cost people a little, or seldom."},
	{ID: "moderate", From: 50, Name: "Moderate", Says: "Some of what's open on it could cost people if it bites or changes."},
	{ID: "high", From: 75, Name: "High", Says: "What's open on it is likely to cost people, or to cost them a lot."},
}

// Exposure is what the gaps and rated decisions still open on some
// capabilities put at stake together, 0 to 100, unrounded, or nil with
// nothing started. Capabilities is how many started ones it's worked out
// from. Band is nil with nothing started. Unacceptable is whether any gap or
// decision is unacceptable on one of them. ExposedTo is what each of them is
// exposed to, those adding most to it first: one with nothing open on it
// isn't listed.
type Exposure struct {
	Percent      *float64
	Capabilities int
	Band         *RiskBand
	Unacceptable bool
	ExposedTo    []CapabilityExposure
}

// CapabilityExposure is what one started capability is exposed to: its
// riskiest gap or rated decision, Gap or Decision, and its raw score there;
// Most, the most the capability could be exposed to; and Weight, its weight
// in risk, which says how much it counts among others. Tied is whether
// another gap or decision on it scores the same, so closing or answering
// this one alone wouldn't lower it.
type CapabilityExposure struct {
	Capability *combine.Capability
	Gap        *combine.Gap
	Decision   *combine.Decision
	Raw        float64
	Most       float64
	Weight     float64
	Tied       bool
}

// Percent is the capability's exposure: its riskiest's share of the most it
// could be exposed to, 0 to 100.
func (c CapabilityExposure) Percent() float64 { return c.Raw / c.Most * 100 }

// exposedTo is one gap or rated decision scored on a capability, by its
// key: its reference.
type exposedTo struct {
	key      string
	gap      *combine.Gap
	decision *combine.Decision
	on       RiskOn
}

// exposedOn returns every gap and rated decision scored on a capability:
// its own gaps and those of what it's built on, then the rated decisions
// that count on it.
func exposedOn(p *combine.Product, c *combine.Capability) []exposedTo {
	var out []exposedTo
	for _, g := range GapsOn(p, c) {
		out = append(out, exposedTo{key: GapRef(g), gap: g, on: scoreOn(p, g, c)})
	}
	for _, d := range DecisionsOn(p, c) {
		if d.Rated() {
			out = append(out, exposedTo{key: state.DocRef(state.TypeDecision, d.ID), decision: d, on: scoreRatedOn(p, decisionRated(d), c)})
		}
	}
	return out
}

// capabilityShare is what one started capability adds to its group's
// maturity and exposure: its level's score and weight in maturity, its
// weight in risk and the most it could be exposed to, and the two riskiest
// things it's exposed to, so the exposure left once the riskiest is closed
// or answered is known. riskiest and next have no key when there's nothing.
type capabilityShare struct {
	capability       *combine.Capability
	score, matWeight float64
	weight, most     float64
	riskiest, next   exposedTo
}

// exposure is the capability's share of the most it could be exposed to.
func (c capabilityShare) exposure() float64 {
	return c.riskiest.on.Raw / c.most
}

// partOfCapability returns what a started capability adds, at its level in
// short, or false for a draft, which adds nothing.
func shareOfCapability(p *combine.Product, c *combine.Capability) (capabilityShare, bool) {
	s, ok := MaturityLevels[c.Stability]
	if !ok {
		return capabilityShare{}, false
	}
	part := capabilityShare{
		capability: c,
		score:      float64(s.Score),
		matWeight:  float64(s.Weight),
		weight:     RiskWeights[c.Stability],
		most:       ImpactSteps["damaging"] * RiskWeights[c.Stability] * ClaimFactors[c.Stability],
	}
	for _, e := range exposedOn(p, c) {
		switch {
		case part.riskiest.key == "" || e.on.Raw > part.riskiest.on.Raw:
			part.next, part.riskiest = part.riskiest, e
		case part.next.key == "" || e.on.Raw > part.next.on.Raw:
			part.next = e
		}
	}
	return part, true
}

// partsOf returns what each started capability adds, in order.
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
// area, project or persona. The most a capability could be exposed to is a
// certain damaging gap reaching all that breaks a claim its level makes. Its
// exposure is the share of that of its riskiest gap or rated decision, its
// own, one that counts on it, or one on what it's built on, and it counts
// with its level's weight in risk, at its level in short. Drafts don't
// count. Its band is the quarter it falls in, from its unrounded percent,
// and at least moderate while any gap or decision is unacceptable on one of
// them.
// docqet:implements capability:roll-up-exposure
func ExposureOf(p *combine.Product, capabilities []*combine.Capability) Exposure {
	return exposureOf(sharesOf(p, capabilities))
}

func exposureOf(parts []capabilityShare) Exposure {
	e := Exposure{Capabilities: len(parts)}
	exposed, weights := 0.0, 0.0
	for _, c := range parts {
		if c.riskiest.on.Raw > 0 && VerdictOf(c.riskiest.on.Score) == Unacceptable {
			e.Unacceptable = true
		}
		exposed += c.weight * c.exposure()
		weights += c.weight
		if c.riskiest.key != "" {
			e.ExposedTo = append(e.ExposedTo, CapabilityExposure{
				Capability: c.capability,
				Gap:        c.riskiest.gap,
				Decision:   c.riskiest.decision,
				Raw:        c.riskiest.on.Raw,
				Most:       c.most,
				Weight:     c.weight,
				Tied:       c.next.key != "" && c.next.on.Raw == c.riskiest.on.Raw,
			})
		}
	}
	slices.SortStableFunc(e.ExposedTo, func(a, b CapabilityExposure) int {
		return cmp.Compare(b.Weight*b.Percent(), a.Weight*a.Percent())
	})
	if weights == 0 {
		return e
	}
	percent := exposed / weights * 100
	e.Percent = &percent
	band := RiskBands[0]
	for _, b := range RiskBands {
		if percent >= b.From {
			band = b
		}
	}
	if e.Unacceptable && band.From < RiskBands[2].From {
		band = RiskBands[2]
	}
	e.Band = &band
	return e
}
