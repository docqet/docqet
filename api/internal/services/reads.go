package services

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/state"
)

var (
	// ErrProductNotFound is returned for a product no project is part of.
	ErrProductNotFound = errors.New("services: product not found")
	// ErrInvalidScope is returned for a scope that names a project that isn't
	// the product's, or a for that names nothing showing.
	ErrInvalidScope = errors.New("services: invalid scope")
	// ErrNotFound is returned for a doc, gap or tradeoff that isn't showing.
	ErrNotFound = errors.New("services: not found")
)

// StateSource is where reads take their states from: the latest state of
// every project, in the same order on every call. For the server,
// it's each project's latest applied state.
type StateSource func(ctx context.Context) ([]*state.State, error)

// ReadService answers every read the same way, whoever asks: it takes a
// product's states from its source, narrows them to a scope, and puts them
// together, so the figures derive works out from them are the same
// everywhere.
type ReadService struct {
	source StateSource
}

// NewReadService returns a ReadService over source.
func NewReadService(source StateSource) *ReadService {
	return &ReadService{source: source}
}

// ProductSummary is a product and the latest states of its projects.
type ProductSummary struct {
	ID     string
	Name   string
	States []*state.State
}

// Products returns every product, in the order their first projects come,
// each named by its first project's state.
func (s *ReadService) Products(ctx context.Context) ([]ProductSummary, error) {
	states, err := s.source(ctx)
	if err != nil {
		return nil, err
	}
	var products []ProductSummary
	for _, st := range states {
		p := st.InProduct()
		i := slices.IndexFunc(products, func(x ProductSummary) bool { return x.ID == p.ID })
		if i < 0 {
			products = append(products, ProductSummary{ID: p.ID, Name: p.Name})
			i = len(products) - 1
		}
		products[i].States = append(products[i].States, st)
	}
	return products, nil
}

// Scope narrows what a read shows. Projects, when set, shows only those of
// the product's projects. Initiative, when set, shows only what's part of
// it, as the initiative concept says, or, as combine.AnyInitiative or
// combine.NoInitiative, only what's part of any initiative, or of none. Areas, when set, shows only what's in
// those areas, Features only what's in those features, and Personas only
// what those personas use. Set together, it shows what's in all of them.
type Scope struct {
	Projects   []string
	Initiative string
	Areas      []string
	Features   []string
	Personas   []string
}

// View is a product as one read shows it: its projects' states, narrowed to
// the scope and put together.
type View struct {
	*combine.Product
	// States are the states it was put together from, after the scope.
	States []*state.State
	// all is every project's state, settled across the product, before the
	// scope, which is what narrows them.
	all   []*state.State
	scope combine.Scope
}

// View returns a product put together within scope, or ErrProductNotFound,
// or ErrInvalidScope for a project that isn't the product's, or an
// initiative, area, feature or persona that isn't showing.
//
// It never changes a state its source gave, which other reads may share.
func (s *ReadService) View(ctx context.Context, product string, scope Scope) (*View, error) {
	products, err := s.Products(ctx)
	if err != nil {
		return nil, err
	}
	i := slices.IndexFunc(products, func(x ProductSummary) bool { return x.ID == product })
	if i < 0 {
		return nil, ErrProductNotFound
	}
	return products[i].view(scope)
}

// Views returns every product, whole, in the order Products has them, reading
// their states once.
func (s *ReadService) Views(ctx context.Context) ([]*View, error) {
	products, err := s.Products(ctx)
	if err != nil {
		return nil, err
	}
	views := make([]*View, len(products))
	for i, p := range products {
		if views[i], err = p.view(Scope{}); err != nil {
			return nil, err
		}
	}
	return views, nil
}

// view puts p together within scope, as View does.
func (p ProductSummary) view(scope Scope) (*View, error) {
	// Findings are settled across the whole product first, so one a project
	// left to another stays settled when only some projects show.
	all := combine.Settle(p.States)
	states := all
	if len(scope.Projects) > 0 {
		for _, id := range scope.Projects {
			if !slices.ContainsFunc(all, func(st *state.State) bool { return st.Project.ID == id }) {
				return nil, fmt.Errorf("%w: %s isn't one of %s's projects", ErrInvalidScope, id, p.ID)
			}
		}
		states = forProjects(all, scope.Projects)
	}
	for _, a := range scope.Areas {
		if !slices.ContainsFunc(states, func(st *state.State) bool {
			return slices.ContainsFunc(st.Areas, func(x state.Area) bool { return x.ID == a })
		}) {
			return nil, fmt.Errorf("%w: %s isn't showing", ErrInvalidScope, state.DocRef(state.TypeArea, a))
		}
	}
	for _, f := range scope.Features {
		if !slices.ContainsFunc(states, func(st *state.State) bool {
			return slices.ContainsFunc(st.Features, func(x state.Feature) bool { return x.ID == f })
		}) {
			return nil, fmt.Errorf("%w: %s isn't showing", ErrInvalidScope, state.DocRef(state.TypeFeature, f))
		}
	}
	for _, id := range scope.Personas {
		if !slices.ContainsFunc(states, func(st *state.State) bool {
			return slices.ContainsFunc(st.Personas, func(x state.Persona) bool { return x.ID == id })
		}) {
			return nil, fmt.Errorf("%w: %s isn't showing", ErrInvalidScope, state.DocRef(state.TypePersona, id))
		}
	}
	narrowed := combine.Scope{Initiative: scope.Initiative, Areas: scope.Areas, Features: scope.Features, Personas: scope.Personas}
	states = combine.Narrow(states, narrowed)
	v := &View{Product: combine.Combine(states), States: states, all: all, scope: narrowed}
	switch scope.Initiative {
	case "", combine.AnyInitiative, combine.NoInitiative:
	default:
		if v.Initiative(scope.Initiative) == nil {
			return nil, fmt.Errorf("%w: %s isn't showing", ErrInvalidScope, state.DocRef(state.TypeInitiative, scope.Initiative))
		}
	}
	return v, nil
}

