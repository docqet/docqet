//go:build e2e

package e2e

import (
	"strings"
	"testing"
)

// A word's meaning is looked up by its ID, and one of its values as
// <term>/<value>.
// docqet:verifies capability:look-up-a-docqet-word
func TestLookUpADocqetWord(t *testing.T) {
	out, code := run(t, "hotel-bookings", "guide", "impact/blocking")
	if code != 0 || !strings.Contains(out, "Impact › Blocking") {
		t.Errorf("guide impact/blocking exited %d, want the value's meaning:\n%s", code, out)
	}
	if out, code := run(t, "hotel-bookings", "guide", "no-such-word"); code == 0 {
		t.Errorf("guide no-such-word exited 0, want it refused:\n%s", out)
	}
}

// Choosing a doc is a list of questions whose first yes says where it goes
// instead, and a field's value is chosen the same way.
// docqet:verifies capability:decide-what-to-write
func TestDecideWhatToWrite(t *testing.T) {
	out, code := run(t, "hotel-bookings", "guide", "gap", "--choosing")
	if code != 0 || !strings.Contains(out, "it's a tradeoff (docqet guide tradeoff)") || !strings.Contains(out, "Every no: it's a gap.") {
		t.Errorf("guide gap --choosing exited %d, want its steps leading to a tradeoff and to a gap:\n%s", code, out)
	}
	out, code = run(t, "hotel-bookings", "guide", "gap", "impact")
	if code != 0 || !strings.Contains(out, "Yes → blocking (Blocking)") {
		t.Errorf("guide gap impact exited %d, want its value chosen by steps:\n%s", code, out)
	}
}
