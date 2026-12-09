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
				Description: "The tax office requires invoices numbered in one sequence, with none missing or used twice.", Source: &source, References: tt.references, Capabilities: []string{"invoices"},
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

// docqet:verifies capability:check-for-findings
func TestWorkedOutOutcomeNeverNamed(t *testing.T) {
	follows := state.FromFollows
	rubric := state.Rubric{Qualities: []state.Quality{{ID: "functionality", Levels: []state.Level{{Level: "alpha", Outcomes: []state.Outcome{
		{ID: "outcome:functionality/alpha/main-path", Level: "alpha"},
		{ID: "outcome:functionality/alpha/holds-its-rules", Level: "alpha", From: &follows},
	}}}}}}
	tests := []struct {
		name    string
		affects []string
		want    []string
	}{
		{name: "an outcome written down", affects: []string{"outcome:functionality/alpha/main-path"}},
		{name: "the outcome worked out from the rules", affects: []string{"outcome:functionality/alpha/holds-its-rules"},
			want: []string{"worked out from the rules and constraints a capability follows"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := &state.State{
				Rubric:       rubric,
				Capabilities: []state.Capability{{ID: "check-in", File: "check-in.md", Name: "Check in", Description: "A guest checks in.", Stability: "alpha"}},
				Gaps: []state.Gap{{
					ID: "short", File: "gap.md", Name: "Short", Description: "Falls short.", Kind: state.KindProduct,
					On: []string{"capability:check-in"}, Affects: tt.affects, Impact: "blocking", Likelihood: "possible", Reach: "all",
				}},
			}
			var got []string
			for _, f := range Check(st) {
				if f.Subject == "gap:short" && strings.Contains(f.Message, "affects") {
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

// docqet:verifies capability:record-a-rule
func TestRuleKind(t *testing.T) {
	tests := []struct {
		name string
		kind string
		want []string // what each invalid-frontmatter finding's message holds
	}{
		{name: "a kind there is", kind: "formula"},
		{name: "the last kind asked", kind: "invariant"},
		{name: "none", kind: "", want: []string{"A rule has a kind: the first of authority, formula, consequence, lifecycle, eligibility, limit, invariant"}},
		{name: "one there isn't", kind: "calculation", want: []string{`kind is "calculation"`}},
		{name: "a gap's kind", kind: "product", want: []string{`kind is "product"`}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := &state.State{
				Rules: []state.Rule{{
					ID: "deposit-is-the-first-night", File: "rule.md", Name: "A deposit is the first night's rate",
					Kind: tt.kind, Description: "A stay's deposit is its first night's room rate, with its city tax.",
				}},
				Capabilities: []state.Capability{{ID: "take-a-deposit", Rules: []string{"rule:deposit-is-the-first-night"}}},
			}
			var got []string
			for _, f := range Check(st) {
				if f.Type == state.InvalidFrontmatter && f.Subject == "rule:deposit-is-the-first-night" {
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
