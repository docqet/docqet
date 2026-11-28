package combine

import (
	"maps"
	"slices"
	"strings"

	"github.com/docqet/docqet/internal/state"
)

// Lens is what a read is narrowed to: by initiative, some areas, or both.
// Initiative is one initiative's ID, AnyInitiative or NoInitiative. Either
// left empty doesn't narrow.
type Lens struct {
	Initiative string
	Areas      []string
}

// The two values of a lens's Initiative that name no one initiative: what's
// part of any initiative, and what's part of none. An initiative whose ID is
// one of them can't be chosen on its own.
// docqet:tradeoff capability:initiative-scope#any-and-none-are-reserved
const (
	AnyInitiative = "any"
	NoInitiative  = "none"
)

// Narrow narrows each project's state to the lens, before the states are
// combined, so everything worked out from the result counts only what's in
// it. A capability is in when it's part of the initiative, if one is chosen,
// part of at least one, for AnyInitiative, or part of none, for NoInitiative,
// and in a feature within one of the areas, if any are. That's decided across
// every project first, since projects contribute to the same docs: a
// capability is part of an initiative when any contribution says so, and a
// feature is in an area when any project's feature doc names it. A persona is
// in when the initiative names them, or when any does, or, for no
// initiative, when none does or a capability that's in solves a problem
// they have, and has a problem a capability that's in solves, if areas are. A feature is in when a
// capability in it is in, an area when such a feature names it, and a
// problem when a capability in it solves it, in any project. It returns new
// states and never changes the ones it's given. With nothing in the lens, it
// returns them as they are.
// docqet:implements capability:initiative-scope
// docqet:implements capability:area-scope
func Narrow(states []*state.State, lens Lens) []*state.State {
	if lens.Initiative == "" && len(lens.Areas) == 0 {
		return states
	}
	initiative := state.DocRef(state.TypeInitiative, lens.Initiative)
	chosenAreas := map[string]bool{}
	for _, a := range lens.Areas {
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
	inSome := map[string]bool{}
	for _, st := range states {
		for _, c := range st.Capabilities {
			if len(c.Initiatives) > 0 {
				inSome[state.DocRef(state.TypeCapability, c.ID)] = true
			}
		}
	}
	partOf := func(c state.Capability) bool {
		switch lens.Initiative {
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
	personas := personasIn(states, lens.Initiative, len(chosenAreas) > 0, problems)
	in := keep{capabilities: kept, personas: personas, problems: problems, features: features, areas: areas}
	out := make([]*state.State, 0, len(states))
	for _, st := range states {
		out = append(out, scope(st, in))
	}
	// A constraint stays when a rule, capability, mechanism or component left
	// in respects it, or a problem left in is subject to it, in any project.
	respected := map[string]bool{}
	for _, st := range out {
		for _, c := range st.Capabilities {
			for _, raw := range c.Respects {
				respected[idOf(raw)] = true
			}
		}
		for _, c := range st.Components {
			for _, raw := range c.Respects {
				respected[idOf(raw)] = true
			}
		}
		for _, pr := range st.Problems {
			for _, raw := range pr.SubjectTo {
				respected[idOf(raw)] = true
			}
		}
		for _, r := range st.Rules {
			for _, raw := range r.Respects {
				respected[idOf(raw)] = true
			}
		}
		for _, m := range st.Mechanisms {
			for _, raw := range m.Respects {
				respected[idOf(raw)] = true
			}
		}
	}
	for _, st := range out {
		constraints := []state.Constraint{}
		for _, cn := range st.Constraints {
			if respected[cn.ID] {
				constraints = append(constraints, cn)
			}
		}
		st.Constraints = constraints
	}
	return out
}

// personasIn is the personas a lens keeps, by reference: those the
// initiative names, or any initiative names, or, for no initiative, those
// no initiative names and those with one of problems, when the lens is by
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

// keep is what's in a lens, by reference, across every project.
type keep struct {
	capabilities, personas, problems, features, areas map[string]bool
}

// scope is one project's state with only what's kept, and the product docs
// the kept capabilities reach. Rules and concepts no kept capability links
// go. A persona in the initiative, or in any or none, stays even when
// nothing in it serves them yet. A problem stays when a kept capability solves it. Gaps and
// tradeoffs on a capability or feature that went go
// with it. Mechanisms and components stay, with what's left of their
// capabilities. Initiatives all stay, so each can still be chosen.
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

	linkedRules := map[string]bool{}
	linkedConcepts := map[string]bool{}
	for _, c := range capabilities {
		for _, r := range c.Rules {
			linkedRules[idOf(r)] = true
		}
		for _, r := range c.Concepts {
			linkedConcepts[idOf(r)] = true
		}
	}
	rules := []state.Rule{}
	for _, r := range st.Rules {
		if linkedRules[r.ID] {
			rules = append(rules, r)
			for _, ref := range r.Concepts {
				linkedConcepts[idOf(ref)] = true
			}
		}
	}

	// A gap or tradeoff ID is <what it's on>#<key>.
	onKept := func(id string) bool {
		on, _, _ := strings.Cut(id, "#")
		switch {
		case strings.HasPrefix(on, state.TypeCapability+":"):
			return kept[on]
		case strings.HasPrefix(on, state.TypeFeature+":"):
			return keptFeatures[on]
		}
		return true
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
	out.Concepts = []state.Concept{}
	for _, c := range st.Concepts {
		if linkedConcepts[c.ID] {
			out.Concepts = append(out.Concepts, c)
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
		if onKept(g.ID) {
			out.Gaps = append(out.Gaps, g)
		}
	}
	out.Tradeoffs = []state.Tradeoff{}
	for _, t := range st.Tradeoffs {
		if onKept(t.ID) {
			out.Tradeoffs = append(out.Tradeoffs, t)
		}
	}
	out.Findings = []state.Finding{}
	for _, p := range st.Findings {
		if len(p.Capabilities) == 0 || slices.ContainsFunc(p.Capabilities, func(ref string) bool {
			return kept[ref] || kept[state.DocRef(state.TypeCapability, ref)]
		}) {
			out.Findings = append(out.Findings, p)
		}
	}
	return &out
}
