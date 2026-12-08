package derive

import (
	"slices"
	"strings"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// The kinds of thing a gap, tradeoff or decision can affect.
const (
	AffectsOutcome    = "outcome"
	AffectsRule       = "rule"
	AffectsConstraint = "constraint"
	AffectsGap        = "gap"
	AffectsTradeoff   = "tradeoff"
)

// Affected is one thing a gap, tradeoff or decision affects, found: an
// expected outcome with its quality, a rule, a constraint, a gap or a
// tradeoff, by Kind.
type Affected struct {
	Kind       string
	Outcome    *state.Outcome
	Quality    *state.Quality
	Rule       *combine.Rule
	Constraint *combine.Constraint
	Gap        *combine.Gap
	Tradeoff   *combine.Tradeoff
}

// AffectedBy returns what a gap's, tradeoff's or decision's affects name,
// each found. Anything that isn't there is left out.
func AffectedBy(p *combine.Product, affects []string) []Affected {
	var out []Affected
	for _, ref := range affects {
		if strings.HasPrefix(ref, "outcome:") {
			if o, q := ExpectedOutcome(p.Rubric, ref); o != nil {
				out = append(out, Affected{Kind: AffectsOutcome, Outcome: o, Quality: q})
			}
			continue
		}
		typ, id, _ := strings.Cut(ref, ":")
		switch typ {
		case state.TypeRule:
			if r := p.Rule(id); r != nil {
				out = append(out, Affected{Kind: AffectsRule, Rule: r})
			}
		case state.TypeConstraint:
			if cn := p.Constraint(id); cn != nil {
				out = append(out, Affected{Kind: AffectsConstraint, Constraint: cn})
			}
		case state.TypeGap:
			if g := p.Gap(id); g != nil {
				out = append(out, Affected{Kind: AffectsGap, Gap: g})
			}
		case state.TypeTradeoff:
			if t := p.Tradeoff(id); t != nil {
				out = append(out, Affected{Kind: AffectsTradeoff, Tradeoff: t})
			}
		}
	}
	return out
}

// RuleStanding is whether a capability holds to a rule or constraint it
// follows.
type RuleStanding string

// The standings a capability can have on a rule: not yet, when one of its
// gaps names the rule; with evidence, when something verifies or implements
// the rule; or on trust, when nothing says either way. A gap wins over
// evidence, since a rule's evidence is about every capability that follows
// it.
const (
	RuleGap      RuleStanding = "gap"
	RuleEvidence RuleStanding = "evidence"
	RuleTrust    RuleStanding = "trust"
)

// RuleStandingOf returns whether a capability holds to a rule it follows.
// Following a rule claims it holds, so on trust is the usual standing, not a
// warning.
func RuleStandingOf(c *combine.Capability, r *combine.Rule) RuleStanding {
	return standingOf(c, r.Gaps, r.Evidence)
}

// ConstraintStandingOf returns whether a capability holds to a constraint it
// follows, as it does for a rule: a constraint is a rule from outside.
func ConstraintStandingOf(c *combine.Capability, cn *combine.Constraint) RuleStanding {
	return standingOf(c, cn.Gaps, cn.Evidence)
}

// standingOf is a capability's standing on a rule or constraint with gaps
// and evidence.
func standingOf(c *combine.Capability, gaps []string, e combine.Evidence) RuleStanding {
	for _, id := range gaps {
		if slices.Contains(c.Gaps, id) {
			return RuleGap
		}
	}
	if hasEvidence(e) {
		return RuleEvidence
	}
	return RuleTrust
}

// hasEvidence reports whether anything implements or verifies a doc.
func hasEvidence(e combine.Evidence) bool {
	return len(e.Verifies) > 0 || len(e.Implements) > 0
}

func gapsByID(p *combine.Product, ids []string) []*combine.Gap {
	var out []*combine.Gap
	for _, id := range ids {
		if g := p.Gap(id); g != nil {
			out = append(out, g)
		}
	}
	return out
}

func tradeoffsByID(p *combine.Product, ids []string) []*combine.Tradeoff {
	var out []*combine.Tradeoff
	for _, id := range ids {
		if t := p.Tradeoff(id); t != nil {
			out = append(out, t)
		}
	}
	return out
}

// BuiltOn returns what a capability is built on: the mechanisms that apply
// to it and the components that list it.
func BuiltOn(p *combine.Product, c *combine.Capability) []*combine.Technical {
	var out []*combine.Technical
	for _, ref := range c.BuiltBy {
		if t := p.Technical(ref); t != nil {
			out = append(out, t)
		}
	}
	return out
}

// TechnicalGap is a gap on a mechanism or component a capability is built
// on, with what it's on.
type TechnicalGap struct {
	Gap *combine.Gap
	On  *combine.Technical
}

// Open is what's still open about a capability: decisions nobody has made,
// its known gaps, and the technical gaps of what it's built on. Evidence
// isn't among them: what's declared holds unless a gap says otherwise.
// Tradeoffs aren't either: they're decided. What would make it more ready
// is its steps, from its readiness.
type Open struct {
	Decisions []*combine.Decision
	Gaps      []*combine.Gap
	Technical []TechnicalGap
}

// OpenIn returns what's still open about a capability. With technical
// false, as for a persona, it's only what someone using the product would
// notice.
func OpenIn(p *combine.Product, c *combine.Capability, technical bool) Open {
	l := Open{Decisions: DecisionsByID(p, c.Decisions), Gaps: gapsByID(p, c.Gaps)}
	if technical {
		for _, t := range BuiltOn(p, c) {
			for _, g := range gapsByID(p, t.Gaps) {
				l.Technical = append(l.Technical, TechnicalGap{Gap: g, On: t})
			}
		}
	}
	return l
}

// Standing is where an expected outcome stands for a capability.
type Standing string

// The standings an expected outcome can have for a capability, from the
// first that holds.
const (
	// StandingNotExpected is when its level doesn't expect it.
	StandingNotExpected Standing = "not-expected"
	// StandingGap is when a gap on it, or on what it's built on, affects
	// the outcome.
	StandingGap Standing = "gap"
	// StandingDependency is when it's stable-dependencies and the
	// capability depends on one at a lower level than its own.
	StandingDependency Standing = "dependency"
	// StandingTradeoff is when a tradeoff on it, or on what it's built on,
	// affects it: not met, by choice.
	StandingTradeoff Standing = "tradeoff"
	// StandingOpen is when an open decision on it, or on what it's built on,
	// affects it: whether to meet it isn't settled.
	StandingOpen Standing = "open"
	// StandingEvidence is when a mechanism or component it's built on says
	// it meets it.
	StandingEvidence Standing = "evidence"
	// StandingTrust is when nothing names it, so it counts as met on its
	// level's word.
	StandingTrust Standing = "trust"
)

// OutcomeStanding is where an expected outcome stands for a capability, with
// the gaps, tradeoffs, decisions and unstable dependencies that affect it
// and what says it meets it.
type OutcomeStanding struct {
	Standing     Standing
	Gaps         []*combine.Gap
	Dependencies []UnstableDependency
	Tradeoffs    []*combine.Tradeoff
	Decisions    []*combine.Decision
	By           []*combine.Technical
}

// OutcomeStandingOf returns where an expected outcome stands for a
// capability, at its level.
// docqet:implements capability:view-level-claims
func OutcomeStandingOf(p *combine.Product, c *combine.Capability, o state.Outcome) OutcomeStanding {
	on := BuiltOn(p, c)
	var s OutcomeStanding
	gapIDs, tradeoffIDs, decisionIDs := slices.Clone(c.Gaps), slices.Clone(c.Tradeoffs), slices.Clone(c.Decisions)
	for _, t := range on {
		gapIDs = appendNew(gapIDs, t.Gaps...)
		tradeoffIDs = appendNew(tradeoffIDs, t.Tradeoffs...)
		decisionIDs = appendNew(decisionIDs, t.Decisions...)
		if slices.Contains(t.Meets, o.ID) {
			s.By = append(s.By, t)
		}
	}
	gaps, tradeoffs, decisions := gapsByID(p, gapIDs), tradeoffsByID(p, tradeoffIDs), DecisionsByID(p, decisionIDs)
	for _, g := range gaps {
		if slices.Contains(g.Affects, o.ID) {
			s.Gaps = append(s.Gaps, g)
		}
	}
	for _, t := range tradeoffs {
		if slices.Contains(t.Affects, o.ID) {
			s.Tradeoffs = append(s.Tradeoffs, t)
		}
	}
	for _, d := range decisions {
		if slices.Contains(d.Affects, o.ID) {
			s.Decisions = append(s.Decisions, d)
		}
	}
	if o.ID == StableDependencies {
		s.Dependencies = UnstableDependenciesOf(p, c)
	}
	switch {
	case !AppliesAt(o, c.Stability):
		s.Standing = StandingNotExpected
	case len(s.Gaps) > 0:
		s.Standing = StandingGap
	case len(s.Dependencies) > 0:
		s.Standing = StandingDependency
	case len(s.Tradeoffs) > 0:
		s.Standing = StandingTradeoff
	case len(s.Decisions) > 0:
		s.Standing = StandingOpen
	case len(s.By) > 0:
		s.Standing = StandingEvidence
	default:
		s.Standing = StandingTrust
	}
	return s
}
