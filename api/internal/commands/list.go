package commands

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"text/tabwriter"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/state"
)

// listKinds are what list lists, each by its plural.
var listKinds = []string{"areas", "features", "capabilities", "rules", "concepts", "entries", "personas", "problems", "initiatives", "mechanisms", "components", "archetypes", "gaps", "tradeoffs", "decisions", "qualities", "outcomes"}

// ListCommand lists docs of one kind, or gaps, tradeoffs or decisions.
// docqet:implements capability:look-up-a-doc
func ListCommand() *cli.Command {
	return &cli.Command{
		Name:      "list",
		Category:  reading,
		Usage:     "Docs of one kind, or gaps, tradeoffs or decisions",
		ArgsUsage: "<kind>",
		Description: "Kinds: " + strings.Join(listKinds, ", ") + `.
Qualities and outcomes are the stability rubric's, built into docqet; each
outcome says how many capabilities expect it and don't meet it. Filters narrow
the list as the UI's views do: --stability narrows outcomes to those a level
expects. A filter that doesn't apply to a kind is refused.`,
		ArgValidator: maxArgs(1),
		Flags: withSourceFlags(
			&cli.StringFlag{Name: "stability", Usage: "only at `LEVEL`"},
			&cli.StringFlag{Name: "initiative", Usage: "only in initiative `ID`, or in any (any) or none (none)"},
			&cli.StringFlag{Name: "area", Usage: "only in area `ID`"},
			&cli.StringFlag{Name: "for", Usage: "only what affects `REF`, such as persona:front-desk-clerk, or features and capabilities for no problem (none)"},
			&cli.StringFlag{Name: "on", Usage: "only what's on `REF`, such as component:ledger"},
			&cli.StringFlag{Name: "kind", Usage: "only rules, gaps, tradeoffs or decisions of `KIND`, product or technical"},
			&cli.StringFlag{Name: "is", Usage: "only entries that are a `CONCEPT`, such as payment-method"},
			&cli.StringFlag{Name: "within", Usage: "only entries within `ENTRY`, such as card, or within its parts"},
			&cli.StringSliceFlag{Name: "impact", Usage: "only gaps with these `IMPACTS`, such as damaging,blocking"},
			&cli.StringFlag{Name: "sort", Usage: "order by `FIELD`, such as risk"},
		),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			kind := kindOf(cmd.Args().First())
			if kind == "" {
				return fmt.Errorf("list needs a kind: one of %s", strings.Join(listKinds, ", "))
			}
			if err := listFlagsFit(cmd, kind); err != nil {
				return err
			}
			lo, err := readHere(ctx, cmd, cmd.String("initiative"))
			if err != nil {
				return err
			}
			rows, err := listRows(lo, cmd, kind)
			if err != nil {
				return err
			}
			out := lo.writer(cmd.Root().Writer)
			if cmd.Bool("json") {
				writeJSON(out, map[string]any{"source": lo.source, "kind": kind, "items": rows})
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s\n\n", lo.source.line())
			if len(rows) == 0 {
				_, _ = fmt.Fprintf(out, "No %s.\n", kind)
				return nil
			}
			tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
			for _, r := range rows {
				_, _ = fmt.Fprintf(tw, "%s\t%s\t%s\n", r.Ref, oneLine(r.Name, 60), r.Detail)
			}
			return tw.Flush()
		},
	}
}

// kindOf is the kind a word names, plural or singular, or "".
func kindOf(word string) string {
	for _, k := range listKinds {
		if word == k || word+"s" == k || strings.TrimSuffix(k, "ies")+"y" == word {
			return k
		}
	}
	return ""
}

// listFlagsFit refuses a filter that doesn't apply to kind.
func listFlagsFit(cmd *cli.Command, kind string) error {
	fits := map[string][]string{
		"stability": {"capabilities", "outcomes"},
		"for":       {"features", "capabilities", "gaps"},
		"on":        {"gaps", "tradeoffs", "decisions"},
		"kind":      {"rules", "gaps", "tradeoffs", "decisions"},
		"impact":    {"gaps"},
		"is":        {"entries"},
		"within":    {"entries"},
		"sort":      {"gaps"},
		"area":      {"features", "capabilities", "gaps", "tradeoffs", "decisions"},
	}
	for flag, kinds := range fits {
		if cmd.IsSet(flag) && !slices.Contains(kinds, kind) {
			return fmt.Errorf("--%s only narrows %s", flag, strings.Join(kinds, ", "))
		}
	}
	if f := cmd.String("for"); cmd.IsSet("for") && kind == "features" && f != forNone {
		return errors.New("--for narrows features only with none")
	}
	if cmd.IsSet("for") && kind == "gaps" && cmd.String("for") == forNone {
		return errors.New("--for none only narrows features, capabilities")
	}
	if cmd.IsSet("sort") && cmd.String("sort") != "risk" {
		return errors.New("--sort only takes risk")
	}
	if k := cmd.String("kind"); cmd.IsSet("kind") && k != state.KindProduct && k != state.KindTechnical {
		return errors.New("--kind takes product or technical")
	}
	return nil
}

