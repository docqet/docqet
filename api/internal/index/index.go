// Package index reads a project's docs and annotations and works out its
// state: every doc's entry, evidence, reverse links and findings, as the
// spec's Index output describes. It reads only what it's given, so the
// working tree and any commit are indexed the same way.
package index

import (
	"fmt"
	"io/fs"
	"net/url"
	"path"
	"regexp"
	"slices"
	"strings"

	"github.com/docqet/docqet/api/internal/check"
	"github.com/docqet/docqet/api/internal/project"
	"github.com/docqet/docqet/api/internal/state"
)

// Index reads the project rooted at fsys, the folder with its docqet.yaml,
// and returns its state. The commit, its branch and the time it was indexed
// are the caller's to fill in. Findings in the docs are in the state; an error means
// the project couldn't be read at all, such as having no docqet.yaml.
// docqet:implements capability:index-a-project component:index rule:docs-with-findings-still-index
// docqet:implements rule:same-files-same-state rule:core-never-touches-the-filesystem
func Index(fsys fs.FS) (*state.State, error) {
	cfg, err := project.ReadConfig(fsys)
	if err != nil {
		return nil, err
	}
	rubric, err := Rubric()
	if err != nil {
		return nil, err
	}

	st := &state.State{
		Docqet:        state.Version,
		Project:       state.Ident{ID: cfg.Project.ID, Name: cfg.Project.Name},
		Areas:         []state.Area{},
		Features:      []state.Feature{},
		Personas:      []state.Persona{},
		Problems:      []state.Problem{},
		Initiatives:   []state.Initiative{},
		Capabilities:  []state.Capability{},
		Rules:         []state.Rule{},
		Concepts:      []state.Concept{},
		Entries:       []state.Entry{},
		Mechanisms:    []state.Mechanism{},
		Components:    []state.Component{},
		Archetypes:    []state.Archetype{},
		Gaps:          []state.Gap{},
		Tradeoffs:     []state.Tradeoff{},
		Decisions:     []state.Decision{},
		Contributions: []state.Contribution{},
		Elsewhere:     []state.Elsewhere{},
		Findings:      []state.Finding{},
		Rubric:        rubric,
	}
	if cfg.Product != nil {
		st.Product = &state.Ident{ID: cfg.Product.ID, Name: cfg.Product.Name}
	}
	if cfg.Source != nil && (cfg.Source.View != "" || cfg.Source.Raw != "") {
		st.Source = &state.Source{View: cfg.Source.View, Raw: cfg.Source.Raw}
	}

	ig, err := readIgnore(fsys)
	if err != nil {
		return nil, err
	}
	var (
		docs        []*doc
		annotations []annotation
		findings    []state.Finding
	)
	err = fs.WalkDir(fsys, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if p != "." && (skipDir(fsys, p) || ig.ignored(p, true)) {
				return fs.SkipDir
			}
			return nil
		}
		if p == "docqet.yaml" || ig.ignored(p, false) {
			return nil
		}
		data, err := fs.ReadFile(fsys, p)
		if err != nil {
			return err
		}
		if strings.HasSuffix(p, ".md") {
			doc, isDoc, found := readDoc(p, data)
			findings = append(findings, found...)
			if isDoc {
				if doc != nil {
					docs = append(docs, doc)
					findings = append(findings, brokenLinks(fsys, p, data)...)
				}
				return nil
			}
		}
		annotations = append(annotations, scanAnnotations(p, data)...)
		return nil
	})
	if err != nil {
		return nil, err
	}

	for _, d := range docs {
		addEntry(st, d)
		findings = append(findings, addLegacy(st, d)...)
	}
	legacyAffects(st)
	findings = append(findings, attachAnnotations(st, annotations)...)
	linkBack(st)

	st.Findings = append(list(findings), check.Check(st)...)
	st.Summary = summarize(st)
	return st, nil
}

// skipDir reports whether a folder isn't part of the project: git's and
// docqet's own, and any with a docqet.yaml of its own, which is another
// project.
// docqet:implements rule:nested-projects-are-separate
func skipDir(fsys fs.FS, p string) bool {
	switch path.Base(p) {
	case ".git", ".docqet":
		return true
	}
	_, err := fs.Stat(fsys, path.Join(p, "docqet.yaml"))
	return err == nil
}

