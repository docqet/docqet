//go:build e2e

// Package e2e runs the built docqet command the way people do, on the
// examples, and checks what it prints and how it exits. The examples'
// .docqet/state.json files are written by hand, so nothing here indexes them.
package e2e

import (
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
)

// docqet is the command these tests run, built once by TestMain.
var docqet string

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "docqet-e2e")
	if err != nil {
		panic(err)
	}
	docqet = filepath.Join(dir, "docqet")
	build := exec.CommandContext(context.Background(), "go", "build", "-o", docqet, "../../cmd/docqet")
	build.Stdout, build.Stderr = os.Stdout, os.Stderr
	if err := build.Run(); err != nil {
		panic(err)
	}
	code := m.Run()
	_ = os.RemoveAll(dir)
	os.Exit(code)
}

// run runs docqet with args in an example, and returns what it printed and
// its exit code.
func run(t *testing.T, example string, args ...string) (string, int) {
	t.Helper()
	cmd := exec.CommandContext(t.Context(), docqet, append([]string{"-C", filepath.Join("../../../examples", example)}, args...)...)
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	err := cmd.Run()
	var exit *exec.ExitError
	switch {
	case err == nil:
		return out.String(), 0
	case errors.As(err, &exit):
		return out.String(), exit.ExitCode()
	default:
		t.Fatalf("docqet %v: %v", args, err)
		return "", 0
	}
}

// A project's concept docs are read and checked, and each one shows as
// written, with what it's confused with.
// docqet:verifies capability:record-a-concept
func TestRecordAConcept(t *testing.T) {
	out, code := run(t, "hotel-bookings", "check")
	if code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}
	if strings.Contains(out, "docqet/concepts/") {
		t.Errorf("check reported a concept doc, want none:\n%s", out)
	}

	out, code = run(t, "hotel-bookings", "show", "concept:booking")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Booking", "capability:room-booking", "rule:no-double-booking"} {
		if !strings.Contains(out, want) {
			t.Errorf("show concept:booking doesn't say %q:\n%s", want, out)
		}
	}

	// A feature shows the concepts its capabilities use.
	out, code = run(t, "hotel-bookings", "show", "feature:reservations")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	if !strings.Contains(out, "concept:booking") {
		t.Errorf("show feature:reservations doesn't say %q:\n%s", "concept:booking", out)
	}

	// So does an initiative.
	out, code = run(t, "hotel-bookings", "show", "initiative:busy-season")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"concept:booking", "concept:room"} {
		if !strings.Contains(out, want) {
			t.Errorf("show initiative:busy-season doesn't say %q:\n%s", want, out)
		}
	}

	out, code = run(t, "hotel-billing", "show", "concept:billed-stay")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Billed stay", "confused with", "Booking"} {
		if !strings.Contains(out, want) {
			t.Errorf("show concept:billed-stay doesn't say %q:\n%s", want, out)
		}
	}
}

// Each entry says what kind of thing it is and what uses it, and a
// capability which entries it uses.
// docqet:verifies capability:record-an-entry capability:view-entries
func TestRecordAnEntry(t *testing.T) {
	tests := []struct {
		args []string
		want []string
		not  string
	}{
		{args: []string{"check"}, not: "docqet/entries/"},
		{args: []string{"show", "entry:card"}, want: []string{"Card", "concept:payment-method", "used by", "capability:deposits", "capability:refunds"}},
		{args: []string{"show", "concept:payment-method"}, want: []string{"entry:card", "entry:cash"}},
		{args: []string{"show", "capability:deposits"}, want: []string{"entries concept:payment-method", "entry:card"}, not: "entry:cash"},
		{args: []string{"show", "feature:payments"}, want: []string{"entry:card", "entry:cash"}},
		{args: []string{"list", "entries", "--is", "payment-method"}, want: []string{"used by 3", "used by 1"}},
		{args: []string{"list", "entries", "--within", "entry:card"}, want: []string{"No entries"}, not: "entry:cash"},
	}
	for _, tt := range tests {
		t.Run(strings.Join(tt.args, " "), func(t *testing.T) {
			out, _ := run(t, "hotel-billing", tt.args...)
			for _, want := range tt.want {
				if !strings.Contains(out, want) {
					t.Errorf("it doesn't say %q:\n%s", want, out)
				}
			}
			if tt.not != "" && strings.Contains(out, tt.not) {
				t.Errorf("it says %q, and shouldn't:\n%s", tt.not, out)
			}
		})
	}

	// A filter for a kind there isn't is refused, not answered with none.
	if out, code := run(t, "hotel-billing", "list", "entries", "--is", "no-such-kind"); code == 0 {
		t.Errorf("list entries --is no-such-kind exited 0, want an error:\n%s", out)
	}
}

