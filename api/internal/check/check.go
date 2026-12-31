// Package check finds the findings a project's state shows on its own, such
// as a link to a doc that doesn't exist or a rule no capability follows. It
// reads only the state, never files, so the CLI and the server run the same
// check: index runs it on what it reads, and the server runs it again on
// every state it's sent.
//
// Findings only files show, such as frontmatter that isn't YAML, an
// annotation naming nothing, or a broken link in a body, are found by index,
// and have no subject: see Recheckable.
package check

import (
	"fmt"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/docqet/docqet/api/internal/rubric"
	"github.com/docqet/docqet/api/internal/state"
)

// Recheckable reports whether p is a finding Check finds, and so one the
// server works out again rather than taking from what it's sent. Every
// finding about a doc is; those found reading files aren't about one.
func Recheckable(p state.Finding) bool {
	return p.Subject != ""
}

// Check returns every finding st shows on its own, in the order of its docs.
// docqet:implements capability:check-for-findings component:check
func Check(st *state.State) []state.Finding {
	c := newChecker(st)
	c.areas()
	c.features()
	c.capabilities()
	c.rules()
	c.concepts()
	c.entries()
	c.personas()
	c.problems()
	c.initiatives()
	c.mechanisms()
	c.components()
	c.archetypes()
	c.gaps()
	c.tradeoffs()
	c.decisions()
	c.contributions()
	c.elsewhere()
	c.scopes()
	c.duplicates()
	return c.findings
}

type checker struct {
	st       *state.State
	findings []state.Finding
	outcome  map[string]bool
	// worked is the outcomes worked out rather than written, such as
	// whether a capability holds to its rules, which nothing names.
	worked map[string]bool
}

func newChecker(st *state.State) *checker {
	c := &checker{st: st, outcome: map[string]bool{}, worked: map[string]bool{}}
	for _, q := range rubric.Get().Qualities {
		for _, l := range q.Levels {
			for _, o := range l.Outcomes {
				c.outcome[o.ID] = true
				if o.From != nil {
					c.worked[o.ID] = true
				}
			}
		}
	}
	return c
}

// subject is what a finding is about.
type subject struct {
	ref, file    string
	capabilities []string
}

func (c *checker) add(typ string, s subject, format string, args ...any) {
	caps := s.capabilities
	if caps == nil {
		caps = []string{}
	}
	c.findings = append(c.findings, state.Finding{
		Type: typ, Subject: s.ref, Capabilities: caps, Message: fmt.Sprintf(format, args...),
		File: s.file,
	})
}

// elsewhereIn adds a defined-elsewhere finding: s names target, a doc this
// project doesn't declare, which another project of the product may.
func (c *checker) elsewhereIn(s subject, target string, format string, args ...any) {
	c.add(state.DefinedElsewhere, s, format, args...)
	c.findings[len(c.findings)-1].Target = target
}

// docqet:implements capability:record-an-area
func (c *checker) areas() {
	for _, a := range c.st.Areas {
		s := subject{ref: state.DocRef(state.TypeArea, a.ID), file: a.File}
		c.common(s, a.ID, a.Name, a.Description, true)
		c.follows(s, a.Rules, state.KindProduct)
	}
}

// docqet:implements capability:record-a-feature
func (c *checker) features() {
	for _, f := range c.st.Features {
		s := subject{ref: state.DocRef(state.TypeFeature, f.ID), file: f.File}
		c.common(s, f.ID, f.Name, f.Description, true)
		c.link(s, "within", f.Area, state.TypeArea)
		c.claims(s, f)
	}
}

// claims checks the problems a feature solves: each names a problem, and
// its through names capabilities in the feature. A feature that solves none
// is reported, advisory, so the reason it exists gets written down, or the
// feature is taken out.
func (c *checker) claims(s subject, f state.Feature) {
	if len(f.Solves) == 0 {
		s.capabilities = f.Capabilities
		c.add(state.SolvesNoProblem, s, "Nothing says what problem it solves: list them with solves, or consider whether it's needed.")
		return
	}
	for _, cl := range f.Solves {
		if cl.Problem == "" {
			c.add(state.InvalidFrontmatter, s, "Each solves names the problem it solves with problem.")
			continue
		}
		c.links(s, "solves", []string{cl.Problem}, state.TypeProblem)
		c.links(s, "through", cl.Through, state.TypeCapability)
		for _, raw := range cl.Through {
			ref, ok := state.ParseRef(raw)
			if !ok || ref.Type != state.TypeCapability {
				continue
			}
			for _, cp := range c.st.Capabilities {
				if cp.ID == ref.ID && (cp.Feature == nil || !sameDoc(*cp.Feature, state.TypeFeature, f.ID)) {
					c.add(state.InvalidFrontmatter, s, "through lists %s, which isn't in this feature: it lists the capabilities in it that the answer relies on.", raw)
				}
			}
		}
	}
}

