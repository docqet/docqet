package http

import (
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/services"
	"github.com/docqet/docqet/internal/state"
)

// The builders here translate what combine puts together, and what derive
// works out from it, into the resources in resources.go.

// list returns s, or an empty slice for nil, so a list in JSON is [] and
// never null.
func list[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}

// ptr returns a pointer to s, or nil for "".
func ptr[T ~string](s T) *string {
	if s == "" {
		return nil
	}
	v := string(s)
	return &v
}

func ids[T any](items []*T, id func(*T) string) []string {
	out := make([]string, len(items))
	for i, x := range items {
		out[i] = id(x)
	}
	return out
}

func capabilityIDs(caps []*combine.Capability) []string {
	return ids(caps, func(c *combine.Capability) string { return c.ID })
}

func gapIDs(gaps []*combine.Gap) []string {
	return ids(gaps, func(g *combine.Gap) string { return g.ID })
}

func newMaturityResource(m *derive.Maturity) *MaturityResource {
	if m == nil {
		return nil
	}
	return &MaturityResource{Percent: m.Percent, Band: m.Band.Level}
}

func newExposureResource(p *combine.Product, e derive.Exposure) ExposureResource {
	r := ExposureResource{Score: e.Score, Capabilities: e.Capabilities, Unacceptable: e.Unacceptable, ExposedTo: make([]ExposedToResource, len(e.ExposedTo))}
	if e.Band != nil {
		band := string(*e.Band)
		r.Band = &band
	}
	for i, x := range e.ExposedTo {
		to := ExposedToResource{Capability: x.Capability.ID, Open: make([]OpenOnResource, len(x.Open)), Score: x.Score, Weight: x.Weight}
		for j, o := range x.Open {
			open := OpenOnResource{Raw: o.Raw, Score: o.Score}
			if o.Gap != nil {
				open.Gap = &o.Gap.ID
			}
			if o.Decision != nil {
				d := newDecisionResource(p, o.Decision)
				open.Decision = &d
			}
			if o.Dependency != nil {
				d := newDependencyResource(*o.Dependency)
				open.Dependency = &d
			}
			to.Open[j] = open
		}
		r.ExposedTo[i] = to
	}
	return r
}

func newDependencyResource(d derive.UnstableDependency) DependencyResource {
	return DependencyResource{
		Capability: d.On.ID,
		Stability:  d.On.Stability,
		Impact:     derive.DependencyImpact,
		Likelihood: d.Likelihood,
		Reach:      derive.DependencyReach,
		Risk:       newRiskOnResource(d.Risk),
	}
}

func newDependencyResources(ds []derive.UnstableDependency) []DependencyResource {
	out := make([]DependencyResource, len(ds))
	for i, d := range ds {
		out[i] = newDependencyResource(d)
	}
	return out
}

func newScoredGapResource(s derive.Scored) ScoredGapResource {
	r := ScoredGapResource{Gap: s.Gap.ID, Score: s.Score, Verdict: string(s.Verdict)}
	if s.On != nil {
		r.Capability = &s.On.Capability.ID
	}
	return r
}

func newRiskSummaryResource(a derive.Across) RiskSummaryResource {
	r := RiskSummaryResource{
		Score:   a.Score,
		Verdict: ptr(a.Verdict),
		Counts:  map[string]int{},
		Gaps:    make([]ScoredGapResource, len(a.Items)),
	}
	for v, n := range a.Counts {
		r.Counts[string(v)] = n
	}
	for i, s := range a.Items {
		r.Gaps[i] = newScoredGapResource(s)
	}
	return r
}

func newDecisionSpreadResource(s derive.DecisionSpread) DecisionSpreadResource {
	r := DecisionSpreadResource{Counts: map[string]int{}, Unrated: s.Unrated}
	for v, n := range s.Counts {
		r.Counts[string(v)] = n
	}
	return r
}

