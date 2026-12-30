package commands

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"io"
	"slices"
	"strings"
	"text/tabwriter"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// statusSteps and statusRiskiest are how many steps and risks status lists:
// the few that matter most, as the Overview shows them.
const (
	statusSteps    = 10
	statusRiskiest = 5
)

// StatusCommand shows maturity, readiness and its steps, at a glance.
// docqet:implements capability:view-readiness capability:find-the-next-step
func StatusCommand() *cli.Command {
	return &cli.Command{
		Name:         "status",
		Category:     reading,
		ArgValidator: maxArgs(0),
		Usage:        "Maturity, readiness and its steps, at a glance (Prototype)",
		Description: `Prototype. Shows readiness, with its three parts in points (short of GA,
outcomes unmet and what's at stake) and what drags it most, maturity and
exposure, then the same for each part one level below: areas and personas, an area's or a persona's features, or a
feature's capabilities. Then the steps that would raise readiness most, and
the riskiest gaps and open decisions. --for narrows it to what a reference
names, as the UI's pages do, such as --for feature:room-search, and several
references, comma-separated, to what they share.`,
		Flags: withSourceFlags(
			&cli.StringFlag{Name: "initiative", Usage: "only initiative `ID`, or what's in any (any) or none (none)"},
			&cli.StringFlag{Name: "for", Usage: "only for `REF`, such as persona:front-desk-clerk"},
		),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			lo, err := readHere(ctx, cmd, cmd.String("initiative"))
			if err != nil {
				return err
			}
			s, err := statusOf(lo.view, lo.keyIn(cmd.String("for")))
			if err != nil {
				return err
			}
			s.Initiative = cmd.String("initiative")
			if cmd.Bool("json") {
				writeJSON(lo.writer(cmd.Root().Writer), map[string]any{"source": lo.source, "status": s})
				return nil
			}
			_, _ = fmt.Fprintf(cmd.Root().Writer, "%s\n\n", lo.source.line())
			return s.print(cmd.Root().Writer, lo.writer)
		},
	}
}

// statusView is what status shows: the figures of what it's for, the same
// for each of its parts, its steps and its riskiest gaps and decisions.
type statusView struct {
	For        string `json:"for,omitempty"`
	Initiative string `json:"initiative,omitempty"`
	figuresView
	// Levels is how many capabilities it counts at each level, drafts among them.
	Levels     map[string]int `json:"levels"`
	Breakdowns []breakdown    `json:"breakdowns"`
	Steps      []stepView     `json:"steps"`
	// MoreSteps is how many steps there are past those listed.
	MoreSteps int            `json:"moreSteps"`
	Gaps      map[string]int `json:"gaps"`
	Decisions map[string]int `json:"decisions"`
	Riskiest  []riskyView    `json:"riskiest"`
	// Findings are the project's, failing and advisory, shown only for the whole product.
	Findings *findingCounts `json:"findings,omitempty"`
}

// figuresView is readiness, maturity and exposure, as the server works them
// out. Each is nil with nothing started. LevelsToGo, OutcomesUnmet and
// AtStake are what's missing from 100% readiness, in points, unrounded, and
// Drag what drags it down most, nil with nothing missing.
type figuresView struct {
	Readiness     *int      `json:"readiness"`
	Band          string    `json:"band,omitempty"`
	LevelsToGo    *float64  `json:"levelsToGo"`
	OutcomesUnmet *float64  `json:"outcomesUnmet"`
	AtStake       *float64  `json:"atStake"`
	Drag          *dragView `json:"drag"`
	Maturity      *int      `json:"maturity"`
	Level         string    `json:"maturityBand,omitempty"`
	Exposure      *int      `json:"exposure"`
	Verdict       string    `json:"exposureVerdict,omitempty"`
	// Capabilities is how many it counts, drafts among them.
	Capabilities int `json:"capabilities"`
}

// dragView is what drags a readiness down most: the largest of its three
// parts (levels-to-go, outcomes-unmet or at-stake), its size in points, and
// within it the capability, gap or decision that would give back most on its
// own, by reference, with the readiness it would give back. Ref is empty
// when nothing in the part would give anything back.
type dragView struct {
	Part      string  `json:"part"`
	Points    float64 `json:"points"`
	Ref       string  `json:"ref,omitempty"`
	GivesBack float64 `json:"givesBack"`
}

// breakdown is the same figures for each part of one kind, least ready first.
type breakdown struct {
	By   string         `json:"by"`
	Rows []breakdownRow `json:"rows"`
}

