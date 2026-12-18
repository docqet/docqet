package combine

import (
	"slices"
	"testing"

	"github.com/docqet/docqet/api/internal/state"
)

// learning is a product whose entries one project declares, and whose
// capabilities another does.
func learning() []*state.State {
	ref := func(s string) *string { return &s }
	product := &state.Ident{ID: "learning", Name: "Learning"}
	topic := ref("concept:topic")
	return []*state.State{{
		Project: state.Ident{ID: "curriculum"}, Product: product,
		Concepts: []state.Concept{{ID: "topic"}, {ID: "unused"}},
		Entries: []state.Entry{
			{ID: "math", Is: topic},
			{ID: "addition", Is: topic, Within: ref("entry:math")},
			{ID: "carrying", Is: topic, Within: ref("entry:addition")},
			{ID: "reading", Is: topic},
		},
	}, {
		Project: state.Ident{ID: "games"}, Product: product,
		Initiatives: []state.Initiative{{ID: "first-year"}},
		Capabilities: []state.Capability{
			{ID: "race", Stability: "alpha", Entries: []string{"entry:carrying", "entry:gone"}, Initiatives: []string{"initiative:first-year"}},
			{ID: "story", Stability: Draft, Entries: []string{"entry:reading"}},
		},
	}}
}

// docqet:verifies capability:record-an-entry
func TestEntriesAcrossProjects(t *testing.T) {
	p := Combine(learning())
	if got, want := p.Concept("topic").Entries, []string{"addition", "carrying", "math", "reading"}; !slices.Equal(slices.Sorted(slices.Values(got)), want) {
		t.Errorf("topic's entries = %v, want %v", got, want)
	}
	if got := p.Entry("math").Parts; !slices.Equal(got, []string{"addition"}) {
		t.Errorf("math's parts = %v, want only those directly within it", got)
	}
	if got := p.Entry("carrying").Capabilities; !slices.Equal(got, []string{"race"}) {
		t.Errorf("carrying is used by %v, want another project's race", got)
	}
	if got := p.Entry("reading").Capabilities; !slices.Equal(got, []string{"story"}) {
		t.Errorf("reading is used by %v, want the draft, story", got)
	}
	if got := p.Capability("race").Entries; !slices.Equal(got, []string{"carrying"}) {
		t.Errorf("race uses %v, want the entry that isn't there left out", got)
	}
}

// Showing one initiative keeps the entries its capabilities use, the bigger
// ones they're within and the concept they are, and nothing else.
// docqet:verifies capability:view-entries
func TestNarrowKeepsEntriesUsed(t *testing.T) {
	p := Combine(Narrow(learning(), Scope{Initiative: "first-year"}))
	var entries, concepts []string
	for _, e := range p.Entries {
		entries = append(entries, e.ID)
	}
	for _, c := range p.Concepts {
		concepts = append(concepts, c.ID)
	}
	if want := []string{"math", "addition", "carrying"}; !slices.Equal(entries, want) {
		t.Errorf("entries = %v, want %v", entries, want)
	}
	if want := []string{"topic"}; !slices.Equal(concepts, want) {
		t.Errorf("concepts = %v, want %v", concepts, want)
	}
}
