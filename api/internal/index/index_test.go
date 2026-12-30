package index

import (
	"reflect"
	"slices"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/docqet/docqet/api/internal/check"
	"github.com/docqet/docqet/api/internal/state"
)

// implements is written in two parts so that Docqet's own index doesn't read
// the fixtures' annotations as this project's.
const implements = "docqet:" + "implements"

const inProduct = "project:\n  id: hotel-billing\n  name: Hotel Billing\nproduct:\n  id: hotel\n  name: Hotel\n"

// indexOf indexes a project of files, failing the test if it can't be read.
func indexOf(t *testing.T, files map[string]string) *state.State {
	t.Helper()
	fsys := fstest.MapFS{}
	for name, text := range files {
		fsys[name] = &fstest.MapFile{Data: []byte(text)}
	}
	st, err := Index(fsys)
	if err != nil {
		t.Fatal(err)
	}
	return st
}

// found is the findings of type typ, each as "<subject>: <message>".
func found(st *state.State, typ string) []string {
	var out []string
	for _, f := range st.Findings {
		if f.Type == typ {
			out = append(out, f.Subject+": "+f.Message)
		}
	}
	return out
}

// docqet:verifies capability:contribute-to-a-shared-doc
func TestContributions(t *testing.T) {
	tests := []struct {
		name   string
		config string
		doc    string
		want   string // what the one invalid-frontmatter or duplicate-id finding says, or "" for none
	}{
		{name: "to another project's capability", config: inProduct, doc: "---\ndocqet: contribution\nto: capability:check-out\n---\nThe bill is settled.\n"},
		{name: "no to", config: inProduct, doc: "---\ndocqet: contribution\n---\nOurs.\n", want: "names the capability it's to"},
		{name: "to a rule", config: inProduct, doc: "---\ndocqet: contribution\nto: rule:closed-bills\n---\nOurs.\n", want: "only a capability takes a contribution"},
		{name: "to no reference", config: inProduct, doc: "---\ndocqet: contribution\nto: check out\n---\nOurs.\n", want: "isn't a reference"},
		{name: "with an id", config: inProduct, doc: "---\ndocqet: contribution\nid: check-out\nto: capability:check-out\n---\nOurs.\n", want: "id"},
		{name: "with nothing to say", config: inProduct, doc: "---\ndocqet: contribution\nto: capability:check-out\n---\n", want: "empty"},
		{name: "in no product", config: "project:\n  id: billing\n  name: Billing\n", doc: "---\ndocqet: contribution\nto: capability:check-out\n---\nOurs.\n", want: "names no product"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := indexOf(t, map[string]string{"docqet.yaml": tt.config, "docqet/check-out.md": tt.doc})
			got := found(st, state.InvalidFrontmatter)
			switch {
			case tt.want == "" && len(got) > 0:
				t.Errorf("findings %v, want none", got)
			case tt.want != "" && (len(got) != 1 || !strings.Contains(got[0], tt.want)):
				t.Errorf("findings %v, want one saying %q", got, tt.want)
			}
			if tt.want == "" && (len(st.Contributions) != 1 || st.Contributions[0].To != "capability:check-out") {
				t.Errorf("contributions = %+v, want the one to capability:check-out", st.Contributions)
			}
			if err := check.Validate(st); err != nil {
				t.Errorf("the state isn't valid: %v", err)
			}
		})
	}

	t.Run("to its own capability, twice", func(t *testing.T) {
		st := indexOf(t, map[string]string{
			"docqet.yaml":          inProduct,
			"docqet/check-out.md":  "---\ndocqet: capability\nid: check-out\nname: Check out\ndescription: Guests leave.\nstability: beta\n---\n",
			"docqet/ours.md":       "---\ndocqet: contribution\nto: capability:check-out\n---\nOurs.\n",
			"docqet/ours-again.md": "---\ndocqet: contribution\nto: capability:check-out\n---\nOurs again.\n",
		})
		if got := found(st, state.InvalidFrontmatter); len(got) != 2 || !strings.Contains(got[0], "This project declares capability:check-out") {
			t.Errorf("invalid-frontmatter = %v, want each contribution to its own capability", got)
		}
		if got := found(st, state.DuplicateID); len(got) != 1 || !strings.Contains(got[0], "Two contributions") {
			t.Errorf("duplicate-id = %v, want the second contribution", got)
		}
	})
}