func newDecisionResource(p *combine.Product, d *combine.Decision) DecisionResource {
	r := DecisionResource{
		DocResource: newDocResource(d.Doc),
		Kind:        d.Kind,
		On:          list(d.On),
		Question:    d.Question,
		Affects:     list(d.Affects),
		Impact:      d.Impact,
		Likelihood:  d.Likelihood,
		Reach:       d.Reach,
		Affected:    newAffectedResources(p, d.Affects),
	}
	if risk := derive.DecisionRiskOf(p, d); risk != nil {
		res := newRiskResource(*risk)
		r.Risk = &res
	}
	return r
}

func newDecisionResources(p *combine.Product, ds []*combine.Decision) []DecisionResource {
	out := make([]DecisionResource, len(ds))
	for i, d := range ds {
		out[i] = newDecisionResource(p, d)
	}
	return out
}

func newReadinessResource(p *combine.Product, r derive.Readiness) ReadinessResource {
	res := ReadinessResource{
		Percent:    r.Percent,
		Maturity:   r.Maturity,
		AtStake:    r.AtStake,
		Exposure:   newExposureResource(p, r.Exposure),
		Levels:     list(r.Levels),
		Gaps:       newRiskSummaryResource(r.Gaps),
		Decisions:  newDecisionSpreadResource(r.Decisions),
		Started:    r.Started,
		NotStarted: capabilityIDs(r.NotStarted),
		Steps:      make([]StepResource, len(r.Steps)),
		Parts:      make([]PartResource, len(r.Parts)),
	}
	if b := r.Band(); b != nil {
		res.Band = &b.Name
	}
	for i, s := range r.Steps {
		res.Steps[i] = newStepResource(p, s)
	}
	for i, a := range r.Parts {
		res.Parts[i] = newPartResource(p, a)
	}
	return res
}

func newPartResource(p *combine.Product, a derive.Part) PartResource {
	r := PartResource{Kind: string(a.Kind), Capabilities: capabilityIDs(a.Capabilities), Steps: make([]StepResource, len(a.Steps))}
	for i, s := range a.Steps {
		r.Steps[i] = newStepResource(p, s)
	}
	if a.Area != nil {
		r.Area = &a.Area.ID
	}
	if a.Feature != nil {
		r.Feature = &a.Feature.ID
	}
	if a.Capability != nil {
		r.Capability = &a.Capability.ID
	}
	return r
}

// docqet:implements capability:find-the-next-step
func newStepResource(p *combine.Product, s derive.Step) StepResource {
	r := StepResource{
		Kind:         string(s.Kind),
		Capabilities: capabilityIDs(s.Capabilities),
		Readiness:    s.Readiness,
		Maturity:     s.Maturity,
		Exposure:     s.Exposure,
		Gain:         s.Gain,
	}
	if s.Capability != nil {
		r.Capability, r.From, r.To = &s.Capability.ID, &s.Capability.Stability, ptr(s.To)
	}
	if s.Feature != nil {
		r.Feature = &s.Feature.ID
	}
	if s.Area != nil {
		r.Area = &s.Area.ID
	}
	if s.Gap != nil {
		r.Gap = &s.Gap.ID
	}
	if s.Decision != nil {
		d := newDecisionResource(p, s.Decision)
		r.Decision = &d
	}
	if s.Band != nil {
		r.Band = &s.Band.Name
	}
	if len(s.Steps) > 0 {
		r.Steps = make([]StepResource, len(s.Steps))
		for i, m := range s.Steps {
			r.Steps[i] = newStepResource(p, m)
		}
	}
	return r
}

func newPlaceResources(places []combine.Place) []PlaceResource {
	out := make([]PlaceResource, len(places))
	for i, p := range places {
		out[i] = PlaceResource{Project: p.Project, File: p.File, Line: p.Line, End: p.End}
	}
	return out
}

func newEvidenceResource(e combine.Evidence) EvidenceResource {
	return EvidenceResource{Implements: newPlaceResources(e.Implements), Verifies: newPlaceResources(e.Verifies)}
}

