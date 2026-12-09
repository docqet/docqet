package combine

import (
	"slices"
	"strings"

	"github.com/docqet/docqet/internal/state"
)

// Combine puts the states of a product's projects together, as the product
// concept's Combining section says:
//
//   - A product doc is declared in one project: the first, by project ID,
//     where more than one declares it, which is a duplicate-id that Settle
//     finds. Its name, level and links are that declaration's.
//   - Each other project's contribution to a capability, and the evidence its
//     annotations give for a capability, rule or constraint it doesn't
//     declare, are added to the declared doc, labelled with the project.
//   - A component's, mechanism's, gap's or tradeoff's ID is its project's: in
//     a product, its key is <project>/<id>, and links to one resolve in the
//     project that wrote them.
//
// Then reverse links are worked out again across everything. It never changes
// the states it's given, and it leaves their findings as they are: Settle
// settles those across a product.
// docqet:implements capability:view-a-product component:engine
// docqet:implements capability:see-each-projects-part
func Combine(states []*state.State) *Product {
	states = byProject(states)
	c := newCombiner()
	for _, st := range states {
		c.add(st)
	}
	for _, st := range states {
		c.addParts(st)
	}
	c.resolveLinks()
	c.reverseLinks()
	c.resolveGaps()
	c.openOn()
	c.featuresOfCapabilities()
	c.areasOfFeatures()
	c.solvesThrough()
	c.solvedProblems()
	c.respectedConstraints()
	c.componentStructure()
	c.personasAndInitiatives()

	p := c.p
	if len(states) > 0 {
		first := states[0]
		id := first.Project
		if first.Product != nil {
			id = *first.Product
		}
		p.ID, p.Name = id.ID, id.Name
	}
	for _, st := range states {
		if len(st.Rubric.Kinds) > 0 || len(st.Rubric.Qualities) > 0 {
			rubric := st.Rubric
			p.Rubric = &rubric
			break
		}
	}
	return p
}

// byProject is states in the order of their projects' IDs, which decides
// whose declaration is shown where several projects declare one doc.
func byProject(states []*state.State) []*state.State {
	sorted := slices.Clone(states)
	slices.SortStableFunc(sorted, func(a, b *state.State) int { return strings.Compare(a.Project.ID, b.Project.ID) })
	return sorted
}

// acrossProduct is a mechanism that applies across a product.
type acrossProduct struct {
	doc     *Technical
	product string
}

type combiner struct {
	p *Product

	areas        map[string]*Area
	features     map[string]*Feature
	capabilities map[string]*Capability
	rules        map[string]*Rule
	concepts     map[string]*Concept
	personas     map[string]*Persona
	problems     map[string]*Problem
	constraints  map[string]*Constraint
	initiatives  map[string]*Initiative
	mechanisms   map[string]*Technical
	components   map[string]*Technical
	archetypes   map[string]*Archetype
	gaps         map[string]*Gap
	tradeoffs    map[string]*Tradeoff
	decisions    map[string]*Decision

	// serves is what each product's projects serve, by product, as a
	// mechanism's capabilities are worked out: what they declare, other than
	// drafts, and what their components list.
	serves map[string][]string
	across []acrossProduct
}

func newCombiner() *combiner {
	return &combiner{
		p: &Product{
			Projects:     []Project{},
			Areas:        []*Area{},
			Features:     []*Feature{},
			Capabilities: []*Capability{},
			Rules:        []*Rule{},
			Concepts:     []*Concept{},
			Personas:     []*Persona{},
			Problems:     []*Problem{},
			Constraints:  []*Constraint{},
			Initiatives:  []*Initiative{},
			Mechanisms:   []*Technical{},
			Components:   []*Technical{},
			Archetypes:   []*Archetype{},
			Gaps:         []*Gap{},
			Tradeoffs:    []*Tradeoff{},
			Decisions:    []*Decision{},
			Findings:     []state.Finding{},
		},
		areas:        map[string]*Area{},
		features:     map[string]*Feature{},
		capabilities: map[string]*Capability{},
		rules:        map[string]*Rule{},
		concepts:     map[string]*Concept{},
		personas:     map[string]*Persona{},
		problems:     map[string]*Problem{},
		constraints:  map[string]*Constraint{},
		initiatives:  map[string]*Initiative{},
		mechanisms:   map[string]*Technical{},
		components:   map[string]*Technical{},
		archetypes:   map[string]*Archetype{},
		gaps:         map[string]*Gap{},
		tradeoffs:    map[string]*Tradeoff{},
		decisions:    map[string]*Decision{},
		serves:       map[string][]string{},
	}
}

