package derive_test

import (
	"fmt"
	"maps"
	"math"
	"math/rand/v2"
	"slices"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
)

// The invariants are checked on generated projects. Each case has its own
// generator, seeded from invariantSeed and its number, so one failing case
// reproduces alone.
const (
	invariantSeed  = 20261209
	invariantCases = 200
)

// prototypeOutcome is an outcome the rubric first expects at Prototype.
const prototypeOutcome = "outcome:utility/prototype/judged"

// Each rating from its lowest.
var (
	impacts     = []string{"negligible", "inconvenient", "blocking", "damaging"}
	likelihoods = []string{"unlikely", "possible", "expected", "certain"}
	reaches     = []string{"few", "some", "most", "all"}
	ratingNames = []string{"impact", "likelihood", "reach"}
)

// What a gap can affect: an outcome first expected at each level, and the
// rule some capabilities follow. A decision affects only the outcomes.
var affectable = []string{prototypeOutcome, alphaOutcome, betaOutcome, gaOutcome, "rule:kept"}

// genCapability is a generated capability, in feature f<feature>.
type genCapability struct {
	level   string
	feature int
	follows bool
}

// genOpen is a generated gap or decision, on some capabilities by index or,
// for a decision, on a feature. A closed or answered one is gone, so the
// others keep their IDs.
type genOpen struct {
	on      []int
	feature int // -1 when it's on capabilities
	rated   bool
	ratings [3]int // impact, likelihood and reach, from the lowest
	affects []string
	gone    bool
}

// genProject is a generated project: one area, a:, its features f0 and f1,
// capabilities c0 to c4, gaps g0 to g4 and decisions d0 and d1.
type genProject struct {
	features     int
	capabilities []genCapability
	gaps         []genOpen
	decisions    []genOpen
}

func caseRand(n int) *rand.Rand {
	return rand.New(rand.NewPCG(invariantSeed, uint64(n)))
}

func generate(rng *rand.Rand) genProject {
	levels := []string{"draft", "prototype", "alpha", "beta", "ga"}
	g := genProject{features: 1 + rng.IntN(2)}
	for i := range 2 + rng.IntN(4) {
		c := genCapability{level: levels[rng.IntN(len(levels))], feature: rng.IntN(g.features), follows: rng.IntN(2) == 0}
		if i < g.features {
			c.feature = i // no feature is empty
		}
		g.capabilities = append(g.capabilities, c)
	}
	some := func() []int {
		var on []int
		for len(on) == 0 {
			for i := range g.capabilities {
				if rng.IntN(2) == 0 {
					on = append(on, i)
				}
			}
		}
		return on
	}
	affects := func(from []string) []string {
		var out []string
		for _, a := range from {
			if rng.IntN(3) == 0 {
				out = append(out, a)
			}
		}
		return out
	}
	ratings := func() [3]int { return [3]int{rng.IntN(4), rng.IntN(4), rng.IntN(4)} }
	for range rng.IntN(6) {
		g.gaps = append(g.gaps, genOpen{on: some(), feature: -1, rated: true, ratings: ratings(), affects: affects(affectable)})
	}
	for range rng.IntN(3) {
		d := genOpen{on: some(), feature: -1, rated: rng.IntN(2) == 0, ratings: ratings(), affects: affects(affectable[:4])}
		if rng.IntN(3) == 0 {
			d.on, d.feature = nil, rng.IntN(g.features)
		}
		g.decisions = append(g.decisions, d)
	}
	return g
}

func (g genProject) clone() genProject {
	g.capabilities = slices.Clone(g.capabilities)
	g.gaps = slices.Clone(g.gaps)
	g.decisions = slices.Clone(g.decisions)
	return g
}

func capID(i int) string { return fmt.Sprintf("c%d", i) }

func (o genOpen) onRefs() string {
	if o.feature >= 0 {
		return fmt.Sprintf("feature:f%d", o.feature)
	}
	var refs []string
	for _, i := range o.on {
		refs = append(refs, "capability:"+capID(i))
	}
	return strings.Join(refs, ", ")
}

// countsOn returns the started capabilities a gap or decision counts on.
func (g genProject) countsOn(o genOpen) []string {
	var ids []string
	for i, c := range g.capabilities {
		on := slices.Contains(o.on, i) || o.feature >= 0 && c.feature == o.feature
		if on && c.level != "draft" {
			ids = append(ids, capID(i))
		}
	}
	return ids
}