// docqet:verifies capability:contribute-to-a-shared-doc
func TestDefinedElsewhere(t *testing.T) {
	files := func(config string) map[string]string {
		return map[string]string{
			"docqet.yaml": config,
			"docqet/split-bills.md": "---\ndocqet: capability\nid: split-bills\nname: Split bills\ndescription: Guests split a bill.\n" +
				"stability: beta\nwithin: feature:front-desk\nfollows: [rule:closed-bills]\n---\n",
			"docqet/slow.md": "---\ndocqet: gap\nid: slow\nname: Slow\nkind: technical\non: [component:ledger]\nimpact: inconvenient\n" +
				"likelihood: possible\nreach: few\ndescription: It's slow.\n---\n",
			"src/pay.ts": "// " + implements + " capability:check-out rule:closed-bills\npay()\n// " + implements + " component:ledger\nledger()\n",
		}
	}

	st := indexOf(t, files(inProduct))
	elsewhere := found(st, state.DefinedElsewhere)
	want := []string{"feature:front-desk", "rule:closed-bills", "capability:check-out", "rule:closed-bills"}
	if len(elsewhere) != len(want) {
		t.Fatalf("defined-elsewhere = %v, want the feature, the rule, and the two annotated docs", elsewhere)
	}
	for _, f := range st.Findings {
		if f.Type == state.DefinedElsewhere && f.Target == "" {
			t.Errorf("%s has no target", f.Message)
		}
	}
	if len(st.Elsewhere) != 2 || st.Elsewhere[0].Ref != "capability:check-out" || len(st.Elsewhere[0].Evidence.Implements) != 1 {
		t.Errorf("elsewhere = %+v, want the evidence for capability:check-out and rule:closed-bills", st.Elsewhere)
	}
	// A component or a gap is this project's own, so one it doesn't have
	// doesn't exist.
	unknown := found(st, state.UnknownID)
	if len(unknown) != 2 || !strings.Contains(strings.Join(unknown, "\n"), "component:ledger") {
		t.Errorf("unknown-id = %v, want the gap's component and the annotation's", unknown)
	}
	if err := check.Validate(st); err != nil {
		t.Errorf("the state isn't valid: %v", err)
	}

	alone := indexOf(t, files("project:\n  id: billing\n  name: Billing\n"))
	if got := found(alone, state.DefinedElsewhere); len(got) != 0 {
		t.Errorf("a project of no product has defined-elsewhere %v, want unknown-id", got)
	}
	if got := found(alone, state.UnknownID); len(got) != 6 {
		t.Errorf("a project of no product has unknown-id %v, want every link and annotation it can't resolve", got)
	}
	if len(alone.Elsewhere) != 0 {
		t.Errorf("a project of no product keeps evidence elsewhere: %+v", alone.Elsewhere)
	}
}

// A persona's capabilities are those that say they're used by them, with
// the features those are in: one that only serves them, through a problem
// they have, isn't theirs.
// docqet:verifies capability:record-a-capability
// docqet:verifies capability:view-personas
func TestUsedBy(t *testing.T) {
	st := indexOf(t, map[string]string{
		"docqet.yaml":                    "project:\n  id: hotel\n  name: Hotel\n",
		"docqet/personas/clerk.md":       "---\ndocqet: persona\nid: clerk\nname: Maria\ndescription: Runs the front desk.\n---\n",
		"docqet/personas/manager.md":     "---\ndocqet: persona\nid: manager\nname: Ana\ndescription: Runs the hotel.\n---\n",
		"docqet/problems/full-nights.md": "---\ndocqet: problem\nid: full-nights\nname: Full nights\ndescription: Guests are turned away.\nfelt-by: [persona:manager]\n---\n",
		"docqet/features/stays.md":       "---\ndocqet: feature\nid: stays\nname: Stays\ndescription: Stays.\nsolves: [problem:full-nights]\n---\n",
		"docqet/capabilities/book.md":    "---\ndocqet: capability\nid: room-booking\nname: Book a room\ndescription: Clerks book rooms.\nstability: beta\nwithin: feature:stays\nused-by: [persona:clerk]\n---\n",
		"docqet/capabilities/odd.md":     "---\ndocqet: capability\nid: odd\nname: Do something odd\ndescription: Odd.\nstability: beta\nused-by: [feature:stays]\n---\n",
	})
	persona := func(id string) state.Persona {
		for _, p := range st.Personas {
			if p.ID == id {
				return p
			}
		}
		t.Fatalf("no persona %s", id)
		return state.Persona{}
	}
	if clerk := persona("clerk"); !slices.Equal(clerk.Capabilities, []string{"capability:room-booking"}) || !slices.Equal(clerk.Features, []string{"feature:stays"}) {
		t.Errorf("the clerk uses %v in %v, want room booking in stays", clerk.Capabilities, clerk.Features)
	}
	if manager := persona("manager"); len(manager.Capabilities) != 0 {
		t.Errorf("the manager uses %v, want nothing: room booking only serves them", manager.Capabilities)
	}
	for _, c := range st.Capabilities {
		if c.ID == "room-booking" && (!slices.Equal(c.UsedBy, []string{"persona:clerk"}) || !slices.Equal(c.Personas, []string{"persona:manager"})) {
			t.Errorf("room booking is used by %v and serves %v, want the clerk and the manager", c.UsedBy, c.Personas)
		}
	}
	if got := found(st, state.InvalidFrontmatter); len(got) != 1 || !strings.Contains(got[0], "used-by lists feature:stays") {
		t.Errorf("invalid-frontmatter = %q, want one for used-by naming a feature", got)
	}
}

