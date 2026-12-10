package derive

import (
	"cmp"
	"math"
	"slices"
	"strings"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

// ImpactFactors is each impact's factor: negligible weighs next to nothing,
// and each step up adds the same, to damaging's whole.
var ImpactFactors = map[string]float64{"negligible": 0.1, "inconvenient": 0.4, "blocking": 0.7, "damaging": 1}

// LikelihoodFactors is each likelihood's factor: each step down takes off a
// quarter.
var LikelihoodFactors = map[string]float64{"certain": 1, "expected": 0.75, "possible": 0.5, "unlikely": 0.25}

// ReachFactors is each reach's factor, as likelihood's.
var ReachFactors = map[string]float64{"all": 1, "most": 0.75, "some": 0.5, "few": 0.25}

// severity is what a gap's or rated decision's ratings multiply to, on 0 to
// 100, unrounded: 100 is damaging, certain and reaching all. It's kept to a
// millionth, so a product that's exactly halfway, such as blocking and
// expected's 52.5, rounds up as written rather than down from 52.4999….
// docqet:implements rule:risk-is-its-ratings
func severity(impact, likelihood, reach string) float64 {
	return math.Round(ImpactFactors[impact]*LikelihoodFactors[likelihood]*ReachFactors[reach]*1e8) / 1e6
}

// AtStake turns a score on risk's scale, such as a risk or an exposure,
// into the share of what's relied on that it puts at stake, 0 to 1: its
// square, so a small risk puts very little at stake and a large one a lot.
// A risk of 50 puts a quarter at stake. 100 counts as 99.5, so no one risk
// puts everything at stake, and closing any other still gives back
// something.
// docqet:implements rule:at-stake-is-risk-squared rule:lowering-risk-raises-readiness
func AtStake(score float64) float64 {
	s := min(max(score, 0), 99.5) / 100
	return s * s
}

// scoreOf turns a share at stake back into a score on risk's scale, 0 to
// 100, unrounded: AtStake's inverse.
// docqet:implements rule:at-stake-is-risk-squared
func scoreOf(atStake float64) float64 {
	return math.Sqrt(min(max(atStake, 0), 1)) * 100
}

// Verdict is whether leaving a gap open is acceptable, by the third of the
// scale its risk falls in.
type Verdict string

// The verdicts.
const (
	Unacceptable Verdict = "unacceptable"
	Tolerable    Verdict = "tolerable"
	Acceptable   Verdict = "acceptable"
)

// Verdicts are the verdicts, worst first.
var Verdicts = []Verdict{Unacceptable, Tolerable, Acceptable}

// VerdictFrom is the score each verdict starts at.
var VerdictFrom = map[Verdict]int{Unacceptable: 67, Tolerable: 33, Acceptable: 0}

// VerdictOf returns the verdict for a score.
// docqet:implements rule:risk-is-its-ratings
func VerdictOf(score int) Verdict {
	switch {
	case score >= VerdictFrom[Unacceptable]:
		return Unacceptable
	case score >= VerdictFrom[Tolerable]:
		return Tolerable
	}
	return Acceptable
}

// Risk is what's at stake in leaving a gap, or a rated decision, open: what
// it could do, from its impact, likelihood and reach alone, each's factor,
// and what they multiply to, on 0 to 100 with its verdict. It's the same
// wherever it shows: no capability's level changes it. On is every
// capability it counts on, and Started how many of them are started, since
// only those count toward exposure.
type Risk struct {
	Impact     string
	Likelihood string
	Reach      string
	Factors    Factors
	Score      int
	Verdict    Verdict
	On         []*combine.Capability
	Started    int
}

// Factors is each rating's factor, and what they multiply to, unrounded.
type Factors struct {
	Impact, Likelihood, Reach, Score float64
}

// riskOf returns the risk of some ratings, counted on some capabilities.
func riskOf(impact, likelihood, reach string, on []*combine.Capability) Risk {
	f := Factors{Impact: ImpactFactors[impact], Likelihood: LikelihoodFactors[likelihood], Reach: ReachFactors[reach]}
	f.Score = severity(impact, likelihood, reach)
	r := Risk{Impact: impact, Likelihood: likelihood, Reach: reach, Factors: f, Score: int(math.Round(f.Score)), On: on}
	r.Verdict = VerdictOf(r.Score)
	for _, c := range on {
		if started(c.Stability) {
			r.Started++
		}
	}
	return r
}

// Covers returns the capabilities the docs a gap, tradeoff or decision is
// on cover, each once: a capability itself, a feature's or an area's
// capabilities, every capability a mechanism applies to or a component
// serves, and the capabilities serving a persona, solving a problem or
// bearing on a constraint.
func Covers(p *combine.Product, on []string) []*combine.Capability {
	var ids []string
	for _, ref := range on {
		typ, id, _ := strings.Cut(ref, ":")
		var caps []*combine.Capability
		switch typ {
		case state.TypeCapability:
			ids = appendNew(ids, id)
			continue
		case state.TypeFeature:
			if f := p.Feature(id); f != nil {
				ids = appendNew(ids, f.Capabilities...)
			}
			continue
		case state.TypeArea:
			if a := p.Area(id); a != nil {
				caps = AreaCapabilities(p, a)
			}
		case state.TypeMechanism, state.TypeComponent:
			if t := p.Technical(ref); t != nil {
				ids = appendNew(ids, t.Capabilities...)
			}
			continue
		case state.TypePersona:
			if x := p.Persona(id); x != nil {
				caps = PersonaCapabilities(p, x)
			}
		case state.TypeProblem:
			if x := p.Problem(id); x != nil {
				caps = ProblemCapabilities(p, x)
			}
		case state.TypeConstraint:
			if x := p.Constraint(id); x != nil {
				caps = ConstraintCapabilities(p, x)
			}
		}
		for _, c := range caps {
			ids = appendNew(ids, c.ID)
		}
	}
	return CapabilitiesByID(p, ids)
}

// RiskOf returns a gap's risk, counted on each capability the docs it's on
// cover. A tradeoff has none: it's chosen.
// docqet:implements capability:score-risk
func RiskOf(p *combine.Product, g *combine.Gap) Risk {
	return riskOf(g.Impact, g.Likelihood, g.Reach, Covers(p, g.On))
}

// Scored is one gap among several, with its risk, whether it Shows on any
// of the capabilities they're looked at for, and its Score there: its
// risk's score where it shows on a started one of them, and 0 where it
// doesn't, since a draft claims nothing.
type Scored struct {
	Gap     *combine.Gap
	Risk    Risk
	Shows   bool
	Score   int
	Verdict Verdict
}

// Across is what's at stake across some gaps, as in a capability, feature,
// area, persona or component: each gap scored there, riskiest first, the
// highest of those and its verdict, and how many fall in each verdict. Score
// is nil, and Verdict "", with no gaps.
type Across struct {
	Score   *int
	Verdict Verdict
	Items   []Scored
	Counts  map[Verdict]int
}

// RiskAcross returns what's at stake across some gaps: each one's risk where
// it shows on a started capability within, or wherever it shows on a
// started one when within is nil. A gap showing only on drafts there scores
// 0, since a draft claims nothing.
func RiskAcross(p *combine.Product, gaps []*combine.Gap, within []*combine.Capability) Across {
	var ids map[string]bool
	if within != nil {
		ids = map[string]bool{}
		for _, c := range within {
			ids[c.ID] = true
		}
	}
	items := make([]Scored, 0, len(gaps))
	for _, g := range gaps {
		s := Scored{Gap: g, Risk: RiskOf(p, g)}
		in := func(c *combine.Capability) bool { return ids == nil || ids[c.ID] }
		s.Shows = slices.ContainsFunc(s.Risk.On, in)
		if slices.ContainsFunc(s.Risk.On, func(c *combine.Capability) bool { return in(c) && started(c.Stability) }) {
			s.Score = s.Risk.Score
		}
		s.Verdict = VerdictOf(s.Score)
		items = append(items, s)
	}
	slices.SortStableFunc(items, func(a, b Scored) int { return b.Score - a.Score })
	a := Across{Items: items, Counts: map[Verdict]int{}}
	for _, v := range Verdicts {
		a.Counts[v] = 0
	}
	for _, s := range items {
		a.Counts[s.Verdict]++
	}
	if len(items) > 0 {
		a.Score = &items[0].Score
		a.Verdict = items[0].Verdict
	}
	return a
}

// byRisk orders risks riskiest first: by score, then by how many started
// capabilities it counts on, most first. It's for slices.SortStableFunc.
func byRisk(a, b Risk) int {
	if d := cmp.Compare(b.Factors.Score, a.Factors.Score); d != 0 {
		return d
	}
	return b.Started - a.Started
}

// InRiskOrder returns items in order of their risk, riskiest first, keeping
// the given order among equals. of says which gap each is.
func InRiskOrder[T any](p *combine.Product, items []T, of func(T) *combine.Gap) []T {
	risks := make([]Risk, len(items))
	order := make([]int, len(items))
	for i, item := range items {
		risks[i] = RiskOf(p, of(item))
		order[i] = i
	}
	slices.SortStableFunc(order, func(a, b int) int { return byRisk(risks[a], risks[b]) })
	out := make([]T, len(items))
	for i, j := range order {
		out[i] = items[j]
	}
	return out
}
