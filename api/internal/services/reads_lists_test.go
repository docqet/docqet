package services

import (
	"testing"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies capability:search-the-docs
func TestSearch(t *testing.T) {
	v := &View{Product: &combine.Product{
		Problems: []*combine.Problem{
			{Doc: combine.Doc{ID: "repeated", Name: "What it's for is repeated in every repository", Description: "The copies drift."}},
			{Doc: combine.Doc{ID: "lost", Name: "Newcomers can't find their way", Body: "Nobody says who it's for or what it's called."}},
		},
		Personas: []*combine.Persona{
			{Doc: combine.Doc{ID: "ada", Name: "Ada", Description: "Works in a repository that builds part of the product."}},
		},
		Concepts: []*combine.Concept{
			{Doc: combine.Doc{ID: "stay", Name: "Stay", From: []combine.Written{{ConfusedWith: []state.Confusion{{Term: new("Reservation"), Summary: "Made before the guest arrives."}}}}}},
		},
	}}
	tests := []struct {
		q    string
		want []string // kind:id:match, best first
	}{
		{"what its for is repeated", []string{"problem:repeated:name"}},
		{"REPEATED what", []string{"problem:repeated:name"}},
		{"repeat drift", []string{"problem:repeated:description"}},
		{"called", []string{"problem:lost:body"}},
		{"repository", []string{"problem:repeated:name", "persona:ada:description"}},
		{"it's for", []string{"problem:repeated:name", "problem:lost:body"}},
		{"reservation", []string{"concept:stay:body"}},
		{"repeated nobody", nil},
		{"  ...  ", nil},
	}
	for _, tt := range tests {
		t.Run(tt.q, func(t *testing.T) {
			var got []string
			for _, r := range v.Search(tt.q) {
				got = append(got, r.Kind+":"+r.ID+":"+r.Match)
			}
			if len(got) != len(tt.want) {
				t.Fatalf("Search(%q) = %v, want %v", tt.q, got, tt.want)
			}
			for i := range got {
				if got[i] != tt.want[i] {
					t.Fatalf("Search(%q) = %v, want %v", tt.q, got, tt.want)
				}
			}
		})
	}
}
