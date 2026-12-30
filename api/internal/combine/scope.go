package combine

import (
	"maps"
	"slices"
	"strings"

	"github.com/docqet/docqet/api/internal/state"
)

// Scope is what a read is narrowed to: by initiative, some areas, some
// features, some personas, or any of them together. Initiative is one
// initiative's ID, AnyInitiative or NoInitiative. Any left empty doesn't
// narrow.
type Scope struct {
	Initiative string
	Areas      []string
	Features   []string
	Personas   []string
}

// empty is whether the scope narrows nothing.
func (l Scope) empty() bool {
	return l.Initiative == "" && len(l.Areas) == 0 && len(l.Features) == 0 && len(l.Personas) == 0
}

// The two values of a scope's Initiative that name no one initiative: what's
// part of any initiative, and what's part of none. An initiative whose ID is
// one of them can't be chosen on its own.
// docqet:tradeoff tradeoff:any-and-none-are-reserved
const (
	AnyInitiative = "any"
	NoInitiative  = "none"
)

// Narrow narrows each project's state to the scope, before the states are
// combined, so everything worked out from the result counts only what's in
// it. A capability is in when it's part of the initiative, if one is chosen,
// part of at least one, for AnyInitiative, or part of none, for NoInitiative,
// in a feature within one of the areas, if any are, in one of the features,
// if any are, and used by one of the personas, if any are.
// That's decided across
// every project first, since projects contribute to the same docs: a
// capability is part of an initiative when any contribution says so, and a
// feature is in an area when any project's feature doc names it. A persona is
// in when the initiative names them, or when any does, or, for no
// initiative, when none does or a capability that's in solves a problem
// they have, and has a problem a capability that's in solves, if areas or
// features are. Personas chosen keep only themselves, still within the
// initiative and the areas or features, if any are. A feature is in when a
// capability in it is in, an area when such a feature names it, and a
// problem when a capability in it solves it, in any project, and, with
// personas chosen, one of them has it. A mechanism or
// component is in when a capability that's in relies on it, with the bigger
// components it's within and its archetype, and a finding when what it's
// about is. It returns new
// states and never changes the ones it's given. With nothing in the scope, it
// returns them as they are.
// docqet:implements capability:narrow-to-an-initiative
// docqet:implements capability:narrow-to-areas
// docqet:implements capability:narrow-to-features
// docqet:implements capability:narrow-to-personas
func Narrow(states []*state.State, sc Scope) []*state.State {
	if sc.empty() {
		return states
	}
	initiative := state.DocRef(state.TypeInitiative, sc.Initiative)
	chosenAreas := map[string]bool{}
	for _, a := range sc.Areas {
		chosenAreas[state.DocRef(state.TypeArea, a)] = true
	}
	inAreas := map[string]bool{}
	for _, st := range states {
		for _, f := range st.Features {
			if f.Area != nil && chosenAreas[state.DocRef(state.TypeArea, idOf(*f.Area))] {
				inAreas[state.DocRef(state.TypeFeature, f.ID)] = true
			}
		}
	}
	chosenFeatures := map[string]bool{}
	for _, f := range sc.Features {
		chosenFeatures[state.DocRef(state.TypeFeature, f)] = true
	}
	chosenPersonas := map[string]bool{}
	for _, p := range sc.Personas {
		chosenPersonas[state.DocRef(state.TypePersona, p)] = true
	}
	// The problems the personas chosen have, in any project.
	theirs := map[string]bool{}
	for _, st := range states {
		for _, pr := range st.Problems {
			if slices.ContainsFunc(pr.Personas, func(raw string) bool { return chosenPersonas[state.DocRef(state.TypePersona, idOf(raw))] }) {
				theirs[state.DocRef(state.TypeProblem, pr.ID)] = true
			}
		}
	}
	inSome := map[string]bool{}
	for _, st := range states {
		for _, c := range st.Capabilities {
			if len(c.Initiatives) > 0 {
				inSome[state.DocRef(state.TypeCapability, c.ID)] = true
			}
		}
	}
	partOf := func(c state.Capability) bool {
		switch sc.Initiative {
		case "":
			return true
		case AnyInitiative:
			return inSome[state.DocRef(state.TypeCapability, c.ID)]
		case NoInitiative:
			return !inSome[state.DocRef(state.TypeCapability, c.ID)]
		}
		return slices.Contains(c.Initiatives, initiative)
	}
	kept := map[string]bool{}
	for _, st := range states {
		for _, c := range st.Capabilities {
			if !partOf(c) {
				continue
			}
			if len(chosenAreas) > 0 && (c.Feature == nil || !inAreas[state.DocRef(state.TypeFeature, idOf(*c.Feature))]) {
				continue
			}
			if len(chosenFeatures) > 0 && (c.Feature == nil || !chosenFeatures[state.DocRef(state.TypeFeature, idOf(*c.Feature))]) {
				continue
			}
			if len(chosenPersonas) > 0 && !slices.ContainsFunc(c.UsedBy, func(raw string) bool { return chosenPersonas[state.DocRef(state.TypePersona, idOf(raw))] }) {
				continue
			}
			kept[state.DocRef(state.TypeCapability, c.ID)] = true
		}
	}
	problems := map[string]bool{}
	features := map[string]bool{}
	for _, st := range states {
		for _, c := range st.Capabilities {
			if !kept[state.DocRef(state.TypeCapability, c.ID)] {
				continue
			}
			for _, raw := range c.Solves {
				problems[state.DocRef(state.TypeProblem, idOf(raw))] = true
			}
			if c.Feature != nil {
				features[state.DocRef(state.TypeFeature, idOf(*c.Feature))] = true
			}
		}
	}
	areas := map[string]bool{}
	for _, st := range states {
		for _, f := range st.Features {
			if features[state.DocRef(state.TypeFeature, f.ID)] && f.Area != nil {
				areas[state.DocRef(state.TypeArea, idOf(*f.Area))] = true
			}
		}
	}
	personas := personasIn(states, sc.Initiative, len(chosenAreas) > 0 || len(chosenFeatures) > 0, problems)
	if len(chosenPersonas) > 0 {
		// A persona chosen stays even when they use nothing yet, unless
		// the initiative, areas or features leave them out.
		narrowed := sc.Initiative != "" || len(chosenAreas) > 0 || len(chosenFeatures) > 0
		mine := map[string]bool{}
		for p := range chosenPersonas {
			if !narrowed || personas[p] {
				mine[p] = true
			}
		}
		personas = mine
		for pr := range problems {
			if !theirs[pr] {
				delete(problems, pr)
			}
		}
	}
	// The one initiative chosen stays even with nothing in it yet. Otherwise
	// an initiative stays when a capability that's in is part of it.
	initiatives := map[string]bool{}
	if sc.Initiative != "" && sc.Initiative != AnyInitiative && sc.Initiative != NoInitiative {
		initiatives[initiative] = true
	} else {
		for _, st := range states {
			for _, c := range st.Capabilities {
				if !kept[state.DocRef(state.TypeCapability, c.ID)] {
					continue
				}
				for _, raw := range c.Initiatives {
					initiatives[state.DocRef(state.TypeInitiative, idOf(raw))] = true
				}
			}
		}
	}
	in := keep{capabilities: kept, personas: personas, problems: problems, features: features, areas: areas, initiatives: initiatives}
	in.entries = usedEntries(states, kept)
	in.rules, in.concepts = linked(states, kept, areas, in.entries)
	out := make([]*state.State, 0, len(states))
	for _, st := range states {
		out = append(out, scope(st, in))
	}
	narrowTechnical(out)
	keepTechnicalRules(states, out)
	narrowFindings(out, kept)
	return out
}

