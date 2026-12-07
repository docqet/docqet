package http

import (
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"slices"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/services"
	"github.com/docqet/docqet/internal/state"
)

// impacts are the impacts a gap can be rated, from the least.
var impacts = []string{"negligible", "inconvenient", "blocking", "damaging"}

// ProductsHandler serves the resources the UI reads about each product: its
// docs put together across its projects, with the figures derive works out
// for them. Every read goes through the read service.
type ProductsHandler struct {
	logger *slog.Logger
	reads  *services.ReadService
}

// NewProductsHandler returns a ProductsHandler over reads.
func NewProductsHandler(logger *slog.Logger, reads *services.ReadService) *ProductsHandler {
	return &ProductsHandler{logger: logger, reads: reads}
}

// RegisterRoutes mounts the product routes on r, as resources.go lists them.
func (h *ProductsHandler) RegisterRoutes(r chi.Router) {
	r.Get("/products", h.ListProducts)
	r.Get("/products/{product}", h.GetProduct)
	r.Get("/products/{product}/status", h.GetStatus)
	r.Get("/products/{product}/projects", h.ListProjects)
	r.Get("/products/{product}/rubric", h.GetRubric)
	r.Get("/products/{product}/areas", h.ListAreas)
	r.Get("/products/{product}/areas/{id}", h.GetArea)
	r.Get("/products/{product}/features", h.ListFeatures)
	r.Get("/products/{product}/features/{id}", h.GetFeature)
	r.Get("/products/{product}/capabilities", h.ListCapabilities)
	r.Get("/products/{product}/capabilities/{id}", h.GetCapability)
	r.Get("/products/{product}/rules", h.ListRules)
	r.Get("/products/{product}/rules/{id}", h.GetRule)
	r.Get("/products/{product}/concepts", h.ListConcepts)
	r.Get("/products/{product}/concepts/{id}", h.GetConcept)
	r.Get("/products/{product}/personas", h.ListPersonas)
	r.Get("/products/{product}/personas/{id}", h.GetPersona)
	r.Get("/products/{product}/problems", h.ListProblems)
	r.Get("/products/{product}/problems/{id}", h.GetProblem)
	r.Get("/products/{product}/constraints", h.ListConstraints)
	r.Get("/products/{product}/constraints/{id}", h.GetConstraint)
	r.Get("/products/{product}/initiatives", h.ListInitiatives)
	r.Get("/products/{product}/initiatives/{id}", h.GetInitiative)
	r.Get("/products/{product}/mechanisms", h.listTechnical(combine.KindMechanism))
	r.Get("/products/{product}/mechanisms/{id}", h.getTechnical(combine.KindMechanism))
	r.Get("/products/{product}/mechanisms/{project}/{id}", h.getTechnical(combine.KindMechanism))
	r.Get("/products/{product}/components", h.listTechnical(combine.KindComponent))
	r.Get("/products/{product}/components/{id}", h.getTechnical(combine.KindComponent))
	r.Get("/products/{product}/components/{project}/{id}", h.getTechnical(combine.KindComponent))
	r.Get("/products/{product}/archetypes", h.ListArchetypes)
	r.Get("/products/{product}/archetypes/{id}", h.GetArchetype)
	r.Get("/products/{product}/gaps", h.ListGaps)
	r.Get("/products/{product}/gaps/{id}", h.GetGap)
	r.Get("/products/{product}/gaps/{project}/{id}", h.GetGap)
	r.Get("/products/{product}/tradeoffs", h.ListTradeoffs)
	r.Get("/products/{product}/tradeoffs/{id}", h.GetTradeoff)
	r.Get("/products/{product}/tradeoffs/{project}/{id}", h.GetTradeoff)
	r.Get("/products/{product}/decisions", h.ListDecisions)
	r.Get("/products/{product}/decisions/{id}", h.GetDecision)
	r.Get("/products/{product}/findings", h.ListFindings)
	r.Get("/products/{product}/search", h.Search)
}

