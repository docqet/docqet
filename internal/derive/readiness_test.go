package derive_test

import (
	"fmt"
	"maps"
	"math"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/index"
	"github.com/docqet/docqet/internal/state"
)

// Outcomes the rubric expects, one first expected at each level from Alpha.
const (
	alphaOutcome = "outcome:security/alpha/stable-dependencies"
	betaOutcome  = "outcome:utility/beta/success-agreed"
	gaOutcome    = "outcome:reliability/ga/recovery"
)

// project indexes some docs, each by file name and its frontmatter, with a
// docqet.yaml, and combines them, failing on any doc that isn't valid.
func project(t *testing.T, docs map[string]string) *combine.Product {
	t.Helper()
	fs := fstest.MapFS{"docqet.yaml": &fstest.MapFile{Data: []byte("project:\n  id: hotel\n  name: Hotel\n")}}
	for name, fm := range docs {
		fs[name] = &fstest.MapFile{Data: []byte("---\n" + fm + "---\n")}
	}
	st, err := index.Index(fs)
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range st.Findings {
		if f.Type == state.InvalidFrontmatter || f.Type == state.BrokenLink {
			t.Fatalf("the docs aren't valid: %s: %s", f.File, f.Message)
		}
	}
	return combine.Combine([]*state.State{st})
}

func capability(id, level string) string {
	return fmt.Sprintf("docqet: capability\nid: %s\nname: %s\ndescription: Something the hotel does.\nstability: %s\n", id, id, level)
}

func gap(id, on, impact, likelihood, reach string, affects ...string) string {
	fm := fmt.Sprintf("docqet: gap\nid: %s\nname: %s\nkind: product\non: [%s]\n", id, id, on)
	if len(affects) > 0 {
		fm += "affects: [" + strings.Join(affects, ", ") + "]\n"
	}
	return fm + fmt.Sprintf("impact: %s\nlikelihood: %s\nreach: %s\ndescription: Something falls short.\n", impact, likelihood, reach)
}

func tradeoff(id, on string, affects ...string) string {
	return fmt.Sprintf("docqet: tradeoff\nid: %s\nname: %s\nkind: product\non: [%s]\naffects: [%s]\ndescription: Something was chosen.\nbenefit: It's simpler.\ndrawback: It does less.\n",
		id, id, on, strings.Join(affects, ", "))
}

func decision(id, on string, affects ...string) string {
	return fmt.Sprintf("docqet: decision\nid: %s\nname: %s\nkind: product\non: [%s]\naffects: [%s]\nquestion: Should it do more?\n",
		id, id, on, strings.Join(affects, ", "))
}

// readinessOf returns a capability's own readiness.
func readinessOf(t *testing.T, p *combine.Product, id string) derive.Readiness {
	t.Helper()
	c := p.Capability(id)
	if c == nil {
		t.Fatalf("capability %q isn't there", id)
	}
	return derive.ReadinessOf(p, []*combine.Capability{c}, derive.ByFeature)
}

// docqet:verifies capability:score-risk rule:risk-is-its-ratings
func TestRisk(t *testing.T) {
	tests := []struct {
		impact, likelihood, reach string
		score                     int
		verdict                   derive.Verdict
	}{
		{"damaging", "certain", "all", 100, derive.Unacceptable},
		{"damaging", "expected", "all", 75, derive.Unacceptable},
		{"damaging", "possible", "all", 50, derive.Tolerable},
		{"damaging", "unlikely", "few", 6, derive.Acceptable},
		{"blocking", "certain", "all", 70, derive.Unacceptable},
		{"blocking", "expected", "all", 53, derive.Tolerable},
		{"inconvenient", "certain", "all", 40, derive.Tolerable},
		{"inconvenient", "certain", "most", 30, derive.Acceptable},
		{"negligible", "certain", "all", 10, derive.Acceptable},
	}
	for _, tt := range tests {
		t.Run(strings.Join([]string{tt.impact, tt.likelihood, tt.reach}, " "), func(t *testing.T) {
			// The same gap on a Prototype and on a GA capability: no level
			// is part of its risk.
			p := project(t, map[string]string{
				"early.md":  capability("early", "prototype"),
				"stable.md": capability("stable", "ga"),
				"gap.md":    gap("short", "capability:early, capability:stable", tt.impact, tt.likelihood, tt.reach),
			})
			r := derive.RiskOf(p, p.Gap("short"))
			if r.Score != tt.score || r.Verdict != tt.verdict {
				t.Errorf("risk = %d %s, want %d %s", r.Score, r.Verdict, tt.score, tt.verdict)
			}
			if r.Started != 2 {
				t.Errorf("counts on %d started capabilities, want 2", r.Started)
			}
			for _, id := range []string{"early", "stable"} {
				e := readinessOf(t, p, id).Exposure
				if e.Score == nil || int(math.Round(*e.Score)) != tt.score {
					t.Errorf("%s's exposure = %v, want %d, its one gap's", id, e.Score, tt.score)
				}
			}
		})
	}
}