// narrowTechnical leaves, in states already narrowed to a scope, only the
// technical docs something in it relies on: a mechanism or component a
// capability left in relies on, in any project, the bigger components those
// are within, and the archetypes they are. The gaps and tradeoffs on those
// that go go with them.
func narrowTechnical(states []*state.State) {
	// By key, since each project's are its own.
	mechanisms := map[string]bool{}
	components := map[string]bool{}
	within := map[string]string{}
	for _, st := range states {
		key := keysOf(st)
		for _, m := range st.Mechanisms {
			if len(m.Capabilities) > 0 {
				mechanisms[key.id(m.ID)] = true
			}
		}
		for _, c := range st.Components {
			if len(c.Capabilities) > 0 {
				components[key.id(c.ID)] = true
			}
			if c.Within != nil {
				within[key.id(c.ID)] = key.id(idOf(*c.Within))
			}
		}
	}
	for id := range maps.Clone(components) {
		for parent, ok := within[id]; ok && !components[parent]; parent, ok = within[parent] {
			components[parent] = true
		}
	}
	for _, st := range states {
		key := keysOf(st)
		// A gap, tradeoff or decision stays while any doc it's on does.
		onKept := func(on []string) bool {
			return slices.ContainsFunc(on, func(ref string) bool {
				typ, doc, _ := strings.Cut(key.ref(ref), ":")
				switch typ {
				case state.TypeMechanism:
					return mechanisms[doc]
				case state.TypeComponent:
					return components[doc]
				}
				return true
			})
		}
		st.Mechanisms = slices.DeleteFunc(st.Mechanisms, func(m state.Mechanism) bool { return !mechanisms[key.id(m.ID)] })
		st.Components = slices.DeleteFunc(st.Components, func(c state.Component) bool { return !components[key.id(c.ID)] })
		archetypes := []state.Archetype{}
		for _, a := range st.Archetypes {
			a.Components = slices.DeleteFunc(slices.Clone(a.Components), func(ref string) bool { return !components[key.id(idOf(ref))] })
			if len(a.Components) > 0 {
				archetypes = append(archetypes, a)
			}
		}
		st.Archetypes = archetypes
		st.Gaps = slices.DeleteFunc(st.Gaps, func(g state.Gap) bool { return !onKept(g.On) })
		st.Tradeoffs = slices.DeleteFunc(st.Tradeoffs, func(t state.Tradeoff) bool { return !onKept(t.On) })
		st.Decisions = slices.DeleteFunc(st.Decisions, func(d state.Decision) bool { return !onKept(d.On) })
	}
}