// forNone is the --for that keeps only the features and capabilities that
// solve no problem: what nothing says anyone needs.
const forNone = "none"

// listRow is one item in a list.
type listRow struct {
	Ref    string `json:"ref"`
	Name   string `json:"name"`
	Detail string `json:"detail,omitempty"`
	// Item is the gap, tradeoff or decision in full, for --json.
	Item any `json:"item,omitempty"`
}

func listRows(lo local, cmd *cli.Command, kind string) ([]listRow, error) {
	p, v := lo.view.Product, lo.view
	area, on := cmd.String("area"), cmd.String("on")
	var within []*combine.Capability
	// docqet:implements capability:see-what-is-for-no-problem
	none := cmd.String("for") == forNone
	if f := cmd.String("for"); f != "" && !none {
		var err error
		if within, err = v.Within(f); err != nil {
			return nil, fmt.Errorf("--for %s: nothing it names is in this project", f)
		}
	}
	inArea, err := areaFilter(p, area)
	if err != nil {
		return nil, err
	}
	// A gap, tradeoff or decision is listed when it's on --on, of --kind,
	// and on something in --area, or reaching a capability in it.
	shown := func(kind string, refs []string) bool {
		if on != "" && !slices.Contains(refs, on) {
			return false
		}
		if k := cmd.String("kind"); k != "" && kind != k {
			return false
		}
		return area == "" || slices.ContainsFunc(refs, inArea) || slices.ContainsFunc(derive.Covers(p, refs), func(c *combine.Capability) bool {
			return inArea(state.DocRef(state.TypeCapability, c.ID))
		})
	}
	rows := []listRow{}
	switch kind {
	case "qualities":
		return qualityRows(p)
	case "outcomes":
		return outcomeRows(p, cmd.String("stability"))
	case "areas":
		for _, a := range p.Areas {
			rows = append(rows, listRow{Ref: "area:" + a.ID, Name: a.Name, Detail: fmt.Sprintf("%d features", len(a.Features))})
		}
	case "features":
		for _, f := range p.Features {
			if !inArea(state.DocRef(state.TypeFeature, f.ID)) || none && len(f.Solves) > 0 {
				continue
			}
			rows = append(rows, listRow{Ref: "feature:" + f.ID, Name: f.Name, Detail: fmt.Sprintf("%d capabilities", len(f.Capabilities))})
		}
	case "capabilities":
		levels := []string{}
		if l := cmd.String("stability"); l != "" {
			levels = append(levels, l)
		}
		for _, c := range v.ListCapabilities(within, levels) {
			if !inArea(state.DocRef(state.TypeCapability, c.ID)) || none && len(c.Solves) > 0 {
				continue
			}
			detail := levelName(c.Stability)
			if none {
				detail += "   " + keepCost(c.Evidence)
			}
			rows = append(rows, listRow{Ref: "capability:" + c.ID, Name: c.Name, Detail: detail})
		}
	case "rules":
		for _, r := range p.Rules {
			if k := cmd.String("kind"); k != "" && r.Kind != k {
				continue
			}
			detail := fmt.Sprintf("%s, followed by %d", r.Kind, len(r.Capabilities)+len(r.Areas)+len(r.Mechanisms)+len(r.Components))
			if r.Source != nil {
				detail += ", from " + oneLine(*r.Source, 60)
			}
			rows = append(rows, listRow{Ref: "rule:" + r.ID, Name: r.Name, Detail: detail})
		}
	case "concepts":
		for _, c := range p.Concepts {
			rows = append(rows, listRow{Ref: "concept:" + c.ID, Name: c.Name})
		}
	case "entries":
		return entryRows(p, cmd.String("is"), cmd.String("within"))
	case "personas":
		for _, pe := range p.Personas {
			detail := ""
			if pe.Title != nil {
				detail = *pe.Title
			}
			rows = append(rows, listRow{Ref: "persona:" + pe.ID, Name: pe.Name, Detail: detail})
		}
	case "problems":
		for _, pr := range p.Problems {
			rows = append(rows, listRow{Ref: "problem:" + pr.ID, Name: pr.Name, Detail: fmt.Sprintf("%d capabilities", len(pr.Capabilities))})
		}
	case "initiatives":
		for _, in := range p.Initiatives {
			rows = append(rows, listRow{Ref: "initiative:" + in.ID, Name: in.Name, Detail: fmt.Sprintf("%d capabilities", len(in.Capabilities))})
		}
	case "mechanisms", "components":
		list := p.Mechanisms
		if kind == "components" {
			list = p.Components
		}
		for _, t := range list {
			detail := "applies to the " + t.Applies
			if t.Kind == combine.KindComponent {
				detail = fmt.Sprintf("relied on by %d", len(t.Capabilities))
				if t.Archetype != "" {
					detail = "archetype:" + t.Archetype + ", " + detail
				}
			}
			rows = append(rows, listRow{Ref: t.Kind + ":" + t.ID, Name: t.Name, Detail: detail})
		}
	case "archetypes":
		for _, a := range p.Archetypes {
			rows = append(rows, listRow{Ref: "archetype:" + a.ID, Name: a.Name, Detail: fmt.Sprintf("%d components", len(a.Components))})
		}
	case "gaps":
		for _, l := range v.ListGaps(within, cmd.StringSlice("impact"), cmd.String("sort") == "risk") {
			g := l.Gap
			if !shown(g.Kind, g.On) {
				continue
			}
			gv := gapViewOf(p, g)
			rows = append(rows, listRow{Ref: gv.ID, Name: g.Name, Detail: gv.ratings() + "   " + gv.riskText(), Item: gv})
		}
	case "tradeoffs":
		for _, t := range p.Tradeoffs {
			if shown(t.Kind, t.On) {
				tv := tradeoffViewOf(p, t)
				rows = append(rows, listRow{Ref: tv.ID, Name: t.Name, Item: tv})
			}
		}
	case "decisions":
		for _, dc := range v.ListDecisions() {
			if !shown(dc.Kind, dc.On) {
				continue
			}
			d := decisionViewOf(p, dc)
			detail := oneLine(dc.Question, 100)
			if r := d.ratingsText(); r != "" {
				detail += "   " + r
			}
			rows = append(rows, listRow{Ref: d.ID, Name: dc.Name, Detail: detail, Item: d})
		}
	}
	return rows, nil
}