// docqet:implements capability:record-a-capability
func (c *checker) capabilities() {
	for _, cp := range c.st.Capabilities {
		ref := state.DocRef(state.TypeCapability, cp.ID)
		s := subject{ref: ref, file: cp.File, capabilities: []string{ref}}
		c.common(s, cp.ID, cp.Name, cp.Description, true)
		switch cp.Stability {
		case "draft", "prototype", "alpha", "beta", "ga":
		case "":
			c.add(state.InvalidFrontmatter, s, "A capability has a stability: draft, prototype, alpha, beta or ga.")
		default:
			c.add(state.InvalidFrontmatter, s, "stability is %q: it's draft, prototype, alpha, beta or ga.", cp.Stability)
		}
		c.link(s, "within", cp.Feature, state.TypeFeature)
		c.links(s, "used-by", cp.UsedBy, state.TypePersona)
		c.links(s, "included-in", cp.Initiatives, state.TypeInitiative)
		c.follows(s, cp.Rules, state.KindProduct)
		c.links(s, "uses", cp.Concepts, state.TypeConcept, state.TypeEntry)
		c.links(s, "uses", cp.Entries, state.TypeEntry)
	}

	// Why a capability exists is the problems its feature solves through it.
	// One in a feature that solves none is reported on the feature.
	for _, cp := range c.st.Capabilities {
		ref := state.DocRef(state.TypeCapability, cp.ID)
		s := subject{ref: ref, file: cp.File, capabilities: []string{ref}}
		if cp.Feature == nil {
			c.add(state.SolvesNoProblem, s, "It's in no feature, so nothing says what problem it solves: put it in the feature whose problems it helps solve, or consider whether it's needed.")
			continue
		}
		i := slices.IndexFunc(c.st.Features, func(f state.Feature) bool { return sameDoc(*cp.Feature, state.TypeFeature, f.ID) })
		if i < 0 {
			// The feature's doc says which problems it solves through it, and
			// it's another project's, if any: a check of the whole product
			// settles it.
			if c.st.Product != nil {
				c.add(state.SolvesNoProblem, s, "Its feature, %s, isn't declared in this project, so this project can't tell which problems it solves: check --product does.", *cp.Feature)
			} else {
				c.add(state.SolvesNoProblem, s, "There's no doc of %s, so nothing says which problems it solves through it: write one, with solves.", *cp.Feature)
			}
			continue
		}
		f := c.st.Features[i]
		relied := slices.ContainsFunc(f.Solves, func(cl state.Claim) bool {
			return len(cl.Through) == 0 || slices.ContainsFunc(cl.Through, func(raw string) bool {
				return sameDoc(raw, state.TypeCapability, cp.ID)
			})
		})
		if len(f.Solves) > 0 && !relied {
			c.add(state.SolvesNoProblem, s, "No problem %s solves relies on it: name it in the through of each problem it helps solve, or consider whether it's needed.", *cp.Feature)
		}
	}
}

// sameDoc reports whether raw is a reference to the doc of type typ with id.
func sameDoc(raw, typ, id string) bool {
	ref, ok := state.ParseRef(raw)
	return ok && ref.Type == typ && ref.ID == id
}

// rules checks each rule: its kind, where it comes from, and that something
// follows it. A product rule no capability or area follows governs nothing, though in
// a product another project's may, which only a check of the whole product can
// tell. A technical one can be written before what's built to keep to it is, so one
// nothing follows yet is only advice.
// docqet:implements capability:record-a-rule
func (c *checker) rules() {
	for _, r := range c.st.Rules {
		s := subject{ref: state.DocRef(state.TypeRule, r.ID), file: r.File, capabilities: c.followers(r)}
		c.common(s, r.ID, r.Name, r.Description, true)
		switch r.Kind {
		case state.KindProduct, state.KindTechnical:
		case "":
			c.add(state.InvalidFrontmatter, s, "A rule has a kind: product, for one on what the software does, or technical, for one on how it's built, which only someone working on the code or running it would notice broken.")
		default:
			c.add(state.InvalidFrontmatter, s, "kind is %q: a rule is product, on what the software does, or technical, on how it's built.", r.Kind)
		}
		for _, ref := range r.References {
			if ref.Name == "" {
				c.add(state.InvalidFrontmatter, s, "Each reference has a name: the document or clause the rule comes from.")
			}
			if ref.URL != nil && !state.IsWebURL(*ref.URL) {
				c.add(state.InvalidFrontmatter, s, "A reference's url is %q: it's an http or https link, or left out for a document with none.", *ref.URL)
			}
		}
		c.links(s, "uses", r.Concepts, state.TypeConcept)
		followed := len(s.capabilities) > 0 || c.followedByArea(r)
		switch {
		case r.Kind == state.KindTechnical && len(r.Mechanisms) == 0 && len(r.Components) == 0:
			c.add(state.KeptByNothing, s, "Nothing keeps to this rule yet: follow it from the mechanisms or components that do.")
		case r.Kind != state.KindTechnical && !followed && c.st.Product != nil:
			c.add(state.FollowedElsewhere, s, "No capability in this project follows this rule, and no area does: check --product finds one in another project of the product.")
		case r.Kind != state.KindTechnical && !followed:
			c.add(state.UnlinkedRule, s, "No capability follows this rule, and no area does.")
		}
	}
}

// followedByArea reports whether an area follows r for its features.
func (c *checker) followedByArea(r state.Rule) bool {
	return slices.ContainsFunc(c.st.Areas, func(a state.Area) bool {
		return slices.ContainsFunc(a.Rules, func(raw string) bool { return sameDoc(raw, state.TypeRule, r.ID) })
	})
}