// ListProducts lists every product, each with every project of its own.
// docqet:implements capability:view-a-product
func (h *ProductsHandler) ListProducts(w http.ResponseWriter, r *http.Request) {
	summaries, err := h.reads.Products(r.Context())
	if err != nil {
		h.fail(w, r, err)
		return
	}
	products := make([]ProductResource, len(summaries))
	for i, s := range summaries {
		v, err := h.reads.View(r.Context(), s.ID, services.Scope{})
		if err != nil {
			h.fail(w, r, err)
			return
		}
		products[i] = newProductResource(v)
	}
	writePage(w, r, products)
}

// GetProduct returns a product.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) GetProduct(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		render.JSON(w, r, newProductResource(v))
	}
}

// GetStatus returns the product at a glance, or the figures of what a ?for=
// names. With ?in=, its steps are those of one of its parts, such as a
// feature of a persona's, while its figures stay its own.
// docqet:implements capability:view-problems-at-a-glance capability:view-readiness capability:find-the-next-step
func (h *ProductsHandler) GetStatus(w http.ResponseWriter, r *http.Request) {
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	within, ok := h.within(w, r, v)
	if !ok {
		return
	}
	by := groupingFor(r.URL.Query().Get("for"))
	var in []*combine.Capability
	if ref := r.URL.Query().Get("in"); ref != "" {
		caps, err := v.Within(ref)
		if err != nil {
			h.fail(w, r, err)
			return
		}
		// Never nil, so a part with nothing counted shows no steps rather than all of them.
		in = slices.DeleteFunc(slices.Clone(list(caps)), func(c *combine.Capability) bool { return within != nil && !slices.Contains(within, c) })
		by = max(by, groupingFor(ref))
	}
	render.JSON(w, r, newStatusResource(v, within, in, by))
}

// groupingFor returns what a readiness's parts are for what a ?for= names:
// one level below the finest thing it names. Areas with nothing named or
// a project, features for an area, persona, problem, constraint or
// initiative, capabilities for a feature, and steps for a capability.
func groupingFor(refs string) derive.Grouping {
	by := derive.ByArea
	for ref := range strings.SplitSeq(refs, ",") {
		r, _ := state.ParseRef(strings.TrimSpace(ref))
		switch r.Type {
		case state.TypeArea, state.TypePersona, state.TypeProblem, state.TypeConstraint, state.TypeInitiative:
			by = max(by, derive.ByFeature)
		case state.TypeFeature:
			by = max(by, derive.ByCapability)
		case state.TypeCapability:
			by = derive.ByStep
		}
	}
	return by
}

// ListProjects lists the product's projects showing.
// docqet:implements capability:view-a-product
func (h *ProductsHandler) ListProjects(w http.ResponseWriter, r *http.Request) {
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	projects := make([]ProductProjectResource, len(v.Projects))
	for i, p := range v.Projects {
		projects[i] = newProductProjectResource(v, p)
	}
	writePage(w, r, projects)
}

// GetRubric returns the product's rubric, empty when it has none.
// docqet:implements capability:view-the-rubric
func (h *ProductsHandler) GetRubric(w http.ResponseWriter, r *http.Request) {
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	rubric := state.Rubric{Kinds: []state.Kind{}, Qualities: []state.Quality{}}
	if v.Rubric != nil {
		rubric = *v.Rubric
	}
	render.JSON(w, r, rubric)
}

// ListAreas lists the areas showing.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) ListAreas(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Areas, func(a *combine.Area) AreaResource { return newAreaResource(v.Product, a) }))
	}
}

// GetArea returns an area.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) GetArea(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if a := v.Area(id); a != nil {
			render.JSON(w, r, newAreaResource(v.Product, a))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeArea, id))
	}
}

// ListFeatures lists the features showing.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) ListFeatures(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Features, func(f *combine.Feature) FeatureResource { return newFeatureResource(v.Product, f) }))
	}
}

// GetFeature returns a feature.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) GetFeature(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if f := v.Feature(id); f != nil {
			render.JSON(w, r, newFeatureResource(v.Product, f))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeFeature, id))
	}
}