// keepTechnicalRules puts back, in scoped states, already narrowed, the rules
// of states a mechanism or component left in follows, in any project, and
// the concepts those use: scope keeps only what capabilities reach.
func keepTechnicalRules(states, scoped []*state.State) {
	rules, concepts := map[string]bool{}, map[string]bool{}
	for _, st := range scoped {
		for _, m := range st.Mechanisms {
			for _, raw := range m.Rules {
				rules[idOf(raw)] = true
			}
		}
		for _, c := range st.Components {
			for _, raw := range c.Rules {
				rules[idOf(raw)] = true
			}
		}
		for _, r := range st.Rules {
			rules[r.ID] = true
		}
		for _, c := range st.Concepts {
			concepts[c.ID] = true
		}
	}
	for _, st := range states {
		for _, r := range st.Rules {
			if rules[r.ID] {
				for _, raw := range r.Concepts {
					concepts[idOf(raw)] = true
				}
			}
		}
	}
	for i, st := range states {
		scoped[i].Rules = slices.DeleteFunc(slices.Clone(st.Rules), func(r state.Rule) bool { return !rules[r.ID] })
		scoped[i].Concepts = slices.DeleteFunc(slices.Clone(st.Concepts), func(c state.Concept) bool { return !concepts[c.ID] })
	}
}