// addEntry adds a doc's entry to the state.
func addEntry(st *state.State, d *doc) {
	fm := d.fm
	name, description := text(fm.Name), text(fm.Description)

	switch fm.Docqet {
	// docqet:implements capability:record-an-area
	case state.TypeArea:
		st.Areas = append(st.Areas, state.Area{
			ID: fm.ID, File: d.file, Name: name, Description: description, Rules: fm.Follows,
			Features: []string{}, Tradeoffs: []string{}, Decisions: []string{}, Body: d.body,
		})
	// docqet:implements capability:record-a-feature
	case state.TypeFeature:
		st.Features = append(st.Features, state.Feature{
			ID: fm.ID, File: d.file, Name: name, Description: description, Area: textPtr(fm.Within),
			Solves: claims(fm.Solves), Capabilities: []string{}, Tradeoffs: []string{}, Decisions: []string{}, Body: d.body,
		})
	// docqet:implements capability:record-a-capability
	case state.TypeCapability:
		concepts, entries := used(fm.Uses)
		st.Capabilities = append(st.Capabilities, state.Capability{
			ID: fm.ID, File: d.file, Name: name, Description: description,
			Stability: fm.Stability, Feature: textPtr(fm.Within), Solves: []string{}, Personas: []string{}, UsedBy: list(fm.UsedBy), Initiatives: list(fm.IncludedIn),
			Rules: list(fm.Follows), Concepts: concepts, Entries: entries,
			Gaps: []string{}, Tradeoffs: []string{}, Decisions: []string{}, Evidence: evidence(), Body: d.body,
		})
	// docqet:implements capability:record-a-rule
	case state.TypeRule:
		references := make([]state.Reference, 0, len(fm.References))
		for _, r := range fm.References {
			references = append(references, state.Reference{Name: text(r.Name), URL: textPtr(r.URL)})
		}
		st.Rules = append(st.Rules, state.Rule{
			ID: fm.ID, File: d.file, Name: name, Kind: text(fm.Kind), Description: orOldWhy(description, fm.Why),
			Source: textPtr(fm.Source), References: references,
			Capabilities: []string{}, Mechanisms: []string{}, Components: []string{}, Concepts: list(fm.Uses),
			Evidence: evidence(), Body: d.body,
		})
	// docqet:implements capability:record-a-concept
	case state.TypeConcept:
		confusions := make([]state.Confusion, 0, len(fm.ConfusedWith))
		for _, c := range fm.ConfusedWith {
			confusions = append(confusions, state.Confusion{Concept: c.Concept, Term: c.Term, Summary: text(c.Summary)})
		}
		st.Concepts = append(st.Concepts, state.Concept{
			ID: fm.ID, File: d.file, Name: name, Description: description,
			Entries: []string{}, Capabilities: []string{}, Rules: []string{}, ConfusedWith: confusions, Body: d.body,
		})
	// docqet:implements capability:record-an-entry
	case state.TypeEntry:
		st.Entries = append(st.Entries, state.Entry{
			ID: fm.ID, File: d.file, Name: name, Description: description,
			Is: textPtr(fm.Is), Within: textPtr(fm.Within), Parts: []string{}, Capabilities: []string{}, Body: d.body,
		})
	// docqet:implements capability:record-a-persona
	case state.TypePersona:
		st.Personas = append(st.Personas, state.Persona{
			ID: fm.ID, File: d.file, Name: name, Role: fm.Role, Title: fm.Title,
			Description: description, Image: fm.Image,
			Problems: []string{}, Capabilities: []string{}, Features: []string{}, Initiatives: []string{}, Decisions: []string{}, Body: d.body,
		})
	// docqet:implements capability:record-a-problem
	case state.TypeProblem:
		st.Problems = append(st.Problems, state.Problem{
			ID: fm.ID, File: d.file, Name: name, Description: description,
			Personas: list(fm.FeltBy), Capabilities: []string{}, Decisions: []string{}, Body: d.body,
		})
	// docqet:implements capability:record-an-initiative
	case state.TypeInitiative:
		st.Initiatives = append(st.Initiatives, state.Initiative{
			ID: fm.ID, File: d.file, Name: name, Description: description,
			Capabilities: []string{}, Features: []string{}, Personas: list(fm.For), Body: d.body,
		})
	// docqet:implements capability:record-a-mechanism
	case state.TypeMechanism:
		applies := fm.Applies
		if applies == "" {
			applies = "project"
		}
		st.Mechanisms = append(st.Mechanisms, state.Mechanism{
			ID: fm.ID, File: d.file, Name: name, Description: description, Applies: applies, Rules: list(fm.Follows),
			Capabilities: []string{}, Meets: list(fm.Meets),
			Gaps: []string{}, Tradeoffs: []string{}, Decisions: []string{}, Evidence: evidence(), Body: d.body,
		})
	// docqet:implements capability:record-a-component
	case state.TypeComponent:
		st.Components = append(st.Components, state.Component{
			ID: fm.ID, File: d.file, Name: name, Description: description,
			Within: textPtr(fm.Within), Is: textPtr(fm.Is), Parts: []string{},
			Capabilities: list(fm.Serves), Rules: list(fm.Follows), Meets: list(fm.Meets),
			Gaps: []string{}, Tradeoffs: []string{}, Decisions: []string{}, Evidence: evidence(), Body: d.body,
		})
	// docqet:implements capability:record-an-archetype
	case state.TypeArchetype:
		st.Archetypes = append(st.Archetypes, state.Archetype{
			ID: fm.ID, File: d.file, Name: name, Description: description, Components: []string{}, Body: d.body,
		})
	// docqet:implements capability:record-a-gap
	case state.TypeGap:
		st.Gaps = append(st.Gaps, state.Gap{
			ID: fm.ID, File: d.file, Name: name, Description: description, Kind: fm.Kind, On: list(fm.On),
			Affects: list(fm.Affects), Impact: deref(fm.Impact), Likelihood: deref(fm.Likelihood), Reach: deref(fm.Reach),
			Places: []state.Place{}, Body: d.body,
		})
	// docqet:implements capability:record-a-tradeoff
	case state.TypeTradeoff:
		st.Tradeoffs = append(st.Tradeoffs, state.Tradeoff{
			ID: fm.ID, File: d.file, Name: name, Description: description, Kind: fm.Kind, On: list(fm.On),
			Affects: list(fm.Affects), Benefit: textPtr(fm.Benefit), Drawback: text(fm.Drawback),
			Places: []state.Place{}, Body: d.body,
		})
	// docqet:implements capability:record-a-decision
	case state.TypeDecision:
		st.Decisions = append(st.Decisions, state.Decision{
			ID: fm.ID, File: d.file, Name: name, Kind: fm.Kind, On: list(fm.On),
			Question: text(fm.Question), Affects: list(fm.Affects),
			Impact: fm.Impact, Likelihood: fm.Likelihood, Reach: fm.Reach, Body: d.body,
		})
	// docqet:implements capability:contribute-to-a-shared-doc
	case state.TypeContribution:
		st.Contributions = append(st.Contributions, state.Contribution{File: d.file, To: fm.To, Body: d.body})
	}
}

