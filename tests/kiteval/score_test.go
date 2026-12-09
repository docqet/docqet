//go:build kiteval

package kiteval

import (
	"bytes"
	"fmt"
	"os"
	"regexp"
	"slices"
	"strings"

	"go.yaml.in/yaml/v3"
)

// scenario is one file in scenarios/: what the agent is told, and what it
// should write.
type scenario struct {
	Prompt string `yaml:"prompt"`
	// Notes say why the expected answer is right, citing the kit. Nothing
	// reads them.
	Notes  string `yaml:"notes"`
	Expect struct {
		// Nothing says the agent should write no doc at all.
		Nothing bool          `yaml:"nothing"`
		Docs    []expectedDoc `yaml:"docs"`
		// AllowExtra lists types the agent may also add without it counting
		// against it, such as a rule written beside the gap that affects it.
		// Where docs are expected, open decisions and concepts always may be:
		// see followUps.
		AllowExtra []string `yaml:"allow-extra"`
		// Removed lists the docs the agent should delete, by path from the
		// example's root, such as a tradeoff that became a decision.
		Removed []string `yaml:"removed"`
	} `yaml:"expect"`
}

// expectedDoc is one doc the agent should write. Only the fields given are
// checked.
type expectedDoc struct {
	Docqet    oneOrMore `yaml:"docqet"` // its type, or the types that would do
	Kind      string    `yaml:"kind"`
	Stability string    `yaml:"stability"`
	On        []string  `yaml:"on"`      // each must be in its on
	Affects   []string  `yaml:"affects"` // each must be in its affects
	// Includes names other link fields, such as within or felt-by, and the
	// references each must include. A reference ending in a colon, such as
	// rule:, stands for any doc of that type, for one whose ID the agent
	// chooses.
	Includes     map[string][]string `yaml:"includes"`
	Require      []string            `yaml:"require"` // fields that must have a value
	Impact       string              `yaml:"impact"`  // the three ratings, each right within one step
	Likelihood   string              `yaml:"likelihood"`
	Reach        string              `yaml:"reach"`
	Rated        *bool               `yaml:"rated"`  // false: none of the three; true: all three
	Forbid       []string            `yaml:"forbid"` // words that mustn't appear in its text
	NameMatch    string              `yaml:"name-match"`
	NameNotMatch string              `yaml:"name-not-match"`
}

// oneOrMore reads a YAML string or a list of strings.
type oneOrMore []string

func (o *oneOrMore) UnmarshalYAML(n *yaml.Node) error {
	if n.Kind == yaml.ScalarNode {
		*o = []string{n.Value}
		return nil
	}
	var l []string
	if err := n.Decode(&l); err != nil {
		return err
	}
	*o = l
	return nil
}

func loadScenario(file string) (scenario, error) {
	data, err := os.ReadFile(file)
	if err != nil {
		return scenario{}, err
	}
	var sc scenario
	dec := yaml.NewDecoder(bytes.NewReader(data))
	dec.KnownFields(true)
	if err := dec.Decode(&sc); err != nil {
		return scenario{}, fmt.Errorf("%s: %w", file, err)
	}
	if sc.Prompt == "" || (sc.Expect.Nothing && len(sc.Expect.Docs) > 0) || (!sc.Expect.Nothing && len(sc.Expect.Docs) == 0 && len(sc.Expect.Removed) == 0) {
		return scenario{}, fmt.Errorf("%s: want a prompt, and either expect.nothing or expect.docs", file)
	}
	for _, e := range sc.Expect.Docs {
		for _, re := range []string{e.NameMatch, e.NameNotMatch} {
			if _, err := regexp.Compile(re); err != nil {
				return scenario{}, fmt.Errorf("%s: %w", file, err)
			}
		}
	}
	return sc, nil
}

// doc is a Docqet doc the agent added or changed.
type doc struct {
	path   string
	typ    string
	fields map[string]any
	front  string // its frontmatter as written, for failure messages
	text   string // its name, description, question, benefit, drawback and body
	added  bool
}