type breakdownRow struct {
	Ref  string `json:"ref"`
	Name string `json:"name"`
	figuresView
}

// stepView is one step, in words: what would be done, and what it adds.
type stepView struct {
	Kind string  `json:"kind"`
	Does string  `json:"does"`
	Gain float64 `json:"gain"`
	// Band is the readiness quarter it would move into, when it moves.
	Band string `json:"band,omitempty"`
}

// riskyView is one gap or open decision among the riskiest.
type riskyView struct {
	Ref     string `json:"ref"`
	Name    string `json:"name"`
	Ratings string `json:"ratings"`
	Risk    int    `json:"risk"`
	Verdict string `json:"verdict"`
}

type findingCounts struct {
	Failing  int `json:"failing"`
	Advisory int `json:"advisory"`
}

// statusOf works out the status of what ref names, or of the whole product
// with ref "", the way the server's status read does.
func statusOf(v *services.View, ref string) (statusView, error) {
	p := v.Product
	capabilities := p.Capabilities
	if ref != "" {
		within, err := v.Within(ref)
		if err != nil {
			if errors.Is(err, services.ErrInvalidScope) {
				return statusView{}, errors.New(strings.TrimPrefix(err.Error(), services.ErrInvalidScope.Error()+": "))
			}
			return statusView{}, err
		}
		capabilities = within
	}
	readiness := derive.ReadinessOf(p, capabilities, derive.ByStep)
	s := statusView{
		For:         ref,
		figuresView: figuresOf(p, capabilities, readiness),
		Levels:      map[string]int{combine.Draft: 0},
		Breakdowns:  []breakdown{},
		Steps:       []stepView{},
		Gaps:        verdictCounts(readiness.Gaps.Counts),
		Decisions:   verdictCounts(readiness.Decisions.Counts),
		Riskiest:    riskiestOf(p, readiness, capabilities),
	}
	s.Decisions["unrated"] = readiness.Decisions.Unrated
	for _, l := range state.Levels {
		s.Levels[l] = 0
	}
	for _, c := range capabilities {
		s.Levels[c.Stability]++
	}
	for i, st := range readiness.Steps {
		if i == statusSteps {
			s.MoreSteps = len(readiness.Steps) - statusSteps
			break
		}
		s.Steps = append(s.Steps, stepViewOf(st))
	}
	for _, by := range partsBelow(v, ref) {
		b, err := breakdownOf(v, ref, by)
		if err != nil {
			return statusView{}, err
		}
		if len(b.Rows) > 0 {
			s.Breakdowns = append(s.Breakdowns, b)
		}
	}
	if ref == "" {
		s.Findings = &findingCounts{}
		for _, f := range p.Findings {
			if state.Advisory(f.Type) {
				s.Findings.Advisory++
			} else {
				s.Findings.Failing++
			}
		}
	}
	return s, nil
}

// figuresOf is the figures of some capabilities, whose readiness is r: each
// a plain average over them, as everywhere else.
func figuresOf(p *combine.Product, capabilities []*combine.Capability, r derive.Readiness) figuresView {
	f := figuresView{
		Readiness:     r.Percent,
		LevelsToGo:    r.LevelsToGo,
		OutcomesUnmet: r.OutcomesUnmet,
		AtStake:       r.AtStake,
		Drag:          dragViewOf(r.Drag),
		Capabilities:  len(capabilities),
	}
	if b := r.Band(); b != nil {
		f.Band = b.Name
	}
	if m := derive.CapabilitiesMaturity(p, capabilities); m != nil {
		f.Maturity, f.Level = &m.Percent, m.Band.Name
	}
	if r.Exposure.Score != nil {
		score := int(*r.Exposure.Score + 0.5)
		f.Exposure = &score
		if r.Exposure.Band != nil {
			f.Verdict = string(*r.Exposure.Band)
		}
	}
	return f
}

func dragViewOf(d *derive.Drag) *dragView {
	if d == nil {
		return nil
	}
	v := &dragView{Part: string(d.Part), Points: d.Points, GivesBack: d.GivesBack}
	switch {
	case d.Capability != nil:
		v.Ref = state.DocRef(state.TypeCapability, d.Capability.ID)
	case d.Gap != nil:
		v.Ref = derive.GapRef(d.Gap)
	case d.Decision != nil:
		v.Ref = state.DocRef(state.TypeDecision, d.Decision.ID)
	}
	return v
}