// addLegacy adds the gaps, tradeoffs and decisions a doc holds in the old
// embedded form, each as the doc it became: capability:x#key is gap:key, of
// the kind its doc's type is, on that doc. That keeps old commits readable
// when apply sends them. Each is a finding, saying to write it as a doc of
// its own.
// docqet:implements capability:write-docs
// docqet:tradeoff tradeoff:embedded-form-still-read
func addLegacy(st *state.State, d *doc) []state.Finding {
	fm := d.fm
	ref := state.DocRef(fm.Docqet, fm.ID)
	kind := state.KindProduct
	if fm.Docqet == state.TypeMechanism || fm.Docqet == state.TypeComponent {
		kind = state.KindTechnical
	}
	var findings []state.Finding
	moved := func(field, typ, key string) {
		findings = append(findings, fileFinding(state.InvalidFrontmatter, d.file, fm.entryLines[field+"#"+key],
			fmt.Sprintf("%s#%s is written in %s's %s: write it as a doc of its own, docqet: %s, with id: %s, kind: %s and on: [%s], and remove it here.",
				ref, key, ref, field, typ, key, kind, ref)))
	}
	for _, g := range fm.Gaps {
		moved("gaps", state.TypeGap, g.ID)
		st.Gaps = append(st.Gaps, state.Gap{
			ID: g.ID, File: d.file, Name: text(g.Name), Description: text(g.Description), Kind: kind, On: []string{ref},
			Affects: list(g.Affects), Impact: g.Impact, Likelihood: g.Likelihood, Reach: g.Reach, Places: []state.Place{},
		})
	}
	for _, t := range fm.Tradeoffs {
		moved("tradeoffs", state.TypeTradeoff, t.ID)
		st.Tradeoffs = append(st.Tradeoffs, state.Tradeoff{
			ID: t.ID, File: d.file, Name: text(t.Name), Description: text(t.Description), Kind: kind, On: []string{ref},
			Affects: list(t.Affects), Benefit: textPtr(t.Benefit), Drawback: text(t.Drawback), Places: []state.Place{},
		})
	}
	for _, dc := range fm.Decisions {
		moved("decisions", state.TypeDecision, dc.ID)
		st.Decisions = append(st.Decisions, state.Decision{
			ID: dc.ID, File: d.file, Name: text(deref(dc.Topic)), Kind: kind, On: []string{ref},
			Question: text(dc.Question), Affects: list(dc.Affects),
			Impact: dc.Impact, Likelihood: dc.Likelihood, Reach: dc.Reach,
		})
	}
	return findings
}

