package derive_test

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path"
	"testing"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/state"
)

// gapAt is a gap whose ratings multiply to score.
func gapAt(id, on string, score int, affects ...string) string {
	ratings := map[int][3]string{
		100: {"damaging", "certain", "all"},
		70:  {"blocking", "certain", "all"},
		50:  {"damaging", "possible", "all"},
		40:  {"inconvenient", "certain", "all"},
		30:  {"inconvenient", "certain", "most"},
		20:  {"inconvenient", "possible", "all"},
		10:  {"negligible", "certain", "all"},
	}
	r, ok := ratings[score]
	if !ok {
		panic(fmt.Sprintf("no ratings for %d", score))
	}
	return gap(id, on, r[0], r[1], r[2], affects...)
}

// missing is 100 less what's missing: readiness, unrounded.
func missing(r derive.Readiness) float64 {
	return 100 - *r.LevelsToGo - *r.OutcomesUnmet - *r.AtStake
}

// wantReadiness checks a readiness against what it should be, unrounded,
// from what's missing and as rounded.
func wantReadiness(t *testing.T, r derive.Readiness, want float64) {
	t.Helper()
	if r.Percent == nil {
		t.Fatalf("readiness is nil, want %v", want)
	}
	if got := missing(r); math.Abs(got-want) > 1e-9 {
		t.Errorf("100 − levels to go − outcomes unmet − at stake = %v, want %v", got, want)
	}
	if *r.Percent != int(math.Round(want)) {
		t.Errorf("readiness = %d, want %d", *r.Percent, int(math.Round(want)))
	}
}

func near(got, want, tolerance float64) bool { return math.Abs(got-want) <= tolerance }

// docqet:verifies rule:at-stake-is-risk-squared
func TestAtStakeIsRiskSquared(t *testing.T) {
	for score, want := range map[float64]float64{0: 0, 20: .04, 50: .25, 70: .49, 100: .990025, 120: .990025} {
		if got := derive.AtStake(score); math.Abs(got-want) > 1e-12 {
			t.Errorf("AtStake(%v) = %v, want %v", score, got, want)
		}
	}

	// A gap at 100 leaves something of what a GA earns.
	p := project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"g.md":      gapAt("g", "capability:stable", 100),
	})
	r := readinessOf(t, p, "stable")
	wantReadiness(t, r, 100*(1-.990025))
	if missing(r) <= 0 {
		t.Errorf("readiness = %v, want above 0", missing(r))
	}
	if !near(*r.Exposure.Score, 99.5, 1e-9) {
		t.Errorf("exposure = %v, want 99.5", *r.Exposure.Score)
	}
}

