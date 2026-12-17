// Package guide holds the guide: what Docqet's words mean, and how to decide
// what to write. It's guidance on using Docqet, not part of the format, and
// embedded so the binary carries the version it was built with.
// content/guide.yml says how its files are laid out.
//
// docqet:implements capability:look-up-a-docqet-word capability:decide-what-to-write
// docqet:tradeoff tradeoff:one-built-in-guide
package guide

import (
	"bytes"
	"cmp"
	"embed"
	"fmt"
	"io/fs"
	"path"
	"slices"
	"strings"
	"sync"

	"go.yaml.in/yaml/v3"

	"github.com/docqet/docqet/api/internal/index"
)

//go:embed content/*.yml
var files embed.FS

// Guide is the whole guide: its categories, what holds for every doc, and
// each term and doc by ID.
type Guide struct {
	Categories []Category      `json:"categories"`
	Doc        Doc             `json:"doc"`
	Terms      map[string]Term `json:"terms"`
	Docs       map[string]Doc  `json:"docs"`
}

// Category is one of the Guide's sections, with the IDs in it, in order.
type Category struct {
	ID   string   `yaml:"id" json:"id"`
	Name string   `yaml:"name" json:"name"`
	IDs  []string `yaml:"ids" json:"ids"`
}

// Term says what one of Docqet's words is, and how it's meant to be used.
type Term struct {
	Name     string   `yaml:"name" json:"name"`
	Summary  string   `yaml:"summary" json:"summary"`
	Within   string   `yaml:"within,omitempty" json:"within,omitempty"`
	Expanded string   `yaml:"expanded,omitempty" json:"expanded,omitempty"`
	Example  string   `yaml:"example,omitempty" json:"example,omitempty"`
	See      []string `yaml:"see,omitempty" json:"see,omitempty"`
	Values   Values   `yaml:"values,omitempty" json:"values,omitempty"`
}

// Value is one of the values a term for a field takes.
type Value struct {
	ID       string `yaml:"-" json:"id"`
	Name     string `yaml:"name" json:"name"`
	Summary  string `yaml:"summary" json:"summary"`
	Expanded string `yaml:"expanded,omitempty" json:"expanded,omitempty"`
	Example  string `yaml:"example,omitempty" json:"example,omitempty"`
}

// Values are a term's values, in the order they're written.
type Values []Value

// UnmarshalYAML reads values from a mapping of each value's ID to it,
// keeping their order.
func (vs *Values) UnmarshalYAML(node *yaml.Node) error {
	if node.Kind != yaml.MappingNode {
		return fmt.Errorf("line %d: values are a mapping of each value's ID to it", node.Line)
	}
	for i := 0; i+1 < len(node.Content); i += 2 {
		var v Value
		if err := strict(node.Content[i+1], &v); err != nil {
			return err
		}
		v.ID = node.Content[i].Value
		*vs = append(*vs, v)
	}
	return nil
}

// Value is the value with id, if the term has one.
func (t Term) Value(id string) (Value, bool) {
	for _, v := range t.Values {
		if v.ID == id {
			return v, true
		}
	}
	return Value{}, false
}

// Doc says how to decide about a doc: what holds for every doc, for a group
// of docs, or for a doc type.
type Doc struct {
	// Includes is, for a group of docs, the doc types in it.
	Includes []string `yaml:"includes,omitempty" json:"includes,omitempty"`
	// Kind is, for a group of docs, the kind of the rules, gaps, tradeoffs
	// and decisions in it.
	Kind       string  `yaml:"kind,omitempty" json:"kind,omitempty"`
	Choosing   []Step  `yaml:"choosing,omitempty" json:"choosing,omitempty"`
	Writing    Writing `yaml:"writing,omitempty" json:"writing"`
	Revisiting []Step  `yaml:"revisiting,omitempty" json:"revisiting,omitempty"`
}