func parseDoc(path string, data []byte) (doc, bool, error) {
	s := strings.ReplaceAll(string(data), "\r\n", "\n")
	if !strings.HasPrefix(s, "---\n") {
		return doc{}, false, nil
	}
	front, body, ok := strings.Cut(s[4:], "\n---")
	if !ok {
		return doc{}, false, nil
	}
	var fields map[string]any
	if err := yaml.Unmarshal([]byte(front), &fields); err != nil {
		return doc{}, false, fmt.Errorf("%s: frontmatter: %w", path, err)
	}
	typ, _ := fields["docqet"].(string)
	if typ == "" {
		return doc{}, false, nil
	}
	d := doc{path: path, typ: typ, fields: fields, front: front}
	var text []string
	for _, f := range []string{"name", "description", "question", "benefit", "drawback"} {
		text = append(text, d.str(f))
	}
	d.text = strings.Join(append(text, body), "\n")
	return d, true, nil
}

func (d doc) str(field string) string {
	s, _ := d.fields[field].(string)
	return s
}

// list reads a field written as a list or as one value.
func (d doc) list(field string) []string {
	switch v := d.fields[field].(type) {
	case string:
		return []string{v}
	case []any:
		var l []string
		for _, x := range v {
			if s, ok := x.(string); ok {
				l = append(l, s)
			}
		}
		return l
	}
	return nil
}

// result is how a scenario scored: one point for each check it passed.
type result struct {
	name          string
	passed, total int
	failures      []string
}

func (r *result) check(ok bool, format string, args ...any) {
	r.total++
	if ok {
		r.passed++
		return
	}
	r.failures = append(r.failures, fmt.Sprintf(format, args...))
}

// followUps are the types an agent may add beside what a scenario expects
// without it counting against it. The kit has an agent that can't ask record
// each question it leaves open as a decision, and a new word as a concept, so
// they're a judgement each run can make differently, not a misplaced doc.
// They're still logged, for a person to read. A scenario that expects nothing
// counts them too.
var followUps = []string{"decision", "concept"}

// score checks the docs the agent added and deleted against what the
// scenario expects, and that docqet check still passes.
func score(sc scenario, docs []doc, deleted []string, checkPassed bool, checkOut string) result {
	var r result
	for _, path := range sc.Expect.Removed {
		r.check(slices.Contains(deleted, path), "wanted %s deleted, and it's still there", path)
	}
	var added []doc
	for _, d := range docs {
		if d.added {
			added = append(added, d)
		}
	}

	if sc.Expect.Nothing {
		var unwanted []string
		for _, d := range added {
			if !slices.Contains(sc.Expect.AllowExtra, d.typ) {
				unwanted = append(unwanted, describe(d))
			}
		}
		r.check(len(unwanted) == 0, "wanted no new doc, got:\n%s", strings.Join(unwanted, "\n"))
	}

	used := make([]bool, len(added))
	for _, e := range sc.Expect.Docs {
		best, bestPassed := -1, -1
		for i, d := range added {
			if used[i] || !slices.Contains(e.Docqet, d.typ) {
				continue
			}
			if p := matchDoc(e, d).passed; p > bestPassed {
				best, bestPassed = i, p
			}
		}
		if best < 0 {
			n := matchDoc(e, doc{}).total
			r.total += n
			r.failures = append(r.failures, fmt.Sprintf("wanted a new %s, got none of that type", strings.Join(e.Docqet, " or ")))
			continue
		}
		used[best] = true
		m := matchDoc(e, added[best])
		r.passed += m.passed
		r.total += m.total
		for _, f := range m.failures {
			r.failures = append(r.failures, fmt.Sprintf("%s: %s\n%s", added[best].path, f, added[best].front))
		}
	}

	if !sc.Expect.Nothing {
		var extra []string
		for i, d := range added {
			if !used[i] && !slices.Contains(sc.Expect.AllowExtra, d.typ) && !slices.Contains(followUps, d.typ) {
				extra = append(extra, describe(d))
			}
		}
		r.check(len(extra) == 0, "wrote docs nothing expected:\n%s", strings.Join(extra, "\n"))
	}

	r.check(checkPassed, "docqet check fails:\n%s", checkOut)
	return r
}