// ListCapabilities lists the capabilities showing, narrowed by ?for= and
// ?stability=.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) ListCapabilities(w http.ResponseWriter, r *http.Request) {
	levels, ok := listParam(w, r, "stability", append([]string{combine.Draft}, state.Levels...))
	if !ok {
		return
	}
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	within, ok := h.within(w, r, v)
	if !ok {
		return
	}
	writePage(w, r, build(v.ListCapabilities(within, levels), func(c *combine.Capability) CapabilityResource {
		return newCapabilityResource(v.Product, c)
	}))
}

// GetCapability returns a capability.
// docqet:implements capability:view-problems-at-a-glance
func (h *ProductsHandler) GetCapability(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if c := v.Capability(id); c != nil {
			render.JSON(w, r, newCapabilityResource(v.Product, c))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeCapability, id))
	}
}

// GetGap returns one gap.
// docqet:implements capability:score-risk capability:view-mechanisms capability:view-components
func (h *ProductsHandler) GetGap(w http.ResponseWriter, r *http.Request) {
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	id := scopedID(r)
	if g := v.Gap(id); g != nil {
		render.JSON(w, r, newGapResource(v.Product, g, nil))
		return
	}
	notShowing(w, r, state.DocRef(state.TypeGap, id))
}

// GetTradeoff returns one tradeoff.
// docqet:implements capability:view-tradeoffs
func (h *ProductsHandler) GetTradeoff(w http.ResponseWriter, r *http.Request) {
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	id := scopedID(r)
	if t := v.Tradeoff(id); t != nil {
		render.JSON(w, r, newTradeoffResource(v.Product, t))
		return
	}
	notShowing(w, r, state.DocRef(state.TypeTradeoff, id))
}

// GetDecision returns one open decision.
// docqet:implements capability:view-decisions
func (h *ProductsHandler) GetDecision(w http.ResponseWriter, r *http.Request) {
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	id := chi.URLParam(r, "id")
	if d := v.Decision(id); d != nil {
		render.JSON(w, r, newDecisionResource(v.Product, d))
		return
	}
	notShowing(w, r, state.DocRef(state.TypeDecision, id))
}

// ListRules lists the rules showing.
// docqet:implements capability:view-rules
func (h *ProductsHandler) ListRules(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Rules, func(x *combine.Rule) RuleResource { return newRuleResource(v.Product, x) }))
	}
}

// GetRule returns a rule.
// docqet:implements capability:view-rules
func (h *ProductsHandler) GetRule(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if x := v.Rule(id); x != nil {
			render.JSON(w, r, newRuleResource(v.Product, x))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeRule, id))
	}
}

// ListConcepts lists the concepts showing.
// docqet:implements capability:view-concepts
func (h *ProductsHandler) ListConcepts(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Concepts, newConceptResource))
	}
}

// GetConcept returns a concept.
// docqet:implements capability:view-concepts
func (h *ProductsHandler) GetConcept(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if c := v.Concept(id); c != nil {
			render.JSON(w, r, newConceptResource(c))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeConcept, id))
	}
}

// ListPersonas lists the personas showing.
// docqet:implements capability:view-personas
func (h *ProductsHandler) ListPersonas(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Personas, func(p *combine.Persona) PersonaResource { return newPersonaResource(v.Product, p) }))
	}
}

// GetPersona returns a persona.
// docqet:implements capability:view-personas
func (h *ProductsHandler) GetPersona(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if p := v.Persona(id); p != nil {
			render.JSON(w, r, newPersonaResource(v.Product, p))
			return
		}
		notShowing(w, r, state.DocRef(state.TypePersona, id))
	}
}

// ListProblems lists the problems showing.
// docqet:implements capability:view-problems
func (h *ProductsHandler) ListProblems(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Problems, func(pr *combine.Problem) ProblemResource { return newProblemResource(v.Product, pr) }))
	}
}

// GetProblem returns a problem.
// docqet:implements capability:view-problems
func (h *ProductsHandler) GetProblem(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if pr := v.Problem(id); pr != nil {
			render.JSON(w, r, newProblemResource(v.Product, pr))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeProblem, id))
	}
}

// ListConstraints lists the constraints showing.
// docqet:implements capability:view-constraints
func (h *ProductsHandler) ListConstraints(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Constraints, func(cn *combine.Constraint) ConstraintResource { return newConstraintResource(v.Product, cn) }))
	}
}

