package commands

import (
	"fmt"
	"slices"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/index"
	"github.com/docqet/docqet/internal/state"
)

// The rubric's qualities and expected outcomes are docs too, built into
// docqet rather than declared in a project: show and list read them like any
// other, with what in the project bears on them. A quality is quality:<id>,
// and an outcome outcome:<quality>/<level>/<id>.

// typeQuality and typeOutcome are the rubric's kinds of doc, as references
// name them.
const (
	typeQuality = "quality"
	typeOutcome = "outcome"
)

// builtIn is what show says declares a quality or an outcome, where a
// project's doc has its file.
const builtIn = "built into docqet: the stability rubric"

// rubricOf is the rubric the project's state carries, or else the one this
// build embeds.
func rubricOf(p *combine.Product) (*state.Rubric, error) {
	if p.Rubric != nil {
		return p.Rubric, nil
	}
	r, err := index.Rubric()
	if err != nil {
		return nil, err
	}
	return &r, nil
}

// notInRubric is the error for a quality or an outcome the rubric doesn't
// have.
func notInRubric(ref string) error {
	return fmt.Errorf("%s isn't in the rubric: docqet rubric lists them", ref)
}

// showQuality shows a quality: its question, why it matters, and what each
// level asks of it, with the outcomes each level adds.
func showQuality(p *combine.Product, id string) (*shown, error) {
	ref := state.DocRef(typeQuality, id)
	rubric, err := rubricOf(p)
	if err != nil {
		return nil, err
	}
	i := slices.IndexFunc(rubric.Qualities, func(q state.Quality) bool { return q.ID == id })
	if i < 0 {
		return nil, notInRubric(ref)
	}
	q := rubric.Qualities[i]
	s := &shown{Ref: ref, Type: typeQuality, Name: q.Name, Description: q.Question, Fields: []field{}}
	s.add("declared", builtIn)
	s.add("why", oneLine(q.Why, 1000))
	for _, l := range q.Levels {
		summary := "expects nothing"
		if l.Summary != nil {
			summary = oneLine(*l.Summary, 1000)
		}
		s.add(l.Level, summary)
		var outcomes []string
		for _, o := range l.Outcomes {
			outcomes = append(outcomes, o.ID)
		}
		s.add(l.Level+" outcomes", outcomes...)
	}
	return s, nil
}

// showOutcome shows an expected outcome: its quality and level, the
// capabilities whose level expects it, each with where it stands, the gaps,
// tradeoffs and decisions that affect it, what meets it, and its examples.
func showOutcome(p *combine.Product, ref string) (*shown, error) {
	rubric, err := rubricOf(p)
	if err != nil {
		return nil, err
	}
	o, q := derive.ExpectedOutcome(rubric, ref)
	if o == nil {
		return nil, notInRubric(ref)
	}
	s := &shown{Ref: ref, Type: typeOutcome, Name: o.Name, Description: oneLine(o.Expectation, 2000), Fields: []field{}, Implementation: o.Implementation, Overengineering: o.Overengineering}
	s.add("declared", builtIn)
	s.add("quality", state.DocRef(typeQuality, q.ID))
	level := levelName(o.Level)
	if o.Until != nil && *o.Until != o.Level {
		level += " until " + levelName(*o.Until)
	}
	s.add("level", level)
	var expected []string
	for _, c := range p.Capabilities {
		if !derive.AppliesAt(*o, c.Stability) {
			continue
		}
		standing := derive.OutcomeStandingOf(p, c, *o).Standing
		expected = append(expected, fmt.Sprintf("capability:%s (%s, %s)", c.ID, c.Stability, standing))
	}
	s.add("expected by", expected...)
	var meets []string
	for _, t := range slices.Concat(p.Mechanisms, p.Components) {
		if slices.Contains(t.Meets, ref) {
			meets = append(meets, t.Kind+":"+t.ID)
		}
	}
	s.add("met by", meets...)
	var gaps, tradeoffs, decisions []string
	for _, g := range p.Gaps {
		if slices.Contains(g.Affects, ref) {
			gaps = append(gaps, g.ID)
		}
	}
	for _, t := range p.Tradeoffs {
		if slices.Contains(t.Affects, ref) {
			tradeoffs = append(tradeoffs, t.ID)
		}
	}
	for _, d := range p.Decisions {
		if slices.Contains(d.Affects, ref) {
			decisions = append(decisions, d.ID)
		}
	}
	s.items(p, gaps, tradeoffs, decisions)
	return s, nil
}

// qualityRows lists the rubric's qualities, each with its question.
func qualityRows(p *combine.Product) ([]listRow, error) {
	rubric, err := rubricOf(p)
	if err != nil {
		return nil, err
	}
	rows := []listRow{}
	for _, q := range rubric.Qualities {
		rows = append(rows, listRow{Ref: state.DocRef(typeQuality, q.ID), Name: q.Name, Detail: q.Question})
	}
	return rows, nil
}

// outcomeRows lists the rubric's expected outcomes, or with level those it
// expects, each with the level it's expected from and how many capabilities
// in the project expect it and don't meet it.
func outcomeRows(p *combine.Product, level string) ([]listRow, error) {
	rubric, err := rubricOf(p)
	if err != nil {
		return nil, err
	}
	rows := []listRow{}
	for _, q := range rubric.Qualities {
		for _, o := range derive.OutcomesOf(&q) {
			if level != "" && !derive.AppliesAt(o, level) {
				continue
			}
			expected, notMet := 0, 0
			for _, c := range p.Capabilities {
				if !derive.AppliesAt(o, c.Stability) {
					continue
				}
				expected++
				if s := derive.OutcomeStandingOf(p, c, o).Standing; s == derive.StandingGap || s == derive.StandingDependency {
					notMet++
				}
			}
			detail := fmt.Sprintf("from %s, expected by %d", levelName(o.Level), expected)
			if notMet > 0 {
				detail += fmt.Sprintf(", not met by %d", notMet)
			}
			rows = append(rows, listRow{Ref: o.ID, Name: o.Name, Detail: detail})
		}
	}
	return rows, nil
}