// entryRows is the entries that are an is and within a within, when they're
// given, each kind's together, by what they're within, with how many
// capabilities use each, or anything within it.
// docqet:implements capability:view-entries
func entryRows(p *combine.Product, is, within string) ([]listRow, error) {
	is, within = strings.TrimPrefix(is, "concept:"), strings.TrimPrefix(within, "entry:")
	if is != "" && p.Concept(is) == nil {
		return nil, fmt.Errorf("--is %s: there's no such concept", is)
	}
	if within != "" && p.Entry(within) == nil {
		return nil, fmt.Errorf("--within %s: there's no such entry", within)
	}
	entries := slices.DeleteFunc(slices.Clone(p.Entries), func(e *combine.Entry) bool {
		return is != "" && e.Is != is || within != "" && !isWithin(p, e, within)
	})
	slices.SortStableFunc(entries, func(a, b *combine.Entry) int {
		return cmp.Or(cmp.Compare(a.Is, b.Is), cmp.Compare(a.Within, b.Within))
	})
	rows := make([]listRow, 0, len(entries))
	for _, e := range entries {
		var detail []string
		if e.Is != "" {
			detail = append(detail, "is concept:"+e.Is)
		}
		if e.Within != "" {
			detail = append(detail, "within entry:"+e.Within)
		}
		rows = append(rows, listRow{Ref: "entry:" + e.ID, Name: e.Name, Detail: strings.Join(append(detail, usedBy(p, e)), ", ")})
	}
	return rows, nil
}

// usedBy says how many capabilities use an entry, or anything within it.
func usedBy(p *combine.Product, e *combine.Entry) string {
	if n := len(derive.EntryCapabilities(p, e)); n > 0 {
		return fmt.Sprintf("used by %d", n)
	}
	return "used by nothing"
}

// isWithin reports whether an entry is within the one with id, or within one
// of its parts.
func isWithin(p *combine.Product, e *combine.Entry, id string) bool {
	seen := map[string]bool{}
	for at := e; at != nil && at.Within != "" && !seen[at.ID]; at = p.Entry(at.Within) {
		if at.Within == id {
			return true
		}
		seen[at.ID] = true
	}
	return false
}

// keepCost says what a capability nothing says anyone needs costs to keep:
// the places that implement it and those that verify it.
// docqet:implements capability:see-what-is-for-no-problem
func keepCost(e combine.Evidence) string {
	places := "places"
	if len(e.Implements) == 1 {
		places = "place"
	}
	return fmt.Sprintf("implemented in %d %s, verified in %d", len(e.Implements), places, len(e.Verifies))
}

// areaFilter returns whether a doc, by reference, is in an area: the area
// itself, a feature in it, or a capability in one of those. With no area,
// everything is.
// docqet:gap gap:area-scope-partial-in-the-cli
func areaFilter(p *combine.Product, area string) (func(string) bool, error) {
	if area == "" {
		return func(string) bool { return true }, nil
	}
	a := p.Area(area)
	if a == nil {
		return nil, fmt.Errorf("--area %s: there's no such area", area)
	}
	in := map[string]bool{state.DocRef(state.TypeArea, a.ID): true}
	for _, id := range a.Features {
		in[state.DocRef(state.TypeFeature, id)] = true
	}
	for _, c := range derive.AreaCapabilities(p, a) {
		in[state.DocRef(state.TypeCapability, c.ID)] = true
	}
	return func(ref string) bool { return in[ref] }, nil
}