func verdictCounts(counts map[derive.Verdict]int) map[string]int {
	out := map[string]int{}
	for _, v := range derive.Verdicts {
		out[string(v)] = counts[v]
	}
	return out
}

// partsBelow is the kinds of part one level below what ref names, as the
// UI breaks it down: areas and personas for the whole product, with each
// project first when there are several, areas for a project, features for
// an area, persona, problem or initiative, capabilities for a
// feature, and nothing for a capability. Several references break down as
// the finest of them.
func partsBelow(v *services.View, ref string) []string {
	if ref == "" {
		parts := []string{"area", state.TypePersona}
		if len(v.Projects) > 1 {
			parts = append([]string{"project"}, parts...)
		}
		return parts
	}
	finest := 0
	kinds := []string{"area", state.TypeFeature, state.TypeCapability}
	for one := range strings.SplitSeq(ref, ",") {
		r, _ := state.ParseRef(strings.TrimSpace(one))
		switch r.Type {
		case state.TypeArea, state.TypePersona, state.TypeProblem, state.TypeInitiative:
			finest = max(finest, 1)
		case state.TypeFeature:
			finest = max(finest, 2)
		case state.TypeCapability:
			finest = 3
		}
	}
	if finest == 3 {
		return nil
	}
	return []string{kinds[finest]}
}

// breakdownOf is the figures of each part of kind by within what ref
// names, each read as the UI reads a breakdown's row: the capabilities ref
// and the part share. Parts sharing none are left out.
func breakdownOf(v *services.View, ref, by string) (breakdown, error) {
	p := v.Product
	type part struct{ ref, name string }
	var parts []part
	switch by {
	case "project":
		for _, pr := range v.Projects {
			parts = append(parts, part{"project:" + pr.ID, pr.Name})
		}
	case "area":
		for _, a := range p.Areas {
			parts = append(parts, part{state.DocRef(state.TypeArea, a.ID), a.Name})
		}
	case state.TypePersona:
		for _, x := range p.Personas {
			parts = append(parts, part{state.DocRef(state.TypePersona, x.ID), x.Name})
		}
	case state.TypeFeature:
		for _, f := range p.Features {
			parts = append(parts, part{state.DocRef(state.TypeFeature, f.ID), f.Name})
		}
	case state.TypeCapability:
		for _, c := range p.Capabilities {
			parts = append(parts, part{state.DocRef(state.TypeCapability, c.ID), c.Name})
		}
	}
	b := breakdown{By: by, Rows: []breakdownRow{}}
	for _, x := range parts {
		scope := x.ref
		if ref != "" {
			scope = ref + "," + x.ref
		}
		caps, err := v.Within(scope)
		if err != nil {
			return breakdown{}, err
		}
		if len(caps) == 0 {
			continue
		}
		b.Rows = append(b.Rows, breakdownRow{Ref: x.ref, Name: x.name, figuresView: figuresOf(p, caps, derive.ReadinessOf(p, caps, derive.ByStep))})
	}
	// Least ready first, and those with nothing started last.
	slices.SortStableFunc(b.Rows, func(a, c breakdownRow) int {
		switch {
		case a.Readiness == nil && c.Readiness == nil:
			return 0
		case a.Readiness == nil:
			return 1
		case c.Readiness == nil:
			return -1
		}
		return *a.Readiness - *c.Readiness
	})
	return b, nil
}

// stepViewOf says what a step would do, in a few words. Readiness's own
// steps are each one promotion, gap or decision: the rolled-up kinds are
// only ever a part's.
func stepViewOf(st derive.Step) stepView {
	s := stepView{Kind: string(st.Kind), Gain: st.Gain}
	if st.Band != nil {
		s.Band = st.Band.Name
	}
	switch st.Kind {
	case derive.Promote:
		s.Does = fmt.Sprintf("Promote %s to %s", state.DocRef(state.TypeCapability, st.Capability.ID), levelName(st.To))
	case derive.Close:
		s.Does = "Close " + derive.GapRef(st.Gap)
	case derive.Answer:
		s.Does = "Answer " + state.DocRef(state.TypeDecision, st.Decision.ID)
	}
	return s
}

