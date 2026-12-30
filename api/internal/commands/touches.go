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

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/git"
	"github.com/docqet/docqet/api/internal/state"
)

// TouchesCommand lists what a set of files, or a change, is about.
// docqet:implements capability:see-what-a-change-touches
func TouchesCommand() *cli.Command {
	return &cli.Command{
		Name:      "touches",
		Category:  reading,
		Usage:     "What a set of files or a change is about",
		ArgsUsage: "[path ...]",
		Description: `Lists what the annotations in the files name, the capabilities relying on the
components they name, and each capability's level, rules, gaps, tradeoffs and
open decisions: what a change to those files has to keep. Give files or
folders, or --staged for what's staged, or --base for everything changed since
a commit, such as origin/main.`,
		Flags: withSourceFlags(
			&cli.BoolFlag{Name: "staged", Usage: "what's staged"},
			&cli.StringFlag{Name: "base", Usage: "everything changed since `REV`"},
		),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			lo, err := readHere(ctx, cmd, "")
			if err != nil {
				return err
			}
			paths, err := touchedPaths(ctx, cmd, lo.root)
			if err != nil {
				return err
			}
			t := touchesOf(lo.view.Product, lo.state, paths)
			out := lo.writer(cmd.Root().Writer)
			if cmd.Bool("json") {
				writeJSON(out, map[string]any{
					"source": lo.source, "paths": paths, "files": t.Files, "technical": t.Technical,
					"capabilities": t.Capabilities, "mechanisms": t.Mechanisms,
				})
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s\n\n", lo.source.line())
			t.print(out)
			return nil
		},
	}
}

// touchedPaths is the paths touches is about: those given, relative to the
// project's root, or what's staged, or what's changed since --base.
func touchedPaths(ctx context.Context, cmd *cli.Command, root string) ([]string, error) {
	args := cmd.Args().Slice()
	switch {
	case cmd.Bool("staged") && cmd.IsSet("base"), (cmd.Bool("staged") || cmd.IsSet("base")) && len(args) > 0:
		return nil, errors.New("give paths, --staged or --base: only one of them")
	case cmd.Bool("staged"):
		return git.Staged(ctx, root)
	case cmd.IsSet("base"):
		return git.Changed(ctx, root, cmd.String("base"))
	case len(args) == 0:
		return nil, errors.New("give the files or folders to look at, or --staged, or --base REV")
	}
	var paths []string
	for _, a := range args {
		p, err := relToRoot(root, a)
		if err != nil {
			return nil, err
		}
		paths = append(paths, p)
	}
	return paths, nil
}

// touchedAnnotation is an annotation in a file, by the lines of what it's
// on, Line to End.
type touchedAnnotation struct {
	Line int    `json:"line"`
	End  int    `json:"end"`
	Verb string `json:"verb"`
	Ref  string `json:"ref"`
	// Scope is what a rule's evidence is for, as references.
	Scope []string `json:"scope,omitempty"`
}

type touchedFile struct {
	File        string              `json:"file"`
	Annotations []touchedAnnotation `json:"annotations"`
	Findings    []string            `json:"findings,omitempty"`
}

type touchedTechnical struct {
	Ref        string   `json:"ref"`
	Applies    string   `json:"applies,omitempty"`
	ReliedOnBy []string `json:"reliedOnBy"`
	Rules      []string `json:"rules"` // the technical rules it follows
}

type touchedCapability struct {
	Ref       string   `json:"ref"`
	Name      string   `json:"name"`
	Stability string   `json:"stability"`
	Rules     []string `json:"rules"`
	// AreaRules is the rules its area follows for every feature in it.
	AreaRules []string       `json:"areaRules,omitempty"`
	Gaps      []gapView      `json:"gaps"`
	Tradeoffs []tradeoffView `json:"tradeoffs"`
	Decisions []decisionView `json:"decisions"`
}

type touches struct {
	Files        []touchedFile       `json:"files"`
	Technical    []touchedTechnical  `json:"technical"`
	Capabilities []touchedCapability `json:"capabilities"`
	// Mechanisms apply to every capability, so they're listed for any
	// change.
	Mechanisms []string `json:"mechanisms"`
}