// follows checks the rules a doc follows, each of kind: a capability or area
// follows product rules, and a mechanism or component technical ones.
func (c *checker) follows(s subject, rules []string, kind string) {
	c.links(s, "follows", rules, state.TypeRule)
	typ, _, _ := strings.Cut(s.ref, ":")
	for _, raw := range rules {
		ref, ok := state.ParseRef(raw)
		if !ok || ref.Type != state.TypeRule {
			continue
		}
		switch is := c.kindOf(ref.ID); {
		case kind == state.KindProduct && is == state.KindTechnical:
			c.add(state.InvalidFrontmatter, s, "follows lists %s, a technical rule: %s follows product rules. Follow it from the mechanisms or components that keep to it.", raw, withArticle(typ))
		case kind == state.KindTechnical && is == state.KindProduct:
			c.add(state.InvalidFrontmatter, s, "follows lists %s, a product rule: a mechanism or component follows technical rules. Follow it from the capabilities that keep to it, and name it in the code with docqet:implements.", raw)
		}
	}
}

// kindOf is the kind of the rule with id, or "" when this project doesn't
// declare it.
func (c *checker) kindOf(id string) string {
	for _, r := range c.st.Rules {
		if r.ID == id {
			return r.Kind
		}
	}
	return ""
}

// followers is the capabilities that follow r, drafts among them.
func (c *checker) followers(r state.Rule) []string {
	var out []string
	for _, cp := range c.st.Capabilities {
		for _, raw := range cp.Rules {
			if ref := state.DocRef(state.TypeCapability, cp.ID); sameDoc(raw, state.TypeRule, r.ID) && !slices.Contains(out, ref) {
				out = append(out, ref)
			}
		}
	}
	return out
}

// docqet:implements capability:record-a-concept
func (c *checker) concepts() {
	for _, cn := range c.st.Concepts {
		s := subject{ref: state.DocRef(state.TypeConcept, cn.ID), file: cn.File}
		c.common(s, cn.ID, cn.Name, cn.Description, true)
		for _, cw := range cn.ConfusedWith {
			switch {
			case (cw.Concept == nil) == (cw.Term == nil):
				c.add(state.InvalidFrontmatter, s, "Each confused-with names either a concept or a term.")
			case cw.Concept != nil:
				c.links(s, "confused-with", []string{*cw.Concept}, state.TypeConcept)
			}
			if cw.Summary == "" {
				c.add(state.InvalidFrontmatter, s, "Each confused-with has a summary saying how they differ.")
			}
		}
	}
}

// docqet:implements capability:record-an-entry
func (c *checker) entries() {
	within := map[string]string{}
	for _, e := range c.st.Entries {
		addParent(within, e.ID, e.Within, state.TypeEntry)
	}
	for _, e := range c.st.Entries {
		s := subject{ref: state.DocRef(state.TypeEntry, e.ID), file: e.File}
		c.common(s, e.ID, e.Name, e.Description, true)
		if e.Is == nil {
			c.add(state.InvalidFrontmatter, s, "An entry says what kind of thing it is, with is: concept:<id>.")
		}
		c.link(s, "is", e.Is, state.TypeConcept)
		c.link(s, "within", e.Within, state.TypeEntry)
		if comesBack(within, e.ID) {
			c.add(state.InvalidFrontmatter, s, "It's within itself, through within: an entry is within one bigger entry, and never its own parts.")
		}
	}
}

// docqet:implements capability:record-a-persona
func (c *checker) personas() {
	for _, p := range c.st.Personas {
		s := subject{ref: state.DocRef(state.TypePersona, p.ID), file: p.File}
		c.common(s, p.ID, p.Name, p.Description, true)
		if p.Image != nil && !state.IsWebURL(*p.Image) {
			c.add(state.InvalidFrontmatter, s, "image is %q: it's an http or https link to their picture, or left out to show their initials.", *p.Image)
		}
	}
}

// docqet:implements capability:record-a-problem
func (c *checker) problems() {
	for _, pr := range c.st.Problems {
		s := subject{ref: state.DocRef(state.TypeProblem, pr.ID), file: pr.File}
		c.common(s, pr.ID, pr.Name, pr.Description, true)
		if len(pr.Personas) == 0 {
			c.add(state.InvalidFrontmatter, s, "A problem names the personas who have it.")
		}
		c.links(s, "felt-by", pr.Personas, state.TypePersona)
	}
}

// docqet:implements capability:record-an-initiative
func (c *checker) initiatives() {
	for _, in := range c.st.Initiatives {
		s := subject{ref: state.DocRef(state.TypeInitiative, in.ID), file: in.File}
		c.common(s, in.ID, in.Name, in.Description, true)
		c.links(s, "for", in.Personas, state.TypePersona)
	}
}

// docqet:implements capability:record-a-mechanism
func (c *checker) mechanisms() {
	for _, m := range c.st.Mechanisms {
		s := subject{ref: state.DocRef(state.TypeMechanism, m.ID), file: m.File}
		c.common(s, m.ID, m.Name, m.Description, true)
		c.follows(s, m.Rules, state.KindTechnical)
		if !slices.Contains(state.Applies, m.Applies) {
			c.add(state.InvalidFrontmatter, s, "applies is %q: it's project or product.", m.Applies)
		}
		c.outcomes(s, "meets", m.Meets)
	}
}

// docqet:implements capability:record-a-component
func (c *checker) components() {
	within := map[string]string{}
	for _, cp := range c.st.Components {
		addParent(within, cp.ID, cp.Within, state.TypeComponent)
	}
	for _, cp := range c.st.Components {
		s := subject{ref: state.DocRef(state.TypeComponent, cp.ID), file: cp.File}
		c.common(s, cp.ID, cp.Name, cp.Description, true)
		c.link(s, "within", cp.Within, state.TypeComponent)
		c.link(s, "is", cp.Is, state.TypeArchetype)
		c.links(s, "serves", cp.Capabilities, state.TypeCapability)
		c.follows(s, cp.Rules, state.KindTechnical)
		c.outcomes(s, "meets", cp.Meets)
		if comesBack(within, cp.ID) {
			c.add(state.InvalidFrontmatter, s, "It's within itself, through within: a component is within one bigger component, and never its own parts.")
		}
	}
}