// riskiestOf is the riskiest gaps and rated open decisions on some
// capabilities, each scored as it's shown everywhere else, riskiest first.
// A gap only on drafts there puts nothing at stake, so it's left out.
func riskiestOf(p *combine.Product, r derive.Readiness, capabilities []*combine.Capability) []riskyView {
	out := []riskyView{}
	for _, item := range r.Gaps.Items {
		if item.Score == 0 {
			continue
		}
		g := gapViewOf(p, item.Gap)
		out = append(out, riskyView{Ref: g.ID, Name: g.Name, Ratings: g.ratings(), Risk: g.Risk, Verdict: g.Verdict})
	}
	seen := map[string]bool{}
	for _, c := range capabilities {
		if c.Stability == combine.Draft {
			continue
		}
		for _, d := range derive.DecisionsOn(p, c) {
			if seen[d.ID] {
				continue
			}
			seen[d.ID] = true
			dv := decisionViewOf(p, d)
			if dv.Risk == nil {
				continue
			}
			out = append(out, riskyView{Ref: dv.ID, Name: d.Name, Ratings: *dv.Impact + ", " + *dv.Likelihood + ", " + *dv.Reach, Risk: *dv.Risk, Verdict: dv.Verdict})
		}
	}
	slices.SortStableFunc(out, func(a, b riskyView) int { return b.Risk - a.Risk })
	return out[:min(len(out), statusRiskiest)]
}

// print writes the status as text to out. own names this project's docs
// by their IDs, as lo.writer does, before each table lines up its columns.
func (s statusView) print(out io.Writer, own func(io.Writer) io.Writer) error {
	// table is a table of lines, aligned once it's flushed.
	table := func() (*tabwriter.Writer, io.Writer) {
		tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		return tw, own(tw)
	}
	text := own(out)
	if s.For != "" {
		_, _ = fmt.Fprintf(text, "For %s\n", s.For)
	}
	if s.Initiative != "" {
		_, _ = fmt.Fprintf(text, "In initiative %s\n", s.Initiative)
	}
	if s.For != "" || s.Initiative != "" {
		_, _ = fmt.Fprintln(text)
	}
	tw, w := table()
	_, _ = fmt.Fprintf(w, "Readiness\t%s\n", s.missingText())
	if s.Drag != nil {
		_, _ = fmt.Fprintf(w, "Drags most\t%s\n", s.Drag.text(s.partPoints()[derive.DragPart(s.Drag.Part)]))
	}
	_, _ = fmt.Fprintf(w, "Maturity\t%s\n", s.maturityText())
	_, _ = fmt.Fprintf(w, "Exposure\t%s\n", s.exposureText())
	_, _ = fmt.Fprintf(w, "Capabilities\t%s\n", s.levelsText())
	if s.Findings != nil {
		_, _ = fmt.Fprintf(w, "Findings\t%d failing, %d advisory\n", s.Findings.Failing, s.Findings.Advisory)
	}
	if err := tw.Flush(); err != nil {
		return err
	}

	for _, b := range s.Breakdowns {
		_, _ = fmt.Fprintf(text, "\nBy %s, least ready first\n", b.By)
		tw, w = table()
		_, _ = fmt.Fprintf(w, "  \tReadiness\tMaturity\tExposure\tCapabilities\n")
		for _, r := range b.Rows {
			_, _ = fmt.Fprintf(w, "  %s\t%s\t%s\t%s\t%d\n", r.Ref, r.readinessText(), r.maturityText(), r.exposureText(), r.Capabilities)
		}
		if err := tw.Flush(); err != nil {
			return err
		}
	}

	_, _ = fmt.Fprintf(text, "\nSteps, most first\n")
	if len(s.Steps) == 0 {
		_, _ = fmt.Fprintf(text, "  None: nothing open would raise readiness.\n")
	}
	tw, w = table()
	for _, st := range s.Steps {
		if st.Band != "" {
			_, _ = fmt.Fprintf(w, "  +%.1f\t%s\tto %s\n", st.Gain, st.Does, st.Band)
			continue
		}
		_, _ = fmt.Fprintf(w, "  +%.1f\t%s\n", st.Gain, st.Does)
	}
	if err := tw.Flush(); err != nil {
		return err
	}
	if s.MoreSteps > 0 {
		_, _ = fmt.Fprintf(text, "  and %d more\n", s.MoreSteps)
	}

	_, _ = fmt.Fprintf(text, "\nExposure\n")
	tw, w = table()
	_, _ = fmt.Fprintf(w, "  Gaps\t%s\n", spreadText(s.Gaps))
	_, _ = fmt.Fprintf(w, "  Decisions\t%s, %d unrated\n", spreadText(s.Decisions), s.Decisions["unrated"])
	if err := tw.Flush(); err != nil {
		return err
	}
	if len(s.Riskiest) == 0 {
		return nil
	}
	_, _ = fmt.Fprintf(text, "\nRiskiest\n")
	tw, w = table()
	for _, r := range s.Riskiest {
		_, _ = fmt.Fprintf(w, "  %s\t%s\t%s\trisk %d (%s)\n", r.Ref, oneLine(r.Name, 60), r.Ratings, r.Risk, r.Verdict)
	}
	return tw.Flush()
}