// touchesOf works out what the files under paths, in st's project, are
// about, from p, the view st is part of.
func touchesOf(p *combine.Product, st *state.State, paths []string) touches {
	findings := st.Findings
	inPaths := func(file string) bool {
		return slices.ContainsFunc(paths, func(path string) bool { return under(file, path) })
	}
	files := map[string]*touchedFile{}
	var order []string
	fileOf := func(name string) *touchedFile {
		if f, ok := files[name]; ok {
			return f
		}
		files[name] = &touchedFile{File: name, Annotations: []touchedAnnotation{}}
		order = append(order, name)
		return files[name]
	}
	named := map[string]bool{}
	note := func(places []combine.Place, verb, ref string) {
		for _, pl := range places {
			// Another project's file can have the same path.
			if pl.Project == st.Project.ID && inPaths(pl.File) {
				f := fileOf(pl.File)
				f.Annotations = append(f.Annotations, touchedAnnotation{Line: pl.Line, End: pl.End, Verb: verb, Ref: ref, Scope: pl.Scope})
				named[ref] = true
			}
		}
	}
	evidence := func(e combine.Evidence, ref string) {
		note(e.Implements, "implements", ref)
		note(e.Verifies, "verifies", ref)
	}
	for _, c := range p.Capabilities {
		evidence(c.Evidence, state.DocRef(state.TypeCapability, c.ID))
	}
	for _, r := range p.Rules {
		evidence(r.Evidence, state.DocRef(state.TypeRule, r.ID))
	}
	for _, t := range append(append([]*combine.Technical{}, p.Mechanisms...), p.Components...) {
		evidence(t.Evidence, t.Kind+":"+t.ID)
	}
	for _, g := range p.Gaps {
		note(g.Places, "gap", derive.GapRef(g))
	}
	for _, tr := range p.Tradeoffs {
		note(tr.Places, "tradeoff", derive.TradeoffRef(tr))
	}
	// Annotations naming docs another project declares, which aren't
	// showing without the rest of the product.
	for _, e := range st.Elsewhere {
		r, _ := state.ParseRef(e.Ref)
		if (r.Type == state.TypeCapability && p.Capability(r.ID) != nil) || (r.Type == state.TypeRule && p.Rule(r.ID) != nil) {
			continue
		}
		in := func(places []state.Place) []combine.Place {
			out := make([]combine.Place, len(places))
			for i, pl := range places {
				out[i] = combine.Place{Project: st.Project.ID, Place: pl}
			}
			return out
		}
		note(in(e.Evidence.Implements), "implements", e.Ref)
		note(in(e.Evidence.Verifies), "verifies", e.Ref)
	}
	for _, pr := range findings {
		if pr.File != "" && inPaths(pr.File) && (pr.Type == state.InvalidAnnotation || pr.Subject == "") {
			f := fileOf(pr.File)
			f.Findings = append(f.Findings, fmt.Sprintf("line %d: %s", pr.Line, pr.Message))
		}
	}
	var t touches
	slices.Sort(order)
	for _, name := range order {
		f := files[name]
		slices.SortFunc(f.Annotations, func(a, b touchedAnnotation) int { return a.Line - b.Line })
		t.Files = append(t.Files, *f)
	}

	// The capabilities the change is about: those named, those a rule named is
	// about, following it themselves or through their area, those relying on a component named, and those a gap or
	// tradeoff named is on.
	touched := map[string]bool{}
	openNamed := func(gaps, tradeoffs []string) bool {
		return slices.ContainsFunc(gaps, func(id string) bool { return named[state.DocRef(state.TypeGap, id)] }) ||
			slices.ContainsFunc(tradeoffs, func(id string) bool { return named[state.DocRef(state.TypeTradeoff, id)] })
	}
	for _, c := range p.Capabilities {
		if named[state.DocRef(state.TypeCapability, c.ID)] || openNamed(c.Gaps, c.Tradeoffs) {
			touched[c.ID] = true
		}
	}
	for _, r := range p.Rules {
		if !named[state.DocRef(state.TypeRule, r.ID)] {
			continue
		}
		follow := slices.Clone(r.Capabilities)
		for _, f := range derive.FeaturesThroughArea(p, r) {
			follow = append(follow, f.Capabilities...)
		}
		for _, c := range derive.CapabilitiesByID(p, follow) {
			if c.Stability == combine.Draft && !slices.Contains(r.Capabilities, c.ID) {
				continue
			}
			for _, pl := range slices.Concat(r.Evidence.Implements, r.Evidence.Verifies) {
				if pl.Project == st.Project.ID && inPaths(pl.File) && derive.CoversCapability(p, c, pl) {
					touched[c.ID] = true
				}
			}
		}
	}
	for _, tech := range append(append([]*combine.Technical{}, p.Components...), p.Mechanisms...) {
		ref := tech.Kind + ":" + tech.ID
		follows := slices.ContainsFunc(tech.Rules, func(id string) bool { return named[state.DocRef(state.TypeRule, id)] })
		if !named[ref] && !follows && !openNamed(tech.Gaps, tech.Tradeoffs) {
			continue
		}
		tt := touchedTechnical{Ref: ref, ReliedOnBy: []string{}, Rules: prefixed("rule:", tech.Rules)}
		if tech.Kind == combine.KindMechanism {
			tt.Applies = tech.Applies
		} else {
			for _, id := range tech.Capabilities {
				touched[id] = true
				if c := p.Capability(id); c != nil {
					tt.ReliedOnBy = append(tt.ReliedOnBy, fmt.Sprintf("capability:%s (%s)", id, c.Stability))
				}
			}
		}
		t.Technical = append(t.Technical, tt)
	}
	for _, c := range p.Capabilities {
		if !touched[c.ID] {
			continue
		}
		tc := touchedCapability{
			Ref: state.DocRef(state.TypeCapability, c.ID), Name: c.Name, Stability: levelName(c.Stability),
			Rules: []string{}, Gaps: []gapView{}, Tradeoffs: []tradeoffView{},
			Decisions: decisionViews(p, derive.DecisionsByID(p, c.Decisions)),
		}
		tc.Rules = append(tc.Rules, c.Rules...)
		tc.AreaRules = derive.RulesThroughArea(p, c)
		for _, g := range gapsOf(p, c.Gaps) {
			tc.Gaps = append(tc.Gaps, gapViewOf(p, g))
		}
		for _, tr := range tradeoffsOf(p, c.Tradeoffs) {
			tc.Tradeoffs = append(tc.Tradeoffs, tradeoffViewOf(p, tr))
		}
		t.Capabilities = append(t.Capabilities, tc)
	}
	for _, m := range p.Mechanisms {
		t.Mechanisms = append(t.Mechanisms, "mechanism:"+m.ID)
	}
	return t
}

