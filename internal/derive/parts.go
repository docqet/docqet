package derive

import (
	"cmp"
	"slices"

	"github.com/docqet/docqet/internal/combine"
)

// Grouping is what a readiness's parts are: what's one level below what
// it's of. A product's are its areas, an area's, a persona's or an
// initiative's its features, a feature's its capabilities, and a
// capability's its steps, each a part of its own.
type Grouping int

// The groupings, from the broadest.
const (
	ByArea Grouping = iota
	ByFeature
	ByCapability
	ByStep
)

// PartKind is what a part is: an area, a feature or a capability among
// those counted, a gap or decision that's the riskiest on capabilities in
// more than one of them, or, at its finest, one promotion.
type PartKind string

// The kinds of part.
const (
	PartArea       PartKind = "area"
	PartFeature    PartKind = "feature"
	PartCapability PartKind = "capability"
	PartGap        PartKind = "gap"
	PartDecision   PartKind = "decision"
	PartPromotion  PartKind = "promotion"
)

// Part is somewhere a readiness could rise, with the steps that would raise
// it there, so the reader can see what holds it where it is and look
// further into each.
//
// An area, feature or capability names itself. A gap, decision or
// promotion is one step, its only one in Steps. Capabilities is those
// counted that are in it. Steps is what would raise readiness there, each
// kind rolled up into one step, most first: an area's or a feature's gaps
// closed together, its decisions answered together and its capabilities
// promoted together, where there's more than one of a kind, and the step
// itself where there's one. Potential is what the readiness would be with
// all of it settled, unrounded: every capability in it at GA with nothing
// open on it, or the step taken. Potentials overlap, a capability can be
// in more than one part, so they don't add up.
type Part struct {
	Kind         PartKind
	Area         *combine.Area
	Feature      *combine.Feature
	Capability   *combine.Capability
	Capabilities []*combine.Capability
	Potential    float64
	Steps        []Step
}

// group is an area, feature or capability among those counted, with where
// its capabilities are among the shares.
type group struct {
	part Part
	in   []int
}

// groupsOf returns the areas, features or capabilities some started
// capabilities fall in, as a grouping says, counting only the shares in
// says are in, or every one when it's nil. A capability in none of them is
// a group of its own, and one can be in several.
func groupsOf(p *combine.Product, parts []capabilityShare, by Grouping, in []bool) []group {
	var groups []group
	grouped := make([]bool, len(parts))
	counted := func(n int) bool { return in == nil || in[n] }
	add := func(a Part, members []*combine.Capability) {
		var at []int
		for n, part := range parts {
			if counted(n) && slices.Contains(members, part.capability) {
				at = append(at, n)
				grouped[n] = true
			}
		}
		if len(at) > 0 {
			groups = append(groups, group{part: a, in: at})
		}
	}
	switch by {
	case ByArea:
		for _, a := range p.Areas {
			add(Part{Kind: PartArea, Area: a}, AreaCapabilities(p, a))
		}
	case ByFeature:
		for _, f := range p.Features {
			add(Part{Kind: PartFeature, Feature: f}, CapabilitiesByID(p, f.Capabilities))
		}
	}
	for n, part := range parts {
		if counted(n) && !grouped[n] {
			groups = append(groups, group{part: Part{Kind: PartCapability, Capability: part.capability}, in: []int{n}})
		}
	}
	return groups
}