// A gap comment is on the gap it names, whatever comment it's in, and one
// naming no gap is a finding.
// docqet:verifies capability:mark-a-gap-in-code
func TestGapComments(t *testing.T) {
	const comment = "docqet:" + "gap "
	const slow = "---\ndocqet: gap\nid: slow\nname: Slow\nkind: technical\non: [component:ledger]\nimpact: damaging\nlikelihood: possible\nreach: few\ndescription: It's slow.\n---\n"
	tests := []struct {
		name string
		line string
		want string // the finding, or "" for a place on the gap
	}{
		{name: "line comment", line: "// " + comment + "gap:slow"},
		{name: "closer right against it", line: "/* " + comment + "gap:slow*/"},
		{name: "markup closer right against it", line: "<!-- " + comment + "gap:slow-->"},
		{name: "template closer right against it", line: "{# " + comment + "gap:slow#}"},
		{name: "in a sentence", line: "# " + comment + "gap:slow, for now"},
		{name: "no such gap", line: "/* " + comment + "gap:missing*/", want: state.UnknownID},
		{name: "not a gap", line: "// " + comment + "component:ledger", want: state.InvalidAnnotation},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := indexOf(t, map[string]string{
				"docqet.yaml":      "project:\n  id: billing\n  name: Billing\n",
				"docqet/ledger.md": "---\ndocqet: component\nid: ledger\nname: Ledger\ndescription: Keeps the lines.\n---\n",
				"docqet/slow.md":   slow,
				"src/ledger.txt":   "first\n" + tt.line + "\nadd {\n  line\n}\n",
			})
			if len(st.Gaps) != 1 {
				t.Fatalf("gaps = %+v, want one", st.Gaps)
			}
			if tt.want != "" {
				if got := found(st, tt.want); len(got) != 1 || len(st.Gaps[0].Places) != 0 {
					t.Errorf("%s = %v, places %v, want one finding and no place", tt.want, got, st.Gaps[0].Places)
				}
				return
			}
			if want := []state.Place{{File: "src/ledger.txt", Line: 3, End: 5}}; !reflect.DeepEqual(st.Gaps[0].Places, want) {
				t.Errorf("places = %v, want %v", st.Gaps[0].Places, want)
			}
		})
	}
}

// A doc whose frontmatter is marked out a little wrong is read, or reported,
// never passed over.
// docqet:verifies capability:write-docs
func TestFrontmatterFences(t *testing.T) {
	const fields = "docqet: persona\nid: clerk\nname: Clerk\ndescription: Works the desk.\n"
	tests := []struct {
		name     string
		text     string
		personas int
		findings int
	}{
		{name: "a byte order mark", text: "\ufeff---\n" + fields + "---\n", personas: 1},
		{name: "a space after the opening line", text: "--- \n" + fields + "---\n", personas: 1},
		{name: "never closed", text: "---\n" + fields + "\nMore about them.\n", findings: 1},
		{name: "a rule across a page that isn't a doc", text: "---\n\nWrite it as:\n\n" + fields},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			st := indexOf(t, map[string]string{
				"docqet.yaml":     "project:\n  id: billing\n  name: Billing\n",
				"docqet/clerk.md": tt.text,
			})
			if got := found(st, state.InvalidFrontmatter); len(st.Personas) != tt.personas || len(got) != tt.findings {
				t.Errorf("%d personas and findings %v, want %d and %d", len(st.Personas), got, tt.personas, tt.findings)
			}
		})
	}
}
