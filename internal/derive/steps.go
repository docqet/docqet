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

// Promotes reports whether a step raises maturity by promoting, rather
// than lowering exposure.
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
// gap or decision is the riskiest on. Readiness, Maturity and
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
// unrounded: maturity and readiness 0 to 100, and exposure a percentage.
type figures struct {
	maturity, exposure, readiness float64
}

// figuresOf returns the figures of some started capabilities' parts, or
// false with none started.
func figuresOf(parts []capabilityShare) (figures, bool) {
	score, matWeights, exposed, weights := 0.0, 0.0, 0.0, 0.0
	for _, c := range parts {
		score += c.score * c.matWeight
		matWeights += c.matWeight
		exposed += c.weight * c.exposure()
		weights += c.weight
	}
	if matWeights == 0 || weights == 0 {
		return figures{}, false
	}
	f := figures{maturity: score / matWeights, exposure: exposed / weights * 100}
	f.readiness = f.maturity * (1 - f.exposure/100)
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

// promotedPart returns a started capability's part at its next level, or
// false at GA.
func promotedPart(p *combine.Product, part capabilityShare) (capabilityShare, bool) {
	next := NextLevel(part.capability.Stability)
	if next == "" {
		return capabilityShare{}, false
	}
	c := *part.capability
	c.Stability = next
	return shareOfCapability(p, &c)
}

// promoteSeveral returns promoting each of some capabilities, by where they
// are in parts, to its next level, as one step, or false when fewer
// than two can be promoted or it would raise nothing.
func promoteSeveral(p *combine.Product, parts []capabilityShare, base figures, i Step, these []int) (Step, bool) {
	changed := slices.Clone(parts)
	for _, n := range these {
		if promoted, ok := promotedPart(p, parts[n]); ok {
			changed[n] = promoted
			i.Capabilities = append(i.Capabilities, parts[n].capability)
		}
	}
	if len(i.Capabilities) < 2 {
		return i, false
	}
	return improve(i, base, changed)
}

// stepsOf returns what would raise the readiness of some started
// capabilities, whose figures are base, one thing at a time, most first:
//
//   - promoting each one below GA to its next level, which raises maturity,
//     and can raise exposure where a gap or decision breaks a claim the new
//     level makes;
//   - closing each gap, or answering each rated decision, that's the
//     riskiest on one of them, which lowers exposure to the next riskiest
//     there. One that's the riskiest on several is one step.
//
// Only what would raise readiness is listed: a gap that isn't the riskiest
// anywhere raises nothing yet, and an unrated decision never does.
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
		promoted, ok := promotedPart(p, part)
		if !ok {
			continue
		}
		changed := slices.Clone(parts)
		changed[n] = promoted
		add(Step{Kind: Promote, Capability: part.capability, To: promoted.capability.Stability, Capabilities: []*combine.Capability{part.capability}}, changed)
	}

	// Each gap or decision that's the riskiest somewhere, in the order first
	// met, with where it is.
	var keys []string
	riskiest := map[string][]int{}
	for n, part := range parts {
		if part.riskiest.key == "" || part.riskiest.on.Raw <= part.next.on.Raw {
			continue
		}
		if _, ok := riskiest[part.riskiest.key]; !ok {
			keys = append(keys, part.riskiest.key)
		}
		riskiest[part.riskiest.key] = append(riskiest[part.riskiest.key], n)
	}
	for _, key := range keys {
		changed := slices.Clone(parts)
		i := Step{}
		for _, n := range riskiest[key] {
			e := parts[n].riskiest
			i.Gap, i.Decision = e.gap, e.decision
			i.Capabilities = append(i.Capabilities, parts[n].capability)
			settle(changed, parts, n)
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

// settle changes the share at n, among changed, to what it would be with
// its riskiest gap or decision closed or answered: exposed to the next
// riskiest there, as parts has it.
func settle(changed, parts []capabilityShare, n int) {
	changed[n].riskiest, changed[n].next = parts[n].next, exposedTo{}
}

// several returns closing or answering some steps, each closing a gap or
// answering a decision among a feature's or an area's capabilities, as one
// step, worked out as if they were all done at once, or false when it
// would raise nothing. kind is CloseSeveral or AnswerSeveral, and i names
// the feature or area.
func several(parts []capabilityShare, base figures, i Step, these []Step) (Step, bool) {
	changed := slices.Clone(parts)
	for _, s := range these {
		for _, c := range s.Capabilities {
			if n := slices.IndexFunc(parts, func(p capabilityShare) bool { return p.capability == c }); n >= 0 {
				settle(changed, parts, n)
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