// partsOf returns where the readiness of some started capabilities, whose
// figures are base, with steps their steps one at a time, could
// rise, as a grouping says, by how far each could raise it, most first:
//
//   - each area, feature or capability they fall in, with its potential,
//     every capability in it at GA with nothing open, and its steps, each
//     kind rolled up into one;
//   - each gap or decision that's the riskiest on capabilities in more than
//     one of them, so it isn't hidden in any one.
//
// in, when it isn't nil, says which of the shares to look into, such as
// those in one feature of a persona's: the parts are of those alone, while
// every figure is still worked out on them all, so what each would add
// reads the same as it did one level up. steps are then only those that
// change something among them.
//
// Where everything falls in one of them, it's the next grouping down, and
// at the finest, a capability's, each step is a part of its own. Only what
// would raise readiness is listed.
// docqet:implements capability:find-the-next-step
func partsOf(p *combine.Product, parts []capabilityShare, base figures, steps []Step, by Grouping, in []bool) []Part {
	groups := groupsOf(p, parts, by, in)
	for by < ByStep && len(groups) == 1 {
		by++
		groups = groupsOf(p, parts, by, in)
	}
	if by == ByStep {
		return stepParts(steps)
	}

	var out []Part
	inSome := make([]bool, len(steps))
	for _, g := range groups {
		a := g.part
		settled := slices.Clone(parts)
		for _, n := range g.in {
			a.Capabilities = append(a.Capabilities, parts[n].capability)
			ga := *parts[n].capability
			ga.Stability = "ga"
			settled[n], _ = shareOfCapability(p, &ga)
			settled[n].riskiest, settled[n].next = exposedTo{}, exposedTo{}
		}
		f, _ := figuresOf(settled)
		if f.readiness-base.readiness <= gainsNothing {
			continue
		}
		a.Potential = f.readiness

		var mine []Step
		for k, s := range steps {
			if within(s.Capabilities, a.Capabilities) {
				inSome[k] = true
				mine = append(mine, s)
			}
		}
		a.Steps = rolledUp(p, parts, base, a, g.in, mine)
		out = append(out, a)
	}

	for k, s := range steps {
		if !inSome[k] && (s.Kind == Close || s.Kind == Answer) {
			out = append(out, stepPart(s))
		}
	}

	sortParts(out)
	return out
}

// rolledUp returns what would raise readiness in an area, feature or
// capability, whose shares are at these, from its steps one at a time,
// each kind rolled up into one step, most first. In an area or a feature,
// closing more than one gap is one step, closing them all at once, and so
// are answering more than one decision and promoting more than one
// capability. A kind with one step is that step. A capability's steps are
// each its own, since it holds at most one of each kind.
func rolledUp(p *combine.Product, parts []capabilityShare, base figures, a Part, these []int, steps []Step) []Step {
	if a.Kind == PartCapability {
		out := slices.Clone(steps)
		sortSteps(out)
		return out
	}
	var closes, answers, promotes []Step
	for _, s := range steps {
		switch s.Kind {
		case Close:
			closes = append(closes, s)
		case Answer:
			answers = append(answers, s)
		case Promote:
			promotes = append(promotes, s)
		}
	}
	var out []Step
	roll := func(kind StepKind, these []Step) {
		switch {
		case len(these) == 1:
			out = append(out, these[0])
		case len(these) > 1:
			if s, ok := several(parts, base, Step{Kind: kind, Feature: a.Feature, Area: a.Area}, these); ok {
				out = append(out, s)
			}
		}
	}
	roll(CloseSeveral, closes)
	roll(AnswerSeveral, answers)

	promoteAll := Step{Kind: PromoteFeature, Feature: a.Feature}
	if a.Kind == PartArea {
		promoteAll = Step{Kind: PromoteArea, Area: a.Area}
	}
	if s, ok := promoteSeveral(p, parts, base, promoteAll, these); ok && len(promotes) > 1 {
		out = append(out, s)
	} else {
		out = append(out, promotes...)
	}
	sortSteps(out)
	return out
}

// stepParts returns each step as a part of its own, most first.
func stepParts(steps []Step) []Part {
	out := make([]Part, len(steps))
	for k, s := range steps {
		out[k] = stepPart(s)
	}
	sortParts(out)
	return out
}

// stepPart returns one step as a part: its potential is what it would
// make readiness.
func stepPart(s Step) Part {
	a := Part{Kind: PartPromotion, Capabilities: s.Capabilities, Potential: s.Readiness, Steps: []Step{s}}
	switch s.Kind {
	case Close:
		a.Kind = PartGap
	case Answer:
		a.Kind = PartDecision
	}
	return a
}

// sortParts orders parts by their potential, most first, then by how much
// their biggest step adds.
func sortParts(parts []Part) {
	gain := func(a Part) float64 {
		if len(a.Steps) == 0 {
			return 0
		}
		return a.Steps[0].Gain
	}
	slices.SortStableFunc(parts, func(a, b Part) int {
		if c := cmp.Compare(b.Potential, a.Potential); c != 0 {
			return c
		}
		return cmp.Compare(gain(b), gain(a))
	})
}

// within reports whether every one of some capabilities is among others.
func within(these, others []*combine.Capability) bool {
	for _, c := range these {
		if !slices.Contains(others, c) {
			return false
		}
	}
	return true
}

// touches reports whether any of some capabilities is among others.
func touches(these, others []*combine.Capability) bool {
	return slices.ContainsFunc(these, func(c *combine.Capability) bool { return slices.Contains(others, c) })
}