func (g genProject) docs() map[string]string {
	docs := map[string]string{
		"a.md":    "docqet: area\nid: a\nname: A\ndescription: A part of the hotel.\n",
		"kept.md": "docqet: rule\nid: kept\nname: Kept\nkind: product\ndescription: Because.\n",
	}
	for f := range g.features {
		docs[fmt.Sprintf("f%d.md", f)] = fmt.Sprintf("docqet: feature\nid: f%d\nname: F%d\ndescription: Part of what the hotel offers.\nwithin: area:a\n", f, f)
	}
	for i, c := range g.capabilities {
		fm := capability(capID(i), c.level) + fmt.Sprintf("within: feature:f%d\n", c.feature)
		if c.follows {
			fm += "follows: [rule:kept]\n"
		}
		docs[capID(i)+".md"] = fm
	}
	for i, o := range g.gaps {
		if !o.gone {
			id := fmt.Sprintf("g%d", i)
			docs[id+".md"] = gap(id, o.onRefs(), impacts[o.ratings[0]], likelihoods[o.ratings[1]], reaches[o.ratings[2]], o.affects...)
		}
	}
	for i, o := range g.decisions {
		if !o.gone {
			id := fmt.Sprintf("d%d", i)
			fm := decision(id, o.onRefs(), o.affects...)
			if o.rated {
				fm += fmt.Sprintf("impact: %s\nlikelihood: %s\nreach: %s\n", impacts[o.ratings[0]], likelihoods[o.ratings[1]], reaches[o.ratings[2]])
			}
			docs[id+".md"] = fm
		}
	}
	return docs
}

// rollUp is something whose figures are shown: a capability alone, a
// feature, the area, the product or some capabilities.
type rollUp struct {
	name         string
	capabilities []*combine.Capability
}

func (r rollUp) counts(ids []string) bool {
	return slices.ContainsFunc(r.capabilities, func(c *combine.Capability) bool { return slices.Contains(ids, c.ID) })
}

// rollUpsOf returns each capability alone, each feature, the area, the
// product and some capabilities, by index.
func rollUpsOf(t *testing.T, p *combine.Product, g genProject, subset []int) []rollUp {
	t.Helper()
	var out []rollUp
	for i := range g.capabilities {
		out = append(out, rollUp{name: "capability " + capID(i), capabilities: []*combine.Capability{p.Capability(capID(i))}})
	}
	for f := range g.features {
		id := fmt.Sprintf("f%d", f)
		out = append(out, rollUp{name: "feature " + id, capabilities: derive.CapabilitiesByID(p, p.Feature(id).Capabilities)})
	}
	out = append(out, rollUp{name: "area a", capabilities: derive.AreaCapabilities(p, p.Area("a"))}, rollUp{name: "product", capabilities: p.Capabilities})
	some := rollUp{name: "capabilities"}
	for _, i := range subset {
		some.name += " " + capID(i)
		some.capabilities = append(some.capabilities, p.Capability(capID(i)))
	}
	return append(out, some)
}

func subsetOf(rng *rand.Rand, n int) []int {
	var out []int
	for len(out) == 0 {
		for i := range n {
			if rng.IntN(2) == 0 {
				out = append(out, i)
			}
		}
	}
	return out
}

// figure is a roll-up's figures, unrounded: readiness is 100 less what's
// missing, which TestReadinessAddsUp checks is its readiness.
type figure struct {
	started                       bool
	readiness, maturity, exposure float64
}

func figureOf(p *combine.Product, capabilities []*combine.Capability) figure {
	r := derive.ReadinessOf(p, capabilities, derive.ByFeature)
	if r.Percent == nil {
		return figure{}
	}
	return figure{started: true, readiness: 100 - *r.LevelsToGo - *r.OutcomesUnmet - *r.AtStake, maturity: *r.Maturity, exposure: *r.Exposure.Score}
}

func same(a, b float64) bool { return math.Abs(a-b) <= 1e-9 }

// unchanged returns what differs between a roll-up's figures before and
// after, which should be the same.
func unchanged(before, after figure) []string {
	switch {
	case before.started != after.started:
		return []string{fmt.Sprintf("started %v, then %v", before.started, after.started)}
	case !before.started:
		return nil
	}
	var out []string
	for _, x := range []struct {
		name string
		b, a float64
	}{{"readiness", before.readiness, after.readiness}, {"maturity", before.maturity, after.maturity}, {"exposure", before.exposure, after.exposure}} {
		if !same(x.b, x.a) {
			out = append(out, fmt.Sprintf("%s went from %v to %v, want it unchanged", x.name, x.b, x.a))
		}
	}
	return out
}

// listed returns docs, by file name, for a failure message.
func listed(docs map[string]string) string {
	var b strings.Builder
	for _, name := range slices.Sorted(maps.Keys(docs)) {
		fmt.Fprintf(&b, "  %s:\n    %s\n", name, strings.ReplaceAll(strings.TrimSpace(docs[name]), "\n", "\n    "))
	}
	return b.String()
}

