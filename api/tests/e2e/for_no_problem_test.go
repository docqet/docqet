//go:build e2e

package e2e

import (
	"strings"
	"testing"
)

// The features and capabilities that solve no problem are listed with what
// keeping each costs, and check says both ways out: write the problem down,
// or take the part out.
// docqet:verifies capability:see-what-is-for-no-problem
func TestSeeWhatIsForNoProblem(t *testing.T) {
	out, code := run(t, "hotel-bookings", "list", "capabilities", "--for", "none")
	if code != 0 {
		t.Fatalf("list capabilities --for none exited %d, want 0:\n%s", code, out)
	}
	if !strings.Contains(out, "capability:rate-calendar") || !strings.Contains(out, "implemented in 0 places, verified in 0") {
		t.Errorf("list capabilities --for none doesn't list rate-calendar with what keeping it costs:\n%s", out)
	}
	if strings.Contains(out, "capability:room-booking") {
		t.Errorf("list capabilities --for none lists room-booking, which solves a problem:\n%s", out)
	}

	out, code = run(t, "hotel-bookings", "list", "features", "--for", "none")
	if code != 0 || !strings.Contains(out, "No features.") {
		t.Errorf("list features --for none exited %d, want every feature to solve a problem:\n%s", code, out)
	}

	for _, args := range [][]string{
		{"list", "features", "--for", "persona:front-desk-clerk"},
		{"list", "gaps", "--for", "none"},
	} {
		if out, code := run(t, "hotel-bookings", args...); code == 0 {
			t.Errorf("%v exited 0, want it refused:\n%s", args, out)
		}
	}

	out, _ = run(t, "hotel-bookings", "check")
	if !strings.Contains(out, "capability:rate-calendar") || !strings.Contains(out, "or consider whether it's needed") {
		t.Errorf("check doesn't offer taking rate-calendar out:\n%s", out)
	}
}
