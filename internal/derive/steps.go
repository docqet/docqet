package derive

import (
	"cmp"
	"math"
	"slices"

	"github.com/docqet/docqet/internal/combine"
)

// StepKind is what a step does: promote a capability to its
// next level, promote every capability in a feature or an area to its next
// level, close a gap, answer a rated decision, or close or answer several
// of a feature's or an area's at once.
type StepKind string

// The kinds of step.
const (
	Promote        StepKind = "promote"
	PromoteFeature StepKind = "promote-feature"
	PromoteArea    StepKind = "promote-area"
	Close          StepKind = "close"
	Answer         StepKind = "answer"
	CloseSeveral   StepKind = "close-several"
	AnswerSeveral  StepKind = "answer-several"
)

// Promotes reports whether a step promotes, rather than closing or
// answering. Promoting only raises maturity; closing or answering can lower
// exposure, raise maturity where what it closes leaves an expected outcome
// short, or both.
func (k StepKind) Promotes() bool {
	return k == Promote || k == PromoteFeature || k == PromoteArea
}

// Step is something that would raise the readiness of some
// capabilities, and by how much. It's what could be done, not what has to
// be: whether it's worth doing is for people to judge.
//
// A promotion names the capability and the level it would reach. Promoting
// a feature or an area names it, and takes each of its capabilities to its
// own next level. Closing a gap names the gap,
// and answering a decision the decision. Closing or answering several
// names the feature or area they're in, with Steps, each of them on its
// own, worked out as if they were all done at once. Capabilities is where
// it changes something among those counted: those promoted, or those the
// gap or decision is open on. Readiness, Maturity and
// Exposure are what they'd be after it, unrounded, and Gain how much
// readiness it adds. Band is the quarter it would move readiness into, nil
// when it stays in the same one.
type Step struct {
	Kind         StepKind
	Capability   *combine.Capability
	To           string
	Feature      *combine.Feature
	Area         *combine.Area
	Gap          *combine.Gap
	Decision     *combine.Decision
	Steps        []Step
	Capabilities []*combine.Capability
	Readiness    float64
	Maturity     float64
	Exposure     float64
	Gain         float64
	Band         *ReadinessBand
}

// figures are some capabilities' maturity, exposure and readiness,
// unrounded: maturity, what they earn of their levels, declared, what
// they'd earn with every outcome met, and readiness, percentages; exposure
// a score on risk's scale, 0 to 100; and atStake the share it puts at
// stake, 0 to 1.
type figures struct {
	maturity, declared, exposure, atStake, readiness float64
}

// figuresOf returns the figures of some started capabilities' parts, or
// false with none started. Each counts with its level's weight.
// docqet:implements rule:readiness-is-maturity-less-at-stake rule:roll-ups-weigh-by-level
func figuresOf(parts []capabilityShare) (figures, bool) {
	score, declared, exposed, weights := 0.0, 0.0, 0.0, 0.0
	for _, c := range parts {
		score += c.score() * c.weight
		declared += c.declared() * c.weight
		exposed += c.exposure() * c.weight
		weights += c.weight
	}
	if weights == 0 {
		return figures{}, false
	}
	f := figures{maturity: score / weights, declared: declared / weights, atStake: exposed / weights}
	f.exposure = scoreOf(f.atStake)
	f.readiness = f.maturity * (1 - f.atStake)
	return f, true
}

// gainsNothing is a gain too small to count, from rounding.
const gainsNothing = 1e-9

// improve returns a step with what readiness, maturity and exposure
// would be once some capabilities' parts are changed, and how much it
// gains on base, or false when it would raise nothing.
func improve(i Step, base figures, changed []capabilityShare) (Step, bool) {
	f, ok := figuresOf(changed)
	if !ok {
		return i, false
	}
	i.Readiness, i.Maturity, i.Exposure = f.readiness, f.maturity, f.exposure
	i.Gain = f.readiness - base.readiness
	if i.Gain <= gainsNothing {
		return i, false
	}
	if before, after := readinessBandOf(int(math.Round(base.readiness))), readinessBandOf(int(math.Round(f.readiness))); after.From != before.From {
		i.Band = after
	}
	return i, true
}

// promoted returns parts with each of some capabilities, by where they are
// in parts, at its next level, and those that could be promoted, as indexes
// into parts: none at GA.
func promoted(p *combine.Product, parts []capabilityShare, these []int) ([]capabilityShare, []int) {
	changed := slices.Clone(parts)
	var up []int
	for _, n := range these {
		if next := NextLevel(parts[n].capability.Stability); next != "" {
			changed[n], _ = shareAt(p, parts[n].capability, next)
			up = append(up, n)
		}
	}
	return changed, up
}