// docqet:verifies rule:riskiest-leads-exposure capability:roll-up-exposure
func TestRiskiestLeadsExposure(t *testing.T) {
	smalls := func(n int) map[string]string {
		docs := map[string]string{}
		for i := range n {
			docs[fmt.Sprintf("small-%d.md", i)] = gapAt(fmt.Sprintf("small-%d", i), "capability:stable", 20)
		}
		return docs
	}
	acceptableTop := .325 * .325
	tests := []struct {
		name     string
		docs     map[string]string
		share    float64
		exposure int
		verdict  derive.Verdict
	}{
		{name: "nothing open", docs: map[string]string{}, share: 0, exposure: 0, verdict: derive.Acceptable},
		{name: "one alone is its own share", docs: map[string]string{"g.md": gapAt("g", "capability:stable", 50)}, share: .25, exposure: 50, verdict: derive.Tolerable},
		{name: "two at 20", docs: smalls(2), share: acceptableTop * (1 - (1-.04/acceptableTop)*(1-.04/acceptableTop)), exposure: 25, verdict: derive.Acceptable},
		{name: "ten at 20 stay acceptable", docs: smalls(10), share: acceptableTop * (1 - math.Pow(1-.04/acceptableTop, 10)), exposure: 32, verdict: derive.Acceptable},
		{name: "70 and 50", docs: map[string]string{"g.md": gapAt("g", "capability:stable", 70), "g2.md": gapAt("g2", "capability:stable", 50)}, share: 1 - .51*.75, exposure: 79, verdict: derive.Unacceptable},
		{name: "a rated decision counts", docs: map[string]string{"d.md": decision("d", "capability:stable") + "impact: damaging\nlikelihood: possible\nreach: all\n"}, share: .25, exposure: 50, verdict: derive.Tolerable},
		{name: "an unrated decision doesn't", docs: map[string]string{"d.md": decision("d", "capability:stable")}, share: 0, exposure: 0, verdict: derive.Acceptable},
		{name: "a draft has nothing at stake", docs: map[string]string{"g.md": gapAt("g", "capability:stable", 50), "stable.md": capability("stable", "draft")}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, merge(map[string]string{"stable.md": capability("stable", "ga")}, tt.docs))
			r := readinessOf(t, p, "stable")
			if p.Capability("stable").Stability == "draft" {
				if r.Exposure.Score != nil || r.AtStake != nil {
					t.Errorf("exposure = %v and at stake %v, want nil", r.Exposure.Score, r.AtStake)
				}
				return
			}
			share := 0.0
			if len(r.Exposure.ExposedTo) > 0 {
				share = r.Exposure.ExposedTo[0].Share
			}
			if !near(share, tt.share, 1e-9) {
				t.Errorf("share at stake = %v, want %v", share, tt.share)
			}
			if got := int(math.Round(*r.Exposure.Score)); got != tt.exposure || *r.Exposure.Band != tt.verdict {
				t.Errorf("exposure = %v %s, want %d %s", *r.Exposure.Score, *r.Exposure.Band, tt.exposure, tt.verdict)
			}
			wantReadiness(t, r, 100*(1-tt.share))
		})
	}

	// The doc's figures, as written.
	p := project(t, merge(map[string]string{"stable.md": capability("stable", "ga")}, smalls(2)))
	if s := readinessOf(t, p, "stable").Exposure.ExposedTo[0].Share; !near(s, .0649, .0001) {
		t.Errorf("two at 20 put %v at stake, want about 6.49%%", s)
	}
	p = project(t, merge(map[string]string{"stable.md": capability("stable", "ga")}, smalls(10)))
	if s := readinessOf(t, p, "stable").Exposure.ExposedTo[0].Share; !near(s, .105, .001) {
		t.Errorf("ten at 20 put %v at stake, want about 10.5%%", s)
	}
}

// docqet:verifies rule:maturity-is-earned capability:work-out-maturity
func TestMaturityIsEarned(t *testing.T) {
	const prototypeOutcome = "outcome:utility/prototype/judged"
	const optIn = "outcome:compatibility/prototype/opt-in" // until Alpha
	const delivers = "outcome:utility/ga/delivers"
	rule := "docqet: rule\nid: per-night\nname: City tax is per night\nkind: product\ndescription: The law says so.\n"
	tests := []struct {
		name, level string
		affects     []string
		cost        float64 // the points it costs, to 0.05
	}{
		{name: "rules not held on Alpha", level: "alpha", affects: []string{"rule:per-night"}, cost: 1.25},
		{name: "rules not held on Beta", level: "beta", affects: []string{"rule:per-night"}, cost: 2.1},
		{name: "rules not held on GA", level: "ga", affects: []string{"rule:per-night"}, cost: 3.6},
		{name: "a Prototype outcome on a Prototype", level: "prototype", affects: []string{prototypeOutcome}, cost: 2.5},
		{name: "a Prototype outcome on GA", level: "ga", affects: []string{prototypeOutcome}, cost: 16.7},
		{name: "an outcome no longer expected counts as met", level: "beta", affects: []string{optIn}, cost: 0},
		{name: "an outcome still expected through its until", level: "prototype", affects: []string{optIn}, cost: 2.5},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, map[string]string{
				"per-night.md": rule,
				"tax.md":       capability("tax", tt.level) + "follows: [rule:per-night]\n",
				"g.md":         gapAt("g", "capability:tax", 10, tt.affects...),
			})
			declared := derive.Declared[tt.level]
			got := declared - derive.EarnedScore(p, p.Capability("tax"))
			if !near(got, tt.cost, .05) {
				t.Errorf("costs %v points, want %v", got, tt.cost)
			}
			r := readinessOf(t, p, "tax")
			if !near(*r.OutcomesUnmet, got, 1e-9) || *r.Declared != declared {
				t.Errorf("outcomes unmet = %v of %v declared, want %v of %v", *r.OutcomesUnmet, *r.Declared, got, declared)
			}
		})
	}

	// Each outcome's share of what's left: two multiply.
	p := project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"g.md":      gapAt("g", "capability:stable", 10, gaOutcome, delivers),
	})
	each := 1 - 40/float64(firstAt(t, p, "ga"))/100
	if got, want := derive.EarnedScore(p, p.Capability("stable")), 100*each*each; !near(got, want, 1e-9) {
		t.Errorf("two of GA's unmet earn %v, want %v", got, want)
	}
	for level, n := range map[string]int{"prototype": 6, "alpha": 16, "beta": 27, "ga": 24} {
		if got := firstAt(t, p, level); got != n {
			t.Errorf("%s first expects %d outcomes, want %d", level, got, n)
		}
	}
}