func newDocResource(d combine.Doc) DocResource {
	r := DocResource{
		ID:          d.ID,
		Project:     d.Project,
		File:        d.File,
		Name:        d.Name,
		Description: d.Description,
		Body:        d.Body,
		From:        make([]WrittenResource, len(d.From)),
	}
	for i, f := range d.From {
		c := WrittenResource{
			Project:     f.Project,
			File:        f.File,
			Name:        f.Name,
			Description: f.Description,
			Body:        f.Body,
			Role:        f.Role,
			Title:       f.Title,
			Why:         f.Why,
		}
		for _, cw := range f.ConfusedWith {
			c.ConfusedWith = append(c.ConfusedWith, ConfusionResource{Concept: cw.Concept, Term: cw.Term, Summary: cw.Summary})
		}
		r.From[i] = c
	}
	return r
}

func newSourceResource(s *state.Source) *SourceResource {
	if s == nil {
		return nil
	}
	orNil := func(v string) *string {
		if v == "" {
			return nil
		}
		return &v
	}
	return &SourceResource{View: orNil(s.View), Raw: orNil(s.Raw)}
}

func newProductProjectResource(v *services.View, p combine.Project) ProductProjectResource {
	return ProductProjectResource{
		ID:        p.ID,
		Name:      p.Name,
		Product:   p.Product,
		Commit:    p.Commit,
		Branch:    p.Branch,
		Source:    newSourceResource(p.Source),
		IndexedAt: p.IndexedAt,
		Maturity:  newMaturityResource(v.ProjectMaturity(p.ID)),
	}
}

func newProductResource(v *services.View) ProductResource {
	r := ProductResource{
		ID:       v.ID,
		Name:     v.Name,
		Projects: make([]ProductProjectResource, len(v.Projects)),
		Maturity: newMaturityResource(derive.ProductMaturity(v.Product)),
	}
	for i, p := range v.Projects {
		r.Projects[i] = newProductProjectResource(v, p)
	}
	return r
}

// newStatusResource is the product at a glance, or, with within not nil,
// the figures of the capabilities a ?for= names, with its readiness's parts
// grouped by by. With in not nil, its readiness's steps and parts are only
// those among in, a ?in='s, while every figure stays its own. Counts are
// always what's showing in the product.
func newStatusResource(v *services.View, within, in []*combine.Capability, by derive.Grouping) StatusResource {
	p := v.Product
	maturity := derive.ProductMaturity(p)
	capabilities := p.Capabilities
	if within != nil {
		maturity = derive.CapabilitiesMaturity(within)
		capabilities = within
	}
	readiness := derive.ReadinessIn(p, capabilities, in, by)
	listed := v.ListGaps(within, nil, false)
	gaps := make([]*combine.Gap, len(listed))
	for i, l := range listed {
		gaps[i] = l.Gap
	}

	counts := CountsResource{
		Areas:        len(p.Areas),
		Features:     len(p.Features),
		Capabilities: map[string]int{combine.Draft: 0},
		Rules:        len(p.Rules),
		Concepts:     len(p.Concepts),
		Personas:     len(p.Personas),
		Problems:     len(p.Problems),
		Constraints:  len(p.Constraints),
		Initiatives:  len(p.Initiatives),
		Mechanisms:   len(p.Mechanisms),
		Components:   len(p.Components),
		Archetypes:   len(p.Archetypes),
		Gaps:         len(p.Gaps),
		Tradeoffs:    len(p.Tradeoffs),
		Decisions:    len(v.ListDecisions()),
		Findings:     len(p.Findings),
	}
	for _, l := range state.Levels {
		counts.Capabilities[l] = 0
	}
	for _, c := range p.Capabilities {
		counts.Capabilities[c.Stability]++
	}

	return StatusResource{
		Maturity:  newMaturityResource(maturity),
		Readiness: newReadinessResource(p, readiness),
		Exposure:  newExposureResource(p, readiness.Exposure),
		Risk:      newRiskSummaryResource(derive.RiskAcross(p, gaps, within)),
		Counts:    counts,
	}
}