// add puts one project's state in: each doc it declares, unless an earlier
// project declares it too.
func (c *combiner) add(st *state.State) {
	project := st.Project.ID
	product := st.Project
	if st.Product != nil {
		product = *st.Product
	}
	c.p.Projects = append(c.p.Projects, Project{
		ID: st.Project.ID, Name: st.Project.Name, Product: product, Commit: st.Commit, Branch: st.Branch, Source: st.Source, IndexedAt: st.IndexedAt,
	})
	key := keysOf(st)

	serves := c.serves[product.ID]
	for _, cp := range st.Capabilities {
		if cp.Stability != Draft {
			serves = union(serves, cp.ID)
		}
	}
	for _, comp := range st.Components {
		serves = union(serves, ids(comp.Capabilities)...)
	}
	c.serves[product.ID] = serves

	for _, a := range st.Areas {
		declare(&c.p.Areas, c.areas, a.ID, written(project, a.File, a.Name, a.Description, a.Body), func(base Doc) *Area {
			return &Area{Doc: base, Features: []string{}, Tradeoffs: []string{}, Decisions: []string{}}
		})
	}

	for _, f := range st.Features {
		declare(&c.p.Features, c.features, f.ID, written(project, f.File, f.Name, f.Description, f.Body), func(base Doc) *Feature {
			return &Feature{Doc: base, Area: idPtr(f.Area), Solves: claims(f.Solves), Capabilities: []string{}, Tradeoffs: []string{}, Decisions: []string{}}
		})
	}

	for _, cp := range st.Capabilities {
		capability, ok := declare(&c.p.Capabilities, c.capabilities, cp.ID, written(project, cp.File, cp.Name, cp.Description, cp.Body), func(base Doc) *Capability {
			return &Capability{
				Doc:         base,
				Solves:      []string{},
				Personas:    []string{},
				UsedBy:      ids(cp.UsedBy),
				Initiatives: ids(cp.Initiatives),
				Stability:   cp.Stability,
				Feature:     idPtr(cp.Feature),
				Rules:       ids(cp.Rules),
				Constraints: ids(cp.Constraints),
				Concepts:    ids(cp.Concepts),
				DependsOn:   ids(cp.DependsOn), DependedOnBy: []string{},
				Gaps:      []string{},
				Tradeoffs: []string{},
				Decisions: []string{},
				BuiltBy:   []string{}, Archetypes: []string{},
				Evidence: newEvidence(),
			}
		})
		if ok {
			addEvidence(&capability.Evidence, cp.Evidence, project)
		}
	}

	for _, r := range st.Rules {
		from := written(project, r.File, r.Name, "", r.Body)
		from.Why = r.Why
		rule, ok := declare(&c.p.Rules, c.rules, r.ID, from, func(base Doc) *Rule {
			return &Rule{Doc: base, Capabilities: []string{}, Concepts: ids(r.Concepts), Respects: ids(r.Respects), Gaps: []string{}, Evidence: newEvidence()}
		})
		if ok {
			addEvidence(&rule.Evidence, r.Evidence, project)
		}
	}

	for _, cn := range st.Concepts {
		from := written(project, cn.File, cn.Name, cn.Description, cn.Body)
		from.ConfusedWith = make([]state.Confusion, 0, len(cn.ConfusedWith))
		for _, w := range cn.ConfusedWith {
			if w.Concept != nil {
				id := idOf(*w.Concept)
				w.Concept = &id
			}
			from.ConfusedWith = append(from.ConfusedWith, w)
		}
		declare(&c.p.Concepts, c.concepts, cn.ID, from, func(base Doc) *Concept {
			return &Concept{Doc: base, Capabilities: []string{}, Rules: []string{}}
		})
	}

	for _, pr := range st.Personas {
		from := written(project, pr.File, pr.Name, pr.Description, pr.Body)
		from.Role, from.Title = pr.Role, pr.Title
		declare(&c.p.Personas, c.personas, pr.ID, from, func(base Doc) *Persona {
			return &Persona{
				Doc: base, Role: pr.Role, Title: pr.Title, Image: pr.Image,
				Problems: []string{}, Capabilities: []string{}, Features: []string{}, Initiatives: []string{}, Decisions: []string{},
			}
		})
	}

	for _, pr := range st.Problems {
		declare(&c.p.Problems, c.problems, pr.ID, written(project, pr.File, pr.Name, pr.Description, pr.Body), func(base Doc) *Problem {
			return &Problem{Doc: base, Personas: ids(pr.Personas), SubjectTo: ids(pr.SubjectTo), Features: []Solution{}, Capabilities: []string{}, Decisions: []string{}}
		})
	}

	for _, cn := range st.Constraints {
		from := written(project, cn.File, cn.Name, "", cn.Body)
		from.Why = cn.Why
		constraint, ok := declare(&c.p.Constraints, c.constraints, cn.ID, from, func(base Doc) *Constraint {
			return &Constraint{
				Doc: base, Source: cn.Source, References: cn.References, Problems: []string{}, Capabilities: []string{},
				Rules: []string{}, Mechanisms: []string{}, Components: []string{},
				Gaps: []string{}, Decisions: []string{}, Evidence: newEvidence(),
			}
		})
		if ok {
			addEvidence(&constraint.Evidence, cn.Evidence, project)
		}
	}

	for _, i := range st.Initiatives {
		declare(&c.p.Initiatives, c.initiatives, i.ID, written(project, i.File, i.Name, i.Description, i.Body), func(base Doc) *Initiative {
			return &Initiative{Doc: base, Capabilities: []string{}, Features: []string{}, Personas: ids(i.Personas)}
		})
	}

	for _, m := range st.Mechanisms {
		doc, ok := c.technical(&c.p.Mechanisms, c.mechanisms, KindMechanism, project, key.id(m.ID), m.File, m.Name, m.Description, m.Body,
			m.Capabilities, m.Meets, m.Evidence)
		if !ok {
			continue
		}
		doc.Respects = ids(m.Respects)
		if m.Applies == "product" {
			doc.Applies = "product"
			c.across = append(c.across, acrossProduct{doc: doc, product: product.ID})
		}
	}
	for _, m := range st.Components {
		doc, ok := c.technical(&c.p.Components, c.components, KindComponent, project, key.id(m.ID), m.File, m.Name, m.Description, m.Body,
			m.Capabilities, m.Meets, m.Evidence)
		if !ok {
			continue
		}
		doc.Respects = ids(m.Respects)
		if m.Within != nil {
			doc.Within = key.id(idOf(*m.Within))
		}
		if m.Is != nil {
			doc.Is = idOf(*m.Is)
		}
	}
	for _, a := range st.Archetypes {
		declare(&c.p.Archetypes, c.archetypes, a.ID, written(project, a.File, a.Name, a.Description, a.Body), func(base Doc) *Archetype {
			return &Archetype{Doc: base, Components: []string{}, Capabilities: []string{}}
		})
	}

	// Each place in the code a gap or tradeoff names says which project it's
	// in, as evidence does.
	placed := func(places []state.Place) []Place {
		out := make([]Place, 0, len(places))
		for _, pl := range places {
			out = append(out, Place{Project: project, Place: pl})
		}
		return out
	}
	for _, g := range st.Gaps {
		declare(&c.p.Gaps, c.gaps, key.id(g.ID), written(project, g.File, g.Name, g.Description, g.Body), func(base Doc) *Gap {
			return &Gap{
				Doc: base, Kind: g.Kind, On: key.refs(g.On), Affects: key.refs(g.Affects),
				Impact: g.Impact, Likelihood: g.Likelihood, Reach: g.Reach, Places: placed(g.Places),
			}
		})
	}
	for _, t := range st.Tradeoffs {
		declare(&c.p.Tradeoffs, c.tradeoffs, key.id(t.ID), written(project, t.File, t.Name, t.Description, t.Body), func(base Doc) *Tradeoff {
			return &Tradeoff{
				Doc: base, Kind: t.Kind, On: key.refs(t.On), Affects: key.refs(t.Affects),
				Benefit: t.Benefit, Drawback: t.Drawback, Places: placed(t.Places),
			}
		})
	}
	for _, d := range st.Decisions {
		declare(&c.p.Decisions, c.decisions, d.ID, written(project, d.File, d.Name, "", d.Body), func(base Doc) *Decision {
			return &Decision{
				Doc: base, Kind: d.Kind, On: key.refs(d.On), Question: d.Question, Affects: key.refs(d.Affects),
				Impact: d.Impact, Likelihood: d.Likelihood, Reach: d.Reach,
			}
		})
	}

	for _, f := range st.Findings {
		f.Capabilities = ids(f.Capabilities)
		f.Subject = key.ref(f.Subject)
		c.p.Findings = append(c.p.Findings, f)
	}
}