// legacyAffects rewrites what each decision affects that's written in the
// old form, <doc>#<key>, as what it became: tradeoff:<key> when there's such
// a tradeoff, and gap:<key> otherwise, so check reports one that's neither.
// It runs once every doc is in, since a decision can affect what a later
// file holds.
func legacyAffects(st *state.State) {
	tradeoffs := map[string]bool{}
	for _, t := range st.Tradeoffs {
		tradeoffs[t.ID] = true
	}
	for i := range st.Decisions {
		for j, raw := range st.Decisions[i].Affects {
			r, ok := state.ParseRef(raw)
			if !ok || r.Key == "" {
				continue
			}
			typ := state.TypeGap
			if tradeoffs[r.Key] {
				typ = state.TypeTradeoff
			}
			st.Decisions[i].Affects[j] = state.DocRef(typ, r.Key)
		}
	}
}

// attachAnnotations adds each annotation to what it names: evidence on a
// rule, capability, mechanism or component, or a place on a gap or tradeoff.
// It returns the findings with the annotations themselves.
// docqet:implements capability:point-code-at-docs
func attachAnnotations(st *state.State, annotations []annotation) []state.Finding {
	var findings []state.Finding
	for _, a := range annotations {
		bad := func(typ, msg string) {
			findings = append(findings, fileFinding(typ, a.file, a.line, msg))
		}
		evidence := a.verb == verbVerifies || a.verb == verbImplements
		namesRule := slices.ContainsFunc(a.refs, func(raw string) bool {
			ref, _ := state.ParseRef(raw)
			return ref.Type == state.TypeRule
		})
		if len(a.scopes) > 0 && (!evidence || !namesRule) {
			bad(state.InvalidAnnotation, fmt.Sprintf("docqet:%s has scope:%s with no rule beside it: a scope says what evidence for a rule is about.", a.verb, a.scopes[0]))
		}
		for _, raw := range a.refs {
			ref, _ := state.ParseRef(raw)
			switch a.verb {
			case verbVerifies, verbImplements:
				if ref.Domain != "" {
					bad(state.InvalidAnnotation, fmt.Sprintf("docqet:%s names %s: rules and concepts have no domain now: write %s.", a.verb, raw, state.DocRef(ref.Type, ref.ID)))
					continue
				}
				if ref.Key != "" || ref.Type == state.TypeGap || ref.Type == state.TypeTradeoff {
					bad(state.InvalidAnnotation, fmt.Sprintf("docqet:%s names %s, a gap or tradeoff: it names a rule, capability, mechanism or component. Mark where a gap or tradeoff shows with docqet:gap or docqet:tradeoff.", a.verb, raw))
					continue
				}
				// Only a rule's evidence has a scope: anything else is named
				// exactly already. check finds a scope that isn't one.
				// docqet:implements capability:point-code-at-docs
				place := a.place
				if ref.Type == state.TypeRule {
					place.Scope = a.scopes
				}
				found, err := addEvidence(st, ref, a.verb, place)
				switch {
				case err != nil:
					bad(state.InvalidAnnotation, fmt.Sprintf("docqet:%s names %s: %s", a.verb, raw, err))
				case !found && st.Product != nil && declaredAnywhere(ref.Type):
					// Another project of the product may declare it: the
					// evidence is kept for when the product is put together.
					addElsewhere(st, state.DocRef(ref.Type, ref.ID), a.verb, place)
				case !found:
					bad(state.UnknownID, fmt.Sprintf("docqet:%s names %s, which doesn't exist.", a.verb, raw))
				}
			// docqet:implements capability:mark-a-gap-in-code capability:mark-a-tradeoff-in-code
			case verbGap, verbTradeoff:
				id := ref.ID
				switch {
				case ref.Key != "":
					// The old form, <doc>#<key>, names what the key became, so old
					// commits keep their places.
					id = ref.Key
					bad(state.InvalidAnnotation, fmt.Sprintf("docqet:%s names %s, in the old form: write docqet:%s %s.", a.verb, raw, a.verb, state.DocRef(a.verb, id)))
				case ref.Type != a.verb:
					bad(state.InvalidAnnotation, fmt.Sprintf("docqet:%s names %s, which isn't a %s: it names %s:<id>.", a.verb, raw, a.verb, a.verb))
					continue
				}
				if !addPlace(st, a.verb, id, a.place) {
					bad(state.UnknownID, fmt.Sprintf("docqet:%s names %s, which doesn't exist.", a.verb, raw))
				}
			}
		}
	}
	return findings
}

// addEvidence adds place to the evidence of every entry ref names. found is
// false when nothing has that ID.
func addEvidence(st *state.State, ref state.Ref, verb string, place state.Place) (found bool, err error) {
	add := func(e *state.Evidence) {
		found = true
		if verb == verbVerifies {
			e.Verifies = append(e.Verifies, place)
		} else {
			e.Implements = append(e.Implements, place)
		}
	}
	switch ref.Type {
	case state.TypeRule:
		for i := range st.Rules {
			if st.Rules[i].ID == ref.ID {
				add(&st.Rules[i].Evidence)
			}
		}
	case state.TypeCapability:
		for i := range st.Capabilities {
			if st.Capabilities[i].ID == ref.ID {
				add(&st.Capabilities[i].Evidence)
			}
		}
	case state.TypeMechanism:
		for i := range st.Mechanisms {
			if st.Mechanisms[i].ID == ref.ID {
				add(&st.Mechanisms[i].Evidence)
			}
		}
	case state.TypeComponent:
		for i := range st.Components {
			if st.Components[i].ID == ref.ID {
				add(&st.Components[i].Evidence)
			}
		}
	default:
		return false, fmt.Errorf("it names a rule, capability, mechanism or component, not a %s", ref.Type)
	}
	return found, nil
}

