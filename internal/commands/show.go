package commands

import (
	"context"
	"errors"
	"fmt"
	"io"
	"slices"
	"strings"
	"text/tabwriter"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/state"
)

// ShowCommand shows one doc in full.
// docqet:implements capability:look-up-a-doc
func ShowCommand() *cli.Command {
	return &cli.Command{
		Name:      "show",
		Category:  reading,
		Usage:     "One doc in full, a gap, tradeoff, decision or part of the rubric among them",
		ArgsUsage: "<reference>",
		Description: `Shows one doc with its fields, its links both ways, its evidence, its gaps
scored by risk, its tradeoffs and open decisions, and its body. A gap,
tradeoff or decision is a doc too, such as gap:calendar-needs-a-mouse, and so
are the rubric's qualities and expected outcomes, built into docqet, such as
quality:security or outcome:reliability/beta/undo-release: an outcome shows
the capabilities whose level expects it and where it stands for each.`,
		ArgValidator: maxArgs(1),
		Flags:        sourceFlags(),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			ref := cmd.Args().First()
			if ref == "" {
				return errors.New("show needs a reference, such as capability:room-booking")
			}
			lo, err := readHere(ctx, cmd, "")
			if err != nil {
				return err
			}
			s, err := showOf(lo.view.Product, lo.keyIn(ref))
			if err != nil {
				return err
			}
			if len(lo.view.Projects) < 2 {
				s.Project = ""
			}
			out := lo.writer(cmd.Root().Writer)
			if cmd.Bool("json") {
				writeJSON(out, map[string]any{"source": lo.source, "doc": s})
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s\n\n", lo.source.line())
			s.print(out)
			return nil
		},
	}
}

// field is one line of a shown doc: a name and its values.
type field struct {
	Name   string   `json:"name"`
	Values []string `json:"values"`
}

// shown is a doc as show shows it.
type shown struct {
	Ref         string `json:"ref"`
	Type        string `json:"type"`
	Name        string `json:"name"`
	Description string `json:"description,omitempty"`
	File        string `json:"file,omitempty"`
	// Project is the project that declares it, when more than one is
	// showing.
	Project   string         `json:"project,omitempty"`
	Fields    []field        `json:"fields"`
	Gaps      []gapView      `json:"gaps,omitempty"`
	Tradeoffs []tradeoffView `json:"tradeoffs,omitempty"`
	Decisions []decisionView `json:"decisions,omitempty"`
	// Dependencies is each capability a capability depends on at a lower
	// level than its own, riskiest first.
	Dependencies []dependencyView `json:"dependencies,omitempty"`
	Evidence     *evidenceView    `json:"evidence,omitempty"`
	Places       []placeView      `json:"places,omitempty"`
	Body         string           `json:"body,omitempty"`
	// Contributions are what other projects say about their part of it,
	// after its body.
	Contributions []contributionView `json:"contributions,omitempty"`
	// Implementation and Overengineering are an expected outcome's
	// examples: how meeting it might look, and what may be more than its
	// level needs.
	Implementation  []state.Example `json:"implementation,omitempty"`
	Overengineering []state.Example `json:"overengineering,omitempty"`
	gap             *gapView        // a gap shown on its own
	tradeoff        *tradeoffView   // a tradeoff shown on its own
}

type evidenceView struct {
	Implements []placeView `json:"implements"`
	Verifies   []placeView `json:"verifies"`
}

// evidenceOf is a doc's evidence, each place labelled with its project when
// it's in more than one's.
func evidenceOf(e combine.Evidence) *evidenceView {
	several := inSeveral(e.Implements, e.Verifies)
	return &evidenceView{Implements: labelled(e.Implements, several), Verifies: labelled(e.Verifies, several)}
}

func (s *shown) add(name string, values ...string) {
	var kept []string
	for _, v := range values {
		if v != "" {
			kept = append(kept, v)
		}
	}
	if len(kept) > 0 {
		s.Fields = append(s.Fields, field{Name: name, Values: kept})
	}
}