// addParent notes, in parent, the doc of type typ that ref names for id.
func addParent(parent map[string]string, id string, ref *string, typ string) {
	if ref == nil {
		return
	}
	if r, ok := state.ParseRef(*ref); ok && r.Type == typ {
		parent[id] = r.ID
	}
}

// comesBack reports whether following each doc's parent from the one with id
// comes back to it.
func comesBack(parent map[string]string, id string) bool {
	seen := map[string]bool{}
	for at, ok := parent[id]; ok && !seen[at]; at, ok = parent[at] {
		if at == id {
			return true
		}
		seen[at] = true
	}
	return false
}

// archetypes checks each archetype. One no component is isn't a finding: a
// project can name its kinds of component before it writes their docs.
// docqet:implements capability:record-an-archetype
func (c *checker) archetypes() {
	for _, a := range c.st.Archetypes {
		c.common(subject{ref: state.DocRef(state.TypeArchetype, a.ID), file: a.File}, a.ID, a.Name, a.Description, true)
	}
}

// docqet:implements capability:record-a-gap
func (c *checker) gaps() {
	for _, g := range c.st.Gaps {
		s := c.openSubject(state.TypeGap, g.ID, g.File, g.On)
		c.common(s, g.ID, g.Name, g.Description, true)
		c.on(s, state.TypeGap, g.Kind, g.On)
		c.oneOf(s, "impact", g.Impact, state.Impacts...)
		c.oneOf(s, "likelihood", g.Likelihood, state.Likelihoods...)
		c.oneOf(s, "reach", g.Reach, state.Reaches...)
		for _, raw := range g.Affects {
			if state.IsOutcomeRef(raw) {
				c.outcomes(s, "affects", []string{raw})
				continue
			}
			ref, ok := state.ParseRef(raw)
			if !ok || ref.Key != "" || ref.Type != state.TypeRule {
				c.add(state.InvalidFrontmatter, s, "A gap affects outcomes and rules, not %s.", raw)
				continue
			}
			c.links(s, "affects", []string{raw}, state.TypeRule)
			switch kind := c.kindOf(ref.ID); {
			case g.Kind == state.KindTechnical && kind == state.KindProduct:
				c.add(state.InvalidFrontmatter, s, "A technical gap affects technical rules, not %s: a capability that doesn't hold a product rule yet has a product gap that affects it.", raw)
			case g.Kind == state.KindProduct && kind == state.KindTechnical:
				c.add(state.InvalidFrontmatter, s, "A product gap affects product rules, not %s: a mechanism or component that doesn't hold a technical rule yet has a technical gap that affects it.", raw)
			}
		}
	}
}

// docqet:implements capability:record-a-tradeoff
func (c *checker) tradeoffs() {
	for _, t := range c.st.Tradeoffs {
		s := c.openSubject(state.TypeTradeoff, t.ID, t.File, t.On)
		c.common(s, t.ID, t.Name, t.Description, true)
		c.on(s, state.TypeTradeoff, t.Kind, t.On)
		if t.Drawback == "" {
			c.add(state.InvalidFrontmatter, s, "A tradeoff has a drawback.")
		}
		for _, raw := range t.Affects {
			if state.IsOutcomeRef(raw) {
				c.outcomes(s, "affects", []string{raw})
				continue
			}
			if ref, ok := state.ParseRef(raw); ok && ref.Type == state.TypeRule {
				c.add(state.InvalidFrontmatter, s, "A tradeoff can't affect a rule (%s): not holding one isn't a choice, so it's a gap.", raw)
				continue
			}
			c.add(state.InvalidFrontmatter, s, "A tradeoff affects outcomes, not %s.", raw)
		}
	}
}

// docqet:implements capability:record-a-decision
func (c *checker) decisions() {
	for _, d := range c.st.Decisions {
		s := c.openSubject(state.TypeDecision, d.ID, d.File, d.On)
		c.common(s, d.ID, d.Name, "", false)
		c.on(s, state.TypeDecision, d.Kind, d.On)
		if d.Question == "" {
			c.add(state.InvalidFrontmatter, s, "A decision has a question.")
		}
		c.short(s, "question", d.Question)
		c.decisionRatings(s, d)
		for _, raw := range d.Affects {
			if state.IsOutcomeRef(raw) {
				c.outcomes(s, "affects", []string{raw})
				continue
			}
			ref, ok := state.ParseRef(raw)
			switch {
			case ok && (ref.Type == state.TypeGap || ref.Type == state.TypeTradeoff):
				c.add(state.InvalidFrontmatter, s, "A decision can't affect a %s (%s): one thing is one doc. If it's settled that the software should do it and it doesn't, it's the gap alone; if it's settled that it shouldn't, the tradeoff alone; if not settled, the decision alone.", ref.Type, raw)
			default:
				c.add(state.InvalidFrontmatter, s, "A decision affects only outcomes, not %s.", raw)
			}
		}
	}
}

// sideOf says what a kind of gap, tradeoff or decision is about.
func sideOf(kind string) string {
	if kind == state.KindTechnical {
		return "only someone working on the code would notice"
	}
	return "someone using the product would notice"
}