// GetConstraint returns a constraint.
// docqet:implements capability:view-constraints
func (h *ProductsHandler) GetConstraint(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if cn := v.Constraint(id); cn != nil {
			render.JSON(w, r, newConstraintResource(v.Product, cn))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeConstraint, id))
	}
}

// ListInitiatives lists the initiatives showing.
// docqet:implements capability:narrow-to-an-initiative
func (h *ProductsHandler) ListInitiatives(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Initiatives, func(i *combine.Initiative) InitiativeResource { return newInitiativeResource(v.Product, i) }))
	}
}

// GetInitiative returns an initiative.
// docqet:implements capability:narrow-to-an-initiative
func (h *ProductsHandler) GetInitiative(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if i := v.Initiative(id); i != nil {
			render.JSON(w, r, newInitiativeResource(v.Product, i))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeInitiative, id))
	}
}

// ListArchetypes lists the archetypes showing.
// docqet:implements capability:view-components
func (h *ProductsHandler) ListArchetypes(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Archetypes, newArchetypeResource))
	}
}

// GetArchetype returns an archetype.
// docqet:implements capability:view-components
func (h *ProductsHandler) GetArchetype(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		id := chi.URLParam(r, "id")
		if a := v.Archetype(id); a != nil {
			render.JSON(w, r, newArchetypeResource(a))
			return
		}
		notShowing(w, r, state.DocRef(state.TypeArchetype, id))
	}
}

// listTechnical lists the mechanisms or components showing, by kind.
// docqet:implements capability:view-mechanisms capability:view-components
func (h *ProductsHandler) listTechnical(kind string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		v, ok := h.view(w, r)
		if !ok {
			return
		}
		docs := v.Mechanisms
		if kind == combine.KindComponent {
			docs = v.Components
		}
		writePage(w, r, build(docs, func(t *combine.Technical) TechnicalResource { return newTechnicalResource(v.Product, t) }))
	}
}

// scopedID is the ID of the component, mechanism, gap or tradeoff a request
// names: in a product, <project>/<id>, as its address gives them, since each
// project's are its own.
func scopedID(r *http.Request) string {
	id := chi.URLParam(r, "id")
	if project := chi.URLParam(r, "project"); project != "" {
		return project + "/" + id
	}
	return id
}

// getTechnical returns a mechanism or component, by kind.
// docqet:implements capability:view-mechanisms capability:view-components
func (h *ProductsHandler) getTechnical(kind string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		v, ok := h.view(w, r)
		if !ok {
			return
		}
		ref := state.DocRef(kind, scopedID(r))
		if t := v.Technical(ref); t != nil {
			render.JSON(w, r, newTechnicalResource(v.Product, t))
			return
		}
		notShowing(w, r, ref)
	}
}

// ListGaps lists the gaps showing, narrowed by ?for= and ?impact=, and
// riskiest first with ?sort=risk.
// docqet:implements capability:score-risk
func (h *ProductsHandler) ListGaps(w http.ResponseWriter, r *http.Request) {
	rated, ok := listParam(w, r, "impact", impacts)
	if !ok {
		return
	}
	sorts, ok := listParam(w, r, "sort", []string{"risk"})
	if !ok {
		return
	}
	v, ok := h.view(w, r)
	if !ok {
		return
	}
	within, ok := h.within(w, r, v)
	if !ok {
		return
	}
	writePage(w, r, build(v.ListGaps(within, rated, len(sorts) > 0), func(l services.ListedGap) GapResource {
		return newGapResource(v.Product, l.Gap, l.Within)
	}))
}

// ListTradeoffs lists the tradeoffs showing.
// docqet:implements capability:view-tradeoffs
func (h *ProductsHandler) ListTradeoffs(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Tradeoffs, func(t *combine.Tradeoff) TradeoffResource { return newTradeoffResource(v.Product, t) }))
	}
}

// ListDecisions lists the open decisions showing, riskiest first.
// docqet:implements capability:score-risk capability:view-decisions
func (h *ProductsHandler) ListDecisions(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, newDecisionResources(v.Product, v.ListDecisions()))
	}
}

