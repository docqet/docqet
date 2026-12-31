// Package combine puts the states of a product's projects together as one
// picture, as the product concept's Combining section describes: each doc
// once, as its declaration says, with every other project's contribution to
// it, links resolved across projects, and reverse links worked out again.
// Settle settles each project's findings across the product. It's pure: what it returns depends only on the states it's
// given. What's derived from the result, such as maturity and risk, is
// derive's.
package combine

import (
	"slices"

	"github.com/docqet/docqet/api/internal/state"
)

// Draft is the level a draft capability has: declared, not started. It ranks
// below every stability level.
const Draft = "draft"

// Product is the states of the projects being shown, put together. A product
// doc keeps its own ID, one across the product. A component, mechanism, gap or
// tradeoff is its project's: in a product its ID is a key, <project>/<id>,
// and every reference to it uses the key.
type Product struct {
	ID       string
	Name     string
	Projects []Project

	Areas        []*Area
	Features     []*Feature
	Capabilities []*Capability
	Rules        []*Rule
	Concepts     []*Concept
	Entries      []*Entry
	Personas     []*Persona
	Problems     []*Problem
	Initiatives  []*Initiative
	Mechanisms   []*Technical
	Components   []*Technical
	Archetypes   []*Archetype
	Gaps         []*Gap
	Tradeoffs    []*Tradeoff
	Decisions    []*Decision
	Findings     []state.Finding

	// Rubric is the one built into docqet, the same for every product.
	Rubric *state.Rubric
}

// Project is a project being shown, from its state's header.
type Project struct {
	ID          string
	Name        string
	Product     state.Ident // the product it declares, or else one of its own, named for it
	Commit      string
	Branch      string
	Source      *state.Source // where its files can be read at Commit, if it says
	IndexedAt   string
	CommittedAt string // when Commit was made, if the state was applied
}

// Written is what one project writes about a doc: its declaration, or
// another project's contribution to a capability, which has only a body.
type Written struct {
	Project     string
	File        string
	Name        string
	Description string
	Body        string

	Role  *string // a persona's
	Title *string // a persona's

	ConfusedWith []state.Confusion // a concept's, with each concept link as an ID
}

// Doc is what every combined doc has: its ID, what its declaration says, and
// what's written about it, the declaration first, then each contribution in
// the order of the projects' IDs.
type Doc struct {
	ID          string
	Project     string // the declaring project
	File        string
	Name        string
	Description string
	Body        string
	From        []Written
}

// Place is where an annotation is, in which project's files.
type Place struct {
	Project string
	state.Place
}

// Evidence is the places that implement or verify a doc, across projects.
type Evidence struct {
	Implements []Place
	Verifies   []Place
}

// Area is a grouping of features. Its features are those that name it, by
// name, and its rules the product rules every one of them keeps to.
type Area struct {
	Doc
	Rules     []string
	Features  []string
	Tradeoffs []string
	Decisions []string
}

// Feature is a part of what the product offers. Area is the area it names,
// and Solves the problems it solves. Its capabilities are those that name it,
// in any project, by name.
type Feature struct {
	Doc
	Area         *string
	Solves       []Claim
	Capabilities []string
	Tradeoffs    []string
	Decisions    []string
}

// Claim is a problem a feature solves, by ID: how, and the capabilities it's
// through, by ID, none when it's all of them.
type Claim struct {
	Problem string
	How     *string
	Through []string
}

// Solution is a feature solving a problem, by ID, and how it says it does.
type Solution struct {
	Feature string
	How     *string
}

// Capability is something the product can do, declared in one project, with
// the parts other projects contribute. Its personas, whom it serves, are
// those of the problems it solves, and UsedBy those who use it, as declared.
type Capability struct {
	Doc
	Solves      []string
	Personas    []string
	UsedBy      []string
	Initiatives []string
	// Stability is its level, as declared, or Draft.
	Stability string
	Feature   *string  // the feature it names, or nil
	Rules     []string // the product rules it follows
	Concepts  []string
	Entries   []string
	Gaps      []string
	Tradeoffs []string
	Decisions []string
	// BuiltBy is the mechanisms that apply to it and the components that list
	// it, as mechanism:<id> or component:<id>.
	BuiltBy []string
	// Archetypes is the archetypes of the components that list it: what
	// kinds of thing build it, such as a CLI and a service.
	Archetypes []string
	Evidence   Evidence
}

