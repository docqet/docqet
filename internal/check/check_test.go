package check

import (
	"strings"
	"testing"

	"github.com/docqet/docqet/internal/state"
)

func TestConstraintReferences(t *testing.T) {
	url := func(s string) *string { return &s }
	tests := []struct {
		name       string
		references []state.Reference
		want       []string // what each invalid-frontmatter finding's message holds
	}{
		{name: "none", references: nil},
		{name: "a name and an https url", references: []state.Reference{
			{Name: "VAT Directive 2006/112/EC, Article 226", URL: url("https://eur-lex.europa.eu/eli/dir/2006/112/oj")},
		}},
		{name: "an http url", references: []state.Reference{{Name: "A law", URL: url("http://example.com/law")}}},
		{name: "a name and no url", references: []state.Reference{{Name: "Partner Agreement §4.2"}}},
		{name: "no name", references: []state.Reference{{URL: url("https://example.com")}},
			want: []string{"Each reference has a name"}},
		{name: "a javascript url", references: []state.Reference{{Name: "A law", URL: url("javascript:alert(1)")}},
			want: []string{`url is "javascript:alert(1)"`}},
		{name: "a data url", references: []state.Reference{{Name: "A law", URL: url("data:text/html,<script>alert(1)</script>")}},
			want: []string{"url is"}},
		{name: "a url that isn't absolute", references: []state.Reference{{Name: "A law", URL: url("/laws/vat")}},
			want: []string{`url is "/laws/vat"`}},
		{name: "a url with no host", references: []state.Reference{{Name: "A law", URL: url("https:///vat")}},
			want: []string{"url is"}},
		{name: "an empty url", references: []state.Reference{{Name: "A law", URL: url("")}},
			want: []string{`url is ""`}},
		{name: "each reference checked", references: []state.Reference{
			{Name: "", URL: url("ftp://example.com/law")},
			{Name: "A law", URL: url("https://example.com/law")},
		}, want: []string{"Each reference has a name", `url is "ftp://example.com/law"`}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			source := "Tax law"
			st := &state.State{Constraints: []state.Constraint{{
				ID: "invoice-numbers-in-sequence", File: "constraint.md", Name: "Invoice numbers run in sequence",
				Source: &source, References: tt.references, Capabilities: []string{"invoices"},
			}}}
			var got []string
			for _, f := range Check(st) {
				if f.Type == state.InvalidFrontmatter && f.Subject == "constraint:invoice-numbers-in-sequence" {
					got = append(got, f.Message)
				}
			}
			if len(got) != len(tt.want) {
				t.Fatalf("findings = %q, want %d holding %q", got, len(tt.want), tt.want)
			}
			for i, w := range tt.want {
				if !strings.Contains(got[i], w) {
					t.Errorf("finding %d = %q, want it to hold %q", i, got[i], w)
				}
			}
		})
	}
}

// docqet:verifies capability:check-for-findings rule:description-at-most-200-characters
func TestShortDescriptionsAndQuestions(t *testing.T) {
	long := func(n int, r string) string { return strings.Repeat(r, n) }
	tests := []struct {
		name string
		text string
		want bool // whether it's a finding
	}{
		{name: "a sentence", text: "Take a deposit when a guest books."},
		{name: "exactly the most", text: long(MaxShort, "a")},
		{name: "one over", text: long(MaxShort+1, "a"), want: true},
		{name: "counted in characters, not bytes", text: long(MaxShort, "é")},
		{name: "space around it isn't counted", text: "  \n" + long(MaxShort, "a") + "\n\n"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := &state.State{
				Areas:     []state.Area{{ID: "guest-stays", File: "area.md", Name: "Guest stays", Description: tt.text}},
				Decisions: []state.Decision{{ID: "who-goes-first", File: "decision.md", Name: "Who goes first", Question: tt.text, Kind: state.KindProduct}},
			}
			found := map[string]string{}
			for _, f := range Check(st) {
				if f.Type == state.InvalidFrontmatter && strings.Contains(f.Message, "characters") {
					found[f.Subject] = f.Message
				}
			}
			for _, subject := range []string{"area:guest-stays", "decision:who-goes-first"} {
				msg, got := found[subject]
				if got != tt.want {
					t.Errorf("%s: finding = %v (%q), want %v", subject, got, msg, tt.want)
				}
			}
		})
	}
}