// Writing says how to write a doc.
type Writing struct {
	Prose string `yaml:"prose,omitempty" json:"prose,omitempty"`
	// Links is how docs link, for every doc.
	Links    string           `yaml:"links,omitempty" json:"links,omitempty"`
	Examples []Example        `yaml:"examples,omitempty" json:"examples,omitempty"`
	Fields   map[string]Field `yaml:"fields,omitempty" json:"fields,omitempty"`
	Body     *Field           `yaml:"body,omitempty" json:"body,omitempty"`
	// NamedBy is, for a doc type, which other docs should link to one once
	// it's written, since a link is written in the more concrete doc.
	NamedBy []Step `yaml:"named-by,omitempty" json:"named-by,omitempty"`
}

// Field says how to fill in one field, or the body: how to write it, and
// for one with values or several, how to choose them and when to revisit
// them.
type Field struct {
	// Term is the term for the field. A field with values that names none
	// takes the term with its own name.
	Term string `yaml:"term,omitempty" json:"term,omitempty"`
	// As is the doc type whose same field this one takes its steps from,
	// after its own.
	As         string    `yaml:"as,omitempty" json:"as,omitempty"`
	Writing    string    `yaml:"writing,omitempty" json:"writing,omitempty"`
	Examples   []Example `yaml:"examples,omitempty" json:"examples,omitempty"`
	Choosing   []Step    `yaml:"choosing,omitempty" json:"choosing,omitempty"`
	Revisiting []Step    `yaml:"revisiting,omitempty" json:"revisiting,omitempty"`
}

// UnmarshalYAML reads a field from its writing alone, or from a mapping.
func (f *Field) UnmarshalYAML(node *yaml.Node) error {
	if node.Kind == yaml.ScalarNode {
		f.Writing = node.Value
		return nil
	}
	type plain Field
	return strict(node, (*plain)(f))
}

// Step is one step of choosing or revisiting: a question, and what a yes
// does, or, last, what it is otherwise.
type Step struct {
	Ask       string `yaml:"ask,omitempty" json:"ask,omitempty"`
	Otherwise string `yaml:"otherwise,omitempty" json:"otherwise,omitempty"`
	Instead   string `yaml:"instead,omitempty" json:"instead,omitempty"`
	Value     string `yaml:"value,omitempty" json:"value,omitempty"`
	Do        string `yaml:"do,omitempty" json:"do,omitempty"`
	// To is, in a doc's named-by, the link fields a yes adds the doc to,
	// as <type>.<field>, such as capability.follows.
	To       []string  `yaml:"to,omitempty" json:"to,omitempty"`
	Why      string    `yaml:"why,omitempty" json:"why,omitempty"`
	Examples []Example `yaml:"examples,omitempty" json:"examples,omitempty"`
}

// The answers a step can give that aren't a doc or a value.
const (
	// Nothing is writing nothing, or deleting what's there.
	Nothing = "nothing"
	// Ask is asking a person, since it's theirs to choose.
	Ask = "ask"
	// None is leaving the field out.
	None = "none"
)

// Example is something to write, and what's often written instead.
type Example struct {
	Right string `yaml:"right" json:"right"`
	Wrong string `yaml:"wrong,omitempty" json:"wrong,omitempty"`
	Why   string `yaml:"why,omitempty" json:"why,omitempty"`
}

// UnmarshalYAML reads an example from its right alone, or from a mapping.
func (e *Example) UnmarshalYAML(node *yaml.Node) error {
	if node.Kind == yaml.ScalarNode {
		e.Right = node.Value
		return nil
	}
	type plain Example
	return strict(node, (*plain)(e))
}

// strict decodes node into out, refusing any key out doesn't have, so a
// misspelled key in the guide is an error rather than guidance silently
// lost.
func strict(node *yaml.Node, out any) error {
	b, err := yaml.Marshal(node)
	if err != nil {
		return err
	}
	dec := yaml.NewDecoder(bytes.NewReader(b))
	dec.KnownFields(true)
	return dec.Decode(out)
}

