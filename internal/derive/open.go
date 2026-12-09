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
)

// Affected is one thing a gap, tradeoff or decision affects, found: an
// expected outcome with its quality, a rule or a constraint, by Kind.
type Affected struct {
	Kind       string
	Outcome    *state.Outcome
	Quality    *state.Quality
	Rule       *combine.Rule
	Constraint *combine.Constraint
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
// the gaps, tradeoffs and decisions that affect it and what says it meets
// it.
type OutcomeStanding struct {
	Standing  Standing
	Gaps      []*combine.Gap
	Tradeoffs []*combine.Tradeoff
	Decisions []*combine.Decision
	By        []*combine.Technical
	// Unheld is, for an outcome worked out from what the capability
	// follows, each rule or constraint a gap says doesn't hold, with its
	// gaps, in the order it follows them.
	Unheld []Unheld
}

// Unheld is a rule or constraint, by reference, that a capability follows
// and the gaps that say it doesn't hold yet.
type Unheld struct {
	Ref  string
	Gaps []*combine.Gap
}

// unheldOf returns the rules and constraints a capability follows that a
// gap among some says don't hold, each with those gaps, rules first.
func unheldOf(c *combine.Capability, gaps []*combine.Gap) []Unheld {
	var refs []string
	for _, id := range c.Rules {
		refs = append(refs, state.DocRef(state.TypeRule, id))
	}
	for _, id := range c.Constraints {
		refs = append(refs, state.DocRef(state.TypeConstraint, id))
	}
	var out []Unheld
	for _, ref := range refs {
		u := Unheld{Ref: ref}
		for _, g := range gaps {
			if slices.Contains(g.Affects, ref) {
				u.Gaps = append(u.Gaps, g)
			}
		}
		if len(u.Gaps) > 0 {
			out = append(out, u)
		}
	}
	return out
}

// affecting returns the gaps, tradeoffs and decisions among some sources
// that say where an outcome stands for a capability. For one worked out
// from what it follows, that's the gaps on any rule or constraint it
// follows, each once, and never a tradeoff or decision, which can't affect
// one; otherwise, those whose affects names it.
func affecting(c *combine.Capability, src outcomeSources, o state.Outcome) ([]*combine.Gap, []*combine.Tradeoff, []*combine.Decision, []Unheld) {
	if o.From != nil && *o.From == state.FromFollows {
		unheld := unheldOf(c, src.gaps)
		var gaps []*combine.Gap
		for _, u := range unheld {
			for _, g := range u.Gaps {
				if !slices.Contains(gaps, g) {
					gaps = append(gaps, g)
				}
			}
		}
		return gaps, nil, nil, unheld
	}
	var gaps []*combine.Gap
	var tradeoffs []*combine.Tradeoff
	var decisions []*combine.Decision
	for _, g := range src.gaps {
		if slices.Contains(g.Affects, o.ID) {
			gaps = append(gaps, g)
		}
	}
	for _, t := range src.tradeoffs {
		if slices.Contains(t.Affects, o.ID) {
			tradeoffs = append(tradeoffs, t)
		}
	}
	for _, d := range src.decisions {
		if slices.Contains(d.Affects, o.ID) {
			decisions = append(decisions, d)
		}
	}
	return gaps, tradeoffs, decisions, nil
}

// outcomeSources are the gaps, tradeoffs and decisions that can say where a
// capability's expected outcomes stand: its own, and those of the
// mechanisms and components it's built on, which can say they meet one.
type outcomeSources struct {
	gaps      []*combine.Gap
	tradeoffs []*combine.Tradeoff
	decisions []*combine.Decision
	builtOn   []*combine.Technical
}

func outcomeSourcesOf(p *combine.Product, c *combine.Capability) outcomeSources {
	on := BuiltOn(p, c)
	gapIDs, tradeoffIDs, decisionIDs := slices.Clone(c.Gaps), slices.Clone(c.Tradeoffs), slices.Clone(c.Decisions)
	for _, t := range on {
		gapIDs = appendNew(gapIDs, t.Gaps...)
		tradeoffIDs = appendNew(tradeoffIDs, t.Tradeoffs...)
		decisionIDs = appendNew(decisionIDs, t.Decisions...)
	}
	return outcomeSources{gaps: gapsByID(p, gapIDs), tradeoffs: tradeoffsByID(p, tradeoffIDs), decisions: DecisionsByID(p, decisionIDs), builtOn: on}
}

// OutcomeStandingOf returns where an expected outcome stands for a
// capability, at its level.
// docqet:implements capability:view-level-claims
func OutcomeStandingOf(p *combine.Product, c *combine.Capability, o state.Outcome) OutcomeStanding {
	src := outcomeSourcesOf(p, c)
	var s OutcomeStanding
	for _, t := range src.builtOn {
		if slices.Contains(t.Meets, o.ID) {
			s.By = append(s.By, t)
		}
	}
	s.Gaps, s.Tradeoffs, s.Decisions, s.Unheld = affecting(c, src, o)
	switch {
	case !AppliesAt(o, c.Stability):
		s.Standing = StandingNotExpected
	case len(s.Gaps) > 0:
		s.Standing = StandingGap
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