// ListFindings lists the findings showing.
// docqet:implements capability:view-findings
func (h *ProductsHandler) ListFindings(w http.ResponseWriter, r *http.Request) {
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Findings, newFindingResource))
	}
}

// Search lists the projects and docs that match ?q=, best first.
// docqet:implements capability:search-the-docs
func (h *ProductsHandler) Search(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if q == "" {
		writeError(w, r, http.StatusBadRequest, "q is required: the text to search for")
		return
	}
	if v, ok := h.view(w, r); ok {
		writePage(w, r, build(v.Search(q), newSearchResultResource))
	}
}

// build translates each of items into its resource, as a list that's never
// null.
func build[T, R any](items []T, resource func(T) R) []R {
	out := make([]R, len(items))
	for i, x := range items {
		out[i] = resource(x)
	}
	return out
}

// view returns the product the path names, put together within ?project=,
// ?initiative=, ?area=, ?feature= and ?persona=. It writes the error and returns false when it can't.
// docqet:implements capability:narrow-to-an-initiative
// docqet:implements capability:narrow-to-areas
// docqet:implements capability:narrow-to-features
// docqet:implements capability:narrow-to-personas
func (h *ProductsHandler) view(w http.ResponseWriter, r *http.Request) (*services.View, bool) {
	query := r.URL.Query()
	scope := services.Scope{Projects: splitList(query.Get("project")), Initiative: query.Get("initiative"), Areas: splitList(query.Get("area")),
		Features: splitList(query.Get("feature")), Personas: splitList(query.Get("persona"))}
	v, err := h.reads.View(r.Context(), chi.URLParam(r, "product"), scope)
	if err != nil {
		h.fail(w, r, err)
		return nil, false
	}
	return v, true
}

// within returns the capabilities ?for= names, never nil with one, or nil
// without it. It writes the error and returns false when it can't.
func (h *ProductsHandler) within(w http.ResponseWriter, r *http.Request, v *services.View) ([]*combine.Capability, bool) {
	ref := r.URL.Query().Get("for")
	if ref == "" {
		return nil, true
	}
	caps, err := v.Within(ref)
	if err != nil {
		h.fail(w, r, err)
		return nil, false
	}
	return list(caps), true
}

// fail maps the read service's errors to a status and a message safe to
// return. Anything unexpected is a 500, with its cause logged.
func (h *ProductsHandler) fail(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, services.ErrProductNotFound):
		writeError(w, r, http.StatusNotFound, "nothing applied is part of this product")
	case errors.Is(err, services.ErrInvalidScope):
		writeError(w, r, http.StatusBadRequest, strings.TrimPrefix(err.Error(), "services: "))
	default:
		h.logger.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		writeError(w, r, http.StatusInternalServerError, "something went wrong")
	}
}

// notShowing writes the 404 for a doc, by reference, that isn't showing.
func notShowing(w http.ResponseWriter, r *http.Request, ref string) {
	writeError(w, r, http.StatusNotFound, ref+" isn't showing")
}

// splitList splits a comma list, leaving out empty entries.
func splitList(s string) []string {
	var out []string
	for x := range strings.SplitSeq(s, ",") {
		if x = strings.TrimSpace(x); x != "" {
			out = append(out, x)
		}
	}
	return out
}

// listParam returns a query parameter's comma list, each one of allowed. It
// writes a 400 saying what's allowed and returns false for anything else.
func listParam(w http.ResponseWriter, r *http.Request, name string, allowed []string) ([]string, bool) {
	values := splitList(r.URL.Query().Get(name))
	for _, x := range values {
		if !slices.Contains(allowed, x) {
			msg := fmt.Sprintf("invalid %s: %q must be %s", name, x, allowed[0])
			if len(allowed) > 1 {
				msg = fmt.Sprintf("invalid %s: %q isn't one of %s or %s", name, x, strings.Join(allowed[:len(allowed)-1], ", "), allowed[len(allowed)-1])
			}
			writeError(w, r, http.StatusBadRequest, msg)
			return nil, false
		}
	}
	return values, true
}