// openSubject is a gap, tradeoff or decision as a finding's subject, with
// the capabilities it's on.
func (c *checker) openSubject(typ, id, file string, on []string) subject {
	s := subject{ref: state.DocRef(typ, id), file: file}
	for _, raw := range on {
		if ref, ok := state.ParseRef(raw); ok && ref.Type == state.TypeCapability {
			s.capabilities = append(s.capabilities, state.DocRef(ref.Type, ref.ID))
		}
	}
	return s
}

// mayBeOn is the types of doc each kind of gap, tradeoff and decision may be
// on, by its type and then its kind.
var mayBeOn = map[string]map[string][]string{
	state.TypeGap: {
		state.KindProduct:   {state.TypeCapability},
		state.KindTechnical: {state.TypeMechanism, state.TypeComponent},
	},
	state.TypeTradeoff: {
		state.KindProduct:   {state.TypeCapability, state.TypeFeature, state.TypeArea},
		state.KindTechnical: {state.TypeMechanism, state.TypeComponent},
	},
	state.TypeDecision: {
		state.KindProduct:   {state.TypeCapability, state.TypeFeature, state.TypeArea, state.TypePersona, state.TypeProblem},
		state.KindTechnical: {state.TypeMechanism, state.TypeComponent},
	},
}

// on checks a gap's, tradeoff's or decision's kind, and that what it's on
// is there, at least one doc, each of a type its kind may be on.
// docqet:implements rule:links-point-toward-why
func (c *checker) on(s subject, typ, kind string, on []string) {
	allowed, ok := mayBeOn[typ][kind]
	switch {
	case kind == "":
		c.add(state.InvalidFrontmatter, s, "A %s has a kind: product, for what someone using the product would notice, or technical, for what only someone working on the code would.", typ)
	case !ok:
		c.add(state.InvalidFrontmatter, s, "kind is %q: it's product or technical.", kind)
	}
	if len(on) == 0 {
		c.add(state.InvalidFrontmatter, s, "A %s is on at least one doc: name each with on.", typ)
	}
	for _, raw := range on {
		ref, parsed := state.ParseRef(raw)
		switch {
		case !parsed || ref.Key != "" || ref.Domain != "":
			c.add(state.InvalidFrontmatter, s, "on lists %q, which isn't a reference to a doc: it's <type>:<id>.", raw)
		case ok && !slices.Contains(allowed, ref.Type):
			c.add(state.InvalidFrontmatter, s, "on lists %s: %s", raw, notOn(typ, kind, ref.Type))
		default:
			if !c.knownType(ref.Type) {
				c.add(state.InvalidFrontmatter, s, "on lists %s, and %s isn't a doc type.", raw, ref.Type)
			} else if !c.exists(ref.Type, ref.ID) {
				c.links(s, "on", []string{raw}, ref.Type)
			}
		}
	}
}

// notOn says why a kind of gap, tradeoff or decision isn't on a type of doc,
// and what to do instead.
func notOn(typ, kind, docType string) string {
	other := state.KindTechnical
	if kind == state.KindTechnical {
		other = state.KindProduct
	}
	if slices.Contains(mayBeOn[typ][other], docType) {
		return fmt.Sprintf("a %s %s is about what %s, and %s is a %s doc. Make it kind: %s, or put it on the %s docs it shows in.",
			kind, typ, sideOf(kind), withArticle(docType), other, other, kind)
	}
	reasons := map[string]string{
		"gap.feature":         "a capability a feature lacks is a draft capability, so it can be seen, given a level and planned. A shortfall across several of its capabilities is one gap on each of them.",
		"gap.area":            "a limit across a whole area is a rule if it's a must, or a tradeoff on the area if it's a choice. A shortfall in several capabilities is one gap on all of them.",
		"gap.initiative":      "an initiative is deleted when its work is done, and its gaps are worked out from its capabilities. Put the gap on those capabilities.",
		"gap.persona":         "the problem space never names the software, and a gap is in the software. Put it on the capabilities serving them, and it shows on their page.",
		"gap.problem":         "the problem space never names the software, and a gap is in the software. Put it on the capabilities solving it, and it shows on its page.",
		"gap.rule":            "a rule is decided once its doc exists. A gap on what follows it and doesn't hold to it yet affects the rule: product on a capability, technical on a mechanism or component.",
		"gap.concept":         "a concept is a definition, not something built. A meaning that isn't settled is an open decision on what uses the word.",
		"gap.entry":           "an entry is a definition, not something built. Put it on the capability that uses it, or write a draft capability when none does.",
		"gap.archetype":       "an archetype is a kind of component, not code. A shortfall in every component of a kind is a mechanism's gap, or one gap on each of those components.",
		"tradeoff.initiative": "an initiative is temporary. A choice made for a stretch of work is about the product, so it goes on its features or capabilities.",
		"tradeoff.persona":    "the problem space isn't chosen: it's the world the software answers to.",
		"tradeoff.problem":    "the problem space isn't chosen: it's the world the software answers to.",
		"tradeoff.rule":       "a rule must always hold, so not holding it can't be a choice. Either the rule changes, or it's a gap.",
		"tradeoff.concept":    "nothing is built in a concept to choose about.",
		"tradeoff.entry":      "nothing is built in an entry to choose about. Put it on the capability that uses it.",
		"tradeoff.archetype":  "nothing is built in an archetype to choose about. Put it on a mechanism, or on the components.",
		"decision.initiative": "an initiative is temporary, so a decision on it would vanish with it. A question about its scope is about the product, so it goes on the feature or area.",
		"decision.rule":       "a rule is decided once its doc exists. Something nobody has committed to yet is a question on what it would apply to, not a rule.",
		"decision.concept":    "a meaning that isn't settled is a question on what uses the word.",
		"decision.entry":      "an entry is decided once its doc exists. A question about using it goes on the capability that would.",
		"decision.archetype":  "a question about a kind of component goes on a mechanism, or on the components.",
	}
	if r, ok := reasons[typ+"."+docType]; ok {
		return fmt.Sprintf("a %s isn't on %s: %s", typ, withArticle(docType), r)
	}
	return fmt.Sprintf("a %s %s is on %s.", kind, typ, strings.Join(mayBeOn[typ][kind], ", "))
}

