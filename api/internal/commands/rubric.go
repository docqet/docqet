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
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/state"
)

// RubricCommand shows the stability rubric: what each level expects.
// docqet:implements capability:view-the-rubric
func RubricCommand() *cli.Command {
	return &cli.Command{
		Name:      "rubric",
		Category:  reading,
		Usage:     "What each stability level expects",
		ArgsUsage: "[outcome:<quality>/<level>/<id>]",
		Description: `Shows the stability rubric, which is built into docqet and the same for every
project: every quality and the outcomes each level expects. --level shows what
one level expects, including what lower levels carry up, with that level's
examples of how meeting it might look and of overengineering. An outcome's reference shows it with its
examples. --for and --to list what promoting a capability expects that its
level doesn't yet, and where each outcome stands: only they read the project.`,
		ArgValidator: maxArgs(1),
		Flags: withSourceFlags(
			&cli.StringFlag{Name: "level", Usage: "everything `LEVEL` expects, including what it carries up"},
			&cli.StringFlag{Name: "for", Usage: "what promoting capability `REF` needs, with --to"},
			&cli.StringFlag{Name: "to", Usage: "with --for, the `LEVEL` to promote to"},
		),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			out := cmd.Root().Writer
			asJSON := cmd.Bool("json")
			if cmd.IsSet("for") || cmd.IsSet("to") {
				return promotion(ctx, cmd)
			}
			rubric, err := index.Rubric()
			if err != nil {
				return err
			}
			if ref := cmd.Args().First(); ref != "" {
				o, q := derive.ExpectedOutcome(&rubric, ref)
				if o == nil {
					return fmt.Errorf("%s isn't an outcome in the rubric: docqet rubric lists them", ref)
				}
				if asJSON {
					writeJSON(out, map[string]any{"quality": q.ID, "outcome": o})
					return nil
				}
				printOutcome(out, q, o)
				return nil
			}
			level := cmd.String("level")
			if level != "" && !slices.Contains(state.Levels, level) {
				return fmt.Errorf("--level is one of %s", strings.Join(state.Levels, ", "))
			}
			if asJSON {
				writeJSON(out, rubricAt(rubric, level))
				return nil
			}
			printRubric(out, rubric, level)
			return nil
		},
	}
}

type rubricQuality struct {
	ID              string          `json:"id"`
	Name            string          `json:"name"`
	Question        string          `json:"question"`
	Summary         *string         `json:"summary,omitempty"`
	Outcomes        []state.Outcome `json:"outcomes"`
	Implementation  []state.Example `json:"implementation,omitempty"`
	Overengineering []state.Example `json:"overengineering,omitempty"`
}

// levelExamples are all of a level's examples for a quality, its own and its
// outcomes': how meeting it might look, and what's likely overengineering.
func levelExamples(q *state.Quality, level string) (implementation, overengineering []state.Example) {
	for _, l := range q.Levels {
		if l.Level != level {
			continue
		}
		implementation = append(implementation, l.Implementation...)
		overengineering = append(overengineering, l.Overengineering...)
		for _, o := range l.Outcomes {
			implementation = append(implementation, o.Implementation...)
			overengineering = append(overengineering, o.Overengineering...)
		}
	}
	return implementation, overengineering
}

// rubricAt is the rubric as --json shows it: every outcome, or with level,
// those it expects and its examples.
func rubricAt(r state.Rubric, level string) map[string]any {
	if level == "" {
		return map[string]any{"rubric": r}
	}
	var qs []rubricQuality
	for _, q := range r.Qualities {
		rq := rubricQuality{ID: q.ID, Name: q.Name, Question: q.Question, Outcomes: []state.Outcome{}}
		for _, l := range q.Levels {
			if l.Level == level {
				rq.Summary = l.Summary
			}
		}
		rq.Implementation, rq.Overengineering = levelExamples(&q, level)
		for _, o := range derive.OutcomesOf(&q) {
			if derive.AppliesAt(o, level) {
				rq.Outcomes = append(rq.Outcomes, o)
			}
		}
		qs = append(qs, rq)
	}
	return map[string]any{"level": level, "qualities": qs}
}

