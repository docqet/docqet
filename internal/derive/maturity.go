package derive

import (
	"math"
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// Declared is the maturity each level declares: what a capability at it
// earns with every outcome it expects met. Each sits inside its level's
// band, so something whose capabilities are all at one level, meeting what
// it expects, lands in that level's band. Drafts declare nothing: they
// don't count.
// docqet:implements rule:maturity-is-earned
var Declared = map[string]float64{"prototype": 15, "alpha": 35, "beta": 60, "ga": 100}

// rise is how much a level declares beyond the level below it: Prototype's
// 15, Alpha's 20, Beta's 25 and GA's 40.
func rise(level string) float64 {
	below := 0.0
	for _, l := range state.Levels {
		if l == level {
			return Declared[l] - below
		}
		if d, ok := Declared[l]; ok {
			below = d
		}
	}
	return 0
}

// Band is a quarter of the maturity scale, named for the level it's closest
// to, whose color it takes.
type Band struct {
	Level string
	Name  string
	From  int
}

// Bands are maturity's quarters, from the lowest.
var Bands = []Band{
	{Level: "prototype", Name: "Experimental", From: 0},
	{Level: "alpha", Name: "Emerging", From: 25},
	{Level: "beta", Name: "Promising", From: 50},
	{Level: "ga", Name: "Established", From: 75},
}

// BandOf returns the band a maturity is in. It's rounded and kept to 0 to
// 100 first, and each band starts at its From: 25 is Emerging.
// docqet:implements rule:maturity-is-earned
func BandOf(maturity float64) Band {
	clamped := min(max(math.Round(maturity), 0), 100)
	return Bands[min(int(clamped)/25, 3)]
}

// Maturity is how far along some work is, as a whole percentage, with the
// band it's in, and Declared, what it would be if every outcome its
// capabilities' levels expect were met.
type Maturity struct {
	Percent  int
	Declared int
	Band     Band
}

func maturity(percent, declared float64) *Maturity {
	p := int(math.Round(percent))
	return &Maturity{Percent: p, Declared: int(math.Round(declared)), Band: BandOf(float64(p))}
}

// shortfall is an outcome a capability's level expects that what's open on
// it leaves short, with what does, by key: each gap that affects it, and
// each decision that leaves it open where no tradeoff settles it. It's short
// while any of them is open. A tradeoff alone leaves it unmet by choice,
// which costs nothing: it was chosen, and its drawback accepted.
type shortfall struct {
	outcome state.Outcome
	by      []exposedTo
}

func (s shortfall) open() bool { return len(s.by) > 0 }

// shortfallsOf returns the outcomes a capability's level expects that what's
// open on it leaves short, from the same gaps, tradeoffs and decisions its
// outcome standings come from.
// docqet:implements rule:maturity-is-earned
func shortfallsOf(p *combine.Product, c *combine.Capability) []shortfall {
	if p.Rubric == nil {
		return nil
	}
	src := outcomeSourcesOf(p, c)
	var out []shortfall
	for qi := range p.Rubric.Qualities {
		for _, o := range OutcomesOf(&p.Rubric.Qualities[qi]) {
			if !AppliesAt(o, c.Stability) {
				continue
			}
			s := shortfall{outcome: o}
			gaps, tradeoffs, decisions, _ := affecting(c, src, o)
			for _, g := range gaps {
				s.by = append(s.by, exposedTo{key: GapRef(g), gap: g})
			}
			if len(tradeoffs) == 0 {
				for _, d := range decisions {
					s.by = append(s.by, exposedTo{key: decisionRef(d), decision: d})
				}
			}
			if s.open() {
				out = append(out, s)
			}
		}
	}
	return out
}

// firstExpected returns, for each level, how many outcomes the rubric first
// expects at it, whether or not a later level still does: an outcome's
// share is fixed by its level alone.
// docqet:implements rule:maturity-is-earned
func firstExpected(r *state.Rubric) map[string]int {
	counts := map[string]int{}
	if r == nil {
		return counts
	}
	for qi := range r.Qualities {
		for _, o := range OutcomesOf(&r.Qualities[qi]) {
			counts[o.Level]++
		}
	}
	return counts
}

// earned is what a capability at level earns of what its level declares,
// with some outcomes short: each unmet outcome takes its share of what's
// left, Π(1 − share). An outcome's share is its level's rise, split across
// the outcomes the rubric first expects at that level, of what that level
// declares: a fixed share, so the same shortfall costs more points on a
// higher level, and promoting still always earns more.
// With every outcome met, it's what the level declares. A draft earns
// nothing.
// docqet:implements rule:maturity-is-earned rule:promoting-raises-readiness
func earned(level string, first map[string]int, short []shortfall) float64 {
	declared, ok := Declared[level]
	if !ok {
		return 0
	}
	score := declared
	for _, s := range short {
		if !s.open() {
			continue
		}
		n := first[s.outcome.Level]
		if n == 0 {
			continue
		}
		score *= 1 - rise(s.outcome.Level)/float64(n)/Declared[s.outcome.Level]
	}
	return score
}

// EarnedScore returns what a capability earns of what its level declares,
// 0 to 100, as earned says, or 0 for a draft.
// docqet:implements capability:work-out-maturity
func EarnedScore(p *combine.Product, c *combine.Capability) float64 {
	if !started(c.Stability) {
		return 0
	}
	return earned(c.Stability, firstExpected(p.Rubric), shortfallsOf(p, c))
}

// CapabilitiesMaturity returns the maturity of some capabilities, as of a
// feature, an area, a project, a persona or an initiative: the plain average
// of what each earns, each counting once, whatever its level. Drafts are left
// out, and it's nil when nothing is started. It's worked out from the
// capabilities alone, never from the figures of what they're in, and rounded
// last.
// docqet:implements capability:work-out-maturity rule:maturity-averages-capabilities rule:roll-ups-come-from-capabilities
func CapabilitiesMaturity(p *combine.Product, capabilities []*combine.Capability) *Maturity {
	first := firstExpected(p.Rubric)
	total, declared, n := 0.0, 0.0, 0
	for _, c := range capabilities {
		d, ok := Declared[c.Stability]
		if !ok {
			continue
		}
		total += earned(c.Stability, first, shortfallsOf(p, c))
		declared += d
		n++
	}
	if n == 0 {
		return nil
	}
	return maturity(total/float64(n), declared/float64(n))
}

// FeatureMaturity returns a feature's maturity, from its capabilities.
func FeatureMaturity(p *combine.Product, f *combine.Feature) *Maturity {
	return CapabilitiesMaturity(p, CapabilitiesByID(p, f.Capabilities))
}

// AreaMaturity returns an area's maturity, from its capabilities, each once,
// so it reads the same wherever it shows.
func AreaMaturity(p *combine.Product, a *combine.Area) *Maturity {
	return CapabilitiesMaturity(p, AreaCapabilities(p, a))
}

// ProductMaturity returns the maturity of everything showing, one project or
// several: from every capability, in a feature or not, so a capability
// written in several projects counts once. A project's own maturity is this,
// of the product combined from that project alone.
func ProductMaturity(p *combine.Product) *Maturity {
	return CapabilitiesMaturity(p, p.Capabilities)
}

// Unmet is an expected outcome a gap leaves unmet on a capability, and, for
// one worked out from what the capability follows, the rules and
// constraints the gap says don't hold there, by reference.
type Unmet struct {
	Capability *combine.Capability
	Outcome    state.Outcome
	Through    []string
}

// UnmetBy returns every expected outcome a gap leaves unmet, on each
// capability it counts on whose level expects it, in the order of those
// capabilities and then the rubric's.
// docqet:implements rule:maturity-is-earned
func UnmetBy(p *combine.Product, g *combine.Gap) []Unmet {
	key := GapRef(g)
	var out []Unmet
	for _, c := range Covers(p, g.On) {
		for _, s := range shortfallsOf(p, c) {
			if !slices.ContainsFunc(s.by, func(e exposedTo) bool { return e.key == key }) {
				continue
			}
			u := Unmet{Capability: c, Outcome: s.outcome}
			if s.outcome.From != nil {
				_, _, _, unheld := affecting(c, outcomeSourcesOf(p, c), s.outcome)
				for _, h := range unheld {
					if slices.Contains(h.Gaps, g) {
						u.Through = append(u.Through, h.Ref)
					}
				}
			}
			out = append(out, u)
		}
	}
	return out
}