// docqet:verifies capability:roll-up-exposure capability:view-readiness rule:riskiest-leads-exposure rule:at-stake-is-risk-squared
func TestCapabilityExposure(t *testing.T) {
	smalls := func(n int) map[string]string {
		docs := map[string]string{}
		for i := range n {
			docs[fmt.Sprintf("small-%d.md", i)] = gap(fmt.Sprintf("small-%d", i), "capability:check-in", "inconvenient", "possible", "all")
		}
		return docs
	}
	tests := []struct {
		name     string
		docs     map[string]string
		from, to float64 // the exposure it's at least, and below
	}{
		{name: "one gap is its own risk", docs: map[string]string{"g.md": gap("g", "capability:check-in", "damaging", "possible", "all")}, from: 50, to: 50.01},
		{name: "many acceptable gaps stay acceptable", docs: smalls(20), from: 20, to: 33},
		{name: "a tolerable gap with many small ones stays tolerable", docs: merge(smalls(20), map[string]string{"g.md": gap("g", "capability:check-in", "damaging", "possible", "all")}), from: 50, to: 67},
		{name: "an unacceptable gap with others rises past its own", docs: merge(smalls(5), map[string]string{"g.md": gap("g", "capability:check-in", "damaging", "expected", "all")}), from: 75.01, to: 100},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, merge(tt.docs, map[string]string{"check-in.md": capability("check-in", "beta")}))
			r := readinessOf(t, p, "check-in")
			if s := r.Exposure.Score; s == nil || *s < tt.from || *s >= tt.to {
				t.Fatalf("exposure = %v, want from %v up to %v", s, tt.from, tt.to)
			}
			// A Beta with nothing unmet earns 60, and its exposure's share
			// of that is at stake.
			if want := 60 * derive.AtStake(*r.Exposure.Score); math.Abs(*r.AtStake-want) > 1e-9 {
				t.Errorf("at stake = %v, want %v, its share of what it earns", *r.AtStake, want)
			}
		})
	}
}

// docqet:verifies capability:view-readiness rule:readiness-is-maturity-less-at-stake
func TestRollUp(t *testing.T) {
	// A Prototype with a gap at 70, which puts 49% at stake, and a GA with
	// nothing open, each counting once.
	p := project(t, map[string]string{
		"early.md":  capability("early", "prototype"),
		"stable.md": capability("stable", "ga"),
		"draft.md":  capability("draft", "draft"),
		"g.md":      gap("g", "capability:early", "blocking", "certain", "all"),
	})
	r := derive.ReadinessOf(p, []*combine.Capability{p.Capability("early"), p.Capability("stable"), p.Capability("draft")}, derive.ByFeature)
	maturity, atStake := (15.0+100)/2, 15*0.49/2
	if math.Abs(*r.Maturity-maturity) > 1e-9 {
		t.Errorf("maturity = %v, want %v, the plain average, the draft left out", *r.Maturity, maturity)
	}
	if math.Abs(*r.AtStake-atStake) > 1e-9 {
		t.Errorf("at stake = %v, want %v, the average of what each puts at stake of what it earns", *r.AtStake, atStake)
	}
	if want := int(math.Round((15*0.51 + 100) / 2)); *r.Percent != want {
		t.Errorf("readiness = %d, want %d, the average of each one's", *r.Percent, want)
	}
	if want := 100 * math.Sqrt(15*0.49/115); math.Abs(*r.Exposure.Score-want) > 1e-9 {
		t.Errorf("exposure = %v, want %v, weighed by what each declares", *r.Exposure.Score, want)
	}
	if b := r.Band(); b == nil || b.From != 50 {
		t.Errorf("band = %+v, want the quarter from 50", b)
	}
}

func merge(a, b map[string]string) map[string]string {
	out := map[string]string{}
	maps.Copy(out, a)
	maps.Copy(out, b)
	return out
}