// matchDoc scores one doc against what's expected of it.
func matchDoc(e expectedDoc, d doc) result {
	var r result
	r.check(slices.Contains(e.Docqet, d.typ), "type is %q, want %s", d.typ, strings.Join(e.Docqet, " or "))
	if e.Kind != "" {
		r.check(d.str("kind") == e.Kind, "kind is %q, want %q", d.str("kind"), e.Kind)
	}
	if e.Stability != "" {
		r.check(d.str("stability") == e.Stability, "stability is %q, want %q", d.str("stability"), e.Stability)
	}
	links := map[string][]string{"on": e.On, "affects": e.Affects}
	for field, refs := range e.Includes {
		links[field] = refs
	}
	for _, field := range sortedKeys(links) {
		for _, ref := range links[field] {
			r.check(hasRef(d.list(field), ref), "%s is %v, want it to include %s", field, d.list(field), ref)
		}
	}
	for _, field := range e.Require {
		r.check(d.fields[field] != nil && d.fields[field] != "", "has no %s", field)
	}
	for field, want := range map[string]string{"impact": e.Impact, "likelihood": e.Likelihood, "reach": e.Reach} {
		if want == "" {
			continue
		}
		got := d.str(field)
		r.check(withinOneStep(field, got, want), "%s is %q, want %q or one step from it", field, got, want)
	}
	if e.Rated != nil {
		n := 0
		for _, f := range []string{"impact", "likelihood", "reach"} {
			if d.str(f) != "" {
				n++
			}
		}
		if *e.Rated {
			r.check(n == 3, "has %d of impact, likelihood and reach, want all three", n)
		} else {
			r.check(n == 0, "has %d of impact, likelihood and reach, want none", n)
		}
	}
	if len(e.Forbid) > 0 {
		var found []string
		for _, w := range e.Forbid {
			if regexp.MustCompile(`(?i)\b` + regexp.QuoteMeta(w) + `(s|es)?\b`).MatchString(d.text) {
				found = append(found, w)
			}
		}
		r.check(len(found) == 0, "its text says %v, which the kit keeps out of it", found)
	}
	if e.NameMatch != "" {
		r.check(regexp.MustCompile(e.NameMatch).MatchString(d.str("name")), "name %q doesn't match %s", d.str("name"), e.NameMatch)
	}
	if e.NameNotMatch != "" {
		r.check(!regexp.MustCompile(e.NameNotMatch).MatchString(d.str("name")), "name %q matches %s", d.str("name"), e.NameNotMatch)
	}
	return r
}

// hasRef reports whether refs holds ref, or, for a ref ending in a colon,
// any reference of that type.
func hasRef(refs []string, ref string) bool {
	if strings.HasSuffix(ref, ":") {
		return slices.ContainsFunc(refs, func(r string) bool { return strings.HasPrefix(r, ref) })
	}
	return slices.Contains(refs, ref)
}

func sortedKeys(m map[string][]string) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}

var scales = map[string][]string{
	"impact":     {"negligible", "inconvenient", "blocking", "damaging"},
	"likelihood": {"unlikely", "possible", "expected", "certain"},
	"reach":      {"few", "some", "most", "all"},
}

func withinOneStep(field, got, want string) bool {
	g, w := slices.Index(scales[field], got), slices.Index(scales[field], want)
	return g >= 0 && w >= 0 && g-w <= 1 && w-g <= 1
}

// describe says what a doc is in one line, with its ratings, if any.
func describe(d doc) string {
	s := fmt.Sprintf("%s: %s %s", d.path, d.str("kind"), d.typ)
	if on := d.list("on"); on != nil {
		s += fmt.Sprintf(" on %v", on)
	}
	if affects := d.list("affects"); affects != nil {
		s += fmt.Sprintf(" affects %v", affects)
	}
	if d.str("impact") != "" {
		s += fmt.Sprintf(" (%s, %s, %s)", d.str("impact"), d.str("likelihood"), d.str("reach"))
	}
	return s + fmt.Sprintf(": %q", d.str("name"))
}