// A project's capability docs are read and checked, and each one shows as
// written, with its level, feature, the personas who use it, initiatives
// and the rules it follows.
// docqet:verifies capability:record-a-capability
func TestRecordACapability(t *testing.T) {
	out, code := run(t, "hotel-bookings", "check")
	if code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}

	out, code = run(t, "hotel-bookings", "show", "capability:waitlist")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Waitlist a guest", "Draft", "feature:reservations", "used by      persona:front-desk-clerk", "initiative:busy-season", "rule:no-double-booking"} {
		if !strings.Contains(out, want) {
			t.Errorf("show capability:waitlist doesn't say %q:\n%s", want, out)
		}
	}

	out, code = run(t, "hotel-billing", "show", "capability:invoices")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Invoice a company", "Alpha", "feature:company-accounts", "rule:invoice-numbers-in-sequence"} {
		if !strings.Contains(out, want) {
			t.Errorf("show capability:invoices doesn't say %q:\n%s", want, out)
		}
	}
}

// A project's persona docs are read and checked, and each one shows as
// written.
// docqet:verifies capability:record-a-persona
func TestRecordAPersona(t *testing.T) {
	out, code := run(t, "hotel-bookings", "check")
	if code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}
	if strings.Contains(out, "persona:") {
		t.Errorf("check reported a persona, want none:\n%s", out)
	}

	out, code = run(t, "hotel-bookings", "show", "persona:front-desk-clerk")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Maria", "Front desk clerk", "capability:room-booking"} {
		if !strings.Contains(out, want) {
			t.Errorf("show persona:front-desk-clerk doesn't say %q:\n%s", want, out)
		}
	}
}

// A project's problem docs are read and checked, and each one shows as
// written, with who has it and what solves it. The example's problems are
// named by features in hotel-billing, the product's other project, which
// check only notes.
// docqet:verifies capability:record-a-problem
func TestRecordAProblem(t *testing.T) {
	out, code := run(t, "hotel-bookings", "check")
	if code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}

	out, code = run(t, "hotel-bookings", "show", "problem:room-given-to-two-guests")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Rooms given to two guests", "persona:front-desk-clerk", "feature:reservations"} {
		if !strings.Contains(out, want) {
			t.Errorf("show problem:room-given-to-two-guests doesn't say %q:\n%s", want, out)
		}
	}
}

// A project's area, feature and initiative docs are read and checked, and
// each one shows as written, with what names it. A problem named through a
// capability and a draft is solved by the draft alone.
// docqet:verifies capability:record-an-area capability:record-a-feature
// docqet:verifies capability:record-an-initiative
func TestRecordAreasFeaturesAndInitiatives(t *testing.T) {
	if out, code := run(t, "hotel-bookings", "check"); code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}
	for _, tt := range []struct {
		args string
		want []string
		not  string
	}{
		{args: "show area:guest-stays", want: []string{"Guest stays", "Looking after guests from their booking to their check-out.", "feature:front-desk, feature:reservations", "rule:no-double-booking"}},
		{args: "show area:property", want: []string{"Property", "Maintenance belongs here too"}},
		{args: "show feature:reservations", want: []string{
			"Reservations", "area:guest-stays", "capability:waitlist (draft)",
			"problem:room-given-to-two-guests: Clerks see every night of a stay at once before they book a room. (through capability:room-booking)",
		}},
		{args: "show problem:full-nights-turn-guests-away", want: []string{"feature:reservations", "capability:waitlist"}, not: "capability:room-booking"},
		{args: "show initiative:busy-season", want: []string{
			"Busy season", "Handling full nights", "capability:group-bookings, capability:room-status, capability:waitlist",
			"feature:housekeeping, feature:reservations", "persona:front-desk-clerk, persona:housekeeper",
		}},
		{args: "show persona:housekeeper", want: []string{"initiative:busy-season"}},
		{args: "list initiatives", want: []string{"initiative:busy-season", "3 capabilities"}},
	} {
		t.Run(tt.args, func(t *testing.T) {
			out, code := run(t, "hotel-bookings", strings.Fields(tt.args)...)
			if code != 0 {
				t.Fatalf("exited %d, want 0:\n%s", code, out)
			}
			for _, want := range tt.want {
				if !strings.Contains(out, want) {
					t.Errorf("it doesn't say %q:\n%s", want, out)
				}
			}
			if tt.not != "" && strings.Contains(out, tt.not) {
				t.Errorf("it says %q, and shouldn't:\n%s", tt.not, out)
			}
		})
	}
}

