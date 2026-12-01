// Package diff compares two states of a project and says what changed in
// Docqet's words: docs added and removed, gaps, tradeoffs and decisions
// among them, capabilities moving between levels, evidence gained and lost,
// and findings made and fixed. It's pure: it reads only the
// states and trailers it's given.
package diff

import (
	"fmt"
	"slices"
	"strings"

	"github.com/docqet/docqet/internal/state"
)

// The kinds of change.
const (
	Added           = "added"
	Removed         = "removed"
	Level           = "level"
	EvidenceAdded   = "evidence added"
	EvidenceRemoved = "evidence removed"
	FindingAdded    = "finding added"
	FindingFixed    = "finding fixed"
)

// Change is one thing that changed.
type Change struct {
	Kind string `json:"kind"`
	// Ref is what changed: a doc's, gap's, tradeoff's or decision's
	// reference.
	Ref string `json:"ref"`
	// From and To are a capability's levels, for a level change.
	From string `json:"from,omitempty"`
	To   string `json:"to,omitempty"`
	// Detail is a gap's or tradeoff's name, a decision's question,
	// evidence's verb and place, or a finding's message.
	Detail string `json:"detail,omitempty"`
	// Became is what a removed thing became, as Docqet-Became trailers say.
	Became []string `json:"became,omitempty"`
}

// Diff is what changed between two states.
type Diff struct {
	Changes []Change `json:"changes"`
	// Unexplained is what was removed with no trailer saying what it
	// became.
	Unexplained []string `json:"unexplained"`
}

// Compare returns what changed from one state to another. became maps a
// reference to what Docqet-Became trailers say it became.
func Compare(from, to *state.State, became map[string][]string) Diff {
	d := Diff{Changes: []Change{}, Unexplained: []string{}}
	a, b := docsOf(from), docsOf(to)
	for _, ref := range sortedKeys(a) {
		if _, ok := b[ref]; !ok {
			d.removed(Removed, ref, became)
			d.Changes[len(d.Changes)-1].Detail = a[ref].detail
		}
	}
	for _, ref := range sortedKeys(b) {
		if _, ok := a[ref]; !ok {
			d.Changes = append(d.Changes, Change{Kind: Added, Ref: ref, Detail: b[ref].detail})
		}
	}
	d.levels(from, to)

	oldEvidence, newEvidence := evidenceOf(a), evidenceOf(b)
	for _, k := range sortedKeys(newEvidence) {
		if !oldEvidence[k] {
			ref, detail, _ := strings.Cut(k, "\x00")
			d.Changes = append(d.Changes, Change{Kind: EvidenceAdded, Ref: ref, Detail: detail})
		}
	}
	for _, k := range sortedKeys(oldEvidence) {
		if !newEvidence[k] {
			ref, detail, _ := strings.Cut(k, "\x00")
			d.Changes = append(d.Changes, Change{Kind: EvidenceRemoved, Ref: ref, Detail: detail})
		}
	}

	oldFindings, newFindings := findingsOf(from), findingsOf(to)
	for _, k := range sortedKeys(newFindings) {
		if !oldFindings[k] {
			where, msg, _ := strings.Cut(k, "\x00")
			d.Changes = append(d.Changes, Change{Kind: FindingAdded, Ref: where, Detail: msg})
		}
	}
	for _, k := range sortedKeys(oldFindings) {
		if !newFindings[k] {
			where, msg, _ := strings.Cut(k, "\x00")
			d.Changes = append(d.Changes, Change{Kind: FindingFixed, Ref: where, Detail: msg})
		}
	}
	return d
}

// removed records something removed, with what it became, or as
// unexplained when no trailer says.
func (d *Diff) removed(kind, ref string, became map[string][]string) {
	c := Change{Kind: kind, Ref: ref, Became: became[ref]}
	if len(c.Became) == 0 {
		d.Unexplained = append(d.Unexplained, ref)
	}
	d.Changes = append(d.Changes, c)
}

// levels records each capability whose level changed.
func (d *Diff) levels(from, to *state.State) {
	old := map[string]string{}
	for _, c := range from.Capabilities {
		old[c.ID] = c.Stability
	}
	for _, c := range to.Capabilities {
		was, ok := old[c.ID]
		if ok && was != c.Stability {
			d.Changes = append(d.Changes, Change{Kind: Level, Ref: state.DocRef(state.TypeCapability, c.ID), From: was, To: c.Stability})
		}
	}
}