func prefixed(prefix string, ids []string) []string {
	out := make([]string, len(ids))
	for i, id := range ids {
		out[i] = prefix + id
	}
	return out
}

// contributionView is one project's contribution to a doc another declares.
type contributionView struct {
	Project string `json:"project"`
	Body    string `json:"body"`
}

// contributionsOf is the contributions to a doc from the projects other than
// the one that declares it.
func contributionsOf(d combine.Doc) []contributionView {
	var out []contributionView
	for _, w := range d.From {
		if w.Project != d.Project {
			out = append(out, contributionView{Project: w.Project, Body: strings.TrimSpace(w.Body)})
		}
	}
	return out
}

// contributors is the names of the projects that contribute to a doc.
func contributors(p *combine.Product, cs []contributionView) []string {
	out := make([]string, len(cs))
	for i, c := range cs {
		out[i] = projectName(p, c.Project)
	}
	return out
}

// showOf finds what ref names and puts it together for show.
func showOf(p *combine.Product, ref string) (*shown, error) {
	if state.IsOutcomeRef(ref) {
		return showOutcome(p, ref)
	}
	r, ok := parseRef(ref)
	if !ok {
		return nil, fmt.Errorf("%q isn't a reference: write <type>:<id>, such as capability:room-booking", ref)
	}
	notFound := fmt.Errorf("%s isn't showing", ref)
	if r.Key != "" {
		return nil, fmt.Errorf("%s names a gap, tradeoff or decision the old way: each is a doc of its own now, such as gap:%s", ref, r.Key)
	}
	switch r.Type {
	case state.TypeGap, state.TypeTradeoff, state.TypeDecision:
		return showOpen(p, r)
	case typeQuality:
		return showQuality(p, r.ID)
	case state.TypeCapability:
		c := p.Capability(r.ID)
		if c == nil {
			return nil, notFound
		}
		s := docShown(c.Doc, r.Type, ref)
		s.add("stability", levelName(c.Stability))
		s.Contributions = contributionsOf(c.Doc)
		s.add("contributed by", contributors(p, s.Contributions)...)
		if c.Feature != nil {
			s.add("feature", "feature:"+*c.Feature)
		}
		s.add("solves", prefixed("problem:", c.Solves)...)
		s.add("used by", prefixed("persona:", c.UsedBy)...)
		s.add("serves", prefixed("persona:", c.Personas)...)
		s.add("initiatives", prefixed("initiative:", c.Initiatives)...)
		var rules []string
		for _, key := range c.Rules {
			standing := ""
			if rule := p.Rule(key); rule != nil {
				standing = " (" + string(derive.RuleStandingOf(c, rule)) + ")"
			}
			rules = append(rules, "rule:"+key+standing)
		}
		s.add("rules", rules...)
		var constraints []string
		for _, id := range c.Constraints {
			standing := ""
			if cn := p.Constraint(id); cn != nil {
				standing = " (" + string(derive.ConstraintStandingOf(c, cn)) + ")"
			}
			constraints = append(constraints, "constraint:"+id+standing)
		}
		s.add("constraints", constraints...)
		s.add("concepts", prefixed("concept:", c.Concepts)...)
		s.add("depends on", leveled(p, c.DependsOn)...)
		s.add("depended on by", leveled(p, c.DependedOnBy)...)
		s.add("built by", c.BuiltBy...)
		s.add("archetypes", prefixed("archetype:", c.Archetypes)...)
		s.items(p, c.Gaps, c.Tradeoffs, c.Decisions)
		s.Dependencies = dependencyViews(derive.UnstableDependenciesOf(p, c))
		s.Evidence = evidenceOf(c.Evidence)
		return s, nil
	case state.TypeRule:
		rule := p.Rule(r.ID)
		if rule == nil {
			return nil, notFound
		}
		s := docShown(rule.Doc, r.Type, ref)
		if len(rule.From) > 0 && rule.From[0].Why != nil {
			s.add("why", oneLine(*rule.From[0].Why, 1000))
		}
		s.add("respects", prefixed("constraint:", rule.Respects)...)
		s.add("followed by", prefixed("capability:", rule.Capabilities)...)
		s.add("concepts", prefixed("concept:", rule.Concepts)...)
		s.add("gaps affecting it", prefixed("gap:", rule.Gaps)...)
		s.Evidence = evidenceOf(rule.Evidence)
		return s, nil
	case state.TypeConcept:
		c := p.Concept(r.ID)
		if c == nil {
			return nil, notFound
		}
		s := docShown(c.Doc, r.Type, ref)
		s.add("used by", prefixed("capability:", c.Capabilities)...)
		s.add("rules", prefixed("rule:", c.Rules)...)
		for _, f := range c.From {
			for _, cw := range f.ConfusedWith {
				what := ""
				switch {
				case cw.Concept != nil:
					what = "concept:" + *cw.Concept
				case cw.Term != nil:
					what = *cw.Term
				}
				s.add("confused with", what+": "+oneLine(cw.Summary, 200))
			}
		}
		return s, nil
	case state.TypeArea:
		a := p.Area(r.ID)
		if a == nil {
			return nil, notFound
		}
		s := docShown(a.Doc, r.Type, ref)
		s.add("features", prefixed("feature:", a.Features)...)
		s.items(p, nil, a.Tradeoffs, a.Decisions)
		return s, nil
	case state.TypeFeature:
		f := p.Feature(r.ID)
		if f == nil {
			return nil, notFound
		}
		s := docShown(f.Doc, r.Type, ref)
		if f.Area != nil {
			s.add("area", "area:"+*f.Area)
		}
		for _, cl := range f.Solves {
			// One field each, since how can have commas.
			v := "problem:" + cl.Problem
			if cl.How != nil {
				v += ": " + oneLine(*cl.How, 1000)
			}
			if len(cl.Through) > 0 {
				v += " (through " + strings.Join(prefixed("capability:", cl.Through), ", ") + ")"
			}
			s.add("solves", v)
		}
		var caps []string
		for _, id := range f.Capabilities {
			if c := p.Capability(id); c != nil {
				caps = append(caps, fmt.Sprintf("capability:%s (%s)", id, c.Stability))
			} else {
				caps = append(caps, "capability:"+id)
			}
		}
		s.add("capabilities", caps...)
		s.items(p, nil, f.Tradeoffs, f.Decisions)
		return s, nil
	case state.TypePersona:
		pe := p.Persona(r.ID)
		if pe == nil {
			return nil, notFound
		}
		s := docShown(pe.Doc, r.Type, ref)
		if pe.Role != nil {
			s.add("role", *pe.Role)
		}
		if pe.Title != nil {
			s.add("title", *pe.Title)
		}
		s.add("problems", prefixed("problem:", pe.Problems)...)
		s.add("uses", prefixed("capability:", pe.Capabilities)...)
		s.add("features", prefixed("feature:", pe.Features)...)
		s.add("initiatives", prefixed("initiative:", pe.Initiatives)...)
		s.items(p, nil, nil, pe.Decisions)
		return s, nil
	case state.TypeConstraint:
		cn := p.Constraint(r.ID)
		if cn == nil {
			return nil, notFound
		}
		s := docShown(cn.Doc, r.Type, ref)
		if cn.Source != nil {
			s.add("source", *cn.Source)
		}
		for _, rf := range cn.References {
			// One field each, since a reference's name can have commas.
			if rf.URL != nil {
				s.add("reference", rf.Name+" ("+*rf.URL+")")
			} else {
				s.add("reference", rf.Name)
			}
		}
		if len(cn.From) > 0 && cn.From[0].Why != nil {
			s.add("why", oneLine(*cn.From[0].Why, 1000))
		}
		s.add("problems", prefixed("problem:", cn.Problems)...)
		var followers []string
		for _, c := range derive.CapabilitiesByID(p, cn.Capabilities) {
			followers = append(followers, "capability:"+c.ID+" ("+string(derive.ConstraintStandingOf(c, cn))+")")
		}
		s.add("followed by", followers...)
		s.add("respected by", slices.Concat(prefixed("rule:", cn.Rules),
			prefixed("mechanism:", cn.Mechanisms), prefixed("component:", cn.Components))...)
		s.add("gaps affecting it", prefixed("gap:", cn.Gaps)...)
		s.items(p, nil, nil, cn.Decisions)
		s.Evidence = evidenceOf(cn.Evidence)
		return s, nil
	case state.TypeProblem:
		pr := p.Problem(r.ID)
		if pr == nil {
			return nil, notFound
		}
		s := docShown(pr.Doc, r.Type, ref)
		s.add("personas", prefixed("persona:", pr.Personas)...)
		for _, sol := range pr.Features {
			v := "feature:" + sol.Feature
			if sol.How != nil {
				v += ": " + oneLine(*sol.How, 1000)
			}
			s.add("solved by", v)
		}
		s.add("capabilities", prefixed("capability:", pr.Capabilities)...)
		var constraints []string
		for _, on := range derive.ProblemConstraints(p, pr) {
			standing := " (kept to by " + strings.Join(on.KeptBy, ", ") + ")"
			if on.Unaddressed() {
				standing = " (nothing solving it keeps to it)"
			}
			constraints = append(constraints, "constraint:"+on.Constraint.ID+standing)
		}
		s.add("subject to", constraints...)
		s.items(p, nil, nil, pr.Decisions)
		return s, nil
	case state.TypeInitiative:
		in := p.Initiative(r.ID)
		if in == nil {
			return nil, notFound
		}
		s := docShown(in.Doc, r.Type, ref)
		s.add("capabilities", prefixed("capability:", in.Capabilities)...)
		s.add("features", prefixed("feature:", in.Features)...)
		s.add("personas", prefixed("persona:", in.Personas)...)
		return s, nil
	case state.TypeMechanism, state.TypeComponent:
		t := p.Technical(ref)
		if t == nil {
			return nil, notFound
		}
		s := docShown(t.Doc, r.Type, ref)
		if t.Kind == combine.KindMechanism {
			s.add("applies", "every capability the "+t.Applies+" serves")
			s.add("respects", prefixed("constraint:", t.Respects)...)
		} else {
			if t.Within != "" {
				s.add("within", "component:"+t.Within)
			}
			if t.Archetype != "" {
				is := "archetype:" + t.Archetype
				if t.Is == "" {
					is += " (from component:" + t.Within + ")"
				}
				s.add("is", is)
			}
			s.add("parts", prefixed("component:", t.Parts)...)
			s.add("capabilities", prefixed("capability:", t.Capabilities)...)
			s.add("respects", prefixed("constraint:", t.Respects)...)
			s.add("gaps in its parts", partGaps(p, t)...)
		}
		s.add("meets", t.Meets...)
		s.items(p, t.Gaps, t.Tradeoffs, t.Decisions)
		s.Evidence = evidenceOf(t.Evidence)
		return s, nil
	case state.TypeArchetype:
		a := p.Archetype(r.ID)
		if a == nil {
			return nil, notFound
		}
		s := docShown(a.Doc, r.Type, ref)
		s.add("components", prefixed("component:", a.Components)...)
		s.add("builds", prefixed("capability:", a.Capabilities)...)
		return s, nil
	}
	return nil, fmt.Errorf("%s isn't a type of doc: it's one of area, feature, capability, rule, concept, persona, problem, constraint, initiative, mechanism, component, archetype, gap, tradeoff, decision, or the rubric's quality or outcome", r.Type)
}