// A project's gap docs are read and checked, and each one shows as written,
// product or technical, with what it's on, what it affects and its ratings.
// docqet:verifies capability:record-a-gap
func TestRecordAGap(t *testing.T) {
	for _, c := range []struct {
		example, gap string
		want         []string
	}{
		{"hotel-bookings", "gap:calendar-needs-a-mouse", []string{"Calendar needs a mouse", "product", "capability:room-booking", "blocking, certain, all", "outcome:usability/beta/everyone"}},
		{"hotel-billing", "gap:corrections-of-corrections-untested", []string{"Corrections of corrections untested", "technical", "component:ledger", "damaging, expected, few", "outcome:maintainability/ga/others-can-change"}},
	} {
		if out, code := run(t, c.example, "check"); code != 0 {
			t.Errorf("check of %s exited %d, want 0:\n%s", c.example, code, out)
		}
		out, code := run(t, c.example, "show", c.gap)
		if code != 0 {
			t.Fatalf("show %s exited %d, want 0:\n%s", c.gap, code, out)
		}
		for _, want := range c.want {
			if !strings.Contains(out, want) {
				t.Errorf("show %s doesn't say %q:\n%s", c.gap, want, out)
			}
		}
	}
}

// A gap marked in the code is found from the gap, and the gap from the code.
// docqet:verifies capability:mark-a-gap-in-code
func TestMarkAGapInCode(t *testing.T) {
	const gap, file = "gap:clashes-logged-as-unknown", "src/booking/repository.ts"
	if out, code := run(t, "hotel-bookings", "show", gap); code != 0 || !strings.Contains(out, file) {
		t.Errorf("show %s exited %d, want 0 and it to say %s:\n%s", gap, code, file, out)
	}
	if out, code := run(t, "hotel-bookings", "touches", file); code != 0 || !strings.Contains(out, gap) {
		t.Errorf("touches %s exited %d, want 0 and it to say %s:\n%s", file, code, gap, out)
	}
}

// Status shows how ready the project is and why, its parts adding up to
// what's missing, then the steps that would raise it, most first.
// docqet:verifies capability:view-readiness capability:work-out-maturity
// docqet:verifies capability:roll-up-exposure capability:find-the-next-step
func TestSeeStatus(t *testing.T) {
	missing := regexp.MustCompile(`(?m)^Readiness +(\d+)% \w+: (\d+) short of GA, (\d+) unmet, (\d+) at stake$`)
	for _, args := range [][]string{{"status"}, {"status", "--for", "capability:room-booking"}} {
		out, code := run(t, "hotel-bookings", args...)
		if code != 0 {
			t.Fatalf("%v exited %d, want 0:\n%s", args, code, out)
		}
		parts := missing.FindStringSubmatch(out)
		if parts == nil {
			t.Fatalf("%v doesn't show readiness with its parts:\n%s", args, out)
		}
		sum := 0
		for _, p := range parts[1:] {
			n, err := strconv.Atoi(p)
			if err != nil {
				t.Fatal(err)
			}
			sum += n
		}
		if sum != 100 {
			t.Errorf("%v's readiness and its parts add up to %d, want 100: %s", args, sum, parts[0])
		}
		for _, want := range []string{`(?m)^Maturity +\d+% [A-Z]`, `(?m)^Exposure +\d+ [a-z]`, `Steps, most first\n +\+\d`, `Close gap:calendar-needs-a-mouse`, `Promote capability:room-booking to GA`} {
			if !regexp.MustCompile(want).MatchString(out) {
				t.Errorf("%v doesn't show %s:\n%s", args, want, out)
			}
		}
	}
	if out, code := run(t, "hotel-bookings", "status", "--for", "feature:nowhere"); code == 0 || !strings.Contains(out, "feature:nowhere") {
		t.Errorf("status --for something that isn't there exited %d, want it to fail and say so:\n%s", code, out)
	}
}

// Each gap and decision shows its risk, riskiest first where asked, and a
// decision that isn't rated says it has none.
// docqet:verifies capability:score-risk
func TestSeeRisk(t *testing.T) {
	out, code := run(t, "hotel-bookings", "list", "gaps", "--sort", "risk")
	first, last := strings.Index(out, "risk 100 (unacceptable)"), strings.Index(out, "risk 20 (acceptable)")
	if code != 0 || first < 0 || last < first {
		t.Errorf("list gaps --sort risk exited %d, want 0 and the riskiest first:\n%s", code, out)
	}
	for _, args := range [][]string{{"show", "decision:no-shows"}, {"list", "decisions"}, {"show", "capability:cancellations"}} {
		if out, code := run(t, "hotel-bookings", args...); code != 0 || !strings.Contains(out, "not rated, so no risk") {
			t.Errorf("%v exited %d, want 0 and it to say no-shows has no risk:\n%s", args, code, out)
		}
	}
}