// docqet:verifies rule:maturity-averages-capabilities capability:work-out-maturity
func TestMaturityAveragesCapabilities(t *testing.T) {
	p := project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"early.md":  capability("early", "prototype"),
		"draft.md":  capability("draft", "draft"),
	})
	caps := derive.CapabilitiesByID(p, []string{"stable", "early", "draft"})
	m := derive.CapabilitiesMaturity(p, caps)
	if m == nil || m.Percent != 58 || m.Declared != 58 {
		t.Errorf("maturity = %+v, want 58 of 58", m)
	}
	r := derive.ReadinessOf(p, caps, derive.ByFeature)
	if *r.Maturity != 57.5 || r.Started != 2 || len(r.NotStarted) != 1 {
		t.Errorf("maturity = %v of %d started, %d not, want 57.5 of 2, 1 not", *r.Maturity, r.Started, len(r.NotStarted))
	}
	if m := derive.CapabilitiesMaturity(p, derive.CapabilitiesByID(p, []string{"draft"})); m != nil {
		t.Errorf("a draft alone's maturity = %+v, want nil", m)
	}
}

// docqet:verifies rule:risk-weighs-more-on-stable-work capability:roll-up-exposure
func TestRiskWeighsMoreOnStableWork(t *testing.T) {
	tests := []struct {
		name     string
		gapOn    string
		share    float64
		exposure int
		verdict  derive.Verdict
	}{
		{name: "a gap on the GA", gapOn: "capability:stable", share: 100 * .25 / 115, exposure: 47, verdict: derive.Tolerable},
		{name: "a gap on the Prototype", gapOn: "capability:early", share: 15 * .25 / 115, exposure: 18, verdict: derive.Acceptable},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, map[string]string{
				"stable.md": capability("stable", "ga"),
				"early.md":  capability("early", "prototype"),
				"g.md":      gapAt("g", tt.gapOn, 50),
			})
			e := derive.ExposureOf(p, derive.CapabilitiesByID(p, []string{"stable", "early"}))
			if want := 100 * math.Sqrt(tt.share); !near(*e.Score, want, 1e-9) {
				t.Errorf("exposure = %v, want %v", *e.Score, want)
			}
			if got := int(math.Round(*e.Score)); got != tt.exposure || *e.Band != tt.verdict {
				t.Errorf("exposure = %d %s, want %d %s", got, *e.Band, tt.exposure, tt.verdict)
			}
		})
	}

	// Meeting an outcome changes maturity, never exposure.
	caps := []string{"stable", "early"}
	unmet := project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"early.md":  capability("early", "prototype"),
		"g.md":      gapAt("g", "capability:stable", 50, gaOutcome),
	})
	met := project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"early.md":  capability("early", "prototype"),
		"g.md":      gapAt("g", "capability:stable", 50),
	})
	a := derive.ReadinessOf(unmet, derive.CapabilitiesByID(unmet, caps), derive.ByFeature)
	b := derive.ReadinessOf(met, derive.CapabilitiesByID(met, caps), derive.ByFeature)
	if *a.Exposure.Score != *b.Exposure.Score {
		t.Errorf("exposure = %v with the outcome unmet, %v met, want them the same", *a.Exposure.Score, *b.Exposure.Score)
	}
	if *a.Maturity >= *b.Maturity {
		t.Errorf("maturity = %v with the outcome unmet, %v met, want it lower unmet", *a.Maturity, *b.Maturity)
	}
}