// changedDocs returns the docs that differ, before and after.
func changedDocs(before, after map[string]string) string {
	var b strings.Builder
	for _, name := range slices.Sorted(maps.Keys(merge(before, after))) {
		if before[name] == after[name] {
			continue
		}
		for _, side := range []struct {
			label string
			docs  map[string]string
		}{{"before", before}, {"after", after}} {
			fm, ok := side.docs[name]
			if !ok {
				fm = "(none)"
			}
			fmt.Fprintf(&b, "  %s, %s:\n    %s\n", name, side.label, strings.ReplaceAll(strings.TrimSpace(fm), "\n", "\n    "))
		}
	}
	return b.String()
}

// failing reports a case's failures, if any, and stops after a few failing
// cases.
type failing struct {
	t     *testing.T
	cases int
}

func (f *failing) report(n int, what string, errs []string, docs string) {
	f.t.Helper()
	if len(errs) == 0 {
		return
	}
	f.t.Errorf("seed %d, case %d: %s:\n- %s\n%s", invariantSeed, n, what, strings.Join(errs, "\n- "), docs)
	if f.cases++; f.cases >= 3 {
		f.t.Fatal("stopping after 3 failing cases")
	}
}

// docqet:verifies rule:readiness-is-maturity-less-at-stake rule:roll-ups-come-from-capabilities
func TestReadinessAddsUp(t *testing.T) {
	fail := failing{t: t}
	for n := range invariantCases {
		rng := caseRand(n)
		g := generate(rng)
		docs := g.docs()
		p := project(t, docs)
		var errs []string
		for _, ru := range rollUpsOf(t, p, g, subsetOf(rng, len(g.capabilities))) {
			r := derive.ReadinessOf(p, ru.capabilities, derive.ByFeature)
			if r.Percent == nil {
				continue
			}
			missing := *r.LevelsToGo + *r.OutcomesUnmet + *r.AtStake
			readiness := 100 - missing
			if !same(*r.Maturity, 100-*r.LevelsToGo-*r.OutcomesUnmet) {
				errs = append(errs, fmt.Sprintf("%s: maturity %v, want 100 − %v levels to go − %v outcomes unmet", ru.name, *r.Maturity, *r.LevelsToGo, *r.OutcomesUnmet))
			}
			// Each step's figures less what it gains are the readiness.
			for _, s := range r.Steps {
				if !same(s.Readiness-s.Gain, readiness) {
					errs = append(errs, fmt.Sprintf("%s: a %s step reads readiness as %v, want 100 − %v missing = %v", ru.name, s.Kind, s.Readiness-s.Gain, missing, readiness))
				}
			}
			if len(r.Steps) == 0 && !same(missing, 0) {
				errs = append(errs, fmt.Sprintf("%s: %v missing with no step to raise it", ru.name, missing))
			}
			if math.Abs(float64(*r.Percent)-readiness) > 0.5+1e-9 {
				errs = append(errs, fmt.Sprintf("%s: readiness %d%%, want %v rounded", ru.name, *r.Percent, readiness))
			}
			// The average of each started capability's own readiness and
			// maturity.
			alone, earned, started := 0.0, 0.0, 0
			for _, c := range ru.capabilities {
				if f := figureOf(p, []*combine.Capability{c}); f.started {
					alone += f.readiness
					earned += derive.EarnedScore(p, c)
					started++
				}
			}
			if !same(readiness, alone/float64(started)) || !same(*r.Maturity, earned/float64(started)) {
				errs = append(errs, fmt.Sprintf("%s: readiness %v and maturity %v, want %v and %v, the averages of its capabilities'", ru.name, readiness, *r.Maturity, alone/float64(started), earned/float64(started)))
			}
			if m := derive.CapabilitiesMaturity(p, ru.capabilities); m == nil || m.Percent != int(math.Round(*r.Maturity)) {
				errs = append(errs, fmt.Sprintf("%s: maturity %+v, want %v rounded", ru.name, m, *r.Maturity))
			}
		}
		fail.report(n, "readiness doesn't add up", errs, "docs:\n"+listed(docs))
	}
}