// partGaps is the gaps on a component's parts, and on theirs, so what's
// missing inside a big component shows on it.
func partGaps(p *combine.Product, t *combine.Technical) []string {
	var out []string
	seen := map[string]bool{t.ID: true}
	var walk func(parts []string)
	walk = func(parts []string) {
		for _, id := range parts {
			part := p.Technical(state.DocRef(state.TypeComponent, id))
			if part == nil || seen[id] {
				continue
			}
			seen[id] = true
			for _, g := range gapsOf(p, part.Gaps) {
				out = append(out, gapViewOf(p, g).ID)
			}
			walk(part.Parts)
		}
	}
	walk(t.Parts)
	return out
}

// docShown starts a shown doc with what every doc has.
func docShown(d combine.Doc, typ, ref string) *shown {
	return &shown{Ref: ref, Type: typ, Name: d.Name, Description: d.Description, File: d.File, Project: d.Project, Fields: []field{}, Body: strings.TrimSpace(d.Body)}
}

// items adds a doc's gaps, riskiest first, its tradeoffs and its open
// decisions, by their IDs.
func (s *shown) items(p *combine.Product, gaps, tradeoffs, decisions []string) {
	for _, g := range gapsOf(p, gaps) {
		s.Gaps = append(s.Gaps, gapViewOf(p, g))
	}
	for _, t := range tradeoffsOf(p, tradeoffs) {
		s.Tradeoffs = append(s.Tradeoffs, tradeoffViewOf(t))
	}
	s.Decisions = decisionViews(p, derive.DecisionsByID(p, decisions))
}

