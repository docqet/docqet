package services

import (
	"encoding/json"
	"reflect"
	"testing"

	"github.com/docqet/docqet/api/internal/state"
)

// A state is read back as it was stored, and so is one stored before states
// were gzipped, with the rubric they carried then.
func TestStoredStatesAreRead(t *testing.T) {
	st := &state.State{Docqet: state.Version, Project: state.Ident{ID: "hotel", Name: "Hotel"}, Capabilities: []state.Capability{{ID: "check-in", File: "check-in.md"}}}
	_, packed, err := packState(st)
	if err != nil {
		t.Fatal(err)
	}
	plain, err := json.Marshal(struct {
		*state.State
		Rubric map[string]any `json:"rubric"`
	}{st, map[string]any{"kinds": []any{}}})
	if err != nil {
		t.Fatal(err)
	}
	for name, body := range map[string][]byte{"gzipped": packed, "plain": plain} {
		if got, err := unpackState(body); err != nil || !reflect.DeepEqual(got, st) {
			t.Errorf("%s = %+v, %v, want %+v", name, got, err, st)
		}
	}
}
