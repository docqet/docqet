// Package rubric holds the stability rubric: what each stability level
// expects of a capability, quality by quality. It's the same for every
// project, and embedded so the binary carries the version it was built with.
package rubric

import (
	_ "embed"
	"fmt"
	"strings"
	"sync"

	"go.yaml.in/yaml/v3"

	"github.com/docqet/docqet/api/internal/state"
)

// source is the rubric as it's written.
//
//go:embed rubric.yml
var source []byte

type rawRubric struct {
	Kinds []struct {
		ID   string `yaml:"id"`
		Name string `yaml:"name"`
	} `yaml:"kinds"`
	Qualities []struct {
		ID       string              `yaml:"id"`
		Name     string              `yaml:"name"`
		Question string              `yaml:"question"`
		Why      string              `yaml:"why"`
		Levels   map[string]rawLevel `yaml:"levels"`
	} `yaml:"qualities"`
}

type rawLevel struct {
	Summary         *string      `yaml:"summary"`
	Outcomes        []rawOutcome `yaml:"outcomes"`
	Implementation  []rawExample `yaml:"implementation"`
	Overengineering []rawExample `yaml:"overengineering"`
}

type rawOutcome struct {
	ID              string       `yaml:"id"`
	Name            string       `yaml:"name"`
	Expectation     string       `yaml:"expectation"`
	Until           *string      `yaml:"until"`
	From            *string      `yaml:"from"`
	Implementation  []rawExample `yaml:"implementation"`
	Overengineering []rawExample `yaml:"overengineering"`
}

// rawExample is an example as the rubric writes it: its text alone, or
// its text and kinds.
type rawExample struct {
	Text  string   `yaml:"text"`
	Kinds []string `yaml:"kinds"`
}

func (e *rawExample) UnmarshalYAML(node *yaml.Node) error {
	if node.Kind == yaml.ScalarNode {
		e.Text = node.Value
		return nil
	}
	type plain rawExample
	return node.Decode((*plain)(e))
}

// Get returns the rubric built into docqet. It's the same for every project, so
// it's read once and shared: nothing may change it.
var Get = sync.OnceValue(func() *state.Rubric {
	r, err := read(source)
	if err != nil {
		panic(err) // It's built in, so this is a mistake in rubric.yml.
	}
	return r
})

func read(source []byte) (*state.Rubric, error) {
	var raw rawRubric
	if err := yaml.Unmarshal(source, &raw); err != nil {
		return nil, fmt.Errorf("the rubric: %w", err)
	}
	out := &state.Rubric{Kinds: []state.Kind{}, Qualities: []state.Quality{}}
	for _, k := range raw.Kinds {
		out.Kinds = append(out.Kinds, state.Kind{ID: k.ID, Name: k.Name})
	}
	for _, q := range raw.Qualities {
		quality := state.Quality{ID: q.ID, Name: q.Name, Question: q.Question, Why: q.Why, Levels: []state.Level{}}
		for _, name := range state.Levels {
			l := q.Levels[name]
			level := state.Level{
				Level:           name,
				Summary:         l.Summary,
				Outcomes:        []state.Outcome{},
				Implementation:  examples(l.Implementation),
				Overengineering: examples(l.Overengineering),
			}
			for _, o := range l.Outcomes {
				if o.From != nil && *o.From != state.FromFollows {
					return nil, fmt.Errorf("the rubric: outcome %s/%s/%s: from %q, want %q", q.ID, name, o.ID, *o.From, state.FromFollows)
				}
				level.Outcomes = append(level.Outcomes, state.Outcome{
					ID:              fmt.Sprintf("outcome:%s/%s/%s", q.ID, name, o.ID),
					Level:           name,
					Name:            strings.TrimSpace(o.Name),
					Expectation:     strings.TrimSpace(o.Expectation),
					Until:           o.Until,
					From:            o.From,
					Implementation:  examples(o.Implementation),
					Overengineering: examples(o.Overengineering),
				})
			}
			quality.Levels = append(quality.Levels, level)
		}
		out.Qualities = append(out.Qualities, quality)
	}
	return out, nil
}

func examples(raw []rawExample) []state.Example {
	out := make([]state.Example, 0, len(raw))
	for _, e := range raw {
		out = append(out, state.Example{Text: strings.TrimSpace(e.Text), Kinds: append([]string{}, e.Kinds...)})
	}
	return out
}