// withArticle is a doc type with a or an before it.
func withArticle(typ string) string {
	if strings.ContainsRune("aeiou", rune(typ[0])) {
		return "an " + typ
	}
	return "a " + typ
}

// plural is a doc type, for more than one of it.
func plural(typ string) string {
	if stem, ok := strings.CutSuffix(typ, "y"); ok {
		return stem + "ies"
	}
	return typ + "s"
}

// either is doc types, each as named says it, as a choice of them.
func either(types []string, named func(string) string) string {
	out := make([]string, len(types))
	for i, typ := range types {
		out[i] = named(typ)
	}
	return strings.Join(out, " or ")
}

// knownType reports whether typ is a doc type.
func (c *checker) knownType(typ string) bool {
	switch typ {
	case state.TypeArea, state.TypeFeature, state.TypeCapability, state.TypeRule, state.TypeConcept, state.TypeEntry, state.TypePersona,
		state.TypeProblem, state.TypeInitiative, state.TypeMechanism, state.TypeComponent,
		state.TypeArchetype, state.TypeGap, state.TypeTradeoff, state.TypeDecision:
		return true
	}
	return false
}

// decisionRatings checks a decision is rated with all three of impact,
// likelihood and reach, each one of a gap's values, or with none.
func (c *checker) decisionRatings(s subject, d state.Decision) {
	ratings := []struct {
		field   string
		value   *string
		allowed []string
	}{
		{"impact", d.Impact, state.Impacts},
		{"likelihood", d.Likelihood, state.Likelihoods},
		{"reach", d.Reach, state.Reaches},
	}
	var missing []string
	for _, r := range ratings {
		switch {
		case r.value == nil:
			missing = append(missing, r.field)
		case !slices.Contains(r.allowed, *r.value):
			c.add(state.InvalidFrontmatter, s, "A decision's %s is %q: it's %s.", r.field, *r.value, strings.Join(r.allowed, ", "))
		}
	}
	if len(missing) > 0 && len(missing) < len(ratings) {
		c.add(state.InvalidFrontmatter, s, "A decision is rated with all of impact, likelihood and reach, or none: this one has no %s.", strings.Join(missing, " or "))
	}
}

// common checks what every doc has: a kebab-case ID, a name and, but for a
// decision, a description short enough to show under its name.
func (c *checker) common(s subject, id, name, description string, wantsDescription bool) {
	if !state.IsKebab(id) {
		c.add(state.InvalidFrontmatter, s, "id is %q: IDs are kebab case, lowercase words joined by hyphens.", id)
	}
	if name == "" {
		c.add(state.InvalidFrontmatter, s, "A doc has a name.")
	}
	if wantsDescription && description == "" {
		c.add(state.InvalidFrontmatter, s, "A doc has a description.")
	}
	c.short(s, "description", description)
}

// MaxShort is the most characters a description or a decision's question
// has, so it reads at a glance wherever its doc is named.
const MaxShort = 200

// short checks that a description or question is short enough to read at
// a glance. Anything more belongs in the body.
// docqet:implements rule:description-at-most-200-characters
func (c *checker) short(s subject, field, text string) {
	if n := utf8.RuneCountInString(strings.TrimSpace(text)); n > MaxShort {
		c.add(state.InvalidFrontmatter, s, "%s is %d characters: it's at most %d, so it reads under the name. Say the rest in the body.", field, n, MaxShort)
	}
}

// link checks a single link, such as a capability's feature, as links does.
func (c *checker) link(s subject, field string, ref *string, typ string) {
	if ref != nil {
		c.links(s, field, []string{*ref}, typ)
	}
}

// links checks each link in field is a reference to a doc of one of types that
// exists. Every doc's ID is one across the project, rules and concepts too,
// so a link names no domain.
// docqet:implements rule:links-point-toward-why
func (c *checker) links(s subject, field string, refs []string, types ...string) {
	for _, raw := range refs {
		ref, ok := state.ParseRef(raw)
		if !ok || ref.Key != "" {
			c.add(state.InvalidFrontmatter, s, "%s lists %q, which isn't a reference to %s: it's %s:<id>.", field, raw, either(types, withArticle), strings.Join(types, ":<id> or "))
			continue
		}
		if !slices.Contains(types, ref.Type) {
			c.add(state.InvalidFrontmatter, s, "%s lists %s, which is %s: it lists %s.", field, raw, withArticle(ref.Type), either(types, plural))
			continue
		}
		if ref.Domain != "" {
			c.add(state.InvalidFrontmatter, s, "%s lists %s: rules and concepts have no domain now: write %s.", field, raw, state.DocRef(ref.Type, ref.ID))
			continue
		}
		if !c.exists(ref.Type, ref.ID) {
			// In a product, a doc whose ID is one across it may be declared
			// in another of its projects. A component, mechanism, gap or
			// tradeoff is always this project's own.
			if c.st.Product != nil && !state.Scoped(ref.Type) {
				c.elsewhereIn(s, state.DocRef(ref.Type, ref.ID), "%s lists %s, which this project doesn't declare: check --product finds it in another project of the product.", field, raw)
				continue
			}
			c.add(state.UnknownID, s, "%s lists %s, which doesn't exist.", field, raw)
		}
	}
}