// addParts adds what one project says about docs another project declares:
// its contributions to capabilities, and the evidence its annotations give
// for capabilities, rules and constraints. What no project being shown
// declares is left out.
func (c *combiner) addParts(st *state.State) {
	project := st.Project.ID
	for _, ct := range st.Contributions {
		r, ok := state.ParseRef(ct.To)
		if !ok {
			continue
		}
		if cp := c.capabilities[r.ID]; cp != nil && cp.Project != project {
			cp.From = append(cp.From, Written{Project: project, File: ct.File, Body: ct.Body})
		}
	}
	for _, e := range st.Elsewhere {
		r, ok := state.ParseRef(e.Ref)
		if !ok {
			continue
		}
		switch r.Type {
		case state.TypeCapability:
			if cp := c.capabilities[r.ID]; cp != nil {
				addEvidence(&cp.Evidence, e.Evidence, project)
			}
		case state.TypeRule:
			if rule := c.rules[r.ID]; rule != nil {
				addEvidence(&rule.Evidence, e.Evidence, project)
			}
		case state.TypeConstraint:
			if cn := c.constraints[r.ID]; cn != nil {
				addEvidence(&cn.Evidence, e.Evidence, project)
			}
		}
	}
}

// keys turns one project's IDs of components, mechanisms, gaps and tradeoffs
// into their keys across what's combined: <project>/<id> in a product, where
// another project's doc can have the same ID, or the ID itself in a project
// that names no product.
type keys struct{ project string }