// docqet:verifies rule:readiness-is-maturity-less-at-stake capability:view-readiness
func TestReadinessIsMaturityLessAtStake(t *testing.T) {
	t.Run("a Beta earning about 54 with about 23% at stake", func(t *testing.T) {
		betas := []string{
			"outcome:utility/beta/confirmed", "outcome:utility/beta/success-agreed", "outcome:usability/beta/self-serve",
			"outcome:usability/beta/clear-results", "outcome:usability/beta/recover", "outcome:usability/beta/everyone",
			"outcome:functionality/beta/unusual-input",
		}
		p := project(t, map[string]string{
			"check-in.md": capability("check-in", "beta"),
			"g.md":        gapAt("g", "capability:check-in", 40, betas...),
			"g2.md":       gapAt("g2", "capability:check-in", 30),
			"g3.md":       gapAt("g3", "capability:check-in", 10),
		})
		earned := 60 * math.Pow(1-25/27.0/60, 7)
		top := .665 * .665
		share := top * (1 - (1-.16/top)*(1-.09/top)*(1-.01/top))
		r := readinessOf(t, p, "check-in")
		wantReadiness(t, r, earned*(1-share))
		if *r.Percent != 42 {
			t.Errorf("readiness = %d, want 42", *r.Percent)
		}
		if *r.LevelsToGo != 40 || !near(*r.OutcomesUnmet, 60-earned, 1e-9) || !near(*r.AtStake, earned*share, 1e-9) {
			t.Errorf("missing = %v + %v + %v, want 40 + %v + %v", *r.LevelsToGo, *r.OutcomesUnmet, *r.AtStake, 60-earned, earned*share)
		}
		if b := r.Band(); b.Name != "Partial" {
			t.Errorf("band = %s, want Partial", b.Name)
		}
	})
	t.Run("a GA with nothing open beside a Prototype with a gap at 50", func(t *testing.T) {
		p := project(t, map[string]string{
			"stable.md": capability("stable", "ga"),
			"early.md":  capability("early", "prototype"),
			"g.md":      gapAt("g", "capability:early", 50),
		})
		r := derive.ReadinessOf(p, derive.CapabilitiesByID(p, []string{"stable", "early"}), derive.ByFeature)
		wantReadiness(t, r, (100+15*.75)/2)
		if *r.Percent != 56 || *r.LevelsToGo != 42.5 || *r.OutcomesUnmet != 0 || !near(*r.AtStake, 1.875, 1e-9) {
			t.Errorf("readiness = %d = 100 − %v − %v − %v, want 56 = 100 − 42.5 − 0 − 1.875", *r.Percent, *r.LevelsToGo, *r.OutcomesUnmet, *r.AtStake)
		}
	})
	t.Run("every capability at GA with nothing open", func(t *testing.T) {
		p := project(t, map[string]string{"stable.md": capability("stable", "ga")})
		r := readinessOf(t, p, "stable")
		wantReadiness(t, r, 100)
		if r.Drag != nil {
			t.Errorf("drag = %+v, want nil with nothing missing", r.Drag)
		}
	})
}