// declaredAnywhere reports whether an annotation can name a doc of type typ
// that another project of the product declares: a capability or rule, whose
// IDs are one across the product. A component's or
// mechanism's is its own project's.
func declaredAnywhere(typ string) bool {
	return typ == state.TypeCapability || typ == state.TypeRule
}

// addElsewhere adds place to the evidence this project gives for ref, a doc
// it doesn't declare.
// docqet:implements capability:contribute-to-a-shared-doc
func addElsewhere(st *state.State, ref, verb string, place state.Place) {
	i := slices.IndexFunc(st.Elsewhere, func(e state.Elsewhere) bool { return e.Ref == ref })
	if i < 0 {
		st.Elsewhere = append(st.Elsewhere, state.Elsewhere{Ref: ref, Evidence: evidence()})
		i = len(st.Elsewhere) - 1
	}
	e := &st.Elsewhere[i].Evidence
	if verb == verbVerifies {
		e.Verifies = append(e.Verifies, place)
	} else {
		e.Implements = append(e.Implements, place)
	}
}

func addPlace(st *state.State, verb, id string, place state.Place) bool {
	found := false
	if verb == verbGap {
		for i := range st.Gaps {
			if st.Gaps[i].ID == id {
				st.Gaps[i].Places = append(st.Gaps[i].Places, place)
				found = true
			}
		}
		return found
	}
	for i := range st.Tradeoffs {
		if st.Tradeoffs[i].ID == id {
			st.Tradeoffs[i].Places = append(st.Tradeoffs[i].Places, place)
			found = true
		}
	}
	return found
}