// showOpen shows a gap, tradeoff or decision, with the docs it's on.
func showOpen(p *combine.Product, r state.Ref) (*shown, error) {
	ref := state.DocRef(r.Type, r.ID)
	switch r.Type {
	case state.TypeGap:
		if g := p.Gap(r.ID); g != nil {
			v := gapViewOf(p, g)
			s := docShown(g.Doc, r.Type, ref)
			s.gap = &v
			s.add("kind", g.Kind)
			s.add("on", g.On...)
			s.add("ratings", v.ratings())
			s.add("risk", fmt.Sprintf("%d (%s)", v.Risk, v.Verdict))
			s.add("affects", v.Affects...)
			for _, on := range derive.RiskOf(p, g).On {
				s.add("scores", fmt.Sprintf("%d on capability:%s (%s)", on.Score, on.Capability.ID, on.Capability.Stability))
			}
			s.Decisions = decisionViews(p, derive.DecisionsAffecting(p, ref))
			s.Places = v.Places
			s.Gaps = []gapView{v}
			return s, nil
		}
	case state.TypeTradeoff:
		if t := p.Tradeoff(r.ID); t != nil {
			v := tradeoffViewOf(t)
			s := docShown(t.Doc, r.Type, ref)
			s.tradeoff = &v
			s.add("kind", t.Kind)
			s.add("on", t.On...)
			if t.Benefit != nil {
				s.add("benefit", oneLine(*t.Benefit, 1000))
			}
			s.add("drawback", oneLine(t.Drawback, 1000))
			s.add("affects", v.Affects...)
			s.Decisions = decisionViews(p, derive.DecisionsAffecting(p, ref))
			s.Places = v.Places
			s.Tradeoffs = []tradeoffView{v}
			return s, nil
		}
	case state.TypeDecision:
		if d := p.Decision(r.ID); d != nil {
			v := decisionViewOf(p, d)
			s := docShown(d.Doc, r.Type, ref)
			s.add("kind", d.Kind)
			s.add("on", d.On...)
			s.add("question", oneLine(d.Question, 1000))
			if r := v.ratingsText(); r != "" {
				s.add("ratings", r)
			}
			s.add("affects", v.Affects...)
			for _, on := range derive.Covers(p, d.On) {
				s.add("counts on", fmt.Sprintf("capability:%s (%s)", on.ID, on.Stability))
			}
			s.Decisions = []decisionView{v}
			return s, nil
		}
	}
	return nil, fmt.Errorf("%s isn't showing", ref)
}

