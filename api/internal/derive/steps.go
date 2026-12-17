package derive

import (
	"cmp"
	"math"
	"slices"

	"github.com/docqet/docqet/api/internal/combine"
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
// unrounded. maturity is the average of what they earn, declared of what
// their levels declare, and readiness of what each earns less what's at
// stake of it, all percentages. Readiness is also 100% less what's
// missing, in three parts, each an average over the capabilities, in
// points: levelsToGo, what their levels don't yet declare; outcomesUnmet,
// what the outcomes left unmet cost of what they declare; and atStake, what
// what's open puts at stake of what they earn. share is the share at stake,
// each capability's weighed by what its level declares, 0 to 1, and
// exposure that on risk's scale, 0 to 100.
type figures struct {
	maturity, declared, readiness      float64
	levelsToGo, outcomesUnmet, atStake float64
	share, exposure                    float64
}

// figuresOf returns the figures of some started capabilities' parts, or
// false with none started. Each counts once, whatever its level, in maturity
// and readiness, and by what its level declares in exposure, worked out
// from the capabilities alone.
// docqet:implements rule:readiness-is-maturity-less-at-stake rule:maturity-averages-capabilities rule:risk-weighs-more-on-stable-work rule:roll-ups-come-from-capabilities
func figuresOf(parts []capabilityShare) (figures, bool) {
	if len(parts) == 0 {
		return figures{}, false
	}
	var f figures
	exposed, declared := 0.0, 0.0
	for _, c := range parts {
		e, d, s := c.earned(), c.declared(), c.share()
		f.maturity += e
		f.declared += d
		f.readiness += e * (1 - s)
		f.levelsToGo += 100 - d
		f.outcomesUnmet += d - e
		f.atStake += e * s
		exposed += d * s
		declared += d
	}
	n := float64(len(parts))
	f.maturity /= n
	f.declared /= n
	f.readiness /= n
	f.levelsToGo /= n
	f.outcomesUnmet /= n
	f.atStake /= n
	f.share = exposed / declared
	f.exposure = scoreOf(f.share)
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
//   - promoting each one below GA to its next level, which always raises
//     what it earns, and so its readiness, whatever is unmet on it; its
//     exposure weighs more, since it declares more;
//   - closing each gap, or answering each decision, open on any of them,
//     which takes what it adds off what's at stake, and gives back what it
//     cost where it left an expected outcome short. One open on several is
//     one step. Every gap and rated decision raises something, and an
//     unrated decision is a step where it leaves an expected outcome open.
//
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