// narrowFindings leaves, in states already narrowed to a scope, only the
// findings about something in it: those whose subject is a doc still in any
// project, or that name a capability left in, and those about no doc, such
// as a file whose frontmatter can't be read.
func narrowFindings(states []*state.State, kept map[string]bool) {
	showing := map[string]bool{} // by reference, a scoped doc's by its key
	for _, st := range states {
		key := keysOf(st)
		add := func(typ, id string) { showing[key.ref(state.DocRef(typ, id))] = true }
		for _, x := range st.Areas {
			add(state.TypeArea, x.ID)
		}
		for _, x := range st.Features {
			add(state.TypeFeature, x.ID)
		}
		for _, x := range st.Capabilities {
			add(state.TypeCapability, x.ID)
		}
		for _, x := range st.Rules {
			add(state.TypeRule, x.ID)
		}
		for _, x := range st.Concepts {
			add(state.TypeConcept, x.ID)
		}
		for _, x := range st.Entries {
			add(state.TypeEntry, x.ID)
		}
		for _, x := range st.Personas {
			add(state.TypePersona, x.ID)
		}
		for _, x := range st.Problems {
			add(state.TypeProblem, x.ID)
		}
		for _, x := range st.Initiatives {
			add(state.TypeInitiative, x.ID)
		}
		for _, x := range st.Mechanisms {
			add(state.TypeMechanism, x.ID)
		}
		for _, x := range st.Components {
			add(state.TypeComponent, x.ID)
		}
		for _, x := range st.Archetypes {
			add(state.TypeArchetype, x.ID)
		}
		for _, x := range st.Gaps {
			add(state.TypeGap, x.ID)
		}
		for _, x := range st.Tradeoffs {
			add(state.TypeTradeoff, x.ID)
		}
		for _, x := range st.Decisions {
			add(state.TypeDecision, x.ID)
		}
	}
	docTypes := map[string]bool{}
	for _, t := range []string{state.TypeArea, state.TypeFeature, state.TypeCapability, state.TypeRule, state.TypeConcept, state.TypeEntry, state.TypePersona, state.TypeProblem, state.TypeInitiative, state.TypeMechanism, state.TypeComponent, state.TypeArchetype, state.TypeGap, state.TypeTradeoff, state.TypeDecision} {
		docTypes[t] = true
	}
	for _, st := range states {
		key := keysOf(st)
		st.Findings = slices.DeleteFunc(st.Findings, func(f state.Finding) bool {
			if slices.ContainsFunc(f.Capabilities, func(ref string) bool {
				return kept[ref] || kept[state.DocRef(state.TypeCapability, ref)]
			}) {
				return false
			}
			typ, _, isRef := strings.Cut(f.Subject, ":")
			if !isRef || !docTypes[typ] {
				return len(f.Capabilities) > 0
			}
			return !showing[key.ref(f.Subject)]
		})
	}
}

// personasIn is the personas a scope keeps, by reference: those the
// initiative names, or any initiative names, or, for no initiative, those
// no initiative names and those with one of problems, when the scope is by
// initiative, who have one of problems, when areas are chosen.
func personasIn(states []*state.State, initiative string, byArea bool, problems map[string]bool) map[string]bool {
	inSome := map[string]bool{}
	inThis := map[string]bool{}
	reached := map[string]bool{}
	for _, st := range states {
		for _, in := range st.Initiatives {
			for _, raw := range in.Personas {
				ref := state.DocRef(state.TypePersona, idOf(raw))
				inSome[ref] = true
				if in.ID == initiative {
					inThis[ref] = true
				}
			}
		}
		for _, pr := range st.Problems {
			if problems[state.DocRef(state.TypeProblem, pr.ID)] {
				for _, raw := range pr.Personas {
					reached[state.DocRef(state.TypePersona, idOf(raw))] = true
				}
			}
		}
	}
	named := inThis
	switch initiative {
	case "":
		return reached
	case AnyInitiative:
		named = inSome
	case NoInitiative:
		// Work in no initiative names nobody it's for, so it keeps those it
		// serves, as well as those no initiative is for.
		named = maps.Clone(reached)
		for _, st := range states {
			for _, p := range st.Personas {
				if ref := state.DocRef(state.TypePersona, p.ID); !inSome[ref] {
					named[ref] = true
				}
			}
		}
	}
	if !byArea {
		return named
	}
	both := map[string]bool{}
	for p := range named {
		if reached[p] {
			both[p] = true
		}
	}
	return both
}