// linkBack works out each link's other direction: which feature each
// capability is in, which capabilities follow each rule, which serve each
// persona, and the rest, and each mechanism's capabilities.
func linkBack(st *state.State) {
	// A feature's capabilities are those that name it, drafts among them, and
	// an area's features those that name it.
	for i := range st.Features {
		f := &st.Features[i]
		for _, c := range st.Capabilities {
			if c.Feature != nil && names([]string{*c.Feature}, state.TypeFeature, f.ID) {
				f.Capabilities = appendNew(f.Capabilities, state.DocRef(state.TypeCapability, c.ID))
			}
		}
	}
	for i := range st.Areas {
		a := &st.Areas[i]
		for _, f := range st.Features {
			if f.Area != nil && names([]string{*f.Area}, state.TypeArea, a.ID) {
				a.Features = appendNew(a.Features, state.DocRef(state.TypeFeature, f.ID))
			}
		}
	}

	// A draft claims nothing, so it's left out of what follows a rule or uses
	// a concept, though it still shows for its personas and initiatives.
	for _, c := range st.Capabilities {
		if c.Stability == "draft" {
			continue
		}
		capRef := state.DocRef(state.TypeCapability, c.ID)
		for i := range st.Rules {
			if names(c.Rules, state.TypeRule, st.Rules[i].ID) {
				st.Rules[i].Capabilities = appendNew(st.Rules[i].Capabilities, capRef)
			}
		}
		for i := range st.Concepts {
			if names(c.Concepts, state.TypeConcept, st.Concepts[i].ID) {
				st.Concepts[i].Capabilities = appendNew(st.Concepts[i].Capabilities, capRef)
			}
		}
	}
	for _, r := range st.Rules {
		for i := range st.Concepts {
			if names(r.Concepts, state.TypeConcept, st.Concepts[i].ID) {
				st.Concepts[i].Rules = appendNew(st.Concepts[i].Rules, state.DocRef(state.TypeRule, r.ID))
			}
		}
	}

	// A capability solves the problems of the claims that rely on it.
	solvedThrough(st)

	// A problem's capabilities are those that solve it, drafts among them
	// when a claim waits on one. A capability's personas are its problems'.
	for i := range st.Capabilities {
		c := &st.Capabilities[i]
		capRef := state.DocRef(state.TypeCapability, c.ID)
		var personas []string
		for j := range st.Problems {
			pr := &st.Problems[j]
			if !names(c.Solves, state.TypeProblem, pr.ID) {
				continue
			}
			pr.Capabilities = appendNew(pr.Capabilities, capRef)
			for _, p := range pr.Personas {
				personas = appendNew(personas, p)
			}
		}
		c.Personas = list(personas)
	}
	for i := range st.Personas {
		p := &st.Personas[i]
		for _, pr := range st.Problems {
			if names(pr.Personas, state.TypePersona, p.ID) {
				p.Problems = appendNew(p.Problems, state.DocRef(state.TypeProblem, pr.ID))
			}
		}
	}

	// A technical rule's mechanisms and components are those that follow it, as
	// a product rule's capabilities are.
	for i := range st.Rules {
		r := &st.Rules[i]
		for _, m := range st.Mechanisms {
			if names(m.Rules, state.TypeRule, r.ID) {
				r.Mechanisms = appendNew(r.Mechanisms, state.DocRef(state.TypeMechanism, m.ID))
			}
		}
		for _, c := range st.Components {
			if names(c.Rules, state.TypeRule, r.ID) {
				r.Components = appendNew(r.Components, state.DocRef(state.TypeComponent, c.ID))
			}
		}
	}

	featureOf := func(c state.Capability) string {
		if c.Feature == nil {
			return ""
		}
		return *c.Feature
	}
	for i := range st.Personas {
		p := &st.Personas[i]
		for _, c := range st.Capabilities {
			if names(c.UsedBy, state.TypePersona, p.ID) {
				p.Capabilities = appendNew(p.Capabilities, state.DocRef(state.TypeCapability, c.ID))
				if f := featureOf(c); f != "" {
					p.Features = appendNew(p.Features, f)
				}
			}
		}
	}
	for i := range st.Initiatives {
		in := &st.Initiatives[i]
		for _, c := range st.Capabilities {
			if names(c.Initiatives, state.TypeInitiative, in.ID) {
				in.Capabilities = appendNew(in.Capabilities, state.DocRef(state.TypeCapability, c.ID))
				if f := featureOf(c); f != "" {
					in.Features = appendNew(in.Features, f)
				}
			}
		}
		for i := range st.Personas {
			if names(in.Personas, state.TypePersona, st.Personas[i].ID) {
				st.Personas[i].Initiatives = appendNew(st.Personas[i].Initiatives, state.DocRef(state.TypeInitiative, in.ID))
			}
		}
	}

	// A mechanism applies to every capability the project serves: each it
	// declares, but for drafts, then each its components list.
	var served []string
	for _, c := range st.Capabilities {
		if c.Stability != "draft" {
			served = appendNew(served, state.DocRef(state.TypeCapability, c.ID))
		}
	}
	for _, comp := range st.Components {
		for _, raw := range comp.Capabilities {
			if ref, ok := state.ParseRef(raw); ok && ref.Type == state.TypeCapability {
				served = appendNew(served, state.DocRef(state.TypeCapability, ref.ID))
			}
		}
	}
	for i := range st.Mechanisms {
		st.Mechanisms[i].Capabilities = append([]string{}, served...)
	}

	entryStructure(st)
	componentStructure(st)
	openOn(st)
}

// used splits what a capability uses into its entries and everything else, so
// check reports a link that's neither a concept nor an entry.
func used(refs []string) (concepts, entries []string) {
	concepts, entries = []string{}, []string{}
	for _, ref := range refs {
		if strings.HasPrefix(ref, state.TypeEntry+":") {
			entries = append(entries, ref)
		} else {
			concepts = append(concepts, ref)
		}
	}
	return concepts, entries
}

// entryStructure works out each entry's parts, those within it, the
// capabilities that use it, and each concept's entries, those that say they
// are one.
// docqet:implements capability:record-an-entry
func entryStructure(st *state.State) {
	for _, e := range st.Entries {
		ref := state.DocRef(state.TypeEntry, e.ID)
		for i := range st.Entries {
			to := &st.Entries[i]
			if e.Within != nil && to.ID != e.ID && names([]string{*e.Within}, state.TypeEntry, to.ID) {
				to.Parts = appendNew(to.Parts, ref)
			}
		}
		for i := range st.Concepts {
			if e.Is != nil && names([]string{*e.Is}, state.TypeConcept, st.Concepts[i].ID) {
				st.Concepts[i].Entries = appendNew(st.Concepts[i].Entries, ref)
			}
		}
	}
	for _, c := range st.Capabilities {
		for i := range st.Entries {
			if names(c.Entries, state.TypeEntry, st.Entries[i].ID) {
				st.Entries[i].Capabilities = appendNew(st.Entries[i].Capabilities, state.DocRef(state.TypeCapability, c.ID))
			}
		}
	}
}