// Load returns the guide built into docqet.
var Load = sync.OnceValues(func() (*Guide, error) { return load(files) })

func load(fsys fs.FS) (*Guide, error) {
	g := &Guide{Terms: map[string]Term{}, Docs: map[string]Doc{}}
	names, err := fs.Glob(fsys, "content/*.yml")
	if err != nil {
		return nil, err
	}
	for _, name := range names {
		b, err := fs.ReadFile(fsys, name)
		if err != nil {
			return nil, err
		}
		dec := yaml.NewDecoder(bytes.NewReader(b))
		dec.KnownFields(true)
		id := strings.TrimSuffix(path.Base(name), ".yml")
		if id == "guide" {
			var top struct {
				Categories []Category `yaml:"categories"`
				Doc        Doc        `yaml:"doc"`
			}
			if err := dec.Decode(&top); err != nil {
				return nil, fmt.Errorf("%s: %w", name, err)
			}
			g.Categories, g.Doc = top.Categories, top.Doc
			continue
		}
		var entry struct {
			Term *Term `yaml:"term"`
			Doc  *Doc  `yaml:"doc"`
		}
		if err := dec.Decode(&entry); err != nil {
			return nil, fmt.Errorf("%s: %w", name, err)
		}
		if entry.Term == nil {
			return nil, fmt.Errorf("%s has no term: every file but guide.yml has one", name)
		}
		g.Terms[id] = *entry.Term
		if entry.Doc != nil {
			g.Docs[id] = *entry.Doc
		}
	}
	return g, nil
}

// CategoryOf is the category id is in, if any.
func (g *Guide) CategoryOf(id string) (Category, bool) {
	for _, c := range g.Categories {
		if slices.Contains(c.IDs, id) {
			return c, true
		}
	}
	return Category{}, false
}

// GroupsOf is the groups of docs whose guidance a doc type takes: the one
// that includes it, or, for a rule, gap, tradeoff or decision, every group with a
// kind, since it takes the guidance of its own kind's.
func (g *Guide) GroupsOf(typ string) []string {
	var groups []string
	for _, c := range g.Categories {
		for _, id := range c.IDs {
			d, ok := g.Docs[id]
			if !ok || d.Includes == nil {
				continue
			}
			if slices.Contains(d.Includes, typ) || (d.Kind != "" && kinded(typ)) {
				groups = append(groups, id)
			}
		}
	}
	return groups
}

// IsDocType reports whether id is a doc type the format has.
func IsDocType(id string) bool {
	return index.FieldsOf(id) != nil
}

// kinded reports whether docs of type typ are product or technical, as
// their kind says.
func kinded(typ string) bool {
	return typ == "rule" || typ == "gap" || typ == "tradeoff" || typ == "decision"
}

// Resolved is how to decide about one doc type or group of docs, with what
// holds for every doc and for its groups taken in.
type Resolved struct {
	ID string `json:"id"`
	// Includes is, for a group of docs, the doc types in it.
	Includes []string `json:"includes,omitempty"`
	Choosing []Step   `json:"choosing"`
	// Prose is whose words to use, from every doc's to its own.
	Prose []Prose `json:"prose"`
	// Fields are its fields' guidance, in the format's order. A group of
	// docs has none.
	Fields []ResolvedField `json:"fields,omitempty"`
	Body   *Field          `json:"body,omitempty"`
	// Links is how docs link, which holds for every doc.
	Links string `json:"links,omitempty"`
	// NamedBy is which other docs should link to it once it's written.
	NamedBy []Step `json:"namedBy,omitempty"`
	// Revisiting is every doc's steps, then its own. Each field's are with
	// the field.
	Revisiting []Step `json:"revisiting,omitempty"`
}

// Prose is whose words to use, at one level: every doc, a group, or the
// doc type itself.
type Prose struct {
	// From is "every doc", or the ID of the group or doc type it's from.
	From string `json:"from"`
	// Kind is, for a group's, the kind of rule, gap, tradeoff or decision
	// it's for: product or technical.
	Kind     string    `json:"kind,omitempty"`
	Text     string    `json:"text"`
	Examples []Example `json:"examples,omitempty"`
}