// docqet:verifies rule:roll-ups-come-from-capabilities capability:view-readiness capability:find-the-next-step
func TestRollUpsComeFromCapabilities(t *testing.T) {
	feature := func(id, area string) string {
		return fmt.Sprintf("docqet: feature\nid: %s\nname: %s\ndescription: Something.\nwithin: area:%s\n", id, id, area)
	}
	in := func(id, level, f string) string { return capability(id, level) + "within: feature:" + f + "\n" }
	docs := map[string]string{
		"stays.md":   "docqet: area\nid: stays\nname: Stays\ndescription: Stays.\n",
		"front.md":   feature("front", "stays"),
		"rooms.md":   feature("rooms", "stays"),
		"alone.md":   in("alone", "beta", "front"),
		"loose.md":   capability("loose", "prototype"),
		"g.md":       gapAt("g", "capability:alone", 50, betaOutcome),
		"g2.md":      gapAt("g2", "capability:alone, capability:room-0", 70),
		"loose-g.md": gapAt("loose-g", "capability:loose", 20),
	}
	levels := []string{"prototype", "alpha", "beta", "ga", "draft"}
	for i := range 10 {
		docs[fmt.Sprintf("room-%d.md", i)] = in(fmt.Sprintf("room-%d", i), levels[i%len(levels)], "rooms")
	}
	p := project(t, docs)

	t.Run("one capability alone reads as it does on its own", func(t *testing.T) {
		f := p.Feature("front")
		a := derive.ReadinessOf(p, derive.CapabilitiesByID(p, f.Capabilities), derive.ByFeature)
		b := readinessOf(t, p, "alone")
		if *a.Percent != *b.Percent || *a.Maturity != *b.Maturity || *a.LevelsToGo != *b.LevelsToGo ||
			*a.OutcomesUnmet != *b.OutcomesUnmet || *a.AtStake != *b.AtStake || *a.Exposure.Score != *b.Exposure.Score {
			t.Errorf("the feature reads %+v, the capability %+v", a, b)
		}
		if m, c := derive.FeatureMaturity(p, f), derive.CapabilitiesMaturity(p, []*combine.Capability{p.Capability("alone")}); *m != *c {
			t.Errorf("the feature's maturity = %+v, the capability's %+v", m, c)
		}
	})

	t.Run("an area counts each capability once", func(t *testing.T) {
		a := p.Area("stays")
		caps := derive.AreaCapabilities(p, a)
		if len(caps) != 11 {
			t.Fatalf("the area counts %d capabilities, want 11", len(caps))
		}
		if m, c := derive.AreaMaturity(p, a), derive.CapabilitiesMaturity(p, caps); *m != *c {
			t.Errorf("the area's maturity = %+v, its capabilities' %+v", m, c)
		}
		total, n := 0.0, 0
		for _, c := range caps {
			if c.Stability != "draft" {
				total += derive.EarnedScore(p, c)
				n++
			}
		}
		r := derive.ReadinessOf(p, caps, derive.ByFeature)
		if !near(*r.Maturity, total/float64(n), 1e-9) {
			t.Errorf("the area's maturity = %v, want %v, its capabilities' average", *r.Maturity, total/float64(n))
		}
		// Not the average of its two features'.
		front := derive.ReadinessOf(p, derive.CapabilitiesByID(p, p.Feature("front").Capabilities), derive.ByFeature)
		rooms := derive.ReadinessOf(p, derive.CapabilitiesByID(p, p.Feature("rooms").Capabilities), derive.ByFeature)
		if halves := (*front.Maturity + *rooms.Maturity) / 2; near(*r.Maturity, halves, 1e-6) {
			t.Errorf("the area's maturity = %v, the average of its features', want it from its capabilities", *r.Maturity)
		}
		weighted := (*front.Maturity*float64(front.Started) + *rooms.Maturity*float64(rooms.Started)) / float64(front.Started+rooms.Started)
		if !near(*r.Maturity, weighted, 1e-9) {
			t.Errorf("the area's maturity = %v, want %v, its features' weighted by their capabilities", *r.Maturity, weighted)
		}
	})

	t.Run("the product counts a capability in no feature", func(t *testing.T) {
		all := derive.CapabilitiesMaturity(p, p.Capabilities)
		if m := derive.ProductMaturity(p); *m != *all {
			t.Errorf("the product's maturity = %+v, every capability's %+v", m, all)
		}
		areas := derive.AreaMaturity(p, p.Area("stays"))
		if *areas == *all {
			t.Errorf("the product's maturity = %+v, the area's, want the loose Prototype counted", all)
		}
	})

	t.Run("a step reads as the figures with it done", func(t *testing.T) {
		caps := []string{"alone", "loose", "room-0", "room-1", "room-2", "room-3", "room-4"}
		r := derive.ReadinessOf(p, derive.CapabilitiesByID(p, caps), derive.ByFeature)
		closed := map[string]bool{}
		for _, s := range r.Steps {
			if s.Kind != derive.Close {
				continue
			}
			without := map[string]string{}
			for name, fm := range docs {
				if name != s.Gap.ID+".md" {
					without[name] = fm
				}
			}
			q := project(t, without)
			after := derive.ReadinessOf(q, derive.CapabilitiesByID(q, caps), derive.ByFeature)
			if !near(s.Readiness, missing(after), 1e-9) || !near(s.Gain, missing(after)-missing(r), 1e-9) {
				t.Errorf("closing %s reads %v (+%v), want %v, readiness without it", s.Gap.ID, s.Readiness, s.Gain, missing(after))
			}
			if !near(s.Maturity, *after.Maturity, 1e-9) || !near(s.Exposure, *after.Exposure.Score, 1e-9) {
				t.Errorf("closing %s reads maturity %v exposure %v, want %v and %v", s.Gap.ID, s.Maturity, s.Exposure, *after.Maturity, *after.Exposure.Score)
			}
			closed[s.Gap.ID] = true
		}
		if len(closed) != 3 {
			t.Errorf("closes %v, want g, g2 and loose-g", closed)
		}
	})
}

