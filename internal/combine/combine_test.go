package combine

import (
	"testing"

	"github.com/docqet/docqet/internal/state"
)

func TestConstraintReferencesContradict(t *testing.T) {
	url := func(s string) *string { return &s }
	project := func(id string, references ...state.Reference) *state.State {
		source := "Tax law"
		return &state.State{
			Project: state.Ident{ID: id, Name: id},
			Product: &state.Ident{ID: "hotel", Name: "Hotel"},
			Constraints: []state.Constraint{{
				ID: "invoice-numbers-in-sequence", File: "constraint.md", Name: "Invoice numbers run in sequence",
				Source: &source, References: references,
			}},
		}
	}
	vat := state.Reference{Name: "VAT Directive, Article 226", URL: url("https://eur-lex.europa.eu/eli/dir/2006/112/oj")}
	tests := []struct {
		name   string
		states []*state.State
		want   bool
	}{
		{name: "the same references", states: []*state.State{project("a", vat), project("b", vat)}},
		{name: "neither with references", states: []*state.State{project("a"), project("b")}},
		{name: "only one with references", states: []*state.State{project("a", vat), project("b")}, want: true},
		{name: "the same name, another url", states: []*state.State{
			project("a", vat), project("b", state.Reference{Name: vat.Name, URL: url("https://example.com")}),
		}, want: true},
		{name: "the same name, one with no url", states: []*state.State{
			project("a", vat), project("b", state.Reference{Name: vat.Name}),
		}, want: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := Combine(tt.states)
			got := false
			for _, f := range p.Findings {
				if f.Type == state.Contradiction && f.Subject == "constraint:invoice-numbers-in-sequence" {
					got = true
				}
			}
			if got != tt.want {
				t.Errorf("contradiction = %v, want %v", got, tt.want)
			}
			if refs := p.Constraint("invoice-numbers-in-sequence").References; len(refs) != len(tt.states[0].Constraints[0].References) {
				t.Errorf("references = %v, want the first project's", refs)
			}
		})
	}
}