// Rule is something the software promises always or never holds.
type Rule struct {
	Doc
	Kind       string // state.KindProduct or state.KindTechnical, as written
	Source     *string
	References []state.Reference
	// What follows it: capabilities, and areas for every feature in them, for
	// a product rule, or mechanisms and components, for a technical one.
	Capabilities []string
	Areas        []string
	Mechanisms   []string
	Components   []string
	Concepts     []string
	Gaps         []string // the gaps that affect it
	Evidence     Evidence
}

// Concept is what a word means. Entries is those that say they are one.
type Concept struct {
	Doc
	Entries      []string
	Capabilities []string
	Rules        []string
}

// Entry is one of the known things a concept names. Is is the concept that
// says what kind of thing it is, and Within the bigger entry it's part of,
// each an ID, or "". Parts is the entries directly within it, and
// Capabilities those that use it itself.
type Entry struct {
	Doc
	Is           string
	Within       string
	Parts        []string
	Capabilities []string
}

// Persona is a type of person the product serves.
type Persona struct {
	Doc
	Role         *string
	Title        *string
	Image        *string
	Problems     []string // every problem that names it
	Capabilities []string // every capability they use
	Features     []string // the features those are in
	Initiatives  []string // every initiative that names them
	Decisions    []string
}

// Problem is a pain point the personas it names share.
type Problem struct {
	Doc
	Personas     []string
	Features     []Solution // every feature that solves it
	Capabilities []string   // every capability that solves it
	Decisions    []string
}

// IsTechnical reports whether a rule is on how the software is built. Any
// other is a product rule, one whose kind isn't valid among them, so it's
// still shown somewhere beside its finding.
func (r *Rule) IsTechnical() bool {
	return r.Kind == state.KindTechnical
}

// Initiative is a body of work.
type Initiative struct {
	Doc
	Capabilities []string // every capability that lists it
	Features     []string // the features those are in
	Personas     []string // the personas it names
}

// The kinds of technical doc.
const (
	KindMechanism = "mechanism"
	KindComponent = "component"
)

// Technical is a mechanism or a component.
type Technical struct {
	Doc
	Kind string
	// Applies is "project" or "product": what a mechanism applies to. A
	// component's is always "project".
	Applies string
	Rules   []string // the technical rules it follows
	// Within, Is and Archetype are a component's: the bigger component it's
	// within, the archetype it says it is, and the archetype it is, its own
	// or else the nearest bigger component's. Each is an ID, or "". Parts is
	// the components within it.
	Within       string
	Is           string
	Archetype    string
	Parts        []string
	Capabilities []string
	Meets        []string
	Gaps         []string
	Tradeoffs    []string
	Decisions    []string
	Evidence     Evidence
}

// Archetype is a kind of thing components are, as the product defines it.
type Archetype struct {
	Doc
	Components   []string // every component that is it, through a bigger one too
	Capabilities []string // every capability those components serve
}

// Gap is a known gap, written in one or more projects. Kind is product or
// technical, and On the docs it's on, by reference. A rule it affects that
// isn't there is left out.
type Gap struct {
	Doc
	Kind       string
	On         []string
	Affects    []string
	Impact     string
	Likelihood string
	Reach      string
	Places     []Place
}

// Tradeoff is a tradeoff, on docs as a gap is.
type Tradeoff struct {
	Doc
	Kind     string
	On       []string
	Affects  []string
	Benefit  *string
	Drawback string
	Places   []Place
}

// Decision is an open decision, on docs as a gap is. Its ratings are all
// three, or all nil when it isn't rated.
type Decision struct {
	Doc
	Kind       string
	On         []string
	Question   string
	Affects    []string
	Impact     *string
	Likelihood *string
	Reach      *string
}