// docqet:verifies rule:promoting-raises-readiness capability:find-the-next-step
func TestPromotingRaisesReadiness(t *testing.T) {
	tests := []struct {
		name         string
		docs         map[string]string
		before, gain float64
	}{
		{name: "with a gap at 50 leaving one of Alpha's outcomes unmet", docs: map[string]string{"g.md": gapAt("g", "capability:early", 50, alphaOutcome)}, before: 15 * .75},
		{name: "with nothing open", docs: map[string]string{}, before: 15},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := project(t, merge(tt.docs, map[string]string{"early.md": capability("early", "prototype")}))
			r := readinessOf(t, p, "early")
			wantReadiness(t, r, tt.before)
			var promote *derive.Step
			for i, s := range r.Steps {
				if s.Kind == derive.Promote {
					promote = &r.Steps[i]
				}
			}
			if promote == nil || promote.To != "alpha" {
				t.Fatalf("no step promotes it to Alpha: %+v", r.Steps)
			}
			q := project(t, merge(tt.docs, map[string]string{"early.md": capability("early", "alpha")}))
			after := readinessOf(t, q, "early")
			if !near(promote.Readiness, missing(after), 1e-9) || !near(promote.Gain, missing(after)-tt.before, 1e-9) {
				t.Errorf("promoting reads %v (+%v), want %v at Alpha", promote.Readiness, promote.Gain, missing(after))
			}
			if promote.Maturity <= *r.Maturity {
				t.Errorf("promoting makes maturity %v from %v, want it raised", promote.Maturity, *r.Maturity)
			}
		})
	}

	// The doc's figures: 11.3 to 25.3, +14, where it's +20 with nothing open.
	p := project(t, map[string]string{"early.md": capability("early", "alpha"), "g.md": gapAt("g", "capability:early", 50, alphaOutcome)})
	r := readinessOf(t, p, "early")
	if want := 35 * (1 - 20/float64(firstAt(t, p, "alpha"))/35) * .75; !near(missing(r), want, 1e-9) || !near(want, 25.3, .05) || !near(want-11.25, 14, .1) {
		t.Errorf("at Alpha it's %v ready, want %v, about 25.3", missing(r), want)
	}
}

// docqet:verifies rule:lowering-risk-raises-readiness capability:find-the-next-step
func TestLoweringRiskRaisesReadiness(t *testing.T) {
	p := project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"g50.md":    gapAt("g50", "capability:stable", 50),
		"g20.md":    gapAt("g20", "capability:stable", 20),
	})
	r := readinessOf(t, p, "stable")
	top := .665 * .665
	wantReadiness(t, r, 100*(1-top*(1-(1-.25/top)*(1-.04/top))))
	if *r.Percent != 73 {
		t.Errorf("readiness = %d, want 73", *r.Percent)
	}
	after := map[string]int{"g20": 75, "g50": 96}
	for _, s := range r.Steps {
		if s.Kind != derive.Close {
			continue
		}
		if want, ok := after[s.Gap.ID]; !ok || int(math.Round(s.Readiness)) != want || s.Gain <= 0 {
			t.Errorf("closing %s makes it %v, want %d", s.Gap.ID, s.Readiness, want)
		}
		delete(after, s.Gap.ID)
	}
	if len(after) > 0 {
		t.Errorf("no step closes %v", after)
	}

	// Beside a gap at 100, closing a gap at 50 still adds something.
	p = project(t, map[string]string{
		"stable.md": capability("stable", "ga"),
		"g100.md":   gapAt("g100", "capability:stable", 100),
		"g50.md":    gapAt("g50", "capability:stable", 50),
	})
	r = readinessOf(t, p, "stable")
	wantReadiness(t, r, 100*(1-.990025)*.75)
	found := false
	for _, s := range r.Steps {
		if s.Kind == derive.Close && s.Gap.ID == "g50" {
			found = true
			if !near(s.Gain, 100*(1-.990025)*.25, 1e-9) || !near(s.Gain, .25, .001) {
				t.Errorf("closing the 50 adds %v, want about 0.25", s.Gain)
			}
		}
	}
	if !found {
		t.Error("no step closes the gap at 50")
	}
}