// docqet:verifies capability:record-a-capability
func TestDependsOn(t *testing.T) {
	tests := []struct {
		name      string
		dependsOn []string
		want      []string // what each invalid-frontmatter or broken-link finding's message holds
	}{
		{name: "none"},
		{name: "another capability", dependsOn: []string{"capability:room-booking"}},
		{name: "itself", dependsOn: []string{"capability:check-in"}, want: []string{"lists the capability itself"}},
		{name: "a capability that isn't there", dependsOn: []string{"capability:room-service"}, want: []string{"capability:room-service"}},
		{name: "something other than a capability", dependsOn: []string{"feature:front-desk"}, want: []string{"feature:front-desk"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := &state.State{Capabilities: []state.Capability{
				{ID: "check-in", File: "check-in.md", Name: "Check a guest in", Description: "Clerks check guests in.", Stability: "beta", DependsOn: tt.dependsOn},
				{ID: "room-booking", File: "room-booking.md", Name: "Book a room", Description: "Clerks book rooms.", Stability: "beta"},
			}}
			var got []string
			for _, f := range Check(st) {
				if f.Subject == "capability:check-in" && f.Type != state.SolvesNoProblem {
					got = append(got, f.Message)
				}
			}
			if len(got) != len(tt.want) {
				t.Fatalf("findings = %q, want %d holding %q", got, len(tt.want), tt.want)
			}
			for i, w := range tt.want {
				if !strings.Contains(got[i], w) {
					t.Errorf("finding %d = %q, want it to hold %q", i, got[i], w)
				}
			}
		})
	}
}

// docqet:verifies capability:record-a-decision
func TestDecisionAffects(t *testing.T) {
	tests := []struct {
		name    string
		affects []string
		want    []string // what each finding about affects holds
	}{
		{name: "nothing", affects: nil},
		{name: "a tradeoff, which is never about the same thing", affects: []string{"tradeoff:balance-worked-out-on-read"},
			want: []string{"A decision can't affect a tradeoff (tradeoff:balance-worked-out-on-read)"}},
		{name: "a gap, which is never about the same thing", affects: []string{"gap:migrations-only-go-forward"},
			want: []string{"A decision can't affect a gap (gap:migrations-only-go-forward)"}},
		{name: "a gap that doesn't exist", affects: []string{"gap:nowhere"},
			want: []string{"A decision can't affect a gap (gap:nowhere)"}},
		{name: "a capability", affects: []string{"capability:room-booking"},
			want: []string{"A decision affects only outcomes, not capability:room-booking"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := &state.State{
				Mechanisms: []state.Mechanism{{ID: "deployment", File: "deployment.md", Name: "Deployment", Description: "How releases go out."}},
				Gaps: []state.Gap{{
					ID: "migrations-only-go-forward", File: "gap.md", Name: "Migrations have no down step", Description: "No down step.",
					Kind: state.KindTechnical, On: []string{"mechanism:deployment"},
					Impact: "damaging", Likelihood: "possible", Reach: "all",
				}},
				Tradeoffs: []state.Tradeoff{
					{ID: "balance-worked-out-on-read", File: "a.md", Name: "Balance summed", Description: "Summed.", Kind: state.KindTechnical, On: []string{"mechanism:deployment"}, Drawback: "Slow."},
				},
				Decisions: []state.Decision{{
					ID: "undoing-a-schema-change", File: "decision.md", Name: "Undoing a schema change", Kind: state.KindTechnical,
					On: []string{"mechanism:deployment"}, Question: "Is restoring enough?", Affects: tt.affects,
				}},
			}
			var got []string
			for _, f := range Check(st) {
				if f.Subject == "decision:undoing-a-schema-change" && strings.Contains(f.Message, "affect") {
					got = append(got, f.Message)
				}
			}
			if len(got) != len(tt.want) {
				t.Fatalf("findings = %q, want %d holding %q", got, len(tt.want), tt.want)
			}
			for i, w := range tt.want {
				if !strings.Contains(got[i], w) {
					t.Errorf("finding %d = %q, want it to hold %q", i, got[i], w)
				}
			}
		})
	}
}
