package http

import (
	"encoding/json"
	"testing"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/state"
)

func TestConstraintResourceReferences(t *testing.T) {
	url := func(s string) *string { return &s }
	tests := []struct {
		name       string
		references []state.Reference
		want       string
	}{
		{name: "none is an empty list", references: nil, want: `[]`},
		{name: "a url, and none as null", references: []state.Reference{
			{Name: "VAT Directive 2006/112/EC, Article 226", URL: url("https://eur-lex.europa.eu/eli/dir/2006/112/oj")},
			{Name: "Partner Agreement §4.2"},
		}, want: `[{"name":"VAT Directive 2006/112/EC, Article 226","url":"https://eur-lex.europa.eu/eli/dir/2006/112/oj"},{"name":"Partner Agreement §4.2","url":null}]`},
		{name: "a url that isn't a web link is null", references: []state.Reference{
			{Name: "A law", URL: url("javascript:alert(1)")},
		}, want: `[{"name":"A law","url":null}]`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			source := "Tax law"
			p := combine.Combine([]*state.State{{
				Project: state.Ident{ID: "hotel", Name: "Hotel"},
				Constraints: []state.Constraint{{
					ID: "invoice-numbers-in-sequence", File: "constraint.md", Name: "Invoice numbers run in sequence",
					Source: &source, References: tt.references,
				}},
			}})
			r := newConstraintResource(p, p.Constraint("invoice-numbers-in-sequence"))
			got, err := json.Marshal(r.References)
			if err != nil {
				t.Fatal(err)
			}
			if string(got) != tt.want {
				t.Errorf("references = %s, want %s", got, tt.want)
			}
		})
	}
}