func keysOf(st *state.State) keys {
	if st.Product == nil {
		return keys{}
	}
	return keys{project: st.Project.ID}
}

// id is the key of one of the project's scoped docs.
func (k keys) id(id string) string {
	if k.project == "" {
		return id
	}
	return k.project + "/" + id
}

// ref is a reference as written in the project, without a domain or key,
// naming a scoped doc by its key.
func (k keys) ref(raw string) string {
	r, ok := state.ParseRef(raw)
	if !ok {
		return raw
	}
	if state.Scoped(r.Type) {
		return state.DocRef(r.Type, k.id(r.ID))
	}
	return state.DocRef(r.Type, r.ID)
}

// refs is each reference, as ref has it, never nil.
func (k keys) refs(list []string) []string {
	out := make([]string, 0, len(list))
	for _, raw := range list {
		out = append(out, k.ref(raw))
	}
	return out
}

// technical adds one project's mechanism or component, with id its key, unless
// it's there already.
func (c *combiner) technical(list *[]*Technical, index map[string]*Technical, kind, project, id, file, name, description, body string,
	capabilities, meets []string, ev state.Evidence,
) (*Technical, bool) {
	doc, ok := declare(list, index, id, written(project, file, name, description, body), func(base Doc) *Technical {
		return &Technical{
			Doc: base, Kind: kind, Applies: "project", Respects: []string{}, Parts: []string{},
			Capabilities: ids(capabilities), Meets: append([]string{}, meets...), Gaps: []string{}, Tradeoffs: []string{}, Decisions: []string{},
			Evidence: newEvidence(),
		}
	})
	if ok {
		addEvidence(&doc.Evidence, ev, project)
	}
	return doc, ok
}

