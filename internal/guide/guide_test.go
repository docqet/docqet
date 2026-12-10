package guide

import (
	"cmp"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/index"
	"github.com/docqet/docqet/internal/state"
)

// docTypes is every doc type, as the format names them.
var docTypes = []string{
	state.TypeArea, state.TypeFeature, state.TypeCapability, state.TypeRule, state.TypeConcept,
	state.TypePersona, state.TypeProblem, state.TypeConstraint, state.TypeInitiative,
	state.TypeMechanism, state.TypeComponent, state.TypeArchetype,
	state.TypeGap, state.TypeTradeoff, state.TypeDecision, state.TypeContribution,
}

// fieldValues is, for each field that takes one of a set of values, the
// values the format allows, by <doc type>.<field>.
func fieldValues() map[string][]string {
	kinds := []string{state.KindProduct, state.KindTechnical}
	return map[string][]string{
		"capability.stability": append([]string{"draft"}, state.Levels...),
		"rule.kind":            state.RuleKindIDs(),
		"gap.kind":             kinds,
		"tradeoff.kind":        kinds,
		"decision.kind":        kinds,
		"gap.impact":           state.Impacts,
		"gap.likelihood":       state.Likelihoods,
		"gap.reach":            state.Reaches,
		"decision.impact":      state.Impacts,
		"decision.likelihood":  state.Likelihoods,
		"decision.reach":       state.Reaches,
		"mechanism.applies":    state.Applies,
	}
}

// termValues is, for each term with values, the values the code has.
func termValues() map[string][]string {
	var verdicts, readiness []string
	for _, v := range derive.Verdicts {
		verdicts = append(verdicts, string(v))
	}
	for _, b := range derive.ReadinessBands {
		readiness = append(readiness, strings.ToLower(b.Name))
	}
	return map[string][]string{
		"stability":            append([]string{"draft"}, state.Levels...),
		"rule-kind":            state.RuleKindIDs(),
		"product-or-technical": {state.KindProduct, state.KindTechnical},
		"impact":               state.Impacts,
		"likelihood":           state.Likelihoods,
		"reach":                state.Reaches,
		"verdict":              verdicts,
		"maturity-band":        state.Levels,
		"readiness-band":       readiness,
		"annotation":           index.AnnotationVerbs(),
		"applies":              state.Applies,
	}
}

func TestLoad(t *testing.T) {
	if _, err := Load(); err != nil {
		t.Fatal(err)
	}
}

// TestCategories checks every term is in exactly one category, and every
// ID a category lists is a term.
func TestCategories(t *testing.T) {
	g := mustLoad(t)
	seen := map[string]string{}
	for _, c := range g.Categories {
		if len(c.IDs) == 0 {
			t.Errorf("category %s is empty", c.ID)
		}
		for _, id := range c.IDs {
			if _, ok := g.Terms[id]; !ok {
				t.Errorf("category %s lists %s, which has no file", c.ID, id)
			}
			if other, ok := seen[id]; ok {
				t.Errorf("%s is in category %s and %s", id, other, c.ID)
			}
			seen[id] = c.ID
		}
	}
	for id := range g.Terms {
		if _, ok := seen[id]; !ok {
			t.Errorf("%s is in no category", id)
		}
	}
}

// TestDocs checks every doc type has a term and a doc, and that a doc for
// anything but a doc type or a group of docs, such as an annotation, has
// none of a doc's parts.
func TestDocs(t *testing.T) {
	g := mustLoad(t)
	for _, typ := range docTypes {
		if _, ok := g.Terms[typ]; !ok {
			t.Errorf("doc type %s has no term", typ)
		}
		if _, ok := g.Docs[typ]; !ok {
			t.Errorf("doc type %s has no doc", typ)
		}
	}
	for id, d := range g.Docs {
		switch {
		case d.Includes != nil:
			for _, typ := range d.Includes {
				if !slices.Contains(docTypes, typ) {
					t.Errorf("group %s includes %s, which isn't a doc type", id, typ)
				}
			}
			if d.Kind != "" && d.Kind != state.KindProduct && d.Kind != state.KindTechnical {
				t.Errorf("group %s has kind %q: it's product or technical", id, d.Kind)
			}
		case !slices.Contains(docTypes, id):
			// Something else written in a project, such as an annotation:
			// it has no fields, body, links or named-by, since it isn't a doc.
			w := d.Writing
			if w.Fields != nil || w.Body != nil || w.Links != "" || w.NamedBy != nil || d.Kind != "" {
				t.Errorf("%s isn't a doc type, so its doc has only choosing, prose and revisiting", id)
			}
		}
	}
}

