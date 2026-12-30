package combine

import (
	"fmt"
	"slices"
	"strings"

	"github.com/docqet/docqet/api/internal/state"
)

// Settle settles the findings of a product's projects across the product, as
// a check of the whole product sees them, and returns new states with them,
// in the order of the projects' IDs. It never changes the states it's given.
//
//   - A defined-elsewhere finding, or a contribution's capability, that
//     another project declares is settled, and one no project declares is an
//     unknown-id.
//   - A product doc declared in more than one project is a duplicate-id in
//     each of them.
//   - A rule nothing follows, and a capability no problem relies on, are
//     settled when another project's docs follow or rely on them. A
//     followed-elsewhere rule no project's capability or area follows is an
//     unlinked-rule.
//
// Each finding stays with its own project, so a check of the whole product
// reports a project's own, and a view of it shows them all.
// docqet:implements capability:contribute-to-a-shared-doc rule:declared-once
// docqet:gap gap:rule-kinds-unchecked-across-projects
// docqet:gap gap:through-unchecked-across-projects
func Settle(states []*state.State) []*state.State {
	states = byProject(states)
	declared := declarations(states)

	// A product rule is followed by capabilities and areas, and a technical one by
	// mechanisms and components.
	followed, kept := map[string]bool{}, map[string]bool{}
	features := map[string]state.Feature{} // the declared one, by ID
	for _, st := range states {
		for _, cp := range st.Capabilities {
			for _, r := range cp.Rules {
				followed[idOf(r)] = true
			}
		}
		for _, a := range st.Areas {
			for _, r := range a.Rules {
				followed[idOf(r)] = true
			}
		}
		for _, m := range st.Mechanisms {
			for _, ref := range m.Rules {
				kept[idOf(ref)] = true
			}
		}
		for _, cp := range st.Components {
			for _, ref := range cp.Rules {
				kept[idOf(ref)] = true
			}
		}
		for _, f := range st.Features {
			if _, ok := features[f.ID]; !ok {
				features[f.ID] = f
			}
		}
	}
	reliedOn := func(st *state.State, capability string) bool {
		i := slices.IndexFunc(st.Capabilities, func(cp state.Capability) bool { return cp.ID == capability })
		if i < 0 || st.Capabilities[i].Feature == nil {
			return false
		}
		f, ok := features[idOf(*st.Capabilities[i].Feature)]
		return ok && slices.ContainsFunc(f.Solves, func(cl state.Claim) bool {
			return len(cl.Through) == 0 || slices.ContainsFunc(cl.Through, func(raw string) bool { return idOf(raw) == capability })
		})
	}

	out := make([]*state.State, 0, len(states))
	for _, st := range states {
		settled := *st
		findings := []state.Finding{}
		for _, f := range st.Findings {
			typ, id, _ := strings.Cut(f.Subject, ":")
			switch {
			case f.Type == state.DefinedElsewhere:
				if len(declared[f.Target]) > 0 {
					continue
				}
				f.Type = state.UnknownID
				before, _, _ := strings.Cut(f.Message, ", which")
				f.Message = before + ", which no project of the product declares."
			case (f.Type == state.FollowedElsewhere || f.Type == state.UnlinkedRule) && followed[id]:
				continue
			case f.Type == state.FollowedElsewhere:
				f.Type = state.UnlinkedRule
				f.Message = "No capability of the product follows this rule, and no area does."
			case f.Type == state.KeptByNothing && kept[id]:
				continue
			case f.Type == state.SolvesNoProblem && typ == state.TypeCapability && reliedOn(st, id):
				continue
			}
			findings = append(findings, f)
		}
		for _, ct := range st.Contributions {
			r, ok := state.ParseRef(ct.To)
			if !ok {
				continue
			}
			to := state.DocRef(r.Type, r.ID)
			if len(declared[to]) == 0 {
				findings = append(findings, state.Finding{
					Type: state.UnknownID, Subject: to, Capabilities: []string{to}, File: ct.File,
					Message: fmt.Sprintf("A contribution is to %s, which no project of the product declares.", to),
				})
			}
		}
		for _, d := range declaredIn(st) {
			others := slices.DeleteFunc(slices.Clone(declared[d.ref]), func(p string) bool { return p == st.Project.ID })
			if len(others) == 0 {
				continue
			}
			advice := "delete this one and link to it"
			caps := []string{}
			if strings.HasPrefix(d.ref, state.TypeCapability+":") {
				advice = "make one of them a contribution, with this project's part"
				caps = []string{d.ref}
			}
			findings = append(findings, state.Finding{
				Type: state.DuplicateID, Subject: d.ref, Capabilities: caps, File: d.file,
				Message: fmt.Sprintf("%s is declared in %s too, and a doc is declared in one project of a product: %s.", d.ref, strings.Join(others, " and "), advice),
			})
		}
		settled.Findings = findings
		out = append(out, &settled)
	}
	return out
}

// declared is a product doc a state declares, by reference, and its file.
type declared struct{ ref, file string }

// declaredIn is the product docs st declares: every doc but its components,
// mechanisms, gaps and tradeoffs, which are its own.
func declaredIn(st *state.State) []declared {
	var out []declared
	add := func(typ, id, file string) { out = append(out, declared{state.DocRef(typ, id), file}) }
	for _, x := range st.Areas {
		add(state.TypeArea, x.ID, x.File)
	}
	for _, x := range st.Features {
		add(state.TypeFeature, x.ID, x.File)
	}
	for _, x := range st.Capabilities {
		add(state.TypeCapability, x.ID, x.File)
	}
	for _, x := range st.Rules {
		add(state.TypeRule, x.ID, x.File)
	}
	for _, x := range st.Concepts {
		add(state.TypeConcept, x.ID, x.File)
	}
	for _, x := range st.Entries {
		add(state.TypeEntry, x.ID, x.File)
	}
	for _, x := range st.Personas {
		add(state.TypePersona, x.ID, x.File)
	}
	for _, x := range st.Problems {
		add(state.TypeProblem, x.ID, x.File)
	}
	for _, x := range st.Initiatives {
		add(state.TypeInitiative, x.ID, x.File)
	}
	for _, x := range st.Archetypes {
		add(state.TypeArchetype, x.ID, x.File)
	}
	for _, x := range st.Decisions {
		add(state.TypeDecision, x.ID, x.File)
	}
	return out
}

// declarations is, for each product doc, by reference, the projects that
// declare it, each once, in the order of their IDs.
func declarations(states []*state.State) map[string][]string {
	out := map[string][]string{}
	for _, st := range states {
		for _, d := range declaredIn(st) {
			out[d.ref] = union(out[d.ref], st.Project.ID)
		}
	}
	return out
}