// openOn works out each doc's gaps, tradeoffs and decisions: those that name
// it in on. A doc of a type one can't be on gets nothing, and check reports
// the link.
func openOn(st *state.State) {
	type lists struct{ gaps, tradeoffs, decisions *[]string }
	docs := map[string]lists{}
	for i := range st.Areas {
		a := &st.Areas[i]
		docs[state.DocRef(state.TypeArea, a.ID)] = lists{tradeoffs: &a.Tradeoffs, decisions: &a.Decisions}
	}
	for i := range st.Features {
		f := &st.Features[i]
		docs[state.DocRef(state.TypeFeature, f.ID)] = lists{tradeoffs: &f.Tradeoffs, decisions: &f.Decisions}
	}
	for i := range st.Capabilities {
		c := &st.Capabilities[i]
		docs[state.DocRef(state.TypeCapability, c.ID)] = lists{gaps: &c.Gaps, tradeoffs: &c.Tradeoffs, decisions: &c.Decisions}
	}
	for i := range st.Mechanisms {
		m := &st.Mechanisms[i]
		docs[state.DocRef(state.TypeMechanism, m.ID)] = lists{gaps: &m.Gaps, tradeoffs: &m.Tradeoffs, decisions: &m.Decisions}
	}
	for i := range st.Components {
		c := &st.Components[i]
		docs[state.DocRef(state.TypeComponent, c.ID)] = lists{gaps: &c.Gaps, tradeoffs: &c.Tradeoffs, decisions: &c.Decisions}
	}
	for i := range st.Personas {
		p := &st.Personas[i]
		docs[state.DocRef(state.TypePersona, p.ID)] = lists{decisions: &p.Decisions}
	}
	for i := range st.Problems {
		p := &st.Problems[i]
		docs[state.DocRef(state.TypeProblem, p.ID)] = lists{decisions: &p.Decisions}
	}
	add := func(refs []string, id string, field func(lists) *[]string) {
		for _, raw := range refs {
			ref, ok := state.ParseRef(raw)
			if !ok {
				continue
			}
			if l := field(docs[state.DocRef(ref.Type, ref.ID)]); l != nil {
				*l = appendNew(*l, id)
			}
		}
	}
	for _, g := range st.Gaps {
		add(g.On, g.ID, func(l lists) *[]string { return l.gaps })
	}
	for _, t := range st.Tradeoffs {
		add(t.On, t.ID, func(l lists) *[]string { return l.tradeoffs })
	}
	for _, d := range st.Decisions {
		add(d.On, d.ID, func(l lists) *[]string { return l.decisions })
	}
}

// componentStructure works out each component's parts, those within it, and
// its archetype: its own, or else the nearest bigger component's. It's
// worked out for each archetype too, as the components that are it. A loop
// of components within each other ends where it comes back round, and check
// reports it.
// docqet:implements capability:index-a-project
func componentStructure(st *state.State) {
	byID := map[string]*state.Component{}
	for i := range st.Components {
		byID[st.Components[i].ID] = &st.Components[i]
	}
	parent := func(c *state.Component) *state.Component {
		if c.Within == nil {
			return nil
		}
		if ref, ok := state.ParseRef(*c.Within); ok && ref.Type == state.TypeComponent {
			return byID[ref.ID]
		}
		return nil
	}
	for i := range st.Components {
		c := &st.Components[i]
		if p := parent(c); p != nil && p != c {
			p.Parts = appendNew(p.Parts, state.DocRef(state.TypeComponent, c.ID))
		}
		seen := map[*state.Component]bool{}
		for at := c; at != nil && !seen[at]; at = parent(at) {
			seen[at] = true
			if at.Is != nil {
				if ref, ok := state.ParseRef(*at.Is); ok && ref.Type == state.TypeArchetype {
					archetype := state.DocRef(state.TypeArchetype, ref.ID)
					c.Archetype = &archetype
				}
				break
			}
		}
	}
	for i := range st.Archetypes {
		a := &st.Archetypes[i]
		for _, c := range st.Components {
			if c.Archetype != nil && *c.Archetype == state.DocRef(state.TypeArchetype, a.ID) {
				a.Components = appendNew(a.Components, state.DocRef(state.TypeComponent, c.ID))
			}
		}
	}
}

// solvedThrough works out the problems each capability solves, from its
// feature's claims, as the feature concept's What it solves section says. A
// claim relies on the capabilities in the feature it names in through, or
// on all of them. One that names a draft in through waits on its drafts, and
// only they solve its problem until they start. Drafts are left out of
// readiness, so the others don't count toward it.
// docqet:implements capability:record-a-feature
func solvedThrough(st *state.State) {
	for _, f := range st.Features {
		var in []int // the feature's capabilities, by index
		for i, c := range st.Capabilities {
			if c.Feature != nil && names([]string{*c.Feature}, state.TypeFeature, f.ID) {
				in = append(in, i)
			}
		}
		for _, cl := range f.Solves {
			relied := in
			if len(cl.Through) > 0 {
				relied = slices.DeleteFunc(slices.Clone(in), func(i int) bool {
					return !names(cl.Through, state.TypeCapability, st.Capabilities[i].ID)
				})
			}
			if len(cl.Through) > 0 {
				drafts := slices.DeleteFunc(slices.Clone(relied), func(i int) bool { return st.Capabilities[i].Stability != "draft" })
				if len(drafts) > 0 {
					relied = drafts
				}
			}
			for _, i := range relied {
				st.Capabilities[i].Solves = appendNew(st.Capabilities[i].Solves, cl.Problem)
			}
		}
	}
}