// ProjectMaturity returns one project's maturity, as if it were shown on its
// own: a plain average over the capabilities it declares and those it
// contributes to, each once, counting only those in the scope.
func (v *View) ProjectMaturity(project string) *derive.Maturity {
	if len(v.States) == 1 && v.States[0].Project.ID == project {
		return derive.ProductMaturity(v.Product)
	}
	if !slices.ContainsFunc(v.all, func(st *state.State) bool { return st.Project.ID == project }) {
		return nil
	}
	return derive.ProductMaturity(combine.Combine(combine.Narrow(forProjects(v.all, []string{project}), v.scope)))
}

// forProjects is the states of the chosen projects, and what the others lend
// them, so a project shown alone shows all of what it says:
//
//   - The capabilities the chosen ones contribute to or annotate, with the
//     features and areas they're in, at their levels. What the other project's
//     code does for them stays out.
//   - The areas its features are in that follow rules for every feature.
//   - The rules anything showing follows, those areas among them, wherever
//     they're declared. A rule stands as it does in the whole product, so it
//     comes with every project's evidence for it, and the gaps that say a
//     capability showing doesn't hold it yet.
//
// docqet:implements capability:see-each-projects-part
func forProjects(all []*state.State, chosen []string) []*state.State {
	parts := map[string]bool{}    // capabilities the chosen projects take part in, by ID
	showing := map[string]bool{}  // every capability showing, by reference
	own := map[string]bool{}      // rules the chosen projects declare, by reference
	followed := map[string]bool{} // rules anything showing follows, by reference
	follow := func(rules []string) {
		for _, r := range rules {
			followed[r] = true
		}
	}
	// The area each feature is in, and the areas showing, by reference.
	areaOf, areas := map[string]string{}, map[string]bool{}
	for _, st := range all {
		for _, f := range st.Features {
			if f.Area != nil {
				areaOf[state.DocRef(state.TypeFeature, f.ID)] = *f.Area
			}
		}
	}
	var out, others []*state.State
	for _, st := range all {
		if !slices.Contains(chosen, st.Project.ID) {
			others = append(others, st)
			continue
		}
		out = append(out, st)
		for _, ct := range st.Contributions {
			if r, ok := state.ParseRef(ct.To); ok {
				parts[r.ID] = true
			}
		}
		for _, e := range st.Elsewhere {
			if r, ok := state.ParseRef(e.Ref); ok && r.Type == state.TypeCapability {
				parts[r.ID] = true
			}
		}
		for _, c := range st.Capabilities {
			showing[state.DocRef(state.TypeCapability, c.ID)] = true
			follow(c.Rules)
		}
		for _, m := range st.Mechanisms {
			follow(m.Rules)
		}
		for _, c := range st.Components {
			follow(c.Rules)
		}
		for _, r := range st.Rules {
			own[state.DocRef(state.TypeRule, r.ID)] = true
		}
		for _, f := range st.Features {
			areas[areaOf[state.DocRef(state.TypeFeature, f.ID)]] = true
		}
		for _, a := range st.Areas {
			areas[state.DocRef(state.TypeArea, a.ID)] = true
		}
	}
	for _, st := range others {
		for _, c := range st.Capabilities {
			if parts[c.ID] {
				showing[state.DocRef(state.TypeCapability, c.ID)] = true
				follow(c.Rules)
				if c.Feature != nil {
					areas[areaOf[*c.Feature]] = true
				}
			}
		}
	}
	for _, st := range all {
		for _, a := range st.Areas {
			if areas[state.DocRef(state.TypeArea, a.ID)] {
				follow(a.Rules)
			}
		}
	}
	for _, st := range others {
		lent := state.State{Docqet: st.Docqet, Project: st.Project, Product: st.Product, Commit: st.Commit, Branch: st.Branch, Source: st.Source, IndexedAt: st.IndexedAt, CommittedAt: st.CommittedAt}
		lendCapabilities(&lent, st, parts)
		for _, a := range st.Areas {
			there := slices.ContainsFunc(lent.Areas, func(x state.Area) bool { return x.ID == a.ID })
			if len(a.Rules) > 0 && areas[state.DocRef(state.TypeArea, a.ID)] && !there {
				lent.Areas = append(lent.Areas, a)
			}
		}
		for _, r := range st.Rules {
			if ref := state.DocRef(state.TypeRule, r.ID); followed[ref] && !own[ref] {
				lent.Rules = append(lent.Rules, r)
			}
		}
		for _, e := range st.Elsewhere {
			if followed[e.Ref] || own[e.Ref] {
				lent.Elsewhere = append(lent.Elsewhere, e)
			}
		}
		for _, g := range st.Gaps {
			if slices.ContainsFunc(g.On, func(ref string) bool { return showing[ref] }) &&
				slices.ContainsFunc(g.Affects, func(ref string) bool { return followed[ref] }) {
				lent.Gaps = append(lent.Gaps, g)
			}
		}
		if len(lent.Capabilities)+len(lent.Areas)+len(lent.Rules)+len(lent.Elsewhere)+len(lent.Gaps) > 0 {
			out = append(out, &lent)
		}
	}
	return out
}