// firstAt returns how many outcomes the rubric first expects at a level,
// whether or not later levels still do.
func firstAt(t *testing.T, p *combine.Product, level string) int {
	t.Helper()
	n := 0
	for qi := range p.Rubric.Qualities {
		for _, o := range derive.OutcomesOf(&p.Rubric.Qualities[qi]) {
			if o.Level == level {
				n++
			}
		}
	}
	return n
}

// docqet:verifies capability:work-out-maturity rule:maturity-is-earned
func TestEarnedMaturity(t *testing.T) {
	short := func(t *testing.T, p *combine.Product) float64 {
		return 100 - 40/float64(firstAt(t, p, "ga"))
	}
	tests := []struct {
		name string
		docs map[string]string
		want func(*testing.T, *combine.Product) float64
	}{
		{name: "nothing open earns its level", want: func(*testing.T, *combine.Product) float64 { return 100 }},
		{name: "a gap on an outcome costs its share", docs: map[string]string{"g.md": gap("g", "capability:check-in", "negligible", "certain", "all", gaOutcome)}, want: short},
		{name: "a gap on no outcome costs none", docs: map[string]string{"g.md": gap("g", "capability:check-in", "damaging", "certain", "all")}, want: func(*testing.T, *combine.Product) float64 { return 100 }},
		{name: "a decision leaving an outcome open costs its share", docs: map[string]string{"d.md": decision("d", "capability:check-in", gaOutcome)}, want: short},
		{name: "a tradeoff costs none", docs: map[string]string{"t.md": tradeoff("t", "capability:check-in", gaOutcome)}, want: func(*testing.T, *combine.Product) float64 { return 100 }},
		{name: "a tradeoff settles a decision", docs: map[string]string{"t.md": tradeoff("t", "capability:check-in", gaOutcome), "d.md": decision("d", "capability:check-in", gaOutcome)}, want: func(*testing.T, *combine.Product) float64 { return 100 }},
		{name: "a gap costs it beside a tradeoff", docs: map[string]string{"t.md": tradeoff("t", "capability:check-in", gaOutcome), "g.md": gap("g", "capability:check-in", "negligible", "certain", "all", gaOutcome)}, want: short},
		{name: "two on one outcome cost its share once", docs: map[string]string{"g.md": gap("g", "capability:check-in", "negligible", "certain", "all", gaOutcome), "d.md": decision("d", "capability:check-in", gaOutcome)}, want: short},
		{name: "a lower level's outcome costs its own level's share", docs: map[string]string{"g.md": gap("g", "capability:check-in", "negligible", "certain", "all", betaOutcome)}, want: func(t *testing.T, p *combine.Product) float64 {
			return 100 * (1 - 25/float64(firstAt(t, p, "beta"))/60)
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, merge(tt.docs, map[string]string{"check-in.md": capability("check-in", "ga")}))
			want := tt.want(t, p)
			if got := derive.EarnedScore(p, p.Capability("check-in")); math.Abs(got-want) > 1e-9 {
				t.Errorf("earned = %v, want %v", got, want)
			}
			r := readinessOf(t, p, "check-in")
			if math.Abs(*r.Maturity-want) > 1e-9 || *r.Declared != 100 {
				t.Errorf("readiness's maturity = %v of %v, want %v of 100", *r.Maturity, *r.Declared, want)
			}
		})
	}
}

// docqet:verifies capability:find-the-next-step rule:promoting-raises-readiness
func TestPromotingRaisesACapability(t *testing.T) {
	open := map[string]string{
		"g.md":  gap("g", "capability:check-in", "damaging", "expected", "all", gaOutcome),
		"g2.md": gap("g2", "capability:check-in", "blocking", "possible", "most", betaOutcome, alphaOutcome),
		"d.md":  decision("d", "capability:check-in", gaOutcome),
	}
	for _, docs := range []map[string]string{{}, open} {
		previous, previousMaturity := -1.0, -1.0
		for _, level := range state.Levels {
			p := project(t, merge(docs, map[string]string{"check-in.md": capability("check-in", level)}))
			r := readinessOf(t, p, "check-in")
			got := 100 - *r.LevelsToGo - *r.OutcomesUnmet - *r.AtStake
			if got <= previous || *r.Maturity <= previousMaturity {
				t.Errorf("with %d open, readiness at %s = %v and maturity %v, not above %v and %v at the level before", len(docs), level, got, *r.Maturity, previous, previousMaturity)
			}
			previous, previousMaturity = got, *r.Maturity
		}
	}
}

