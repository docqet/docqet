package check

import (
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies capability:record-a-rule
func TestRuleReferences(t *testing.T) {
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
			st := &state.State{Rules: []state.Rule{{
				ID: "invoice-numbers-in-sequence", File: "rule.md", Name: "Invoice numbers run in sequence", Kind: state.KindProduct,
				Description: "The tax office requires invoices numbered in one sequence, with none missing or used twice.", Source: &source, References: tt.references,
			}}}
			var got []string
			for _, f := range Check(st) {
				if f.Type == state.InvalidFrontmatter && f.Subject == "rule:invoice-numbers-in-sequence" {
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
			want: []string{"worked out from the rules a capability follows"}},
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
		{name: "product", kind: "product"},
		{name: "none", kind: "", want: []string{"A rule has a kind: product"}},
		{name: "one there isn't", kind: "formula", want: []string{`kind is "formula": a rule is product`}},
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

// docqet:verifies capability:record-a-rule capability:record-a-gap rule:links-point-toward-why
func TestRulesFollowedByTheirKind(t *testing.T) {
	base := func() *state.State {
		return &state.State{
			Rules: []state.Rule{
				{ID: "no-double-booking", File: "a.md", Name: "A room can't be double-booked", Kind: state.KindProduct, Description: "One stay a room a night."},
				{ID: "only-the-ledger-writes", File: "b.md", Name: "Only the ledger writes to a bill", Kind: state.KindTechnical, Description: "Nothing else does.", Components: []string{"component:ledger"}},
			},
			Capabilities: []state.Capability{{ID: "room-booking", Stability: "alpha", Rules: []string{"rule:no-double-booking"}}},
			Components:   []state.Component{{ID: "ledger", File: "ledger.md", Rules: []string{"rule:only-the-ledger-writes"}}},
		}
	}
	gap := func(kind, on, affects string) state.Gap {
		return state.Gap{ID: "short", File: "g.md", Name: "Short", Description: "Falls short.", Kind: kind, On: []string{on}, Affects: []string{affects},
			Impact: "blocking", Likelihood: "possible", Reach: "all"}
	}
	tests := []struct {
		name   string
		change func(*state.State)
		want   []string // each finding about a rule, as its type and part of its message
	}{
		{name: "each by its own", change: func(*state.State) {}},
		{name: "a capability follows a technical rule", change: func(st *state.State) {
			st.Capabilities[0].Rules = append(st.Capabilities[0].Rules, "rule:only-the-ledger-writes")
		}, want: []string{"invalid-frontmatter follows lists rule:only-the-ledger-writes, a technical rule"}},
		{name: "a component follows a product rule", change: func(st *state.State) {
			st.Components[0].Rules = append(st.Components[0].Rules, "rule:no-double-booking")
		}, want: []string{"invalid-frontmatter follows lists rule:no-double-booking, a product rule"}},
		{name: "a product rule nothing follows fails", change: func(st *state.State) {
			st.Capabilities[0].Rules = nil
		}, want: []string{"unlinked-rule No capability follows this rule"}},
		{name: "a product rule only an area follows is followed", change: func(st *state.State) {
			st.Capabilities[0].Rules = nil
			st.Areas = []state.Area{{ID: "guest-stays", File: "guest-stays.md", Rules: []string{"rule:no-double-booking"}}}
		}},
		{name: "in a product, another project's capability may follow it, so it's advice", change: func(st *state.State) {
			st.Capabilities[0].Rules = nil
			st.Product = &state.Ident{ID: "hotel", Name: "Hotel"}
		}, want: []string{"followed-elsewhere No capability in this project follows this rule"}},
		{name: "a technical rule nothing follows yet is advice", change: func(st *state.State) {
			st.Components[0].Rules, st.Rules[1].Components = nil, nil
		}, want: []string{"kept-by-nothing Nothing keeps to this rule yet"}},
		{name: "gaps affecting a rule of their own kind", change: func(st *state.State) {
			st.Gaps = []state.Gap{gap(state.KindProduct, "capability:room-booking", "rule:no-double-booking"), gap(state.KindTechnical, "component:ledger", "rule:only-the-ledger-writes")}
			st.Gaps[1].ID = "short-too"
		}},
		{name: "a technical gap affecting a product rule", change: func(st *state.State) {
			st.Gaps = []state.Gap{gap(state.KindTechnical, "component:ledger", "rule:no-double-booking")}
		}, want: []string{"invalid-frontmatter A technical gap affects technical rules, not rule:no-double-booking"}},
		{name: "a product gap affecting a technical rule", change: func(st *state.State) {
			st.Gaps = []state.Gap{gap(state.KindProduct, "capability:room-booking", "rule:only-the-ledger-writes")}
		}, want: []string{"invalid-frontmatter A product gap affects product rules, not rule:only-the-ledger-writes"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := base()
			tt.change(st)
			var got []string
			for _, f := range Check(st) {
				if strings.Contains(strings.ToLower(f.Message), "rule") {
					got = append(got, f.Type+" "+f.Message)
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

// docqet:verifies capability:record-an-entry
func TestEntries(t *testing.T) {
	ref := func(s string) *string { return &s }
	entry := func(id string, is, within *string) state.Entry {
		return state.Entry{ID: id, File: id + ".md", Name: id, Description: "A thing.", Is: is, Within: within}
	}
	topic := ref("concept:topic")
	tests := []struct {
		name    string
		entries []state.Entry
		uses    []string // what a capability uses
		typ     string
		want    string // what the one finding's message holds, or "" for none
	}{
		{name: "one within another", entries: []state.Entry{entry("math", topic, nil), entry("addition", topic, ref("entry:math"))}, uses: []string{"entry:addition"}},
		{name: "no kind", entries: []state.Entry{entry("math", nil, nil)},
			typ: state.InvalidFrontmatter, want: "is: concept:<id>"},
		{name: "a kind that isn't there", entries: []state.Entry{entry("math", ref("concept:subject"), nil)},
			typ: state.UnknownID, want: "concept:subject, which doesn't exist"},
		{name: "a kind that's an entry", entries: []state.Entry{entry("math", ref("entry:math"), nil)},
			typ: state.InvalidFrontmatter, want: "which is an entry: it lists concepts"},
		{name: "within itself", entries: []state.Entry{entry("math", topic, ref("entry:math"))},
			typ: state.InvalidFrontmatter, want: "It's within itself"},
		{name: "used but not there", uses: []string{"entry:division"},
			typ: state.UnknownID, want: "uses lists entry:division, which doesn't exist"},
		{name: "using a persona", uses: []string{"persona:pupil"},
			typ: state.InvalidFrontmatter, want: "which is a persona: it lists concepts or entries"},
		{name: "declared twice", entries: []state.Entry{entry("math", topic, nil), entry("math", topic, nil)},
			typ: state.DuplicateID, want: "It's declared twice"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := &state.State{
				Concepts:     []state.Concept{{ID: "topic", File: "topic.md", Name: "Topic", Description: "Something to learn."}},
				Entries:      tt.entries,
				Capabilities: []state.Capability{{ID: "practice", File: "practice.md", Name: "Practice", Description: "Practice.", Stability: "draft", Concepts: tt.uses}},
			}
			var got []state.Finding
			for _, f := range Check(st) {
				if f.Type != state.SolvesNoProblem {
					got = append(got, f)
				}
			}
			if tt.want == "" {
				if len(got) != 0 {
					t.Fatalf("findings = %v, want none", got)
				}
				return
			}
			if len(got) != 1 || got[0].Type != tt.typ || !strings.Contains(got[0].Message, tt.want) {
				t.Errorf("findings = %v, want one %s holding %q", got, tt.typ, tt.want)
			}
		})
	}
}

// docqet:verifies capability:record-an-entry
func TestNothingIsOnAnEntry(t *testing.T) {
	st := &state.State{
		Concepts: []state.Concept{{ID: "topic", File: "topic.md", Name: "Topic", Description: "Something to learn."}},
		Entries:  []state.Entry{{ID: "math", File: "math.md", Name: "Math", Description: "Numbers.", Is: func() *string { s := "concept:topic"; return &s }()}},
		Decisions: []state.Decision{{
			ID: "teach-math", File: "teach-math.md", Name: "Teach math", Kind: state.KindProduct, On: []string{"entry:math"}, Question: "Should it?",
		}},
	}
	got := Check(st)
	if len(got) != 1 || !strings.Contains(got[0].Message, "a decision isn't on an entry") {
		t.Errorf("findings = %v, want one saying a decision isn't on an entry", got)
	}
}