// lendCapabilities adds to lent each capability of st's in parts, by ID,
// without its evidence, and the features and areas they're in.
func lendCapabilities(lent, st *state.State, parts map[string]bool) {
	features, areas := map[string]bool{}, map[string]bool{}
	for _, c := range st.Capabilities {
		if !parts[c.ID] {
			continue
		}
		c.Evidence = state.Evidence{Implements: []state.Place{}, Verifies: []state.Place{}}
		lent.Capabilities = append(lent.Capabilities, c)
		if c.Feature != nil {
			features[strings.TrimPrefix(*c.Feature, state.TypeFeature+":")] = true
		}
	}
	for _, f := range st.Features {
		if features[f.ID] {
			lent.Features = append(lent.Features, f)
			if f.Area != nil {
				areas[strings.TrimPrefix(*f.Area, state.TypeArea+":")] = true
			}
		}
	}
	for _, a := range st.Areas {
		if areas[a.ID] {
			lent.Areas = append(lent.Areas, a)
		}
	}
}

// hasPlaceIn reports whether any of e's places is in project's files.
func hasPlaceIn(e combine.Evidence, project string) bool {
	in := func(p combine.Place) bool { return p.Project == project }
	return slices.ContainsFunc(e.Implements, in) || slices.ContainsFunc(e.Verifies, in)
}

// Within returns the capabilities a for names, as the CLI's --for and the
// API's ?for= mean it: a project's, a persona's, a problem's, an
// initiative's, an area's or a feature's capabilities, or one capability.
// Several references, separated by commas, name the capabilities they all
// share, such as those in a feature a persona uses. It returns
// ErrInvalidScope for a reference that names nothing showing.
func (v *View) Within(refs string) ([]*combine.Capability, error) {
	var caps []*combine.Capability
	for i, ref := range strings.Split(refs, ",") {
		these, err := v.within(strings.TrimSpace(ref))
		if err != nil {
			return nil, err
		}
		if i == 0 {
			caps = these
			continue
		}
		caps = slices.DeleteFunc(caps, func(c *combine.Capability) bool { return !slices.Contains(these, c) })
	}
	return caps, nil
}

func (v *View) within(ref string) ([]*combine.Capability, error) {
	r, ok := state.ParseRef(ref)
	if !ok {
		return nil, fmt.Errorf("%w: %q isn't a reference", ErrInvalidScope, ref)
	}
	invalid := fmt.Errorf("%w: %s isn't showing", ErrInvalidScope, ref)
	switch r.Type {
	case "project":
		var caps []*combine.Capability
		for _, c := range v.Capabilities {
			if slices.ContainsFunc(c.From, func(f combine.Written) bool { return f.Project == r.ID }) || hasPlaceIn(c.Evidence, r.ID) {
				caps = append(caps, c)
			}
		}
		if !slices.ContainsFunc(v.Projects, func(p combine.Project) bool { return p.ID == r.ID }) {
			return nil, invalid
		}
		return caps, nil
	case state.TypePersona:
		if p := v.Persona(r.ID); p != nil {
			return derive.PersonaCapabilities(v.Product, p), nil
		}
	case state.TypeProblem:
		if pr := v.Problem(r.ID); pr != nil {
			return derive.ProblemCapabilities(v.Product, pr), nil
		}
	case state.TypeInitiative:
		if i := v.Initiative(r.ID); i != nil {
			return derive.CapabilitiesByID(v.Product, i.Capabilities), nil
		}
	case state.TypeArea:
		if a := v.Area(r.ID); a != nil {
			return derive.AreaCapabilities(v.Product, a), nil
		}
	case state.TypeFeature:
		if f := v.Feature(r.ID); f != nil {
			return derive.CapabilitiesByID(v.Product, f.Capabilities), nil
		}
	case state.TypeCapability:
		if c := v.Capability(r.ID); c != nil {
			return []*combine.Capability{c}, nil
		}
	}
	return nil, invalid
}