// TestFields checks the guide says how to fill in every field each doc type
// has, and no field it doesn't, and that a field with values chooses every
// value the format allows, and no other.
func TestFields(t *testing.T) {
	g := mustLoad(t)
	for _, typ := range docTypes {
		fields := index.FieldsOf(typ)
		levels := map[string]Doc{typ: g.Docs[typ]}
		for _, gr := range g.GroupsOf(typ) {
			levels[gr] = g.Docs[gr]
		}
		for at, d := range levels {
			for name := range d.Writing.Fields {
				if !slices.Contains(fields, name) {
					t.Errorf("%s's guidance for %s names %s, which isn't a field a %s has", at, typ, name, typ)
				}
			}
		}
		r, ok := g.Resolve(typ)
		if !ok {
			continue
		}
		for _, f := range r.Fields {
			if f.Writing == "" && len(f.Choosing) == 0 {
				t.Errorf("%s.%s has no guidance", typ, f.Name)
			}
			want, hasValues := fieldValues()[typ+"."+f.Name]
			var got []string
			asks := false
			for _, s := range f.Choosing {
				switch v := cmp.Or(s.Value, s.Otherwise); v {
				case "":
				case Ask:
					asks = true
				case None:
				default:
					got = append(got, v)
				}
			}
			if !hasValues {
				if len(got) > 0 {
					t.Errorf("%s.%s chooses values %v, but the format doesn't give it a set of values", typ, f.Name, got)
				}
				continue
			}
			for _, v := range got {
				if !slices.Contains(want, v) {
					t.Errorf("%s.%s chooses %s, which isn't one of the format's: %v", typ, f.Name, v, want)
				}
			}
			for _, v := range want {
				if !asks && !slices.Contains(got, v) {
					t.Errorf("%s.%s never chooses %s", typ, f.Name, v)
				}
			}
			if f.Term == "" || len(f.Values) == 0 {
				t.Errorf("%s.%s takes values, but has no term that says what each is", typ, f.Name)
			}
		}
	}
	for id, d := range g.Docs {
		for name, f := range d.Writing.Fields {
			if f.As == "" {
				continue
			}
			if _, ok := g.Docs[f.As].Writing.Fields[name]; !ok {
				t.Errorf("%s.%s takes its steps as %s's, which has no %s", id, name, f.As, name)
			}
		}
	}
}

// TestTermValues checks each term with values has the values the code has,
// no more and no fewer.
func TestTermValues(t *testing.T) {
	g := mustLoad(t)
	want := termValues()
	for id, term := range g.Terms {
		if len(term.Values) == 0 {
			continue
		}
		code, ok := want[id]
		if !ok {
			t.Errorf("term %s has values, and the test doesn't know which the code has: add them to termValues", id)
			continue
		}
		var got []string
		for _, v := range term.Values {
			got = append(got, v.ID)
			if v.Name == "" || v.Summary == "" {
				t.Errorf("%s/%s needs a name and a summary", id, v.ID)
			}
		}
		if !sameSet(got, code) {
			t.Errorf("term %s's values are %v; the code's are %v", id, got, code)
		}
	}
	for id := range want {
		if len(g.Terms[id].Values) == 0 {
			t.Errorf("term %s should say what each of its values is: %v", id, want[id])
		}
	}
}

// TestSteps checks every step is one the format allows, and leads somewhere
// there is.
func TestSteps(t *testing.T) {
	g := mustLoad(t)
	check := func(where string, steps []Step, field *Term) {
		for i, s := range steps {
			at := fmt.Sprintf("%s step %d", where, i+1)
			switch {
			case s.Otherwise != "":
				if s.Ask != "" || s.Instead != "" || s.Value != "" || s.Do != "" {
					t.Errorf("%s: otherwise stands alone, with only why and examples", at)
				}
				if i != len(steps)-1 {
					t.Errorf("%s: otherwise is the last step", at)
				}
			case s.Ask == "":
				if s.Value == "" || field == nil {
					t.Errorf("%s: a step asks, or is a field's value, or is otherwise", at)
				}
			}
			if s.Ask != "" && s.Instead == "" && s.Value == "" && s.Do == "" && s.To == nil {
				t.Errorf("%s: a yes leads instead, to a value, adds it to a link, or does something", at)
			}
			if s.To != nil {
				t.Errorf("%s: only named-by adds it to a link", at)
			}
			if field == nil {
				if s.Value != "" {
					t.Errorf("%s: only a field's steps choose a value", at)
				}
				for _, to := range []string{s.Instead, s.Otherwise} {
					if _, ok := g.Docs[to]; to != "" && to != Nothing && !ok {
						t.Errorf("%s leads to %s, which isn't a doc or nothing", at, to)
					}
				}
				continue
			}
			if s.Instead != "" {
				t.Errorf("%s: a field's steps choose a value, never another doc", at)
			}
			for _, v := range []string{s.Value, s.Otherwise} {
				if _, ok := field.Value(v); v != "" && v != Ask && v != None && !ok && len(field.Values) > 0 {
					t.Errorf("%s chooses %s, which its term doesn't have", at, v)
				}
			}
		}
	}
	check("every doc's choosing", g.Doc.Choosing, nil)
	check("every doc's revisiting", g.Doc.Revisiting, nil)
	for id, d := range g.Docs {
		check(id+"'s choosing", d.Choosing, nil)
		check(id+"'s revisiting", d.Revisiting, nil)
	}
	fieldsOf := func(id string, d Doc) {
		for name, f := range d.Writing.Fields {
			term := g.Terms[f.Term]
			if t := g.Terms[name]; f.Term == "" && len(t.Values) > 0 {
				term = t
			}
			check(id+"."+name+"'s choosing", f.Choosing, &term)
			check(id+"."+name+"'s revisiting", f.Revisiting, &term)
		}
	}
	fieldsOf("every doc", g.Doc)
	for id, d := range g.Docs {
		fieldsOf(id, d)
	}
}