func (c *checker) outcomes(s subject, field string, refs []string) {
	for _, raw := range refs {
		if !state.IsOutcomeRef(raw) {
			c.add(state.InvalidFrontmatter, s, "%s lists %s, which isn't an outcome: it's outcome:<quality>/<level>/<id>.", field, raw)
			continue
		}
		switch {
		case !c.outcome[raw]:
			c.add(state.UnknownOutcome, s, "%s lists %s, which isn't an outcome in the rubric.", field, raw)
		case c.worked[raw]:
			c.add(state.InvalidFrontmatter, s, "%s lists %s, which is worked out from the rules a capability follows, so nothing names it: name the rule instead.", field, raw)
		}
	}
}

// oneOf checks a rating every gap has is one of allowed.
func (c *checker) oneOf(s subject, field, value string, allowed ...string) {
	switch {
	case value == "":
		c.add(state.InvalidFrontmatter, s, "A gap needs %s: it's %s.", field, strings.Join(allowed, ", "))
	case !slices.Contains(allowed, value):
		c.add(state.InvalidFrontmatter, s, "%s is %q: it's %s.", field, value, strings.Join(allowed, ", "))
	}
}

// exists reports whether the project has a doc of type typ with id.
func (c *checker) exists(typ, id string) bool {
	return c.fileOf(typ, id) != ""
}

// fileOf is the file of the doc of type typ with id, or "" when there's none.
func (c *checker) fileOf(typ, id string) string {
	st := c.st
	find := func(n int, at func(int) (string, string)) string {
		for i := range n {
			if gotID, file := at(i); gotID == id {
				return file
			}
		}
		return ""
	}
	switch typ {
	case state.TypeArea:
		return find(len(st.Areas), func(i int) (string, string) { return st.Areas[i].ID, st.Areas[i].File })
	case state.TypeFeature:
		return find(len(st.Features), func(i int) (string, string) { return st.Features[i].ID, st.Features[i].File })
	case state.TypeCapability:
		return c.capabilityFile(id)
	case state.TypeRule:
		return find(len(st.Rules), func(i int) (string, string) { return st.Rules[i].ID, st.Rules[i].File })
	case state.TypeConcept:
		return find(len(st.Concepts), func(i int) (string, string) { return st.Concepts[i].ID, st.Concepts[i].File })
	case state.TypeEntry:
		return find(len(st.Entries), func(i int) (string, string) { return st.Entries[i].ID, st.Entries[i].File })
	case state.TypePersona:
		return find(len(st.Personas), func(i int) (string, string) { return st.Personas[i].ID, st.Personas[i].File })
	case state.TypeProblem:
		return find(len(st.Problems), func(i int) (string, string) { return st.Problems[i].ID, st.Problems[i].File })
	case state.TypeInitiative:
		return find(len(st.Initiatives), func(i int) (string, string) { return st.Initiatives[i].ID, st.Initiatives[i].File })
	case state.TypeMechanism:
		return find(len(st.Mechanisms), func(i int) (string, string) { return st.Mechanisms[i].ID, st.Mechanisms[i].File })
	case state.TypeComponent:
		return find(len(st.Components), func(i int) (string, string) { return st.Components[i].ID, st.Components[i].File })
	case state.TypeArchetype:
		return find(len(st.Archetypes), func(i int) (string, string) { return st.Archetypes[i].ID, st.Archetypes[i].File })
	case state.TypeGap:
		return find(len(st.Gaps), func(i int) (string, string) { return st.Gaps[i].ID, st.Gaps[i].File })
	case state.TypeTradeoff:
		return find(len(st.Tradeoffs), func(i int) (string, string) { return st.Tradeoffs[i].ID, st.Tradeoffs[i].File })
	case state.TypeDecision:
		return find(len(st.Decisions), func(i int) (string, string) { return st.Decisions[i].ID, st.Decisions[i].File })
	}
	return ""
}

func (c *checker) capabilityFile(id string) string {
	for _, cp := range c.st.Capabilities {
		if cp.ID == id {
			return cp.File
		}
	}
	return ""
}

// contributions checks each contribution: to a capability another project of
// the product declares, one from this project, with something to say. Whether
// its capability is declared is for a check of the whole product.
// docqet:implements capability:contribute-to-a-shared-doc
func (c *checker) contributions() {
	seen := map[string]string{}
	for _, ct := range c.st.Contributions {
		ref, _ := state.ParseRef(ct.To)
		to := state.DocRef(ref.Type, ref.ID)
		s := subject{ref: to, file: ct.File, capabilities: []string{to}}
		switch {
		case c.st.Product == nil:
			c.add(state.InvalidFrontmatter, s, "A contribution is to a capability another project of the product declares, and this project names no product: declare %s here instead.", to)
		case c.exists(state.TypeCapability, ref.ID):
			c.add(state.InvalidFrontmatter, s, "This project declares %s, in %s, so it says its part there: a contribution is to another project's capability.", to, c.capabilityFile(ref.ID))
		}
		if first, ok := seen[to]; ok {
			c.add(state.DuplicateID, s, "Two contributions to %s: in %s and %s. A project says its part in one.", to, first, ct.File)
		} else {
			seen[to] = ct.File
		}
		if strings.TrimSpace(ct.Body) == "" {
			c.add(state.InvalidFrontmatter, s, "A contribution says this project's part of %s in its body, and this one's empty.", to)
		}
	}
}