// resolveLinks leaves out links to rules and concepts no project defines.
// Then a mechanism that applies across its product gets what every project
// in it serves, which no one project's indexer can see.
func (c *combiner) resolveLinks() {
	known := func(index map[string]bool, list []string) []string {
		return slices.DeleteFunc(list, func(id string) bool { return !index[id] })
	}
	rules, concepts := map[string]bool{}, map[string]bool{}
	for id := range c.rules {
		rules[id] = true
	}
	for id := range c.concepts {
		concepts[id] = true
	}
	for _, cp := range c.p.Capabilities {
		cp.Rules = known(rules, cp.Rules)
		cp.Concepts = known(concepts, cp.Concepts)
	}
	for _, r := range c.p.Rules {
		r.Concepts = known(concepts, r.Concepts)
	}
	for _, a := range c.across {
		a.doc.Capabilities = union(a.doc.Capabilities, c.serves[a.product]...)
	}
}

// reverseLinks works out what links to rules, concepts and capabilities
// again, across everything.
func (c *combiner) reverseLinks() {
	for _, cp := range c.p.Capabilities {
		for _, key := range cp.Rules {
			if r := c.rules[key]; r != nil {
				r.Capabilities = union(r.Capabilities, cp.ID)
			}
		}
		for _, key := range cp.Concepts {
			if cn := c.concepts[key]; cn != nil {
				cn.Capabilities = union(cn.Capabilities, cp.ID)
			}
		}
		for _, key := range cp.DependsOn {
			if on := c.capabilities[key]; on != nil {
				on.DependedOnBy = union(on.DependedOnBy, cp.ID)
			}
		}
	}
	for _, r := range c.p.Rules {
		for _, key := range r.Concepts {
			if cn := c.concepts[key]; cn != nil {
				cn.Rules = union(cn.Rules, r.ID)
			}
		}
	}
	for _, t := range slices.Concat(c.p.Mechanisms, c.p.Components) {
		for _, id := range t.Capabilities {
			if cp := c.capabilities[id]; cp != nil {
				cp.BuiltBy = union(cp.BuiltBy, t.Kind+":"+t.ID)
			}
		}
	}
}

// resolveGaps links each rule and constraint a gap affects back to the gap.
// One that isn't there is left out.
func (c *combiner) resolveGaps() {
	for _, g := range c.p.Gaps {
		affects := []string{}
		for _, ref := range g.Affects {
			if strings.HasPrefix(ref, state.TypeConstraint+":") {
				cn := c.constraints[idOf(ref)]
				if cn == nil {
					continue
				}
				cn.Gaps = union(cn.Gaps, g.ID)
				affects = append(affects, ref)
				continue
			}
			if !strings.HasPrefix(ref, state.TypeRule+":") {
				affects = append(affects, ref)
				continue
			}
			r := c.rules[idOf(ref)]
			if r == nil {
				continue
			}
			r.Gaps = union(r.Gaps, g.ID)
			affects = append(affects, state.TypeRule+":"+r.ID)
		}
		g.Affects = affects
	}
}