// scopeText is what a piece of evidence is for, as its annotation says it, or
// "" when it's for everything.
func scopeText(scope []string) string {
	var b strings.Builder
	for _, ref := range scope {
		b.WriteString(" scope:" + ref)
	}
	return b.String()
}

func (t touches) print(out io.Writer) {
	if len(t.Files) == 0 && len(t.Capabilities) == 0 {
		_, _ = fmt.Fprintln(out, "Nothing in these files is named in Docqet.")
	}
	for _, f := range t.Files {
		_, _ = fmt.Fprintln(out, f.File)
		for _, a := range f.Annotations {
			at := fmt.Sprint(a.Line)
			if a.End > a.Line {
				at = fmt.Sprintf("%d-%d", a.Line, a.End)
			}
			_, _ = fmt.Fprintf(out, "  %s  %s %s%s\n", at, a.Verb, a.Ref, scopeText(a.Scope))
		}
		for _, pr := range f.Findings {
			_, _ = fmt.Fprintf(out, "  finding: %s\n", pr)
		}
		_, _ = fmt.Fprintln(out)
	}
	for _, tt := range t.Technical {
		switch {
		case tt.Applies != "":
			_, _ = fmt.Fprintf(out, "%s\n  applies to every capability the %s serves\n", tt.Ref, tt.Applies)
		case len(tt.ReliedOnBy) == 0:
			_, _ = fmt.Fprintf(out, "%s\n  relied on by no capability\n", tt.Ref)
		default:
			_, _ = fmt.Fprintf(out, "%s\n  relied on by %s\n", tt.Ref, strings.Join(tt.ReliedOnBy, ", "))
		}
		if len(tt.Rules) > 0 {
			_, _ = fmt.Fprintf(out, "  follows %s\n", strings.Join(tt.Rules, ", "))
		}
		_, _ = fmt.Fprintln(out)
	}
	for _, c := range t.Capabilities {
		_, _ = fmt.Fprintf(out, "%s   %s\n", c.Ref, c.Stability)
		tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		_, _ = fmt.Fprintf(tw, "  rules\t%s\n", orNone(c.Rules))
		if len(c.AreaRules) > 0 {
			_, _ = fmt.Fprintf(tw, "  area's rules\t%s\n", strings.Join(c.AreaRules, ", "))
		}
		var gaps []string
		for _, g := range c.Gaps {
			gaps = append(gaps, fmt.Sprintf("%s (%s)", g.ID, g.ratings()))
		}
		_, _ = fmt.Fprintf(tw, "  gaps\t%s\n", orNone(gaps))
		var tradeoffs []string
		for _, tr := range c.Tradeoffs {
			tradeoffs = append(tradeoffs, tr.ID)
		}
		_, _ = fmt.Fprintf(tw, "  tradeoffs\t%s\n", orNone(tradeoffs))
		if len(c.Decisions) == 0 {
			_, _ = fmt.Fprintf(tw, "  decisions\tnone open\n")
		}
		for i, d := range c.Decisions {
			label := ""
			if i == 0 {
				label = "decisions"
			}
			_, _ = fmt.Fprintf(tw, "  %s\t%s: %s\n", label, d.ID, oneLine(d.Question, 100))
		}
		_ = tw.Flush()
		_, _ = fmt.Fprintln(out)
	}
	if len(t.Mechanisms) > 0 {
		_, _ = fmt.Fprintf(out, "Mechanisms apply to every capability: %s\n", strings.Join(t.Mechanisms, ", "))
	}
}

// orNone joins a list, or says there's none.
func orNone(list []string) string {
	if len(list) == 0 {
		return "none"
	}
	return strings.Join(list, ", ")
}
