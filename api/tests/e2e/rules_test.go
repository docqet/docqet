//go:build e2e

package e2e

import (
	"strings"
	"testing"
)

// A project's rule docs are read and checked, and each one shows as written,
// product or technical, with where it comes from and what follows it.
// docqet:verifies capability:record-a-rule
func TestRecordARule(t *testing.T) {
	out, code := run(t, "hotel-billing", "check")
	if code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}
	if strings.Contains(out, "docqet/rules/") {
		t.Errorf("check reported a rule doc, want none:\n%s", out)
	}

	for rule, want := range map[string][]string{
		"rule:invoice-numbers-in-sequence":      {"Invoice numbers run in sequence", "product", "Tax law", "VAT Directive 2006/112/EC, Article 226 (https://", "capability:invoices"},
		"rule:only-the-ledger-writes-to-a-bill": {"Only the ledger writes to a bill", "technical", "component:ledger"},
	} {
		out, code := run(t, "hotel-billing", "show", rule)
		if code != 0 {
			t.Fatalf("show %s exited %d, want 0:\n%s", rule, code, out)
		}
		for _, w := range want {
			if !strings.Contains(out, w) {
				t.Errorf("show %s doesn't say %q:\n%s", rule, w, out)
			}
		}
	}
}

// Rules are listed a kind at a time, and one shows how what follows it stands
// on it.
// docqet:verifies capability:view-rules
func TestViewRules(t *testing.T) {
	const product, technical = "rule:no-double-booking", "rule:migrations-keep-the-old-release-working"
	for kind, c := range map[string]struct{ has, hasNot string }{
		"product":   {product, technical},
		"technical": {technical, product},
	} {
		out, code := run(t, "hotel-bookings", "list", "rules", "--kind", kind)
		if code != 0 {
			t.Fatalf("list rules --kind %s exited %d, want 0:\n%s", kind, code, out)
		}
		if !strings.Contains(out, c.has) || strings.Contains(out, c.hasNot) {
			t.Errorf("list rules --kind %s should have %s and not %s:\n%s", kind, c.has, c.hasNot, out)
		}
	}

	out, code := run(t, "hotel-bookings", "show", product)
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"area:guest-stays", "capability:room-booking (evidence)", "feature:reservations (evidence)"} {
		if !strings.Contains(out, want) {
			t.Errorf("show %s doesn't say %q:\n%s", product, want, out)
		}
	}

	if out, code := run(t, "hotel-bookings", "show", "rule:no-such-rule"); code == 0 {
		t.Errorf("show rule:no-such-rule exited 0, want an error:\n%s", out)
	}
}

// An area says how each of its features stands on the rules they all keep to.
// docqet:verifies capability:see-which-features-keep-to-an-areas-rules
func TestAnAreaSaysWhichFeaturesKeepToItsRules(t *testing.T) {
	out, code := run(t, "hotel-bookings", "show", "area:guest-stays")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	if want := "rule:no-double-booking: feature:front-desk (evidence), feature:reservations (evidence)"; !strings.Contains(out, want) {
		t.Errorf("show area:guest-stays doesn't say %q:\n%s", want, out)
	}
}
