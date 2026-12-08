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
// unrounded: maturity and readiness percentages, exposure a score, 0 to
// 100, and atStake the share it puts at stake, 0 to 1.
type figures struct {
	maturity, exposure, atStake, readiness float64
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
	f.atStake = AtStake(f.exposure)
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
// in parts, at its next level, and the capabilities among them that
// depend on one of those worked out again, since a promotion can lower
// what's at stake in depending on it. It returns, too, those that could be
// promoted, as indexes into parts: none at GA.
func promoted(p *combine.Product, parts []capabilityShare, these []int) ([]capabilityShare, []int) {
	levels := map[string]string{}
	var up []int
	for _, n := range these {
		if next := NextLevel(parts[n].capability.Stability); next != "" {
			levels[parts[n].capability.ID] = next
			up = append(up, n)
		}
	}
	changed := slices.Clone(parts)
	if len(up) == 0 {
		return changed, nil
	}
	for n, part := range parts {
		_, promotes := levels[part.capability.ID]
		if !promotes && !slices.ContainsFunc(part.open, func(e exposedTo) bool {
			_, ok := levels[e.dependencyOn()]
			return ok
		}) {
			continue
		}
		changed[n], _ = shareAt(p, part.capability, levels)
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
//   - promoting each one below GA to its next level, which raises maturity,
//     can raise exposure where a gap or decision breaks a claim the new
//     level makes or what it depends on is now less stable than it, and
//     can lower the exposure of those among them that depend on it;
//   - closing each gap, or answering each rated decision, open on any of
//     them, which takes what it adds off their exposure. One open on several
//     is one step.
//
// Only what would raise readiness is listed: a gap or decision scored 0
// everywhere raises nothing, nor does a lesser one where the riskiest is at
// the top of its band, and an unrated decision never does.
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

	// Each gap or decision open somewhere, in the order first met, with
	// where it is. An unstable dependency isn't closed or answered: it goes
	// once what it's on is promoted.
	var keys []string
	on := map[string][]int{}
	for n, part := range parts {
		for _, e := range part.open {
			if e.dependency != nil {
				continue
			}
			if _, ok := on[e.key]; !ok {
				keys = append(keys, e.key)
			}
			on[e.key] = append(on[e.key], n)
		}
	}
	for _, key := range keys {
		changed := slices.Clone(parts)
		i := Step{}
		for _, n := range on[key] {
			e := parts[n].open[slices.IndexFunc(parts[n].open, func(e exposedTo) bool { return e.key == key })]
			i.Gap, i.Decision = e.gap, e.decision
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