func newAreaResource(p *combine.Product, a *combine.Area) AreaResource {
	caps := derive.AreaCapabilities(p, a)
	readiness := derive.ReadinessOf(p, caps, derive.ByFeature)
	return AreaResource{
		DocResource:  newDocResource(a.Doc),
		Features:     list(a.Features),
		Capabilities: capabilityIDs(caps),
		Tradeoffs:    list(a.Tradeoffs),
		Decisions:    list(a.Decisions),
		Maturity:     newMaturityResource(derive.AreaMaturity(p, a)),
		Readiness:    newReadinessResource(p, readiness),
		Exposure:     newExposureResource(p, readiness.Exposure),
	}
}

func newFeatureResource(p *combine.Product, f *combine.Feature) FeatureResource {
	readiness := derive.ReadinessOf(p, derive.CapabilitiesByID(p, f.Capabilities), derive.ByCapability)
	return FeatureResource{
		DocResource:  newDocResource(f.Doc),
		Area:         f.Area,
		Solves:       claimsOf(f.Solves),
		Capabilities: list(f.Capabilities),
		Tradeoffs:    list(f.Tradeoffs),
		Decisions:    list(f.Decisions),
		Maturity:     newMaturityResource(derive.FeatureMaturity(p, f)),
		Readiness:    newReadinessResource(p, readiness),
		Exposure:     newExposureResource(p, readiness.Exposure),
	}
}

func newCapabilityResource(p *combine.Product, c *combine.Capability) CapabilityResource {
	one := []*combine.Capability{c}
	readiness := derive.ReadinessOf(p, one, derive.ByStep)
	open := derive.OpenIn(p, c, true)
	r := CapabilityResource{
		DocResource: newDocResource(c.Doc),
		Solves:      list(c.Solves),
		Personas:    list(c.Personas),
		UsedBy:      list(c.UsedBy),
		Initiatives: list(c.Initiatives),
		Stability:   c.Stability,
		Feature:     c.Feature,
		Rules:       list(c.Rules),
		Constraints: list(c.Constraints),
		Concepts:    list(c.Concepts),
		DependsOn:   list(c.DependsOn), DependedOnBy: list(c.DependedOnBy),
		Gaps:       list(c.Gaps),
		Tradeoffs:  list(c.Tradeoffs),
		Decisions:  list(c.Decisions),
		BuiltBy:    list(c.BuiltBy),
		Archetypes: list(c.Archetypes),
		Evidence:   newEvidenceResource(c.Evidence),
		Readiness:  newReadinessResource(p, readiness),
		Exposure:   newExposureResource(p, readiness.Exposure),
		Risk:       newRiskSummaryResource(derive.RiskAcross(p, derive.GapsOn(p, c), one)),
		Open: OpenResource{
			Decisions: newDecisionResources(p, open.Decisions),
			Gaps:      gapIDs(open.Gaps),
			Technical: make([]TechnicalGapResource, len(open.Technical)),
		},
		RuleStandings:       map[string]string{},
		ConstraintStandings: map[string]string{},
		Outcomes:            []OutcomeStandingResource{},
	}
	for i, t := range open.Technical {
		r.Open.Technical[i] = TechnicalGapResource{Gap: t.Gap.ID, On: state.DocRef(t.On.Kind, t.On.ID)}
	}
	for _, id := range c.Rules {
		if rule := p.Rule(id); rule != nil {
			r.RuleStandings[id] = string(derive.RuleStandingOf(c, rule))
		}
	}
	for _, id := range c.Constraints {
		if cn := p.Constraint(id); cn != nil {
			r.ConstraintStandings[id] = string(derive.ConstraintStandingOf(c, cn))
		}
	}
	if p.Rubric != nil {
		for qi := range p.Rubric.Qualities {
			for _, o := range derive.OutcomesOf(&p.Rubric.Qualities[qi]) {
				s := derive.OutcomeStandingOf(p, c, o)
				r.Outcomes = append(r.Outcomes, OutcomeStandingResource{
					Outcome:      o.ID,
					Standing:     string(s.Standing),
					Gaps:         gapIDs(s.Gaps),
					Tradeoffs:    ids(s.Tradeoffs, func(t *combine.Tradeoff) string { return t.ID }),
					Decisions:    newDecisionResources(p, s.Decisions),
					Dependencies: newDependencyResources(s.Dependencies),
					By:           ids(s.By, func(t *combine.Technical) string { return state.DocRef(t.Kind, t.ID) }),
				})
			}
		}
	}
	return r
}