// claims is the problems a feature solves, as state holds them.
func claims(written []claim) []state.Claim {
	out := make([]state.Claim, 0, len(written))
	for _, c := range written {
		out = append(out, state.Claim{Problem: text(c.Problem), How: textPtr(c.How), Through: list(c.Through)})
	}
	return out
}

// names reports whether refs links the doc of type typ with id.
func names(refs []string, typ, id string) bool {
	return slices.ContainsFunc(refs, func(raw string) bool {
		ref, ok := state.ParseRef(raw)
		return ok && ref.Type == typ && ref.ID == id
	})
}

func appendNew(l []string, s string) []string {
	if slices.Contains(l, s) {
		return l
	}
	return append(l, s)
}

var markdownLink = regexp.MustCompile(`\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)`)

// codeSpan is inline code, whose links are examples.
var codeSpan = regexp.MustCompile("`[^`]*`")

// brokenLinks finds the relative links in a doc, in its frontmatter's text
// values and its body, that don't resolve from its file. A link out of the
// project's folder can't be checked, so it's left alone.
func brokenLinks(fsys fs.FS, file string, data []byte) []state.Finding {
	var findings []state.Finding
	inFence := false
	for i, line := range strings.Split(string(data), "\n") {
		// A link in a code block or a code span is an example, not a link.
		if trimmed := strings.TrimSpace(line); strings.HasPrefix(trimmed, "```") || strings.HasPrefix(trimmed, "~~~") {
			inFence = !inFence
			continue
		}
		if inFence {
			continue
		}
		line = codeSpan.ReplaceAllString(line, "")
		for _, m := range markdownLink.FindAllStringSubmatch(line, -1) {
			target := m[1]
			if strings.Contains(target, "://") || strings.HasPrefix(target, "mailto:") || strings.HasPrefix(target, "#") {
				continue
			}
			target, _, _ = strings.Cut(target, "#")
			target, _, _ = strings.Cut(target, "?")
			if unescaped, err := url.PathUnescape(target); err == nil {
				target = unescaped
			}
			resolved := path.Clean(path.Join(path.Dir(file), target))
			if target == "" || resolved == ".." || strings.HasPrefix(resolved, "../") || path.IsAbs(target) {
				continue
			}
			if _, err := fs.Stat(fsys, resolved); err != nil {
				findings = append(findings, fileFinding(state.BrokenLink, file, i+1, fmt.Sprintf("The link to %s doesn't resolve.", m[1])))
			}
		}
	}
	return findings
}

// summarize counts the state at a glance.
func summarize(st *state.State) state.Summary {
	s := state.Summary{
		Areas:       len(st.Areas),
		Features:    distinct(len(st.Features), func(i int) string { return st.Features[i].ID }),
		Personas:    len(st.Personas),
		Problems:    len(st.Problems),
		Initiatives: len(st.Initiatives),
		Rules:       len(st.Rules),
		Entries:     len(st.Entries),
		Gaps:        len(st.Gaps),
		Findings:    len(st.Findings),
		Tradeoffs:   len(st.Tradeoffs),
		Decisions:   len(st.Decisions),
		Mechanisms:  len(st.Mechanisms),
		Components:  len(st.Components),
		Archetypes:  len(st.Archetypes),
	}
	for _, c := range st.Capabilities {
		switch c.Stability {
		case "draft":
			s.Capabilities.Draft++
		case "prototype":
			s.Capabilities.Prototype++
		case "alpha":
			s.Capabilities.Alpha++
		case "beta":
			s.Capabilities.Beta++
		case "ga":
			s.Capabilities.GA++
		}
	}
	return s
}

// distinct is how many different IDs n entries have: a feature declared
// twice, a duplicate-id finding, is still one feature.
func distinct(n int, id func(int) string) int {
	seen := map[string]bool{}
	for i := range n {
		seen[id(i)] = true
	}
	return len(seen)
}

// text is a text value as state holds it, without the line break YAML's |
// leaves at its end.
func text(s string) string {
	return strings.TrimSpace(s)
}

// orOldWhy is a rule's description, or, on an old commit
// that has none, the why it had instead, so its doc still says something
// under its name beside the finding about why.
func orOldWhy(description string, why *string) string {
	if description == "" && why != nil {
		return text(*why)
	}
	return description
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func textPtr(s *string) *string {
	if s == nil {
		return nil
	}
	t := text(*s)
	return &t
}
