//go:build kiteval

package kiteval

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestScore checks the scoring on docs written here, so a scenario's score
// says something about the agent rather than the harness. It needs no agent.
func TestScore(t *testing.T) {
	gap := mustDoc(t, "docqet/gaps/x.md", `---
docqet: gap
id: x
name: Calendar needs a mouse
kind: product
on: [capability:room-booking]
impact: inconvenient
likelihood: certain
reach: some
description: The calendar page can't be used from the keyboard.
---
`)
	decision := mustDoc(t, "docqet/decisions/y.md", `---
docqet: decision
id: y
name: Who uses the keyboard
kind: product
on: [capability:room-booking]
question: Do any clerks need to book without a mouse?
---
`)
	tests := []struct {
		name          string
		expect        string
		docs          []doc
		deleted       []string
		passed, total int
	}{
		{
			name:   "nothing wanted, nothing written",
			expect: "nothing: true",
			passed: 2, total: 2,
		},
		{
			name:   "nothing wanted, a gap written",
			expect: "nothing: true",
			docs:   []doc{gap},
			passed: 1, total: 2,
		},
		{
			// type, kind, on, impact one step off, likelihood, reach two
			// steps off, forbidden word, no extras, check.
			name: "a gap, one rating too far and a forbidden word",
			expect: `docs:
  - docqet: gap
    kind: product
    on: [capability:room-booking]
    impact: blocking
    likelihood: expected
    reach: all
    forbid: [page]`,
			docs:   []doc{gap},
			passed: 7, total: 9,
		},
		{
			// type, kind, no extras, check.
			name: "a decision beside the gap is a follow-up",
			expect: `docs:
  - docqet: gap
    kind: product`,
			docs:   []doc{gap, decision},
			passed: 4, total: 4,
		},
		{
			name:   "a decision is still unwanted where nothing is",
			expect: "nothing: true",
			docs:   []doc{decision},
			passed: 1, total: 2,
		},
		{
			// type, kind, an extra gap, check.
			name: "another gap is an extra",
			expect: `docs:
  - docqet: decision
    kind: product`,
			docs:   []doc{decision, gap},
			passed: 3, total: 4,
		},
		{
			name: "the wrong type counts every check against it",
			expect: `docs:
  - docqet: [tradeoff, decision]
    kind: product`,
			docs:   []doc{gap},
			passed: 1, total: 4,
		},
		{
			// deleted, type, kind, no extras, check.
			name: "a tradeoff deleted for the decision that replaces it",
			expect: `removed: [docqet/tradeoffs/one-room-per-booking.md]
docs:
  - docqet: decision
    kind: product`,
			docs:    []doc{decision},
			deleted: []string{"docqet/tradeoffs/one-room-per-booking.md"},
			passed:  5, total: 5,
		},
		{
			name: "a tradeoff kept beside its decision",
			expect: `removed: [docqet/tradeoffs/one-room-per-booking.md]
docs:
  - docqet: decision
    kind: product`,
			docs:   []doc{decision},
			passed: 4, total: 5,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sc := mustScenario(t, tt.expect)
			r := score(sc, tt.docs, tt.deleted, true, "")
			if r.passed != tt.passed || r.total != tt.total {
				t.Errorf("score %d/%d, want %d/%d:\n%v", r.passed, r.total, tt.passed, tt.total, r.failures)
			}
		})
	}
}

func mustDoc(t *testing.T, path, s string) doc {
	t.Helper()
	d, ok, err := parseDoc(path, []byte(s))
	if err != nil || !ok {
		t.Fatalf("parsing %s: %v", path, err)
	}
	d.added = true
	return d
}

func mustScenario(t *testing.T, expect string) scenario {
	t.Helper()
	file := filepath.Join(t.TempDir(), "s.yaml")
	writeFile(t, file, "prompt: x\nexpect:\n"+indent(expect))
	sc, err := loadScenario(file)
	if err != nil {
		t.Fatal(err)
	}
	return sc
}

func writeFile(t *testing.T, file, s string) {
	t.Helper()
	if err := os.WriteFile(file, []byte(s), 0o600); err != nil {
		t.Fatal(err)
	}
}

func indent(s string) string {
	return "  " + strings.ReplaceAll(s, "\n", "\n  ") + "\n"
}

// TestScenarios checks every scenario reads, so a mistake in one shows
// before an agent is paid to run it.
func TestScenarios(t *testing.T) {
	files, err := filepath.Glob("scenarios/*.yaml")
	if err != nil || len(files) == 0 {
		t.Fatalf("no scenarios: %v", err)
	}
	for _, file := range files {
		if _, err := loadScenario(file); err != nil {
			t.Error(err)
		}
	}
}