func newRuleResource(p *combine.Product, rule *combine.Rule) RuleResource {
	r := RuleResource{
		DocResource:  newDocResource(rule.Doc),
		Capabilities: list(rule.Capabilities),
		Concepts:     list(rule.Concepts),
		Respects:     list(rule.Respects),
		Gaps:         list(rule.Gaps),
		Evidence:     newEvidenceResource(rule.Evidence),
		Standings:    map[string]string{},
	}
	for _, c := range derive.CapabilitiesByID(p, rule.Capabilities) {
		r.Standings[c.ID] = string(derive.RuleStandingOf(c, rule))
	}
	return r
}

func newConceptResource(c *combine.Concept) ConceptResource {
	return ConceptResource{
		DocResource:  newDocResource(c.Doc),
		Capabilities: list(c.Capabilities),
		Rules:        list(c.Rules),
	}
}

func newPersonaResource(p *combine.Product, persona *combine.Persona) PersonaResource {
	caps := derive.PersonaCapabilities(p, persona)
	readiness := derive.ReadinessOf(p, caps, derive.ByFeature)
	return PersonaResource{
		DocResource:  newDocResource(persona.Doc),
		Role:         persona.Role,
		Title:        persona.Title,
		Image:        persona.Image,
		Problems:     list(persona.Problems),
		Capabilities: list(persona.Capabilities),
		Features:     list(persona.Features),
		Initiatives:  list(persona.Initiatives),
		Decisions:    list(persona.Decisions),
		Maturity:     newMaturityResource(derive.CapabilitiesMaturity(caps)),
		Readiness:    newReadinessResource(p, readiness),
		Exposure:     newExposureResource(p, readiness.Exposure),
	}
}

func newProblemResource(p *combine.Product, problem *combine.Problem) ProblemResource {
	caps := derive.ProblemCapabilities(p, problem)
	readiness := derive.ReadinessOf(p, caps, derive.ByFeature)
	return ProblemResource{
		DocResource:  newDocResource(problem.Doc),
		Personas:     list(problem.Personas),
		Features:     solutions(problem.Features),
		Capabilities: list(problem.Capabilities),
		Decisions:    list(problem.Decisions),
		Constraints:  constraintsOn(p, problem),
		Maturity:     newMaturityResource(derive.CapabilitiesMaturity(caps)),
		Readiness:    newReadinessResource(p, readiness),
		Exposure:     newExposureResource(p, readiness.Exposure),
	}
}

func solutions(in []combine.Solution) []SolutionResource {
	out := make([]SolutionResource, len(in))
	for i, s := range in {
		out[i] = SolutionResource{Feature: s.Feature, How: s.How}
	}
	return out
}

func claimsOf(in []combine.Claim) []ClaimResource {
	out := make([]ClaimResource, len(in))
	for i, c := range in {
		out[i] = ClaimResource{Problem: c.Problem, How: c.How, Through: list(c.Through)}
	}
	return out
}

func constraintsOn(p *combine.Product, problem *combine.Problem) []ConstraintOnResource {
	out := []ConstraintOnResource{}
	for _, on := range derive.ProblemConstraints(p, problem) {
		out = append(out, ConstraintOnResource{Constraint: on.Constraint.ID, KeptBy: on.KeptBy, Unaddressed: on.Unaddressed()})
	}
	return out
}

