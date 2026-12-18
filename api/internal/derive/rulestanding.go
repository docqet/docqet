package derive

import (
	"slices"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/state"
)

// RuleStanding is whether a capability, mechanism or component holds to a rule
// it follows, or a feature to one its area does.
type RuleStanding string

// The standings a doc can have on a rule: not yet, when one of its gaps names
// the rule; with evidence, when something verifies or implements the rule
// there; or on trust, when nothing says either way. A gap wins over evidence,
// since a rule's evidence can be about everything that follows it.
const (
	RuleGap      RuleStanding = "gap"
	RuleEvidence RuleStanding = "evidence"
	RuleTrust    RuleStanding = "trust"
)

// CapabilityRuleStanding returns whether a capability holds to a rule it
// follows. Following a rule claims it holds, so on trust is the usual
// standing, not a warning.
func CapabilityRuleStanding(p *combine.Product, c *combine.Capability, r *combine.Rule) RuleStanding {
	return standingOn(r, c.Gaps, placeOf(p, c))
}

// TechnicalRuleStanding returns whether a mechanism or component holds to a
// rule it follows. A scope names only product docs, so evidence with one is
// never about either.
func TechnicalRuleStanding(t *combine.Technical, r *combine.Rule) RuleStanding {
	return standingOn(r, t.Gaps, nil)
}

// FeatureRuleStanding returns whether a feature holds to a rule its area
// follows for every feature in it, taking the feature as a whole: a gap on any
// of its capabilities says it doesn't, and evidence for any of them that it
// does. ok is false when nothing in it has started, since a draft claims
// nothing.
// docqet:implements capability:see-which-features-keep-to-an-areas-rules rule:drafts-claim-nothing
func FeatureRuleStanding(p *combine.Product, f *combine.Feature, r *combine.Rule) (standing RuleStanding, ok bool) {
	about := []string{state.DocRef(state.TypeFeature, f.ID)}
	if f.Area != nil {
		about = append(about, state.DocRef(state.TypeArea, *f.Area))
	}
	var gaps []string
	for _, c := range CapabilitiesByID(p, f.Capabilities) {
		if started(c.Stability) {
			ok = true
			gaps = append(gaps, c.Gaps...)
			about = append(about, state.DocRef(state.TypeCapability, c.ID))
		}
	}
	if !ok {
		return "", false
	}
	return standingOn(r, gaps, about), true
}

// standingOn is the standing on a rule of something with gaps, by ID, where
// evidence whose scope names any of about, by reference, is about it.
func standingOn(r *combine.Rule, gaps, about []string) RuleStanding {
	if slices.ContainsFunc(r.Gaps, func(id string) bool { return slices.Contains(gaps, id) }) {
		return RuleGap
	}
	covers := func(pl combine.Place) bool { return inScope(pl, about) }
	if slices.ContainsFunc(r.Evidence.Implements, covers) || slices.ContainsFunc(r.Evidence.Verifies, covers) {
		return RuleEvidence
	}
	return RuleTrust
}

// inScope reports whether a piece of a rule's evidence is about something that
// about names, by reference, with what it's within. Evidence with no scope is
// about everything that follows the rule.
func inScope(pl combine.Place, about []string) bool {
	return len(pl.Scope) == 0 || slices.ContainsFunc(pl.Scope, func(ref string) bool { return slices.Contains(about, ref) })
}

// CoversCapability reports whether a piece of a rule's evidence is about a
// capability: it has no scope, or one that names it, its feature or its area.
func CoversCapability(p *combine.Product, c *combine.Capability, pl combine.Place) bool {
	return inScope(pl, placeOf(p, c))
}

// placeOf is a capability and what it's in, by reference: itself, its feature
// and its feature's area.
func placeOf(p *combine.Product, c *combine.Capability) []string {
	out := []string{state.DocRef(state.TypeCapability, c.ID)}
	if c.Feature == nil {
		return out
	}
	out = append(out, state.DocRef(state.TypeFeature, *c.Feature))
	if f := p.Feature(*c.Feature); f != nil && f.Area != nil {
		out = append(out, state.DocRef(state.TypeArea, *f.Area))
	}
	return out
}

// AreaRules returns the rules, by ID, a feature's area follows for every
// feature in it.
func AreaRules(p *combine.Product, f *combine.Feature) []string {
	if f == nil || f.Area == nil {
		return nil
	}
	if a := p.Area(*f.Area); a != nil {
		return a.Rules
	}
	return nil
}

// RulesThroughArea returns the rules, by ID, a capability's area follows for
// every feature in it, other than those it follows itself.
func RulesThroughArea(p *combine.Product, c *combine.Capability) []string {
	if c.Feature == nil {
		return nil
	}
	var out []string
	for _, id := range AreaRules(p, p.Feature(*c.Feature)) {
		if !slices.Contains(c.Rules, id) {
			out = append(out, id)
		}
	}
	return out
}

// FeaturesThroughArea returns the features that keep to a rule because their
// area follows it: those with something started, since a draft claims nothing.
func FeaturesThroughArea(p *combine.Product, r *combine.Rule) []*combine.Feature {
	var out []*combine.Feature
	for _, f := range p.Features {
		if f.Area == nil || !slices.Contains(r.Areas, *f.Area) {
			continue
		}
		if _, ok := FeatureRuleStanding(p, f, r); ok {
			out = append(out, f)
		}
	}
	return out
}