// docqet:verifies rule:promoting-raises-readiness
func TestPromotingRaisesEveryRollUp(t *testing.T) {
	fail := failing{t: t}
	for n := range invariantCases {
		rng := caseRand(n)
		g := generate(rng)
		var below []int
		for i, c := range g.capabilities {
			if c.level != "draft" && c.level != "ga" {
				below = append(below, i)
			}
		}
		if len(below) == 0 {
			i := rng.IntN(len(g.capabilities))
			g.capabilities[i].level = []string{"prototype", "alpha", "beta"}[rng.IntN(3)]
			below = []int{i}
		}
		i := below[rng.IntN(len(below))]
		after := g.clone()
		after.capabilities[i].level = derive.NextLevel(g.capabilities[i].level)
		subset := subsetOf(rng, len(g.capabilities))

		beforeDocs, afterDocs := g.docs(), after.docs()
		pb, pa := project(t, beforeDocs), project(t, afterDocs)
		rb, ra := rollUpsOf(t, pb, g, subset), rollUpsOf(t, pa, after, subset)
		var errs []string
		for k := range rb {
			b, a := figureOf(pb, rb[k].capabilities), figureOf(pa, ra[k].capabilities)
			if !rb[k].counts([]string{capID(i)}) {
				for _, e := range unchanged(b, a) {
					errs = append(errs, rb[k].name+": "+e)
				}
				continue
			}
			if !(a.readiness > b.readiness) || !(a.maturity > b.maturity) {
				errs = append(errs, fmt.Sprintf("%s: readiness %v → %v and maturity %v → %v, want both raised", rb[k].name, b.readiness, a.readiness, b.maturity, a.maturity))
			}
		}
		fail.report(n, "promoting "+capID(i), errs, "changed:\n"+changedDocs(beforeDocs, afterDocs)+"before:\n"+listed(beforeDocs))
	}
}

// lowering is one change that lowers risk: closing a gap, answering a
// decision, or rating a gap one step lower.
type lowering struct {
	what      string
	after     genProject
	countsOn  []string
	rated     bool // something rated is closed, answered or lowered
	reRated   bool // only a rating changed
	affectsNo bool // a gap affecting nothing is closed
}

func loweringsOf(g genProject) []lowering {
	var out []lowering
	for i, o := range g.gaps {
		after := g.clone()
		after.gaps[i].gone = true
		out = append(out, lowering{what: fmt.Sprintf("closing g%d", i), after: after, countsOn: g.countsOn(o), rated: true, affectsNo: len(o.affects) == 0})
		for r := range 3 {
			if o.ratings[r] == 0 {
				continue
			}
			after := g.clone()
			after.gaps[i].ratings[r]--
			out = append(out, lowering{what: fmt.Sprintf("lowering g%d's %s", i, ratingNames[r]), after: after, countsOn: g.countsOn(o), rated: true, reRated: true})
		}
	}
	for i, o := range g.decisions {
		after := g.clone()
		after.decisions[i].gone = true
		out = append(out, lowering{what: fmt.Sprintf("answering d%d", i), after: after, countsOn: g.countsOn(o), rated: o.rated})
	}
	return out
}

// docqet:verifies rule:lowering-risk-raises-readiness
func TestLoweringRiskRaisesEveryRollUp(t *testing.T) {
	fail := failing{t: t}
	for n := range invariantCases {
		rng := caseRand(n)
		g := generate(rng)
		for len(g.gaps)+len(g.decisions) == 0 {
			g = generate(rng)
		}
		options := loweringsOf(g)
		l := options[rng.IntN(len(options))]
		subset := subsetOf(rng, len(g.capabilities))

		beforeDocs, afterDocs := g.docs(), l.after.docs()
		pb, pa := project(t, beforeDocs), project(t, afterDocs)
		rb, ra := rollUpsOf(t, pb, g, subset), rollUpsOf(t, pa, l.after, subset)
		var errs []string
		for k := range rb {
			name := rb[k].name
			b, a := figureOf(pb, rb[k].capabilities), figureOf(pa, ra[k].capabilities)
			if !rb[k].counts(l.countsOn) {
				for _, e := range unchanged(b, a) {
					errs = append(errs, name+": "+e)
				}
				continue
			}
			switch {
			case l.rated && !(a.readiness > b.readiness):
				errs = append(errs, fmt.Sprintf("%s: readiness %v → %v, want it raised", name, b.readiness, a.readiness))
			case !l.rated && a.readiness < b.readiness-1e-9:
				errs = append(errs, fmt.Sprintf("%s: readiness %v → %v, want it no lower", name, b.readiness, a.readiness))
			}
			switch {
			case l.rated && !(a.exposure < b.exposure):
				errs = append(errs, fmt.Sprintf("%s: exposure %v → %v, want it lowered", name, b.exposure, a.exposure))
			case !l.rated && !same(a.exposure, b.exposure):
				errs = append(errs, fmt.Sprintf("%s: exposure %v → %v, want it unchanged, since nothing rated changed", name, b.exposure, a.exposure))
			}
			switch {
			case (l.reRated || l.affectsNo) && !same(a.maturity, b.maturity):
				errs = append(errs, fmt.Sprintf("%s: maturity %v → %v, want it unchanged, since no outcome changed", name, b.maturity, a.maturity))
			case a.maturity < b.maturity-1e-9:
				errs = append(errs, fmt.Sprintf("%s: maturity %v → %v, want it no lower", name, b.maturity, a.maturity))
			}
		}
		fail.report(n, l.what, errs, "changed:\n"+changedDocs(beforeDocs, afterDocs)+"before:\n"+listed(beforeDocs))
	}
}