// ResolvedField is one field's guidance, from the most specific level that
// has it, with the steps it takes from another doc type taken in.
type ResolvedField struct {
	Name string `json:"name"`
	// Term is the ID of the term for the field, if there's one.
	Term       string    `json:"term,omitempty"`
	Writing    string    `json:"writing,omitempty"`
	Examples   []Example `json:"examples,omitempty"`
	Choosing   []Step    `json:"choosing,omitempty"`
	Revisiting []Step    `json:"revisiting,omitempty"`
	// Values are the values its term has, if any.
	Values []Value `json:"values,omitempty"`
}

// EveryDoc is what Prose.From says for what holds for every doc.
const EveryDoc = "every doc"

// Resolve returns how to decide about the doc type or group of docs id, or
// something else written in a project, such as an annotation, or false if
// the guide has no doc for it.
func (g *Guide) Resolve(id string) (*Resolved, bool) {
	own, ok := g.Docs[id]
	if !ok {
		return nil, false
	}
	r := &Resolved{ID: id, Includes: own.Includes, Choosing: own.Choosing, Fields: []ResolvedField{}}
	if !IsDocType(id) && own.Includes == nil {
		// Not a doc, so nothing every doc's guidance says holds for it.
		if own.Writing.Prose != "" {
			r.Prose = []Prose{{From: id, Text: own.Writing.Prose, Examples: own.Writing.Examples}}
		}
		r.Revisiting = own.Revisiting
		return r, true
	}
	levels := []struct {
		from string
		doc  Doc
	}{{EveryDoc, g.Doc}}
	group := own.Includes != nil
	if !group {
		for _, gr := range g.GroupsOf(id) {
			levels = append(levels, struct {
				from string
				doc  Doc
			}{gr, g.Docs[gr]})
		}
	}
	levels = append(levels, struct {
		from string
		doc  Doc
	}{id, own})
	for _, l := range levels {
		if w := l.doc.Writing; w.Prose != "" {
			r.Prose = append(r.Prose, Prose{From: l.from, Kind: l.doc.Kind, Text: w.Prose, Examples: w.Examples})
		}
	}
	if group {
		return r, true
	}
	r.Revisiting = append(slices.Clone(g.Doc.Revisiting), own.Revisiting...)
	r.Links = cmp.Or(own.Writing.Links, g.Doc.Writing.Links)
	r.NamedBy = own.Writing.NamedBy
	r.Body = g.Doc.Writing.Body
	if own.Writing.Body != nil {
		r.Body = own.Writing.Body
	}
	for _, name := range index.FieldsOf(id) {
		rf := ResolvedField{Name: name}
		for _, l := range levels {
			f, ok := l.doc.Writing.Fields[name]
			if !ok {
				continue
			}
			// A more specific level replaces only what it says, so a
			// doc type that only adds examples keeps the writing.
			rf.Writing = cmp.Or(f.Writing, rf.Writing)
			rf.Term = cmp.Or(f.Term, rf.Term)
			if f.Examples != nil {
				rf.Examples = f.Examples
			}
			if f.Revisiting != nil {
				rf.Revisiting = f.Revisiting
			}
			if f.Choosing != nil || f.As != "" {
				rf.Choosing = slices.Clone(f.Choosing)
			}
			if f.As != "" {
				from := g.Docs[f.As].Writing.Fields[name]
				rf.Choosing = append(rf.Choosing, from.Choosing...)
				rf.Term = cmp.Or(rf.Term, from.Term)
			}
		}
		if t, ok := g.Terms[name]; rf.Term == "" && ok && len(t.Values) > 0 {
			rf.Term = name
		}
		if t, ok := g.Terms[rf.Term]; ok {
			rf.Values = t.Values
		} else {
			rf.Term = ""
		}
		r.Fields = append(r.Fields, rf)
	}
	return r, true
}