// TestNamedBy checks each doc type's named-by asks, and adds it only to
// link fields the format has.
func TestNamedBy(t *testing.T) {
	g := mustLoad(t)
	if g.Doc.Writing.NamedBy != nil {
		t.Error("every doc has named-by: only a doc type has")
	}
	for id, d := range g.Docs {
		if d.Writing.NamedBy == nil {
			continue
		}
		if !slices.Contains(docTypes, id) {
			t.Errorf("%s has named-by, but isn't a doc type", id)
		}
		for i, s := range d.Writing.NamedBy {
			at := fmt.Sprintf("%s's named-by step %d", id, i+1)
			if s.Ask == "" || len(s.To) == 0 || s.Instead != "" || s.Value != "" || s.Otherwise != "" {
				t.Errorf("%s: it asks, and a yes adds it to links, and nothing else", at)
			}
			for _, to := range s.To {
				typ, field, _ := strings.Cut(to, ".")
				if !slices.Contains(index.FieldsOf(typ), field) {
					t.Errorf("%s adds it to %s, which isn't a field of a doc type", at, to)
				}
			}
		}
	}
}

var linkPattern = regexp.MustCompile(`\]\(([^)\s]+)\)`)

// TestTerms checks each term's summary is one sentence, and that what it
// names is in the guide.
func TestTerms(t *testing.T) {
	g := mustLoad(t)
	exists := func(id string) bool {
		term, value, isValue := strings.Cut(id, "/")
		tm, ok := g.Terms[term]
		if !isValue {
			return ok
		}
		_, ok = tm.Value(value)
		return ok
	}
	for id, term := range g.Terms {
		if term.Name == "" {
			t.Errorf("%s has no name", id)
		}
		if n := sentences(term.Summary); n != 1 {
			t.Errorf("%s's summary is %d sentences: it's one, and the rest goes in expanded", id, n)
		}
		if term.Within != "" && !exists(term.Within) {
			t.Errorf("%s is within %s, which isn't a term", id, term.Within)
		}
		for _, s := range term.See {
			if !exists(s) {
				t.Errorf("%s sees %s, which isn't a term", id, s)
			}
		}
		texts := []string{term.Expanded}
		for _, v := range term.Values {
			if n := sentences(v.Summary); n != 1 {
				t.Errorf("%s/%s's summary is %d sentences: it's one", id, v.ID, n)
			}
			texts = append(texts, v.Expanded)
		}
		for _, text := range texts {
			for _, m := range linkPattern.FindAllStringSubmatch(text, -1) {
				if !exists(m[1]) {
					t.Errorf("%s links to %s, which isn't a term", id, m[1])
				}
			}
		}
	}
}

var sentenceEnd = regexp.MustCompile(`[.!?]["')]?\s+[A-Z]`)

// sentences counts the sentences in text, roughly: an end of sentence
// followed by a capital letter starts another.
func sentences(text string) int {
	if strings.TrimSpace(text) == "" {
		return 0
	}
	return len(sentenceEnd.FindAllStringIndex(text, -1)) + 1
}

func sameSet(a, b []string) bool {
	return len(a) == len(b) && !slices.ContainsFunc(a, func(s string) bool { return !slices.Contains(b, s) })
}

func mustLoad(t *testing.T) *Guide {
	t.Helper()
	g, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	return g
}

// TestAnnotation checks an annotation is chosen, written and revisited by
// its own guidance alone, since nothing every doc's guidance says holds for
// it.
// docqet:verifies capability:decide-what-to-write
func TestAnnotation(t *testing.T) {
	g := mustLoad(t)
	r, ok := g.Resolve("annotation")
	if !ok {
		t.Fatal("the guide has no guidance on annotations")
	}
	if len(r.Choosing) == 0 || len(r.Revisiting) != len(g.Docs["annotation"].Revisiting) {
		t.Errorf("an annotation's choosing or revisiting isn't its own: %d choosing, %d revisiting", len(r.Choosing), len(r.Revisiting))
	}
	if len(r.Prose) != 1 || r.Prose[0].From != "annotation" || len(r.Fields) != 0 || r.Body != nil || r.Links != "" {
		t.Errorf("an annotation takes a doc's writing: %+v", r)
	}
}