// elsewhere reports the evidence this project gives for docs it doesn't
// declare, one finding for each, which a check of the whole product settles.
// docqet:implements capability:contribute-to-a-shared-doc
func (c *checker) elsewhere() {
	for _, e := range c.st.Elsewhere {
		s := subject{ref: e.Ref}
		if strings.HasPrefix(e.Ref, state.TypeCapability+":") {
			s.capabilities = []string{e.Ref}
		}
		if places := append(slices.Clone(e.Evidence.Implements), e.Evidence.Verifies...); len(places) > 0 {
			s.file = places[0].File
		}
		c.elsewhereIn(s, e.Ref, "Annotations name %s, which this project doesn't declare: check --product finds it in another project of the product.", e.Ref)
	}
}

// scopes checks what each piece of a rule's evidence says it's for: an area,
// feature or capability that exists, and only for a product rule, since
// nothing in an area, feature or capability follows a technical one.
// docqet:implements capability:point-code-at-docs
func (c *checker) scopes() {
	elsewhere := map[string]bool{} // scopes another project is to declare, each reported once
	check := func(ref string, e state.Evidence) {
		for _, pl := range slices.Concat(e.Implements, e.Verifies) {
			for _, raw := range pl.Scope {
				c.scope(subject{ref: ref, file: pl.File}, pl.Line, raw, elsewhere)
			}
		}
	}
	for _, r := range c.st.Rules {
		check(state.DocRef(state.TypeRule, r.ID), r.Evidence)
	}
	for _, e := range c.st.Elsewhere {
		if strings.HasPrefix(e.Ref, state.TypeRule+":") {
			check(e.Ref, e.Evidence)
		}
	}
}

// scope checks one scope of a piece of the rule s's evidence, at line.
func (c *checker) scope(s subject, line int, raw string, elsewhere map[string]bool) {
	before := len(c.findings)
	ref, ok := state.ParseRef(raw)
	scoped := ok && ref.Domain == "" && ref.Key == "" && slices.Contains([]string{state.TypeArea, state.TypeFeature, state.TypeCapability}, ref.Type)
	_, rule, _ := strings.Cut(s.ref, ":")
	switch {
	case !scoped:
		c.add(state.InvalidAnnotation, s, "An annotation for %s has scope:%s: a scope names an area, feature or capability, such as scope:feature:<id>.", s.ref, raw)
	case c.kindOf(rule) == state.KindTechnical:
		c.add(state.InvalidAnnotation, s, "An annotation for %s, a technical rule, has scope:%s: mechanisms and components follow a technical rule, so it has no scope.", s.ref, raw)
	case c.exists(ref.Type, ref.ID) || elsewhere[raw]:
	case c.st.Product != nil:
		elsewhere[raw] = true
		c.elsewhereIn(s, raw, "An annotation for %s has scope:%s, which this project doesn't declare: check --product finds it in another project of the product.", s.ref, raw)
	default:
		c.add(state.UnknownID, s, "An annotation for %s has scope:%s, which doesn't exist.", s.ref, raw)
	}
	if len(c.findings) > before {
		c.findings[before].Line = line
	}
}

// duplicates finds two docs of one type with one ID.
func (c *checker) duplicates() {
	type key struct{ typ, id string }
	seen := map[key]string{}
	check := func(typ, id, file string) {
		k := key{typ, id}
		if first, ok := seen[k]; ok {
			s := subject{ref: state.DocRef(typ, id), file: file}
			if typ == state.TypeCapability {
				s.capabilities = []string{s.ref}
			}
			c.add(state.DuplicateID, s, "It's declared twice: in %s and %s.", first, file)
			return
		}
		seen[k] = file
	}
	for _, a := range c.st.Areas {
		check(state.TypeArea, a.ID, a.File)
	}
	for _, f := range c.st.Features {
		check(state.TypeFeature, f.ID, f.File)
	}
	for _, cp := range c.st.Capabilities {
		check(state.TypeCapability, cp.ID, cp.File)
	}
	for _, r := range c.st.Rules {
		check(state.TypeRule, r.ID, r.File)
	}
	for _, cn := range c.st.Concepts {
		check(state.TypeConcept, cn.ID, cn.File)
	}
	for _, e := range c.st.Entries {
		check(state.TypeEntry, e.ID, e.File)
	}
	for _, p := range c.st.Personas {
		check(state.TypePersona, p.ID, p.File)
	}
	for _, pr := range c.st.Problems {
		check(state.TypeProblem, pr.ID, pr.File)
	}
	for _, in := range c.st.Initiatives {
		check(state.TypeInitiative, in.ID, in.File)
	}
	for _, m := range c.st.Mechanisms {
		check(state.TypeMechanism, m.ID, m.File)
	}
	for _, cp := range c.st.Components {
		check(state.TypeComponent, cp.ID, cp.File)
	}
	for _, a := range c.st.Archetypes {
		check(state.TypeArchetype, a.ID, a.File)
	}

	for _, g := range c.st.Gaps {
		check(state.TypeGap, g.ID, g.File)
	}
	for _, t := range c.st.Tradeoffs {
		check(state.TypeTradeoff, t.ID, t.File)
	}
	for _, d := range c.st.Decisions {
		check(state.TypeDecision, d.ID, d.File)
	}
}