// promoteSeveral returns promoting each of some capabilities, by where they
// are in parts, to its next level, as one step, or false when fewer
// than two can be promoted or it would raise nothing.
func promoteSeveral(p *combine.Product, parts []capabilityShare, base figures, i Step, these []int) (Step, bool) {
	changed, up := promoted(p, parts, these)
	for _, n := range up {
		i.Capabilities = append(i.Capabilities, parts[n].capability)
	}
	if len(i.Capabilities) < 2 {
		return i, false
	}
	return improve(i, base, changed)
}

// stepsOf returns what would raise the readiness of some started
// capabilities, whose figures are base, one thing at a time, most first:
//
//   - promoting each one below GA to its next level, which raises maturity
//     by the outcomes the new level expects that nothing open leaves short,
//     and never changes exposure, since a capability's level isn't part of
//     its risk;
//   - closing each gap, or answering each decision, open on any of them,
//     which takes what it adds off their exposure, and raises their
//     maturity where it left an expected outcome short. One open on several
//     is one step.
//
// Only what would raise readiness is listed: a gap or rated decision that
// leaves no outcome short raises nothing where a riskier one leads its band
// at the top, and an unrated decision raises it only where it leaves an
// expected outcome open.
// Promoting, closing or answering several at once is worked out with the
// parts, in rolledUp.
// docqet:implements capability:find-the-next-step
func stepsOf(p *combine.Product, parts []capabilityShare, base figures) []Step {
	var out []Step
	add := func(i Step, changed []capabilityShare) {
		if i, ok := improve(i, base, changed); ok {
			out = append(out, i)
		}
	}

	for n, part := range parts {
		changed, up := promoted(p, parts, []int{n})
		if len(up) == 0 {
			continue
		}
		add(Step{Kind: Promote, Capability: part.capability, To: changed[n].capability.Stability, Capabilities: []*combine.Capability{part.capability}}, changed)
	}

	// Each gap or decision open somewhere, exposing a capability or leaving
	// one of its outcomes short, in the order first met, with where it is.
	var keys []string
	on := map[string][]int{}
	of := map[string]exposedTo{}
	note := func(n int, e exposedTo) {
		if _, ok := of[e.key]; !ok {
			keys = append(keys, e.key)
			of[e.key] = e
		}
		if !slices.Contains(on[e.key], n) {
			on[e.key] = append(on[e.key], n)
		}
	}
	for n, part := range parts {
		for _, e := range part.open {
			note(n, e)
		}
		for _, s := range part.short {
			for _, e := range s.by {
				note(n, e)
			}
		}
	}
	for _, key := range keys {
		changed := slices.Clone(parts)
		i := Step{Gap: of[key].gap, Decision: of[key].decision}
		for _, n := range on[key] {
			i.Capabilities = append(i.Capabilities, parts[n].capability)
			changed[n] = changed[n].without(key)
		}
		i.Kind = Close
		if i.Decision != nil {
			i.Kind = Answer
		}
		add(i, changed)
	}

	sortSteps(out)
	return out
}

// openKey returns the key of the gap a step closes, or the decision it
// answers.
func openKey(s Step) string {
	if s.Decision != nil {
		return decisionRef(s.Decision)
	}
	return GapRef(s.Gap)
}

// several returns closing or answering some steps, each closing a gap or
// answering a decision among a feature's or an area's capabilities, as one
// step, worked out as if they were all done at once, or false when it
// would raise nothing. kind is CloseSeveral or AnswerSeveral, and i names
// the feature or area.
func several(parts []capabilityShare, base figures, i Step, these []Step) (Step, bool) {
	changed := slices.Clone(parts)
	for _, s := range these {
		key := openKey(s)
		for _, c := range s.Capabilities {
			if n := slices.IndexFunc(parts, func(p capabilityShare) bool { return p.capability == c }); n >= 0 {
				changed[n] = changed[n].without(key)
				if !slices.Contains(i.Capabilities, c) {
					i.Capabilities = append(i.Capabilities, c)
				}
			}
		}
	}
	i.Steps = these
	return improve(i, base, changed)
}

// sortSteps orders steps by how much each adds, most first.
func sortSteps(steps []Step) {
	slices.SortStableFunc(steps, func(a, b Step) int { return cmp.Compare(b.Gain, a.Gain) })
}