// keep is what's in a scope, by reference, across every project.
type keep struct {
	capabilities, personas, problems, features, areas, initiatives map[string]bool
	rules, concepts, entries                                       map[string]bool // by ID
}

// linked is the rules and concepts, by ID, that kept capabilities and areas
// link to, in any project, since one project's capability can follow another's
// rule, and the concepts those rules use, and those the kept entries are.
func linked(states []*state.State, kept, areas, entries map[string]bool) (rules, concepts map[string]bool) {
	rules, concepts = map[string]bool{}, map[string]bool{}
	for _, st := range states {
		for _, e := range st.Entries {
			if entries[e.ID] && e.Is != nil {
				concepts[idOf(*e.Is)] = true
			}
		}
		for _, a := range st.Areas {
			if areas[state.DocRef(state.TypeArea, a.ID)] {
				for _, r := range a.Rules {
					rules[idOf(r)] = true
				}
			}
		}
		for _, c := range st.Capabilities {
			if !kept[state.DocRef(state.TypeCapability, c.ID)] {
				continue
			}
			for _, r := range c.Rules {
				rules[idOf(r)] = true
			}
			for _, r := range c.Concepts {
				concepts[idOf(r)] = true
			}
		}
	}
	for _, st := range states {
		for _, r := range st.Rules {
			if rules[r.ID] {
				for _, ref := range r.Concepts {
					concepts[idOf(ref)] = true
				}
			}
		}
	}
	return rules, concepts
}

// usedEntries is the entries, by ID, that kept capabilities use, in any
// project, and the bigger entries those are within, so Addition left in still
// shows in Math.
func usedEntries(states []*state.State, kept map[string]bool) map[string]bool {
	entries := map[string]bool{}
	within := map[string]string{}
	for _, st := range states {
		for _, e := range st.Entries {
			if e.Within != nil {
				within[e.ID] = idOf(*e.Within)
			}
		}
		for _, c := range st.Capabilities {
			if kept[state.DocRef(state.TypeCapability, c.ID)] {
				for _, raw := range c.Entries {
					entries[idOf(raw)] = true
				}
			}
		}
	}
	for id := range maps.Clone(entries) {
		for parent, ok := within[id]; ok && !entries[parent]; parent, ok = within[parent] {
			entries[parent] = true
		}
	}
	return entries
}