func newConstraintResource(p *combine.Product, cn *combine.Constraint) ConstraintResource {
	caps := derive.ConstraintCapabilities(p, cn)
	readiness := derive.ReadinessOf(p, caps, derive.ByFeature)
	ids := make([]string, 0, len(caps))
	for _, c := range caps {
		ids = append(ids, c.ID)
	}
	standings := map[string]string{}
	for _, c := range derive.CapabilitiesByID(p, cn.Capabilities) {
		standings[c.ID] = string(derive.ConstraintStandingOf(c, cn))
	}
	references := make([]ReferenceResource, 0, len(cn.References))
	for _, r := range cn.References {
		// A state is sent by whoever can reach the server, not only by
		// index, so a url that isn't a web link isn't passed on to be shown
		// as one, whether or not check found it.
		url := r.URL
		if url != nil && !state.IsWebURL(*url) {
			url = nil
		}
		references = append(references, ReferenceResource{Name: r.Name, URL: url})
	}
	return ConstraintResource{
		DocResource: newDocResource(cn.Doc),
		Source:      cn.Source,
		References:  references,
		Problems:    list(cn.Problems),
		Followers:   list(cn.Capabilities),
		Standings:   standings,
		RespectedBy: list(slices.Concat(prefixed(state.TypeRule, cn.Rules),
			prefixed(state.TypeMechanism, cn.Mechanisms), prefixed(state.TypeComponent, cn.Components))),
		Gaps:         list(cn.Gaps),
		Decisions:    list(cn.Decisions),
		Evidence:     newEvidenceResource(cn.Evidence),
		Rules:        list(cn.Rules),
		Mechanisms:   list(cn.Mechanisms),
		Capabilities: ids,
		Maturity:     newMaturityResource(derive.CapabilitiesMaturity(caps)),
		Readiness:    newReadinessResource(p, readiness),
		Exposure:     newExposureResource(p, readiness.Exposure),
	}
}

func newInitiativeResource(p *combine.Product, i *combine.Initiative) InitiativeResource {
	caps := derive.CapabilitiesByID(p, i.Capabilities)
	readiness := derive.ReadinessOf(p, caps, derive.ByFeature)
	return InitiativeResource{
		DocResource:  newDocResource(i.Doc),
		Capabilities: list(i.Capabilities),
		Features:     list(i.Features),
		Personas:     list(i.Personas),
		Maturity:     newMaturityResource(derive.CapabilitiesMaturity(caps)),
		Readiness:    newReadinessResource(p, readiness),
		Exposure:     newExposureResource(p, readiness.Exposure),
	}
}

func newTechnicalResource(p *combine.Product, t *combine.Technical) TechnicalResource {
	var gaps []*combine.Gap
	for _, id := range t.Gaps {
		if g := p.Gap(id); g != nil {
			gaps = append(gaps, g)
		}
	}
	return TechnicalResource{
		DocResource:  newDocResource(t.Doc),
		Kind:         t.Kind,
		Applies:      t.Applies,
		Respects:     list(t.Respects),
		Within:       idPtr(t.Within),
		Is:           idPtr(t.Is),
		Archetype:    idPtr(t.Archetype),
		Parts:        list(t.Parts),
		Capabilities: list(t.Capabilities),
		Meets:        list(t.Meets),
		Gaps:         list(t.Gaps),
		Tradeoffs:    list(t.Tradeoffs),
		Decisions:    list(t.Decisions),
		Evidence:     newEvidenceResource(t.Evidence),
		Risk:         newRiskSummaryResource(derive.RiskAcross(p, gaps, nil)),
	}
}

// idPtr is an ID, or nil for none.
func idPtr(id string) *string {
	if id == "" {
		return nil
	}
	return &id
}

func newArchetypeResource(a *combine.Archetype) ArchetypeResource {
	return ArchetypeResource{DocResource: newDocResource(a.Doc), Components: list(a.Components), Capabilities: list(a.Capabilities)}
}