// readinessText is the readiness, with what's at stake, in points, as a
// breakdown's row shows it.
func (f figuresView) readinessText() string {
	if f.Readiness == nil {
		return "nothing started"
	}
	text := fmt.Sprintf("%d%% %s", *f.Readiness, f.Band)
	if parts := f.partPoints(); parts != nil {
		text += fmt.Sprintf(", %d at stake", parts[derive.DragAtStake])
	}
	return text
}

// missingText is the readiness, with its three parts, in points.
func (f figuresView) missingText() string {
	parts := f.partPoints()
	if parts == nil {
		return f.readinessText()
	}
	return fmt.Sprintf("%d%% %s: %d short of GA, %d unmet, %d at stake", *f.Readiness, f.Band, parts[derive.DragLevelsToGo], parts[derive.DragOutcomesUnmet], parts[derive.DragAtStake])
}

// partPoints is what a readiness is missing, by part, in whole points that
// add up to what it's short of 100: each rounded down, then those that lost
// most rounded up. It's nil with nothing started.
// docqet:implements capability:view-readiness
func (f figuresView) partPoints() map[derive.DragPart]int {
	if f.Readiness == nil || f.LevelsToGo == nil || f.OutcomesUnmet == nil || f.AtStake == nil {
		return nil
	}
	exact := map[derive.DragPart]float64{derive.DragLevelsToGo: *f.LevelsToGo, derive.DragOutcomesUnmet: *f.OutcomesUnmet, derive.DragAtStake: *f.AtStake}
	order := []derive.DragPart{derive.DragLevelsToGo, derive.DragOutcomesUnmet, derive.DragAtStake}
	points, left := map[derive.DragPart]int{}, 100-*f.Readiness
	for _, part := range order {
		points[part] = int(exact[part])
		left -= points[part]
	}
	slices.SortStableFunc(order, func(a, b derive.DragPart) int {
		return cmp.Compare(exact[b]-float64(points[b]), exact[a]-float64(points[a]))
	})
	for _, part := range order[:min(max(left, 0), len(order))] {
		points[part]++
	}
	return points
}

// text is the part that drags a readiness most, and what in it would give
// back most: a capability promoted to GA, a gap closed or a decision
// answered. points is the part's, rounded as the readiness's parts are.
func (d dragView) text(points int) string {
	part, does := "short of GA", d.Ref+" to GA"
	switch derive.DragPart(d.Part) {
	case derive.DragOutcomesUnmet:
		part = "unmet"
	case derive.DragAtStake:
		part = "at stake"
	}
	if derive.DragPart(d.Part) != derive.DragLevelsToGo {
		does = "closing " + d.Ref
		if strings.HasPrefix(d.Ref, state.TypeDecision+":") {
			does = "answering " + d.Ref
		}
	}
	text := fmt.Sprintf("%d %s", points, part)
	if d.Ref == "" {
		return text
	}
	return fmt.Sprintf("%s: %s gives back %.1f", text, does, d.GivesBack)
}

func (f figuresView) maturityText() string {
	if f.Maturity == nil {
		return "none yet"
	}
	return fmt.Sprintf("%d%% %s", *f.Maturity, f.Level)
}

func (f figuresView) exposureText() string {
	if f.Exposure == nil {
		return "none"
	}
	return fmt.Sprintf("%d %s", *f.Exposure, f.Verdict)
}

// levelsText is how many capabilities are at each level, highest first,
// leaving out levels with none.
func (s statusView) levelsText() string {
	var parts []string
	order := slices.Clone(state.Levels)
	slices.Reverse(order)
	order = append(order, combine.Draft)
	for _, l := range order {
		if n := s.Levels[l]; n > 0 {
			parts = append(parts, fmt.Sprintf("%d %s", n, levelName(l)))
		}
	}
	if len(parts) == 0 {
		return "none"
	}
	return strings.Join(parts, ", ")
}

// spreadText is how many fall in each verdict, worst first.
func spreadText(counts map[string]int) string {
	parts := make([]string, 0, len(derive.Verdicts))
	for _, v := range derive.Verdicts {
		parts = append(parts, fmt.Sprintf("%d %s", counts[string(v)], v))
	}
	return strings.Join(parts, ", ")
}