func printRubric(out io.Writer, r state.Rubric, level string) {
	if level != "" {
		_, _ = fmt.Fprintf(out, "What %s expects, with what lower levels carry up\n\n", levelName(level))
	}
	for _, q := range r.Qualities {
		_, _ = fmt.Fprintf(out, "%s: %s\n", q.Name, q.Question)
		for _, l := range q.Levels {
			if level != "" && l.Level != level {
				continue
			}
			if level == "" {
				summary := "expects nothing"
				if l.Summary != nil {
					summary = oneLine(*l.Summary, 200)
				}
				_, _ = fmt.Fprintf(out, "  %s: %s\n", levelName(l.Level), summary)
				for _, o := range l.Outcomes {
					_, _ = fmt.Fprintf(out, "    %s (%s)\n      %s\n", o.Name, o.ID, oneLine(o.Expectation, 300))
				}
				continue
			}
			if l.Summary != nil {
				_, _ = fmt.Fprintf(out, "  %s\n", oneLine(*l.Summary, 300))
			}
		}
		if level == "" {
			_, _ = fmt.Fprintln(out)
			continue
		}
		for _, o := range derive.OutcomesOf(&q) {
			if derive.AppliesAt(o, level) {
				_, _ = fmt.Fprintf(out, "  %s (%s)\n    %s\n", o.Name, o.ID, oneLine(o.Expectation, 300))
			}
		}
		implementation, overengineering := levelExamples(&q, level)
		printExampleList(out, "  ", fmt.Sprintf("How meeting it might look at %s:", levelName(level)), implementation)
		printExampleList(out, "  ", fmt.Sprintf("Likely overengineering at %s:", levelName(level)), overengineering)
		_, _ = fmt.Fprintln(out)
	}
}

func printOutcome(out io.Writer, q *state.Quality, o *state.Outcome) {
	_, _ = fmt.Fprintf(out, "%s\n%s\n%s, from %s", o.Name, o.ID, q.Name, levelName(o.Level))
	if o.Until != nil {
		_, _ = fmt.Fprintf(out, " until %s", levelName(*o.Until))
	}
	_, _ = fmt.Fprintf(out, "\n\n%s\n", oneLine(o.Expectation, 2000))
	if o.From != nil {
		_, _ = fmt.Fprintln(out, "\nWorked out from the rules a capability follows: a gap affecting one leaves it unmet. Nothing names it.")
	}
	printExamples(out, o.Implementation, o.Overengineering)
}

// printExamples prints an outcome's examples: how meeting it might look, and
// what's likely overengineering. Either with none is left out.
func printExamples(out io.Writer, implementation, overengineering []state.Example) {
	examples := func(title string, list []state.Example) {
		if len(list) == 0 {
			return
		}
		_, _ = fmt.Fprintln(out)
		printExampleList(out, "", title, list)
	}
	examples("How meeting it might look", implementation)
	examples("Likely overengineering", overengineering)
}

// printExampleList prints a titled list of examples, each with the kinds of
// software it may suit, or nothing when there are none.
func printExampleList(out io.Writer, indent, title string, list []state.Example) {
	if len(list) == 0 {
		return
	}
	_, _ = fmt.Fprintf(out, "%s%s\n", indent, title)
	for _, e := range list {
		kinds := ""
		if len(e.Kinds) > 0 {
			kinds = " (" + strings.Join(e.Kinds, ", ") + ")"
		}
		_, _ = fmt.Fprintf(out, "%s  - %s%s\n", indent, oneLine(e.Text, 300), kinds)
	}
}

type promotionRow struct {
	Outcome     string         `json:"outcome"`
	Name        string         `json:"name"`
	Expectation string         `json:"expectation"`
	Standing    string         `json:"standing"`
	Gaps        []gapView      `json:"gaps"`
	Tradeoffs   []tradeoffView `json:"tradeoffs"`
	Decisions   []decisionView `json:"decisions"`
	MetBy       []string       `json:"metBy"`
	// Unheld is, for an outcome worked out from what the capability follows,
	// each rule a gap says doesn't hold.
	Unheld []unheldView `json:"unheld"`
}

// unheldView is a rule a capability follows, and the gaps, by
// ID, that say it doesn't hold.
type unheldView struct {
	Ref  string   `json:"ref"`
	Gaps []string `json:"gaps"`
}