func (s *shown) print(out io.Writer) {
	_, _ = fmt.Fprintf(out, "%s   %s\n", s.Ref, s.Name)
	if s.Project != "" {
		_, _ = fmt.Fprintf(out, "declared in %s\n", s.Project)
	}
	if s.Description != "" {
		_, _ = fmt.Fprintf(out, "%s\n", oneLine(s.Description, 2000))
	}
	_, _ = fmt.Fprintln(out)
	tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	for _, f := range s.Fields {
		_, _ = fmt.Fprintf(tw, "  %s\t%s\n", f.Name, strings.Join(f.Values, ", "))
	}
	if s.File != "" {
		_, _ = fmt.Fprintf(tw, "  file\t%s\n", s.File)
	}
	_ = tw.Flush()
	if s.gap == nil && len(s.Gaps) > 0 {
		_, _ = fmt.Fprintln(out, "\nGaps, riskiest first")
		tw = tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		for _, g := range s.Gaps {
			_, _ = fmt.Fprintf(tw, "  %s\t%s\t%s\t%s\n", g.ID, g.Name, g.ratings(), g.riskText())
		}
		_ = tw.Flush()
	}
	if len(s.Dependencies) > 0 {
		_, _ = fmt.Fprintln(out, "\nDepends on less stable capabilities")
		tw = tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		for _, d := range s.Dependencies {
			_, _ = fmt.Fprintf(tw, "  %s\t%s\trisk %d (%s)\n", d.Capability, levelName(d.Stability), d.Score, d.Verdict)
		}
		_ = tw.Flush()
	}
	if s.tradeoff == nil && len(s.Tradeoffs) > 0 {
		_, _ = fmt.Fprintln(out, "\nTradeoffs")
		tw = tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		for _, t := range s.Tradeoffs {
			_, _ = fmt.Fprintf(tw, "  %s\t%s\n", t.ID, t.Name)
		}
		_ = tw.Flush()
	}
	if len(s.Decisions) > 0 && s.Type != state.TypeDecision {
		_, _ = fmt.Fprintln(out, "\nOpen decisions")
		for _, d := range s.Decisions {
			_, _ = fmt.Fprintf(out, "  %s: %s\n", d.ID, oneLine(d.Question, 200))
			if r := d.ratingsText(); r != "" {
				_, _ = fmt.Fprintf(out, "    %s\n", r)
			}
		}
	}
	if e := s.Evidence; e != nil && len(e.Implements)+len(e.Verifies) > 0 {
		_, _ = fmt.Fprintln(out, "\nEvidence")
		printPlaces(out, "implements", e.Implements)
		printPlaces(out, "verifies", e.Verifies)
	}
	if len(s.Places) > 0 {
		_, _ = fmt.Fprintln(out, "\nMarked in the code")
		printPlaces(out, "at", s.Places)
	}
	printExamples(out, s.Implementation, s.Overengineering)
	if s.Body != "" {
		_, _ = fmt.Fprintf(out, "\n%s\n", s.Body)
	}
	for _, c := range s.Contributions {
		_, _ = fmt.Fprintf(out, "\nFrom %s\n\n%s\n", c.Project, c.Body)
	}
}

// leveled returns capabilities, by ID, as references with their levels,
// such as capability:index-a-project (prototype).
func leveled(p *combine.Product, ids []string) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		ref := state.DocRef(state.TypeCapability, id)
		if c := p.Capability(id); c != nil {
			ref += " (" + c.Stability + ")"
		}
		out = append(out, ref)
	}
	return out
}

func printPlaces(out io.Writer, verb string, places []placeView) {
	for _, p := range places {
		if p.Project != "" {
			_, _ = fmt.Fprintf(out, "  %s  %s  (%s)\n", verb, lines(p.Place), p.Project)
			continue
		}
		_, _ = fmt.Fprintf(out, "  %s  %s\n", verb, lines(p.Place))
	}
}

// lines is where a place is, as file:line, or file:line-end for a block.
func lines(p state.Place) string {
	if p.End > p.Line {
		return fmt.Sprintf("%s:%d-%d", p.File, p.Line, p.End)
	}
	return fmt.Sprintf("%s:%d", p.File, p.Line)
}
