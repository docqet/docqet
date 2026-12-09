package derive

import (
	"slices"

	"math"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// LevelScore is what a capability at a level adds to a maturity: its score,
// and how much weight that score carries in the average.
type LevelScore struct {
	Score  int
	Weight int
}

// MaturityLevels is each level's score and weight. Higher levels weigh more,
// one GA as much as 1.5 Betas, 2 Alphas or 3 Prototypes, in maturity and in
// exposure alike, and each score sits inside its level's band, so
// something whose capabilities are all at one level, meeting what it
// expects, lands in that level's band. Drafts have neither: they don't
// count.
var MaturityLevels = map[string]LevelScore{
	"prototype": {Score: 15, Weight: 2},
	"alpha":     {Score: 35, Weight: 3},
	"beta":      {Score: 60, Weight: 4},
	"ga":        {Score: 100, Weight: 6},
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

// expectedAt returns, for each level, how many outcomes the rubric first
// expects at it that a capability at level still does.
func expectedAt(r *state.Rubric, level string) map[string]int {
	counts := map[string]int{}
	if r == nil {
		return counts
	}
	for qi := range r.Qualities {
		for _, o := range OutcomesOf(&r.Qualities[qi]) {
			if AppliesAt(o, level) {
				counts[o.Level]++
			}
		}
	}
	return counts
}

// earnedScore is what a capability at level earns of its level's score,
// with some outcomes short: each level up to its own adds its rise in
// MaturityLevels, Prototype's 15, Alpha's 20, Beta's 25 and GA's 40, in the
// share of the outcomes it first expects, and the capability's level still
// does, that nothing open leaves short. With every outcome met, it's the
// level's score. A draft earns nothing.
// docqet:implements rule:maturity-is-earned
func earnedScore(level string, expected map[string]int, short []shortfall) float64 {
	score, below := 0.0, 0.0
	for _, l := range state.Levels {
		if combine.Rank(l) > combine.Rank(level) {
			break
		}
		top := float64(MaturityLevels[l].Score)
		rise := top - below
		below = top
		n := expected[l]
		if n == 0 {
			score += rise
			continue
		}
		unmet := 0
		for _, s := range short {
			if s.outcome.Level == l && s.open() {
				unmet++
			}
		}
		score += rise * float64(n-unmet) / float64(n)
	}
	return score
}

// EarnedScore returns what a capability earns of its level's score, 0 to
// 100, as earnedScore says, or 0 for a draft.
// docqet:implements capability:work-out-maturity
func EarnedScore(p *combine.Product, c *combine.Capability) float64 {
	if !started(c.Stability) {
		return 0
	}
	return earnedScore(c.Stability, expectedAt(p.Rubric, c.Stability), shortfallsOf(p, c))
}

// bandWeighted returns the maturity of some maturities, as of an area or a
// product from its features: their weighted average, each
// weighted as a capability in its band would be, however many capabilities
// it has, rounded. Each comes in already rounded. Those with none are left
// out, and it's nil when none has one.
// docqet:implements rule:roll-ups-weigh-by-level
func bandWeighted(maturities []*Maturity) *Maturity {
	total, declared, weights := 0, 0, 0
	for _, m := range maturities {
		if m == nil {
			continue
		}
		w := MaturityLevels[m.Band.Level].Weight
		total += m.Percent * w
		declared += m.Declared * w
		weights += w
	}
	if weights == 0 {
		return nil
	}
	return maturity(float64(total)/float64(weights), float64(declared)/float64(weights))
}

// CapabilitiesMaturity returns the maturity of some capabilities, as of a
// feature, a persona or an initiative: the weighted average of what each
// earns of its level's score, weighted by its level, in MaturityLevels.
// Drafts are left out, and it's nil when nothing is started.
// docqet:implements capability:work-out-maturity rule:roll-ups-weigh-by-level
func CapabilitiesMaturity(p *combine.Product, capabilities []*combine.Capability) *Maturity {
	total, declared, weights := 0.0, 0.0, 0.0
	for _, c := range capabilities {
		s, ok := MaturityLevels[c.Stability]
		if !ok {
			continue
		}
		w := float64(s.Weight)
		total += EarnedScore(p, c) * w
		declared += float64(s.Score) * w
		weights += w
	}
	if weights == 0 {
		return nil
	}
	return maturity(total/weights, declared/weights)
}

// FeatureMaturity returns a feature's maturity: each capability counts once,
// at what it earns of its level.
func FeatureMaturity(p *combine.Product, f *combine.Feature) *Maturity {
	return CapabilitiesMaturity(p, CapabilitiesByID(p, f.Capabilities))
}

// AreaMaturity returns an area's maturity: band-weighted over its features.
func AreaMaturity(p *combine.Product, a *combine.Area) *Maturity {
	var features []*Maturity
	for _, id := range a.Features {
		if f := p.Feature(id); f != nil {
			features = append(features, FeatureMaturity(p, f))
		}
	}
	return bandWeighted(features)
}

// ProductMaturity returns the maturity of everything showing, one project or
// several: band-weighted over its features, so a capability written in
// several projects counts once. A project's own maturity is this, of the product
// combined from that project alone.
func ProductMaturity(p *combine.Product) *Maturity {
	features := make([]*Maturity, len(p.Features))
	for i, f := range p.Features {
		features[i] = FeatureMaturity(p, f)
	}
	return bandWeighted(features)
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