// promotion is rubric --for --to: each outcome the target level expects that
// the capability's level doesn't, and where it stands.
func promotion(ctx context.Context, cmd *cli.Command) error {
	ref, to := cmd.String("for"), cmd.String("to")
	if ref == "" || to == "" {
		return errors.New("--for and --to go together, such as --for capability:room-booking --to beta")
	}
	if !slices.Contains(state.Levels, to) {
		return fmt.Errorf("--to is one of %s", strings.Join(state.Levels, ", "))
	}
	r, ok := state.ParseRef(ref)
	if !ok || r.Type != state.TypeCapability || r.Key != "" {
		return fmt.Errorf("--for takes a capability, such as capability:room-booking, not %q", ref)
	}
	lo, err := readHere(ctx, cmd, "")
	if err != nil {
		return err
	}
	p := lo.view.Product
	c := p.Capability(r.ID)
	if c == nil {
		return fmt.Errorf("%s isn't in this project", ref)
	}
	if combine.Rank(to) <= combine.Rank(c.Stability) {
		return fmt.Errorf("%s is already %s: --to has to be above it", ref, levelName(c.Stability))
	}
	if p.Rubric == nil {
		return errors.New("the project's state has no rubric")
	}
	at := *c
	at.Stability = to
	var rows []promotionRow
	for _, q := range p.Rubric.Qualities {
		for _, o := range derive.OutcomesOf(&q) {
			if !derive.AppliesAt(o, to) || derive.AppliesAt(o, c.Stability) {
				continue
			}
			s := derive.OutcomeStandingOf(p, &at, o)
			row := promotionRow{Outcome: o.ID, Name: o.Name, Expectation: o.Expectation, Standing: string(s.Standing), Gaps: []gapView{}, Tradeoffs: []tradeoffView{}, MetBy: []string{}, Unheld: []unheldView{}}
			for _, u := range s.Unheld {
				v := unheldView{Ref: u.Ref, Gaps: []string{}}
				for _, g := range u.Gaps {
					v.Gaps = append(v.Gaps, g.ID)
				}
				row.Unheld = append(row.Unheld, v)
			}
			for _, g := range s.Gaps {
				row.Gaps = append(row.Gaps, gapViewOf(p, g))
			}
			for _, t := range s.Tradeoffs {
				row.Tradeoffs = append(row.Tradeoffs, tradeoffViewOf(p, t))
			}
			row.Decisions = decisionViews(p, s.Decisions)
			for _, t := range s.By {
				row.MetBy = append(row.MetBy, t.Kind+":"+t.ID)
			}
			rows = append(rows, row)
		}
	}
	out := cmd.Root().Writer
	if cmd.Bool("json") {
		writeJSON(out, map[string]any{"source": lo.source, "capability": ref, "from": c.Stability, "to": to, "outcomes": rows})
		return nil
	}
	_, _ = fmt.Fprintf(out, "%s\n\n%s   %s → %s\n\n", lo.source.line(), ref, levelName(c.Stability), levelName(to))
	if len(rows) == 0 {
		_, _ = fmt.Fprintln(out, "Nothing more is expected.")
		return nil
	}
	tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	for _, row := range rows {
		var what []string
		for _, u := range row.Unheld {
			what = append(what, fmt.Sprintf("%s not held (%s)", u.Ref, strings.Join(u.Gaps, ", ")))
		}
		for _, g := range row.Gaps {
			if len(row.Unheld) == 0 {
				what = append(what, fmt.Sprintf("%s (%s)", g.ID, g.ratings()))
			}
		}
		for _, t := range row.Tradeoffs {
			what = append(what, t.ID)
		}
		for _, d := range row.Decisions {
			what = append(what, fmt.Sprintf("decision: %q", oneLine(d.Question, 80)))
		}
		what = append(what, row.MetBy...)
		detail := strings.Join(what, ", ")
		if row.Standing == string(derive.StandingTrust) {
			detail = "nothing written says it isn't met: check it before promoting"
		}
		_, _ = fmt.Fprintf(tw, "%s\t%s\t%s\n", row.Outcome, row.Standing, detail)
	}
	return tw.Flush()
}