// scope is one project's state with only what's kept, and the product docs
// the kept capabilities reach. Rules and concepts no kept capability links
// go, and entries none uses. A persona in the initiative, or in any or none, stays even when
// they use nothing in it yet. A problem stays when a kept capability solves it. A gap,
// tradeoff or decision goes when every product doc it's on went.
// Mechanisms, components and findings stay for now, with what's
// left of their capabilities, for Narrow to narrow across every project.
// Only the initiatives kept stay, and no capability names another.
func scope(st *state.State, in keep) *state.State {
	kept := in.capabilities
	narrow := func(refs []string) []string {
		out := []string{}
		for _, r := range refs {
			if kept[r] {
				out = append(out, r)
			}
		}
		return out
	}

	capabilities := []state.Capability{}
	for _, c := range st.Capabilities {
		if kept[state.DocRef(state.TypeCapability, c.ID)] {
			c.Initiatives = slices.DeleteFunc(slices.Clone(c.Initiatives), func(raw string) bool {
				return !in.initiatives[state.DocRef(state.TypeInitiative, idOf(raw))]
			})
			capabilities = append(capabilities, c)
		}
	}

	features := []state.Feature{}
	keptFeatures := in.features
	for _, f := range st.Features {
		if !keptFeatures[state.DocRef(state.TypeFeature, f.ID)] {
			continue
		}
		f.Capabilities = narrow(f.Capabilities)
		features = append(features, f)
	}

	rules := []state.Rule{}
	for _, r := range st.Rules {
		if in.rules[r.ID] {
			rules = append(rules, r)
		}
	}

	// A gap, tradeoff or decision stays while any doc it's on does. What
	// technical docs keep is Narrow's.
	onKept := func(on []string) bool {
		return slices.ContainsFunc(on, func(raw string) bool {
			ref, ok := state.ParseRef(raw)
			if !ok {
				return false
			}
			doc := state.DocRef(ref.Type, ref.ID)
			switch ref.Type {
			case state.TypeCapability:
				return kept[doc]
			case state.TypeFeature:
				return keptFeatures[doc]
			case state.TypeArea:
				return in.areas[doc]
			case state.TypePersona:
				return in.personas[doc]
			case state.TypeProblem:
				return in.problems[doc]
			}
			return true
		})
	}

	out := *st
	out.Features = features
	out.Capabilities = capabilities
	out.Rules = rules
	out.Areas = []state.Area{}
	for _, a := range st.Areas {
		if in.areas[state.DocRef(state.TypeArea, a.ID)] {
			out.Areas = append(out.Areas, a)
		}
	}
	out.Initiatives = []state.Initiative{}
	for _, i := range st.Initiatives {
		if in.initiatives[state.DocRef(state.TypeInitiative, i.ID)] {
			out.Initiatives = append(out.Initiatives, i)
		}
	}
	out.Concepts = []state.Concept{}
	for _, c := range st.Concepts {
		if in.concepts[c.ID] {
			out.Concepts = append(out.Concepts, c)
		}
	}
	out.Entries = []state.Entry{}
	for _, e := range st.Entries {
		if in.entries[e.ID] {
			e.Capabilities = narrow(e.Capabilities)
			out.Entries = append(out.Entries, e)
		}
	}
	out.Personas = []state.Persona{}
	for _, p := range st.Personas {
		if in.personas[state.DocRef(state.TypePersona, p.ID)] {
			out.Personas = append(out.Personas, p)
		}
	}
	out.Problems = []state.Problem{}
	for _, pr := range st.Problems {
		if in.problems[state.DocRef(state.TypeProblem, pr.ID)] {
			pr.Capabilities = narrow(pr.Capabilities)
			out.Problems = append(out.Problems, pr)
		}
	}
	out.Mechanisms = make([]state.Mechanism, 0, len(st.Mechanisms))
	for _, m := range st.Mechanisms {
		m.Capabilities = narrow(m.Capabilities)
		out.Mechanisms = append(out.Mechanisms, m)
	}
	out.Components = make([]state.Component, 0, len(st.Components))
	for _, m := range st.Components {
		m.Capabilities = narrow(m.Capabilities)
		out.Components = append(out.Components, m)
	}
	out.Gaps = []state.Gap{}
	for _, g := range st.Gaps {
		if onKept(g.On) {
			out.Gaps = append(out.Gaps, g)
		}
	}
	out.Tradeoffs = []state.Tradeoff{}
	for _, t := range st.Tradeoffs {
		if onKept(t.On) {
			out.Tradeoffs = append(out.Tradeoffs, t)
		}
	}
	out.Decisions = []state.Decision{}
	for _, d := range st.Decisions {
		if onKept(d.On) {
			out.Decisions = append(out.Decisions, d)
		}
	}
	out.Findings = slices.Clone(st.Findings)
	return &out
}
