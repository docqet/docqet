package derive

import (
	"math"
	"slices"

	"github.com/docqet/docqet/api/internal/combine"
)

// GapsOn returns the gaps that show on a capability: its own, then those of
// the mechanisms and components it's built on.
func GapsOn(p *combine.Product, c *combine.Capability) []*combine.Gap {
	ids := slices.Clone(c.Gaps)
	for _, t := range BuiltOn(p, c) {
		ids = appendNew(ids, t.Gaps...)
	}
	gaps := gapsByID(p, ids)
	return gaps
}

// Readiness is how ready people can rely on some capabilities being: a
// recommendation, 0 to 100, for people to judge by: the average of what
// each earns less what's at stake of it. Percent is rounded, and nil with
// nothing started. Maturity is theirs, unrounded, the average of what each
// earns: nil with nothing started. Declared is the average of what their
// levels declare. What's missing from 100% comes in three parts, unrounded
// points, nil with nothing started, adding up to 100 less readiness:
// LevelsToGo, what their levels don't yet declare; OutcomesUnmet, what the
// outcomes left unmet cost; and AtStake, what the gaps and rated decisions
// put at stake of what they earn. Unmet is how many of the outcomes their
// levels expect the gaps and open decisions leave unmet, each capability's
// counted, by the level that first expects each outcome. Drag is what drags
// it down most, nil with nothing missing. Levels is each capability's level,
// Draft for a draft. Gaps is
// every gap on them, their own and those of what they're built on, each
// scored on them, and Decisions how the open decisions on them spread
// across the verdicts. Started is how many it's worked out from, and NotStarted
// the drafts, which never count. Steps is what would raise it, one
// thing at a time, most first, and Parts where it could rise, one level
// below what it's of, by how far, most first.
type Readiness struct {
	Percent       *int
	Maturity      *float64
	Declared      *float64
	LevelsToGo    *float64
	OutcomesUnmet *float64
	AtStake       *float64
	Unmet         map[string]int
	Drag          *Drag
	Exposure      Exposure
	Levels        []string
	Gaps          Across
	Decisions     DecisionSpread
	Started       int
	NotStarted    []*combine.Capability
	Steps         []Step
	Parts         []Part
}

// ReadinessOf returns the readiness of some capabilities, as of a
// capability, feature, area, persona or product: 100% less levels to go,
// outcomes unmet and what's at stake, with what would raise it, and the
// drafts, not started, which never count. by is what its areas are: the
// parts one level below what it's of.
// docqet:implements capability:view-readiness
func ReadinessOf(p *combine.Product, capabilities []*combine.Capability, by Grouping) Readiness {
	return ReadinessIn(p, capabilities, nil, by)
}

// ReadinessIn returns the readiness of some capabilities, as ReadinessOf
// does, looking into some of them for what would raise it: those in one
// of its parts, such as a feature of a persona's. Its figures are of them
// all, so what each step adds reads the same as it did one level up, but
// its steps are only those that change something among in, and its parts
// one level below them, as by says. With in nil, it looks into them all.
// docqet:implements capability:view-readiness capability:find-the-next-step
func ReadinessIn(p *combine.Product, capabilities, in []*combine.Capability, by Grouping) Readiness {
	var gaps []*combine.Gap
	seen := map[*combine.Gap]bool{}
	for _, c := range capabilities {
		for _, g := range GapsOn(p, c) {
			if !seen[g] {
				seen[g] = true
				gaps = append(gaps, g)
			}
		}
	}
	parts := sharesOf(p, capabilities)
	r := Readiness{
		Exposure:  exposureOf(parts),
		Levels:    make([]string, len(capabilities)),
		Gaps:      RiskAcross(p, gaps, capabilities),
		Decisions: DecisionSpreadOn(p, capabilities),
		Started:   len(parts),
		Unmet:     unmetOf(parts),
	}
	for i, c := range capabilities {
		r.Levels[i] = c.Stability
		if !started(c.Stability) {
			r.NotStarted = append(r.NotStarted, c)
		}
	}
	if f, ok := figuresOf(parts); ok {
		percent := int(math.Round(f.readiness))
		r.Percent, r.Maturity, r.Declared = &percent, &f.maturity, &f.declared
		r.LevelsToGo, r.OutcomesUnmet, r.AtStake = &f.levelsToGo, &f.outcomesUnmet, &f.atStake
		r.Steps = stepsOf(p, parts, f)
		r.Drag = dragOf(p, parts, f, r.Steps)
		var looked []bool
		if in != nil {
			looked = make([]bool, len(parts))
			for n, part := range parts {
				looked[n] = slices.Contains(in, part.capability)
			}
			r.Steps = slices.DeleteFunc(r.Steps, func(s Step) bool { return !touches(s.Capabilities, in) })
		}
		r.Parts = partsOf(p, parts, f, r.Steps, by, looked)
	}
	return r
}

// unmetOf returns how many outcomes the gaps and open decisions leave unmet
// on some started capabilities, each capability's counted, by the level that
// first expects each outcome.
func unmetOf(parts []capabilityShare) map[string]int {
	unmet := map[string]int{}
	for _, c := range parts {
		for _, s := range c.short {
			if s.open() {
				unmet[s.outcome.Level]++
			}
		}
	}
	return unmet
}

// ReadinessBand is a quarter of the readiness scale, named for what it
// recommends.
type ReadinessBand struct {
	From int
	Name string
	Says string
}

// ReadinessBands are readiness's quarters, from the lowest.
var ReadinessBands = []ReadinessBand{
	{From: 0, Name: "Unready", Says: "Most of what they need is still being explored, or what's open on it puts a lot at stake."},
	{From: 25, Name: "Partial", Says: "Some of it can be used, but much of what they need is still taking shape."},
	{From: 50, Name: "Viable", Says: "Enough is settled for them to rely on day to day."},
	{From: 75, Name: "Ready", Says: "What they need is mostly stable, and little is at stake in what's still open."},
}

// Band returns the quarter a readiness falls in, from its rounded percent,
// or nil with nothing started.
func (r Readiness) Band() *ReadinessBand {
	if r.Percent == nil {
		return nil
	}
	return readinessBandOf(*r.Percent)
}

// readinessBandOf returns the quarter a rounded readiness falls in.
// docqet:implements rule:readiness-is-maturity-less-at-stake
func readinessBandOf(percent int) *ReadinessBand {
	band := ReadinessBands[0]
	for _, b := range ReadinessBands {
		if percent >= b.From {
			band = b
		}
	}
	return &band
}

// IsReady reports whether a readiness is in the Ready quarter, by its
// percent alone, and whether anything is started: with nothing started, it's
// neither ready nor not.
func (r Readiness) IsReady() (ready, started bool) {
	if r.Percent == nil {
		return false, false
	}
	return *r.Percent >= ReadinessBands[3].From, true
}
