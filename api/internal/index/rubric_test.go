package index

import "testing"

// Every outcome has a name and an expectation, and no two share a name, so a
// list showing names alone still tells them apart.
func TestRubricOutcomesNamed(t *testing.T) {
	r, err := Rubric()
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]string{}
	for _, q := range r.Qualities {
		for _, l := range q.Levels {
			for _, o := range l.Outcomes {
				if o.Name == "" || o.Expectation == "" {
					t.Errorf("%s: name %q, expectation %q: want both", o.ID, o.Name, o.Expectation)
				}
				if other, ok := seen[o.Name]; ok {
					t.Errorf("%s and %s are both named %q", other, o.ID, o.Name)
				}
				seen[o.Name] = o.ID
			}
		}
	}
}