// Rated reports whether a decision has all three ratings, and so a risk.
func (d *Decision) Rated() bool {
	return d.Impact != nil && d.Likelihood != nil && d.Reach != nil
}

func find[T any](list []*T, id string, idOf func(*T) string) *T {
	for _, x := range list {
		if idOf(x) == id {
			return x
		}
	}
	return nil
}

// Area returns the area with id, or nil.
func (p *Product) Area(id string) *Area {
	return find(p.Areas, id, func(a *Area) string { return a.ID })
}

// Feature returns the feature with id, or nil.
func (p *Product) Feature(id string) *Feature {
	return find(p.Features, id, func(f *Feature) string { return f.ID })
}

// Capability returns the capability with id, or nil.
func (p *Product) Capability(id string) *Capability {
	return find(p.Capabilities, id, func(c *Capability) string { return c.ID })
}

// ForNoProblem reports whether c solves no problem: it's in no feature, or
// every problem its feature solves leaves it out. One a problem names beside
// a draft, which will solve it instead, is still for that problem.
// docqet:implements capability:see-what-is-for-no-problem
func (p *Product) ForNoProblem(c *Capability) bool {
	if len(c.Solves) > 0 {
		return false
	}
	if c.Feature == nil {
		return true
	}
	f := p.Feature(*c.Feature)
	return f == nil || !slices.ContainsFunc(f.Solves, func(cl Claim) bool { return slices.Contains(cl.Through, c.ID) })
}

// Problem returns the problem with id, or nil.
func (p *Product) Problem(id string) *Problem {
	return find(p.Problems, id, func(pr *Problem) string { return pr.ID })
}

// Rule returns the rule with id, or nil.
func (p *Product) Rule(key string) *Rule {
	return find(p.Rules, key, func(r *Rule) string { return r.ID })
}

// Concept returns the concept with id, or nil.
func (p *Product) Concept(key string) *Concept {
	return find(p.Concepts, key, func(c *Concept) string { return c.ID })
}

// Entry returns the entry with id, or nil.
func (p *Product) Entry(id string) *Entry {
	return find(p.Entries, id, func(e *Entry) string { return e.ID })
}

// Persona returns the persona with id, or nil.
func (p *Product) Persona(id string) *Persona {
	return find(p.Personas, id, func(x *Persona) string { return x.ID })
}

// Initiative returns the initiative with id, or nil.
func (p *Product) Initiative(id string) *Initiative {
	return find(p.Initiatives, id, func(i *Initiative) string { return i.ID })
}

// Technical returns the mechanism or component a reference names, such as
// mechanism:deployment, or nil.
func (p *Product) Technical(ref string) *Technical {
	for _, t := range append(append([]*Technical{}, p.Mechanisms...), p.Components...) {
		if t.Kind+":"+t.ID == ref {
			return t
		}
	}
	return nil
}

// Archetype returns the archetype with id, or nil.
func (p *Product) Archetype(id string) *Archetype {
	return find(p.Archetypes, id, func(a *Archetype) string { return a.ID })
}

// Gap returns the gap with id, or nil.
func (p *Product) Gap(id string) *Gap {
	return find(p.Gaps, id, func(g *Gap) string { return g.ID })
}

// Tradeoff returns the tradeoff with id, or nil.
func (p *Product) Tradeoff(id string) *Tradeoff {
	return find(p.Tradeoffs, id, func(t *Tradeoff) string { return t.ID })
}

// Decision returns the open decision with id, or nil.
func (p *Product) Decision(id string) *Decision {
	return find(p.Decisions, id, func(d *Decision) string { return d.ID })
}

// Rank is a level's place in order: Draft is 0, Prototype 1, up to GA 4. An
// unknown level is -1.
func Rank(level string) int {
	if level == Draft {
		return 0
	}
	for i, l := range state.Levels {
		if l == level {
			return i + 1
		}
	}
	return -1
}