// docqet:verifies capability:find-the-next-step
func TestStepsRaiseMaturity(t *testing.T) {
	p := project(t, map[string]string{
		"check-in.md": capability("check-in", "ga"),
		"d.md":        decision("d", "capability:check-in", gaOutcome),
		"g.md":        gap("g", "capability:check-in", "negligible", "certain", "all", betaOutcome),
	})
	r := readinessOf(t, p, "check-in")
	steps := map[string]derive.Step{}
	for _, s := range r.Steps {
		switch {
		case s.Decision != nil:
			steps["decision:"+s.Decision.ID] = s
		case s.Gap != nil:
			steps["gap:"+s.Gap.ID] = s
		}
	}
	for _, ref := range []string{"decision:d", "gap:g"} {
		s, ok := steps[ref]
		if !ok {
			t.Errorf("no step closes or answers %s, want one, since it leaves an outcome short", ref)
			continue
		}
		if s.Maturity <= *r.Maturity || s.Gain <= 0 {
			t.Errorf("%s raises maturity to %v from %v, gaining %v, want it raised", ref, s.Maturity, *r.Maturity, s.Gain)
		}
	}
}

// docqet:verifies capability:work-out-maturity capability:view-level-claims rule:maturity-is-earned
func TestHoldsItsRules(t *testing.T) {
	const holds = "outcome:functionality/alpha/holds-its-rules"
	follows := func(id, level string) string {
		return capability(id, level) + "follows: [rule:children-free, rule:per-night, constraint:tax-owed]\n"
	}
	docs := map[string]string{
		"children-free.md": "docqet: rule\nid: children-free\nname: Children pay no city tax\nkind: formula\ndescription: The law says so.\n",
		"per-night.md":     "docqet: rule\nid: per-night\nname: City tax is per night\nkind: formula\ndescription: The law says so.\n",
		"elsewhere.md":     "docqet: rule\nid: elsewhere\nname: Something else\nkind: invariant\ndescription: Because.\n",
		"tax-owed.md":      "docqet: constraint\nid: tax-owed\nname: City tax is owed\ndescription: The city taxes stays.\nsource: The city\n",
	}
	share := func(t *testing.T, p *combine.Product) float64 {
		return 100 * (1 - 20/float64(firstAt(t, p, "alpha"))/35)
	}
	full := func(*testing.T, *combine.Product) float64 { return 100 }
	tests := []struct {
		name   string
		level  string
		docs   map[string]string
		want   func(*testing.T, *combine.Product) float64
		unheld []string
	}{
		{name: "every rule held", level: "ga", want: full},
		{name: "a rule not held costs its share", level: "ga", docs: map[string]string{"g.md": gap("g", "capability:tax", "inconvenient", "certain", "all", "rule:children-free")},
			want: share, unheld: []string{"rule:children-free"}},
		{name: "a constraint not kept to costs it too", level: "ga", docs: map[string]string{"g.md": gap("g", "capability:tax", "inconvenient", "certain", "all", "constraint:tax-owed")},
			want: share, unheld: []string{"constraint:tax-owed"}},
		{name: "several not held cost it once", level: "ga", docs: map[string]string{
			"g.md":  gap("g", "capability:tax", "inconvenient", "certain", "all", "rule:children-free", "rule:per-night"),
			"g2.md": gap("g2", "capability:tax", "negligible", "certain", "all", "constraint:tax-owed"),
		}, want: share, unheld: []string{"rule:children-free", "rule:per-night", "constraint:tax-owed"}},
		{name: "a rule it doesn't follow costs nothing", level: "ga", docs: map[string]string{"g.md": gap("g", "capability:tax", "inconvenient", "certain", "all", "rule:elsewhere")}, want: full},
		{name: "a Prototype isn't expected to hold them yet", level: "prototype", docs: map[string]string{"g.md": gap("g", "capability:tax", "inconvenient", "certain", "all", "rule:children-free")},
			want: func(*testing.T, *combine.Product) float64 { return 15 }, unheld: []string{"rule:children-free"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, merge(merge(docs, tt.docs), map[string]string{"tax.md": follows("tax", tt.level)}))
			c := p.Capability("tax")
			if got, want := derive.EarnedScore(p, c), tt.want(t, p); math.Abs(got-want) > 1e-9 {
				t.Errorf("earned = %v, want %v", got, want)
			}
			o, ok := outcomeByID(p, holds)
			if !ok {
				t.Fatalf("the rubric has no %s", holds)
			}
			s := derive.OutcomeStandingOf(p, c, o)
			var unheld []string
			for _, u := range s.Unheld {
				unheld = append(unheld, u.Ref)
			}
			if strings.Join(unheld, " ") != strings.Join(tt.unheld, " ") {
				t.Errorf("unheld = %q, want %q", unheld, tt.unheld)
			}
			if want := tt.level == "ga" && len(tt.unheld) > 0; (s.Standing == derive.StandingGap) != want {
				t.Errorf("standing = %s, want gap %v", s.Standing, want)
			}
		})
	}
}