// docqet:verifies rule:readiness-is-maturity-less-at-stake rule:riskiest-leads-exposure rule:risk-weighs-more-on-stable-work capability:find-the-next-step capability:view-readiness
func TestHotel(t *testing.T) {
	body, err := os.ReadFile("../../../examples/hotel-bookings/.docqet/state.json")
	if err != nil {
		t.Fatal(err)
	}
	var st state.State
	if err := json.Unmarshal(body, &st); err != nil {
		t.Fatal(err)
	}
	p := combine.Combine([]*state.State{&st})

	clerk := p.Persona("front-desk-clerk")
	if clerk == nil {
		t.Fatal("no front desk clerk")
	}
	r := derive.ReadinessOf(p, derive.PersonaCapabilities(p, clerk), derive.ByFeature)
	if *r.Percent != 30 {
		t.Errorf("readiness = %d, want 30", *r.Percent)
	}
	if !near(*r.LevelsToGo, 46, .01) || !near(*r.OutcomesUnmet, 1.1, .05) || !near(*r.AtStake, 22.94, .01) {
		t.Errorf("missing = %v + %v + %v, want 46.0 + 1.1 + 22.94", *r.LevelsToGo, *r.OutcomesUnmet, *r.AtStake)
	}
	if !near(*r.Exposure.Score, 66, .5) {
		t.Errorf("exposure = %v, want about 66", *r.Exposure.Score)
	}

	name := func(s derive.Step) string {
		switch {
		case s.Kind == derive.Promote:
			return s.Capability.ID + " to " + s.To
		case s.Gap != nil:
			return "close " + path.Base(s.Gap.ID)
		case s.Decision != nil:
			return "answer " + s.Decision.ID
		}
		return string(s.Kind)
	}
	want := []struct {
		step string
		gain float64
	}{
		{"close migrations-only-go-forward", 10.06},
		{"check-in to ga", 5.53},
		{"close late-cancellations-refunded-in-full", 5.20},
		{"close calendar-needs-a-mouse", 4.38},
		{"group-bookings to alpha", 2.93},
	}
	if len(r.Steps) < len(want) {
		t.Fatalf("%d steps, want at least %d", len(r.Steps), len(want))
	}
	for i, w := range want {
		if s := r.Steps[i]; name(s) != w.step || !near(s.Gain, w.gain, .01) {
			t.Errorf("step %d = %s +%.4f, want %s +%.2f", i+1, name(s), s.Gain, w.step, w.gain)
		}
	}
	found := false
	for _, s := range r.Steps {
		if name(s) == "cancellations to beta" {
			found = true
			if !near(s.Gain, .04, .005) {
				t.Errorf("cancellations to Beta adds %v, want about 0.04", s.Gain)
			}
		}
	}
	if !found {
		t.Error("no step promotes cancellations to Beta")
	}

	reservations := p.Feature("reservations")
	caps := derive.CapabilitiesByID(p, reservations.Capabilities)
	if e := derive.ExposureOf(p, caps); !near(*e.Score, 84, .5) {
		t.Errorf("reservations' exposure = %v, want about 84", *e.Score)
	}
	if m := derive.FeatureMaturity(p, reservations); m.Percent != 36 {
		t.Errorf("reservations' maturity = %d, want 36", m.Percent)
	}

	d := r.Drag
	if d == nil || d.Part != derive.DragLevelsToGo || d.Capability == nil || d.Capability.ID != "group-bookings" || !near(d.GivesBack, 12, .5) {
		t.Errorf("drag = %+v, want levels to go, group bookings giving back about 12", d)
	}
}