// openOn works out, across everything, each doc's gaps, tradeoffs and
// decisions: those that name it in on.
func (c *combiner) openOn() {
	type lists struct{ gaps, tradeoffs, decisions *[]string }
	of := func(ref string) lists {
		typ, id, _ := strings.Cut(ref, ":")
		switch typ {
		case state.TypeArea:
			if a := c.areas[id]; a != nil {
				return lists{tradeoffs: &a.Tradeoffs, decisions: &a.Decisions}
			}
		case state.TypeFeature:
			if f := c.features[id]; f != nil {
				return lists{tradeoffs: &f.Tradeoffs, decisions: &f.Decisions}
			}
		case state.TypeCapability:
			if cp := c.capabilities[id]; cp != nil {
				return lists{gaps: &cp.Gaps, tradeoffs: &cp.Tradeoffs, decisions: &cp.Decisions}
			}
		case state.TypeMechanism:
			if t := c.mechanisms[id]; t != nil {
				return lists{gaps: &t.Gaps, tradeoffs: &t.Tradeoffs, decisions: &t.Decisions}
			}
		case state.TypeComponent:
			if t := c.components[id]; t != nil {
				return lists{gaps: &t.Gaps, tradeoffs: &t.Tradeoffs, decisions: &t.Decisions}
			}
		case state.TypePersona:
			if p := c.personas[id]; p != nil {
				return lists{decisions: &p.Decisions}
			}
		case state.TypeProblem:
			if pr := c.problems[id]; pr != nil {
				return lists{decisions: &pr.Decisions}
			}
		case state.TypeConstraint:
			if cn := c.constraints[id]; cn != nil {
				return lists{decisions: &cn.Decisions}
			}
		}
		return lists{}
	}
	add := func(l *[]string, id string) {
		if l != nil {
			*l = union(*l, id)
		}
	}
	for _, g := range c.p.Gaps {
		for _, ref := range g.On {
			add(of(ref).gaps, g.ID)
		}
	}
	for _, t := range c.p.Tradeoffs {
		for _, ref := range t.On {
			add(of(ref).tradeoffs, t.ID)
		}
	}
	for _, d := range c.p.Decisions {
		for _, ref := range d.On {
			add(of(ref).decisions, d.ID)
		}
	}
}

// featuresOfCapabilities gives each feature its capabilities, those that
// name it, by name.
func (c *combiner) featuresOfCapabilities() {
	for _, cp := range c.p.Capabilities {
		if cp.Feature == nil {
			continue
		}
		if feature := c.features[*cp.Feature]; feature != nil {
			feature.Capabilities = union(feature.Capabilities, cp.ID)
		}
	}
	for _, f := range c.p.Features {
		c.byName(f.Capabilities, func(id string) string {
			if cp := c.capabilities[id]; cp != nil {
				return cp.Name
			}
			return id
		})
	}
}

// areasOfFeatures gives each area its features, those that name it, by name.
func (c *combiner) areasOfFeatures() {
	for _, f := range c.p.Features {
		if f.Area == nil {
			continue
		}
		if area := c.areas[*f.Area]; area != nil {
			area.Features = union(area.Features, f.ID)
		}
	}
	for _, a := range c.p.Areas {
		c.byName(a.Features, func(id string) string {
			if f := c.features[id]; f != nil {
				return f.Name
			}
			return id
		})
	}
}

// byName sorts IDs by the name of the doc each is, readers' order for what's
// worked out rather than listed.
func (c *combiner) byName(list []string, name func(string) string) {
	slices.SortStableFunc(list, func(a, b string) int { return strings.Compare(name(a), name(b)) })
}

// claims is the problems a feature solves, by ID, each once.
func claims(from []state.Claim) []Claim {
	to := []Claim{}
	for _, cl := range from {
		if cl.Problem == "" {
			continue
		}
		problem := idOf(cl.Problem)
		i := slices.IndexFunc(to, func(c Claim) bool { return c.Problem == problem })
		if i < 0 {
			to = append(to, Claim{Problem: problem, Through: []string{}})
			i = len(to) - 1
		}
		if to[i].How == nil {
			to[i].How = cl.How
		}
		to[i].Through = union(to[i].Through, ids(cl.Through)...)
	}
	return to
}