func outcomeByID(p *combine.Product, id string) (state.Outcome, bool) {
	for qi := range p.Rubric.Qualities {
		for _, o := range derive.OutcomesOf(&p.Rubric.Qualities[qi]) {
			if o.ID == id {
				return o, true
			}
		}
	}
	return state.Outcome{}, false
}

// docqet:verifies capability:view-level-claims rule:maturity-is-earned
func TestUnmetBy(t *testing.T) {
	p := project(t, map[string]string{
		"children-free.md": "docqet: rule\nid: children-free\nname: Children pay no city tax\nkind: formula\ndescription: The law says so.\n",
		"tax.md":           capability("tax", "ga") + "follows: [rule:children-free]\n",
		"early.md":         capability("early", "prototype") + "follows: [rule:children-free]\n",
		"g.md":             gap("g", "capability:tax, capability:early", "inconvenient", "certain", "all", "rule:children-free", gaOutcome),
	})
	var got []string
	for _, u := range derive.UnmetBy(p, p.Gap("g")) {
		got = append(got, fmt.Sprintf("%s %s %s", u.Capability.ID, u.Outcome.ID, strings.Join(u.Through, ",")))
	}
	// The Prototype expects neither yet.
	want := []string{
		"tax outcome:functionality/alpha/holds-its-rules rule:children-free",
		"tax " + gaOutcome + " ",
	}
	if strings.Join(got, "\n") != strings.Join(want, "\n") {
		t.Errorf("unmet =\n%s\nwant\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
}

// docqet:verifies capability:work-out-maturity rule:maturity-is-earned
func TestLowerOutcomesStayExpected(t *testing.T) {
	for _, level := range []string{"alpha", "beta", "ga"} {
		t.Run(level, func(t *testing.T) {
			p := project(t, map[string]string{
				"children-free.md": "docqet: rule\nid: children-free\nname: Children pay no city tax\nkind: formula\ndescription: The law says so.\n",
				"tax.md":           capability("tax", level) + "follows: [rule:children-free]\n",
				"g.md":             gap("g", "capability:tax", "negligible", "certain", "all", alphaOutcome),
				"g2.md":            gap("g2", "capability:tax", "negligible", "certain", "all", "rule:children-free"),
			})
			declared := map[string]float64{"alpha": 35, "beta": 60, "ga": 100}[level]
			// Two of Alpha's outcomes unmet, each taking its share, Alpha's
			// 20 split across the outcomes Alpha first expects, of Alpha's
			// 35, off what's left.
			each := 1 - 20/float64(firstAt(t, p, "alpha"))/35
			want := declared * each * each
			if got := derive.EarnedScore(p, p.Capability("tax")); math.Abs(got-want) > 1e-9 {
				t.Errorf("earned at %s = %v, want %v", level, got, want)
			}
		})
	}
}

// docqet:verifies capability:view-readiness
func TestUnmetCounts(t *testing.T) {
	p := project(t, map[string]string{
		"check-in.md":  capability("check-in", "ga"),
		"check-out.md": capability("check-out", "beta"),
		"a.md":         gap("a", "capability:check-in", "inconvenient", "possible", "all", alphaOutcome, betaOutcome),
		"b.md":         gap("b", "capability:check-out", "inconvenient", "possible", "all", alphaOutcome),
		"t.md":         tradeoff("t", "capability:check-in", gaOutcome),
	})
	r := derive.ReadinessOf(p, []*combine.Capability{p.Capability("check-in"), p.Capability("check-out")}, derive.ByFeature)
	// Each capability's unmet outcome counts, so the Alpha one counts twice;
	// the GA one a tradeoff affects is met by choice.
	want := map[string]int{"alpha": 2, "beta": 1}
	if !maps.Equal(r.Unmet, want) {
		t.Errorf("unmet = %v, want %v", r.Unmet, want)
	}
}