func newAffectedResources(p *combine.Product, affects []string) []AffectedResource {
	found := derive.AffectedBy(p, affects)
	out := make([]AffectedResource, len(found))
	for i, a := range found {
		r := AffectedResource{Kind: a.Kind}
		switch a.Kind {
		case derive.AffectsOutcome:
			r.Ref, r.Quality = a.Outcome.ID, &a.Quality.ID
		case derive.AffectsRule:
			r.Ref = state.DocRef(state.TypeRule, a.Rule.ID)
		case derive.AffectsConstraint:
			r.Ref = state.DocRef(state.TypeConstraint, a.Constraint.ID)
		case derive.AffectsGap:
			r.Ref = derive.GapRef(a.Gap)
		case derive.AffectsTradeoff:
			r.Ref = derive.TradeoffRef(a.Tradeoff)
		}
		out[i] = r
	}
	return out
}

// newGapResource is a gap, with within its score among the capabilities a
// ?for= names, or nil without one.
func newGapResource(p *combine.Product, g *combine.Gap, within *derive.Scored) GapResource {
	risk := derive.RiskOf(p, g)
	r := GapResource{
		DocResource: newDocResource(g.Doc),
		Kind:        g.Kind,
		On:          list(g.On),
		Affects:     list(g.Affects),
		Impact:      g.Impact,
		Likelihood:  g.Likelihood,
		Reach:       g.Reach,
		Places:      newPlaceResources(g.Places),
		Risk:        newRiskResource(risk),
		Affected:    newAffectedResources(p, g.Affects),
		Decisions:   newDecisionResources(p, derive.DecisionsAffecting(p, derive.GapRef(g))),
	}
	if within != nil {
		s := newScoredGapResource(*within)
		r.Within = &s
	}
	return r
}

func newRiskResource(risk derive.Risk) RiskResource {
	r := RiskResource{
		Score:        risk.Score,
		Verdict:      string(risk.Verdict),
		Claim:        risk.Claim,
		Capabilities: risk.Capabilities,
		Spread:       make([]SpreadResource, len(risk.Spread)),
		On:           make([]RiskOnResource, len(risk.On)),
	}
	for i, s := range risk.Spread {
		r.Spread[i] = SpreadResource{Score: s.Score, Capabilities: s.Capabilities}
	}
	for i, o := range risk.On {
		r.On[i] = newRiskOnResource(o)
	}
	return r
}

func newRiskOnResource(o derive.RiskOn) RiskOnResource {
	return RiskOnResource{
		Capability:  o.Capability.ID,
		Impact:      o.Impact,
		Likelihood:  o.Likelihood,
		Reach:       o.Reach,
		Weight:      o.Weight,
		Claim:       o.Claim,
		ClaimFactor: o.ClaimFactor,
		Raw:         o.Raw,
		Score:       o.Score,
	}
}

func newTradeoffResource(p *combine.Product, t *combine.Tradeoff) TradeoffResource {
	return TradeoffResource{
		DocResource: newDocResource(t.Doc),
		Kind:        t.Kind,
		On:          list(t.On),
		Affects:     list(t.Affects),
		Benefit:     t.Benefit,
		Drawback:    t.Drawback,
		Places:      newPlaceResources(t.Places),
		Affected:    newAffectedResources(p, t.Affects),
		Decisions:   newDecisionResources(p, derive.DecisionsAffecting(p, derive.TradeoffRef(t))),
	}
}

func newFindingResource(pr state.Finding) FindingResource {
	return FindingResource{
		Type:         pr.Type,
		Subject:      pr.Subject,
		Capabilities: list(pr.Capabilities),
		Message:      pr.Message,
		Target:       pr.Target,
		File:         pr.File,
		Line:         pr.Line,
		Advisory:     state.Advisory(pr.Type),
	}
}

func newSearchResultResource(s services.SearchResult) SearchResultResource {
	return SearchResultResource{Kind: s.Kind, ID: s.ID, Name: s.Name, Description: s.Description, Match: s.Match}
}

// prefixed is each ID as a reference to a doc of type typ.
func prefixed(typ string, ids []string) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		out = append(out, state.DocRef(typ, id))
	}
	return out
}