// docOf is what diff compares of a doc: its evidence, and what to say of it
// added or removed, a gap's or tradeoff's name or a decision's question.
type docOf struct {
	evidence *state.Evidence
	detail   string
}

// docsOf is every doc in a state, by reference.
func docsOf(st *state.State) map[string]docOf {
	docs := map[string]docOf{}
	add := func(typ, id string, e *state.Evidence, detail string) {
		ref := state.DocRef(typ, id)
		prev := docs[ref]
		if prev.evidence == nil {
			prev.evidence = e
		}
		if prev.detail == "" {
			prev.detail = strings.Join(strings.Fields(detail), " ")
		}
		docs[ref] = prev
	}
	for _, x := range st.Areas {
		add(state.TypeArea, x.ID, nil, "")
	}
	for _, x := range st.Features {
		add(state.TypeFeature, x.ID, nil, "")
	}
	for i, x := range st.Capabilities {
		add(state.TypeCapability, x.ID, &st.Capabilities[i].Evidence, "")
	}
	for i, x := range st.Rules {
		add(state.TypeRule, x.ID, &st.Rules[i].Evidence, "")
	}
	for _, x := range st.Concepts {
		add(state.TypeConcept, x.ID, nil, "")
	}
	for _, x := range st.Personas {
		add(state.TypePersona, x.ID, nil, "")
	}
	for _, x := range st.Problems {
		add(state.TypeProblem, x.ID, nil, "")
	}
	for i, x := range st.Constraints {
		add(state.TypeConstraint, x.ID, &st.Constraints[i].Evidence, "")
	}
	for _, x := range st.Initiatives {
		add(state.TypeInitiative, x.ID, nil, "")
	}
	for i, x := range st.Mechanisms {
		add(state.TypeMechanism, x.ID, &st.Mechanisms[i].Evidence, "")
	}
	for i, x := range st.Components {
		add(state.TypeComponent, x.ID, &st.Components[i].Evidence, "")
	}
	for _, x := range st.Archetypes {
		add(state.TypeArchetype, x.ID, nil, "")
	}
	for _, x := range st.Gaps {
		add(state.TypeGap, x.ID, nil, x.Name)
	}
	for _, x := range st.Tradeoffs {
		add(state.TypeTradeoff, x.ID, nil, x.Name)
	}
	for _, x := range st.Decisions {
		add(state.TypeDecision, x.ID, nil, x.Question)
	}
	return docs
}

// evidenceOf is every piece of evidence, by what it's for, its verb, its
// file and the text it's on. Lines aren't compared, so evidence that only
// moved within its file hasn't changed.
func evidenceOf(docs map[string]docOf) map[string]bool {
	out := map[string]bool{}
	for ref, d := range docs {
		if d.evidence == nil {
			continue
		}
		for verb, places := range map[string][]state.Place{"implements": d.evidence.Implements, "verifies": d.evidence.Verifies} {
			for _, p := range places {
				out[fmt.Sprintf("%s\x00%s %s: %s", ref, verb, p.File, p.Text)] = true
			}
		}
	}
	return out
}

func findingsOf(st *state.State) map[string]bool {
	out := map[string]bool{}
	for _, p := range st.Findings {
		where := p.Subject
		if where == "" {
			where = p.File
		}
		out[where+"\x00"+p.Type+": "+p.Message] = true
	}
	return out
}

func sortedKeys[V any](m map[string]V) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}

// ParseBecame reads Docqet-Became trailer values, <old> -> <new>, into what
// each old reference became. Values not written that way are skipped: check
// --commits reports them. An old <doc>#<key>, as gaps, tradeoffs and
// decisions were once named, is what gap:<key>, tradeoff:<key> or
// decision:<key> became too, since old commits are read that way now.
func ParseBecame(values []string) map[string][]string {
	out := map[string][]string{}
	for _, v := range values {
		old, new, ok := strings.Cut(v, "->")
		if !ok {
			continue
		}
		old, new = strings.TrimSpace(old), strings.TrimSpace(new)
		if old == "" || new == "" {
			continue
		}
		out[old] = append(out[old], new)
		if r, ok := state.ParseRef(old); ok && r.Key != "" {
			for _, typ := range []string{state.TypeGap, state.TypeTradeoff, state.TypeDecision} {
				alias := state.DocRef(typ, r.Key)
				out[alias] = append(out[alias], new)
			}
		}
	}
	return out
}