// The rubric shows whole, by level, or an outcome at a time.
// docqet:verifies capability:view-the-rubric
func TestViewTheRubric(t *testing.T) {
	for _, c := range []struct {
		args []string
		want []string
	}{
		{[]string{"rubric"}, []string{"Usability: Can its users learn and use it on their own?", "outcome:utility/prototype/judged", "outcome:supportability/ga/help"}},
		{[]string{"rubric", "--level", "beta"}, []string{"What Beta expects, with what lower levels carry up", "outcome:utility/alpha/end-to-end", "outcome:reliability/beta/data-kept", "How meeting it might look at Beta", "Likely overengineering at Beta"}},
		{[]string{"rubric", "outcome:reliability/beta/data-kept"}, []string{"Data kept across changes", "Reliability, from Beta", "How meeting it might look", "Likely overengineering"}},
	} {
		out, code := run(t, "hotel-bookings", c.args...)
		if code != 0 {
			t.Fatalf("%v exited %d, want 0:\n%s", c.args, code, out)
		}
		for _, want := range c.want {
			if !strings.Contains(out, want) {
				t.Errorf("%v doesn't say %q:\n%s", c.args, want, out)
			}
		}
	}
	if out, _ := run(t, "hotel-bookings", "rubric", "--level", "beta"); strings.Contains(out, "/ga/") {
		t.Errorf("rubric --level beta says what only GA expects:\n%s", out)
	}
}

// What the next level would add to a capability shows with what already
// affects each outcome, and only what its own level doesn't expect yet.
// docqet:verifies capability:view-level-claims
func TestSeeWhatTheNextLevelAdds(t *testing.T) {
	out, code := run(t, "hotel-bookings", "rubric", "--for", "capability:room-booking", "--to", "ga")
	if code != 0 {
		t.Fatalf("rubric --for exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Beta → GA", "outcome:reliability/ga/recovery", "migrations-only-go-forward", "check it before promoting"} {
		if !strings.Contains(out, want) {
			t.Errorf("rubric --for room-booking --to ga doesn't say %q:\n%s", want, out)
		}
	}
	if strings.Contains(out, "/beta/") {
		t.Errorf("rubric --for room-booking --to ga lists what Beta already expects:\n%s", out)
	}
}

// The rubric's qualities and expected outcomes are looked up like any doc,
// though no project declares them: an outcome with the capabilities whose
// level expects it, where it stands for each, and what affects or meets it.
// docqet:verifies capability:look-up-a-doc
func TestLookUpThePartsOfTheRubric(t *testing.T) {
	for _, c := range []struct {
		args []string
		want []string
	}{
		{
			args: []string{"show", "quality:usability"},
			want: []string{"quality:usability   Usability", "built into docqet", "beta outcomes", "outcome:usability/beta/everyone"},
		},
		{
			args: []string{"show", "outcome:usability/beta/everyone"},
			want: []string{"It works for everyone it's meant for.", "quality:usability", "capability:room-booking (beta, gap)", "gap:calendar-needs-a-mouse", "How meeting it might look"},
		},
		{
			args: []string{"show", "outcome:reliability/beta/undo-release"},
			want: []string{"met by", "mechanism:deployment", "capability:check-in (beta, evidence)"},
		},
		{
			args: []string{"list", "qualities"},
			want: []string{"quality:security", "Is it protected, and does it follow the rules?"},
		},
		{
			args: []string{"list", "outcomes", "--stability", "beta"},
			want: []string{"outcome:usability/beta/everyone", "not met by 1"},
		},
	} {
		out, code := run(t, "hotel-bookings", c.args...)
		if code != 0 {
			t.Fatalf("%v exited %d, want 0:\n%s", c.args, code, out)
		}
		for _, want := range c.want {
			if !strings.Contains(out, want) {
				t.Errorf("%v doesn't say %q:\n%s", c.args, want, out)
			}
		}
	}

	out, code := run(t, "hotel-bookings", "show", "outcome:usability/beta/nobody")
	if code == 0 || !strings.Contains(out, "isn't in the rubric") {
		t.Errorf("show of an outcome the rubric hasn't exited %d, want it refused as not in the rubric:\n%s", code, out)
	}
}