// solvesThrough works out the problems each capability solves: those of its
// feature's claims that rely on it, wherever the feature is declared. A claim
// relies on every capability in the feature, or on those it names in
// through, the drafts among them only, if any, since a draft is named for what
// it will solve.
func (c *combiner) solvesThrough() {
	for _, f := range c.p.Features {
		var in []*Capability
		for _, cp := range c.p.Capabilities {
			if cp.Feature != nil && *cp.Feature == f.ID {
				in = append(in, cp)
			}
		}
		for _, cl := range f.Solves {
			relied := in
			if len(cl.Through) > 0 {
				relied = slices.DeleteFunc(slices.Clone(in), func(cp *Capability) bool { return !slices.Contains(cl.Through, cp.ID) })
				drafts := slices.DeleteFunc(slices.Clone(relied), func(cp *Capability) bool { return cp.Stability != Draft })
				if len(drafts) > 0 {
					relied = drafts
				}
			}
			for _, cp := range relied {
				cp.Solves = union(cp.Solves, cl.Problem)
			}
		}
	}
}

// solvedProblems works out each problem's features and capabilities, and
// each persona's problems. A capability has the personas of the problems it
// solves, across every project.
func (c *combiner) solvedProblems() {
	for _, f := range c.p.Features {
		for _, cl := range f.Solves {
			if pr := c.problems[cl.Problem]; pr != nil {
				pr.Features = append(pr.Features, Solution{Feature: f.ID, How: cl.How})
			}
		}
	}
	for _, pr := range c.p.Problems {
		for _, id := range pr.Personas {
			if p := c.personas[id]; p != nil {
				p.Problems = union(p.Problems, pr.ID)
			}
		}
	}
	for _, cp := range c.p.Capabilities {
		if len(cp.Solves) == 0 {
			continue
		}
		personas := []string{}
		for _, id := range cp.Solves {
			if pr := c.problems[id]; pr != nil {
				pr.Capabilities = union(pr.Capabilities, cp.ID)
				personas = union(personas, pr.Personas...)
			}
		}
		cp.Personas = personas
	}
}

// respectedConstraints works out what keeps to each constraint, and the
// problems subject to it, across every project.
func (c *combiner) respectedConstraints() {
	for _, pr := range c.p.Problems {
		for _, id := range pr.SubjectTo {
			if cn := c.constraints[id]; cn != nil {
				cn.Problems = union(cn.Problems, pr.ID)
			}
		}
	}
	for _, cp := range c.p.Capabilities {
		if cp.Stability == "draft" {
			continue
		}
		for _, id := range cp.Constraints {
			if cn := c.constraints[id]; cn != nil {
				cn.Capabilities = union(cn.Capabilities, cp.ID)
			}
		}
	}
	for _, t := range c.p.Components {
		for _, id := range t.Respects {
			if cn := c.constraints[id]; cn != nil {
				cn.Components = union(cn.Components, t.ID)
			}
		}
	}
	for _, r := range c.p.Rules {
		for _, id := range r.Respects {
			if cn := c.constraints[id]; cn != nil {
				cn.Rules = union(cn.Rules, r.ID)
			}
		}
	}
	for _, m := range c.p.Mechanisms {
		for _, id := range m.Respects {
			if cn := c.constraints[id]; cn != nil {
				cn.Mechanisms = union(cn.Mechanisms, m.ID)
			}
		}
	}
}

// componentStructure works out, across every project, each component's
// parts and archetype, each archetype's components and the capabilities they
// serve, and each capability's archetypes. A component's archetype is its
// own, or else the nearest bigger component's, so a part of the server is a
// service unless it says otherwise.
func (c *combiner) componentStructure() {
	for _, t := range c.p.Components {
		if parent := c.components[t.Within]; parent != nil && parent != t {
			parent.Parts = union(parent.Parts, t.ID)
		}
		seen := map[*Technical]bool{}
		for at := t; at != nil && !seen[at]; at = c.components[at.Within] {
			seen[at] = true
			if at.Is != "" {
				t.Archetype = at.Is
				break
			}
		}
		a := c.archetypes[t.Archetype]
		if a == nil {
			t.Archetype = ""
			continue
		}
		a.Components = union(a.Components, t.ID)
		a.Capabilities = union(a.Capabilities, t.Capabilities...)
		for _, id := range t.Capabilities {
			if cp := c.capabilities[id]; cp != nil {
				cp.Archetypes = union(cp.Archetypes, a.ID)
			}
		}
	}
}

