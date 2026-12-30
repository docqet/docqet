package check

import (
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/state"
)

// A scope that names nothing would leave its evidence counting for nothing,
// so check says so.
// docqet:verifies capability:see-which-features-keep-to-an-areas-rules
func TestScopesNameWhatsThere(t *testing.T) {
	for scope, want := range map[string]string{
		"feature:reservations": "",
		"feature:resevations":  state.UnknownID,
		"concept:room":         state.InvalidAnnotation,
	} {
		t.Run(scope, func(t *testing.T) {
			st := &state.State{
				Features: []state.Feature{{ID: "reservations", File: "reservations.md", Name: "Reservations"}},
				Rules: []state.Rule{{ID: "no-double-booking", File: "a.md", Name: "A room can't be double-booked", Kind: state.KindProduct,
					Evidence: state.Evidence{Verifies: []state.Place{{File: "booking.test.ts", Line: 3, End: 4, Scope: []string{scope}}}}}},
			}
			var got strings.Builder
			for _, f := range Check(st) {
				if f.Type == state.UnknownID || f.Type == state.InvalidAnnotation {
					got.WriteString(f.Type)
				}
			}
			if got.String() != want {
				t.Errorf("findings = %q, want %q", got.String(), want)
			}
		})
	}
}