// personasAndInitiatives works out each persona's capabilities, those that
// say they're used by them, and the features those are in, and each
// initiative's capabilities, personas and features.
func (c *combiner) personasAndInitiatives() {
	featuresOf := func(capabilities []string) []string {
		out := []string{}
		for _, f := range c.p.Features {
			if slices.ContainsFunc(capabilities, func(id string) bool { return slices.Contains(f.Capabilities, id) }) {
				out = append(out, f.ID)
			}
		}
		return out
	}
	for _, cp := range c.p.Capabilities {
		for _, id := range cp.UsedBy {
			if p := c.personas[id]; p != nil {
				p.Capabilities = union(p.Capabilities, cp.ID)
			}
		}
	}
	for _, p := range c.p.Personas {
		p.Features = union(p.Features, featuresOf(p.Capabilities)...)
	}
	for _, cp := range c.p.Capabilities {
		for _, id := range cp.Initiatives {
			if i := c.initiatives[id]; i != nil {
				i.Capabilities = union(i.Capabilities, cp.ID)
			}
		}
	}
	for _, i := range c.p.Initiatives {
		for _, id := range i.Personas {
			if p := c.personas[id]; p != nil {
				p.Initiatives = union(p.Initiatives, i.ID)
			}
		}
	}
	for _, i := range c.p.Initiatives {
		i.Features = union(i.Features, featuresOf(i.Capabilities)...)
	}
}

// docOf is what every combined doc type has: its Doc.
type docOf interface{ doc() *Doc }

func (d *Doc) doc() *Doc { return d }

// declare adds the doc with id, unless it's there already: a doc is declared
// once, and the first declaration is the one shown. ok is false when it was
// there already. A new doc says what its declaration does, which is the first
// of what's written about it.
func declare[T docOf](list *[]T, index map[string]T, id string, from Written, newDoc func(Doc) T) (t T, ok bool) {
	if _, there := index[id]; there {
		return t, false
	}
	t = newDoc(Doc{
		ID: id, Project: from.Project, File: from.File,
		Name: from.Name, Description: from.Description, Body: from.Body, From: []Written{from},
	})
	*list = append(*list, t)
	index[id] = t
	return t, true
}

func written(project, file, name, description, body string) Written {
	return Written{Project: project, File: file, Name: name, Description: description, Body: body}
}

// idPtr is a reference's ID, or nil.
func idPtr(ref *string) *string {
	if ref == nil {
		return nil
	}
	id := idOf(*ref)
	return &id
}

func newEvidence() Evidence {
	return Evidence{Implements: []Place{}, Verifies: []Place{}}
}

// addEvidence adds one project's evidence, without repeating a place the
// doc's other contributions from it already added.
func addEvidence(into *Evidence, from state.Evidence, project string) {
	add := func(list []Place, places []state.Place) []Place {
		for _, pl := range places {
			if !slices.ContainsFunc(list, func(x Place) bool {
				return x.Project == project && x.File == pl.File && x.Line == pl.Line
			}) {
				list = append(list, Place{Project: project, Place: pl})
			}
		}
		return list
	}
	into.Implements = add(into.Implements, from.Implements)
	into.Verifies = add(into.Verifies, from.Verifies)
}

// union adds the IDs list doesn't have yet, keeping the order.
func union(list []string, ids ...string) []string {
	for _, id := range ids {
		if !slices.Contains(list, id) {
			list = append(list, id)
		}
	}
	return list
}

// idOf is a reference's ID: rule:no-double-booking is no-double-booking.
func idOf(ref string) string {
	return ref[strings.Index(ref, ":")+1:]
}

// ids is each reference's ID, never nil.
func ids(refs []string) []string {
	out := make([]string, 0, len(refs))
	for _, r := range refs {
		out = append(out, idOf(r))
	}
	return out
}
