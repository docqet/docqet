package index

import (
	"bytes"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"go.yaml.in/yaml/v3"

	"github.com/docqet/docqet/api/internal/state"
)

// frontmatter is every field any doc type can have, as written. Which fields
// a type reads is decided as each entry is built; check validates them.
type frontmatter struct {
	Docqet       string      `yaml:"docqet"`
	ID           string      `yaml:"id"`
	Name         string      `yaml:"name"`
	Description  string      `yaml:"description"`
	Within       *string     `yaml:"within"`
	Is           *string     `yaml:"is"`
	Stability    string      `yaml:"stability"`
	Applies      string      `yaml:"applies"`
	Why          *string     `yaml:"why"` // a rule's, read from old commits as its description
	Source       *string     `yaml:"source"`
	References   []reference `yaml:"references"`
	Role         *string     `yaml:"role"`
	Title        *string     `yaml:"title"`
	Image        *string     `yaml:"image"`
	Serves       []string    `yaml:"serves"`
	Solves       []claim     `yaml:"solves"`
	FeltBy       []string    `yaml:"felt-by"`
	For          []string    `yaml:"for"`
	UsedBy       []string    `yaml:"used-by"`
	IncludedIn   []string    `yaml:"included-in"`
	Follows      []string    `yaml:"follows"`
	Uses         []string    `yaml:"uses"`
	Meets        []string    `yaml:"meets"`
	ConfusedWith []confusion `yaml:"confused-with"`
	Kind         string      `yaml:"kind"`
	On           []string    `yaml:"on"`
	Affects      []string    `yaml:"affects"`
	Impact       *string     `yaml:"impact"`
	Likelihood   *string     `yaml:"likelihood"`
	Reach        *string     `yaml:"reach"`
	Question     string      `yaml:"question"`
	Benefit      *string     `yaml:"benefit"`
	Drawback     string      `yaml:"drawback"`
	To           string      `yaml:"to"`
	// Gaps, Tradeoffs and Decisions are the old embedded form, still read for
	// old commits: see legacy.
	Gaps       []gap          `yaml:"gaps"`
	Tradeoffs  []tradeoff     `yaml:"tradeoffs"`
	Decisions  []decision     `yaml:"decisions"`
	line       map[string]int // each field's line in the file
	entryLines map[string]int // each embedded gap's, tradeoff's and decision's line, by key
}

type reference struct {
	Name string  `yaml:"name"`
	URL  *string `yaml:"url"`
}

// claim is a problem a feature solves: written as the problem's reference,
// or as a mapping with how and through.
type claim struct {
	Problem string   `yaml:"problem"`
	How     *string  `yaml:"how"`
	Through []string `yaml:"through"`
}

// UnmarshalYAML reads a claim from either form. A key a claim doesn't have
// is a type error, so the rest of the doc still reads.
func (c *claim) UnmarshalYAML(node *yaml.Node) error {
	if node.Kind == yaml.ScalarNode {
		c.Problem = node.Value
		return nil
	}
	if node.Kind != yaml.MappingNode {
		return &yaml.TypeError{Errors: []string{fmt.Sprintf("line %d: each solves is a problem, or a mapping with problem, how and through", node.Line)}}
	}
	for i := 0; i+1 < len(node.Content); i += 2 {
		switch key := node.Content[i]; key.Value {
		case "problem", "how", "through":
		default:
			return &yaml.TypeError{Errors: []string{fmt.Sprintf("line %d: %s isn't something a solves has: it has problem, how and through", key.Line, key.Value)}}
		}
	}
	type plain claim
	return node.Decode((*plain)(c))
}

type confusion struct {
	Concept *string `yaml:"concept"`
	Term    *string `yaml:"term"`
	Summary string  `yaml:"summary"`
}

type gap struct {
	ID          string   `yaml:"id"`
	Name        string   `yaml:"name"`
	Description string   `yaml:"description"`
	Affects     []string `yaml:"affects"`
	Impact      string   `yaml:"impact"`
	Likelihood  string   `yaml:"likelihood"`
	Reach       string   `yaml:"reach"`
}

type tradeoff struct {
	ID          string   `yaml:"id"`
	Name        string   `yaml:"name"`
	Description string   `yaml:"description"`
	Affects     []string `yaml:"affects"`
	Benefit     *string  `yaml:"benefit"`
	Drawback    string   `yaml:"drawback"`
}

type decision struct {
	ID         string   `yaml:"id"`
	Topic      *string  `yaml:"topic"`
	Question   string   `yaml:"question"`
	Affects    []string `yaml:"affects"`
	Impact     *string  `yaml:"impact"`
	Likelihood *string  `yaml:"likelihood"`
	Reach      *string  `yaml:"reach"`
}

// doc is one Docqet doc read from a file.
type doc struct {
	file string
	fm   frontmatter
	body string
}

var docqetField = regexp.MustCompile(`(?m)^docqet\s*:`)

// splitFrontmatter returns a Markdown file's frontmatter and body, and the
// line the frontmatter's first line is on. ok is false when the file has no
// frontmatter, or none that closes, when fm is the lines under its opening ---
// up to the first blank one.
func splitFrontmatter(data []byte) (fm, body []byte, ok bool) {
	data = bytes.TrimPrefix(data, []byte("\ufeff"))
	data = bytes.ReplaceAll(data, []byte("\r\n"), []byte("\n"))
	open, rest, _ := bytes.Cut(data, []byte("\n"))
	if !bytes.Equal(bytes.TrimRight(open, " \t"), []byte("---")) {
		return nil, nil, false
	}
	for i := 0; i <= len(rest); {
		end := bytes.IndexByte(rest[i:], '\n')
		var line []byte
		if end < 0 {
			line = rest[i:]
		} else {
			line = rest[i : i+end]
		}
		if t := bytes.TrimRight(line, " \t"); bytes.Equal(t, []byte("---")) || bytes.Equal(t, []byte("...")) {
			after := []byte{}
			if end >= 0 {
				after = rest[i+end+1:]
			}
			return rest[:i], after, true
		}
		if end < 0 {
			break
		}
		i += end + 1
	}
	fm, _, _ = bytes.Cut(rest, []byte("\n\n"))
	return fm, nil, false
}

// lineOfError is how yaml.v3 says where an error is.
var lineOfError = regexp.MustCompile(`^(?:yaml: )?line (\d+): (.*)$`)

// readDoc reads file as a Docqet doc. isDoc is false when it isn't one: no
// frontmatter, or none naming a `docqet` type. A doc that can't be read, such
// as one whose frontmatter isn't YAML, is a doc with findings and no entry.
// docqet:implements capability:write-docs rule:location-means-nothing
func readDoc(file string, data []byte) (d *doc, isDoc bool, findings []state.Finding) {
	fmText, body, ok := splitFrontmatter(data)
	if !docqetField.Match(fmText) {
		return nil, false, nil
	}
	if !ok {
		return nil, true, []state.Finding{fileFinding(state.InvalidFrontmatter, file, 1, "The frontmatter never closes: it needs a line with only --- after its last field.")}
	}
	// The frontmatter starts on the file's second line, after its ---.
	at := func(line int) int { return line + 1 }

	var node yaml.Node
	if err := yaml.Unmarshal(fmText, &node); err != nil {
		return nil, true, []state.Finding{yamlFinding(file, err, at)}
	}
	var fm frontmatter
	if err := node.Decode(&fm); err != nil {
		var typeErr *yaml.TypeError
		if !errors.As(err, &typeErr) {
			return nil, true, []state.Finding{yamlFinding(file, err, at)}
		}
		// The fields that decoded are kept, and each that didn't is a finding.
		for _, e := range typeErr.Errors {
			findings = append(findings, yamlFinding(file, errors.New(e), at))
		}
	}
	fm.line, fm.entryLines = fieldLines(&node, at)

	switch {
	case fm.Docqet == "constraint":
		return nil, true, append(findings, fileFinding(state.InvalidFrontmatter, file, fm.line["docqet"],
			"A constraint is a rule now: write docqet: rule, with kind: product when it's on what the software does, or technical when it's on how it's built, and its source."))
	case !isDocType(fm.Docqet):
		return nil, true, append(findings, fileFinding(state.InvalidFrontmatter, file, fm.line["docqet"],
			fmt.Sprintf("docqet is %q, which isn't a doc type: it's one of area, feature, capability, rule, concept, persona, problem, initiative, mechanism, component, archetype, gap, tradeoff, decision or contribution", fm.Docqet)))
	case fm.Docqet == state.TypeContribution:
		// A contribution has no ID: it's known by what it's to.
		if msg := contributionTo(fm.To); msg != "" {
			return nil, true, append(findings, fileFinding(state.InvalidFrontmatter, file, line(fm.line, "to", "docqet"), msg))
		}
	case fm.ID == "":
		return nil, true, append(findings, fileFinding(state.InvalidFrontmatter, file, fm.line["docqet"], "A doc needs an id."))
	}
	findings = append(findings, unknownFields(file, fm.Docqet, &node, at)...)

	// Embedded gaps, tradeoffs and decisions need a key to be read: without
	// one, there's nothing to call them by.
	gaps := fm.Gaps[:0:0]
	for _, g := range fm.Gaps {
		if g.ID == "" {
			findings = append(findings, fileFinding(state.InvalidFrontmatter, file, fm.line["gaps"], "A gap needs an id."))
			continue
		}
		gaps = append(gaps, g)
	}
	fm.Gaps = gaps
	tradeoffs := fm.Tradeoffs[:0:0]
	for _, t := range fm.Tradeoffs {
		if t.ID == "" {
			findings = append(findings, fileFinding(state.InvalidFrontmatter, file, fm.line["tradeoffs"], "A tradeoff needs an id."))
			continue
		}
		tradeoffs = append(tradeoffs, t)
	}
	fm.Tradeoffs = tradeoffs
	decisions := fm.Decisions[:0:0]
	for _, d := range fm.Decisions {
		if d.ID == "" {
			findings = append(findings, fileFinding(state.InvalidFrontmatter, file, fm.line["decisions"], "A decision needs an id."))
			continue
		}
		decisions = append(decisions, d)
	}
	fm.Decisions = decisions

	return &doc{file: file, fm: fm, body: trimBody(string(body))}, true, findings
}

// contributionTo says what's wrong with a contribution's to, if anything: it
// names one capability, by reference.
func contributionTo(to string) string {
	if to == "" {
		return "A contribution names the capability it's to, with to: capability:<id>."
	}
	ref, ok := state.ParseRef(to)
	if !ok || ref.Key != "" || ref.Domain != "" {
		return fmt.Sprintf("to is %q, which isn't a reference: a contribution is to capability:<id>.", to)
	}
	if ref.Type != state.TypeCapability {
		return fmt.Sprintf("to names %s: only a capability takes a contribution.", to)
	}
	return ""
}

// line is the line of the first of fields that's written, or 0.
func line(lines map[string]int, fields ...string) int {
	for _, f := range fields {
		if l, ok := lines[f]; ok {
			return l
		}
	}
	return 0
}

// fieldLines finds the line each top-level field is on, and each gap's,
// tradeoff's and decision's, by its key.
func fieldLines(node *yaml.Node, at func(int) int) (fields, entries map[string]int) {
	fields, entries = map[string]int{}, map[string]int{}
	if node.Kind != yaml.DocumentNode || len(node.Content) == 0 || node.Content[0].Kind != yaml.MappingNode {
		return fields, entries
	}
	m := node.Content[0]
	for i := 0; i+1 < len(m.Content); i += 2 {
		key, value := m.Content[i], m.Content[i+1]
		fields[key.Value] = at(key.Line)
		if (key.Value == "gaps" || key.Value == "tradeoffs" || key.Value == "decisions") && value.Kind == yaml.SequenceNode {
			for _, item := range value.Content {
				if item.Kind != yaml.MappingNode {
					continue
				}
				for j := 0; j+1 < len(item.Content); j += 2 {
					if item.Content[j].Value == "id" {
						entries[key.Value+"#"+item.Content[j+1].Value] = at(item.Line)
					}
				}
			}
		}
	}
	return fields, entries
}

func yamlFinding(file string, err error, at func(int) int) state.Finding {
	msg := err.Error()
	line := 0
	if m := lineOfError.FindStringSubmatch(msg); m != nil {
		n, _ := strconv.Atoi(m[1])
		line, msg = at(n), m[2]
	}
	return fileFinding(state.InvalidFrontmatter, file, line, "The frontmatter isn't valid: "+msg)
}

// fileFinding is a finding made reading a file, rather than one about a doc.
func fileFinding(typ, file string, line int, msg string) state.Finding {
	return state.Finding{Type: typ, Capabilities: []string{}, Message: msg, File: file, Line: line}
}

// fieldsOf is the fields each doc type has, in the order they're written.
// Each link field reads as a sentence from the doc that writes it: a
// capability is within a feature, solves a problem and follows a rule.
var fieldsOf = map[string][]string{
	state.TypeArea:       {"docqet", "id", "name", "description", "follows"},
	state.TypeFeature:    {"docqet", "id", "name", "description", "within", "solves"},
	state.TypeCapability: {"docqet", "id", "name", "description", "stability", "within", "used-by", "included-in", "follows", "uses"},
	state.TypeRule:       {"docqet", "id", "name", "kind", "description", "source", "references", "uses"},
	state.TypeConcept:    {"docqet", "id", "name", "description", "confused-with"},
	state.TypeEntry:      {"docqet", "id", "name", "description", "is", "within"},
	state.TypePersona:    {"docqet", "id", "name", "description", "role", "title", "image"},
	state.TypeProblem:    {"docqet", "id", "name", "description", "felt-by"},
	state.TypeInitiative: {"docqet", "id", "name", "description", "for"},
	state.TypeMechanism:  {"docqet", "id", "name", "description", "applies", "follows", "meets"},
	state.TypeComponent:  {"docqet", "id", "name", "description", "within", "is", "serves", "follows", "meets"},
	state.TypeArchetype:  {"docqet", "id", "name", "description"},
	state.TypeGap:        {"docqet", "id", "name", "kind", "on", "affects", "impact", "likelihood", "reach", "description"},
	state.TypeTradeoff:   {"docqet", "id", "name", "kind", "on", "affects", "description", "benefit", "drawback"},
	state.TypeDecision:   {"docqet", "id", "name", "kind", "on", "affects", "impact", "likelihood", "reach", "question"},
	// A contribution says only what it's to: its name, level and links are
	// the capability's declaration's.
	state.TypeContribution: {"docqet", "to"},
}

// FieldsOf is the fields a doc of type typ has, in the order they're
// written, or nil for a type there isn't.
func FieldsOf(typ string) []string {
	return slices.Clone(fieldsOf[typ])
}

// embedded is the fields a doc once held its gaps, tradeoffs and decisions
// in, by type. They're still read, for old commits, each as the doc it
// became, with a finding saying to write it as a doc of its own.
var embedded = map[string][]string{
	state.TypeArea:       {"decisions"},
	state.TypeFeature:    {"tradeoffs", "decisions"},
	state.TypeCapability: {"gaps", "tradeoffs", "decisions"},
	state.TypeMechanism:  {"gaps", "tradeoffs", "decisions"},
	state.TypeComponent:  {"gaps", "tradeoffs", "decisions"},
}

// movedFields says where a field went, for fields a type used to have, as
// <type>.<field>: links are written in the more concrete doc, naming the more
// general one, and read as a sentence from it.
var movedFields = map[string]string{
	"capability.personas":    "The personas a capability serves are those of the problems it solves, worked out from its feature: remove personas, and name those who use it with used-by:.",
	"capability.solves":      "A feature says which problems it solves now, with how and the capabilities it relies on: move solves to its feature.",
	"capability.feature":     "A capability names its feature with within: now.",
	"capability.initiatives": "A capability names its initiatives with included-in: now.",
	"capability.rules":       "A capability names the rules it follows with follows: now.",
	"capability.concepts":    "A capability names the concepts it uses with uses: now.",
	"capability.respects":    "A capability names the rules it keeps to with follows: now, wherever they come from.",
	"feature.capabilities":   "A capability names its feature with within:; remove capabilities.",
	"feature.area":           "A feature names its area with within: now.",
	"rule.concepts":          "A rule names the concepts it uses with uses: now.",
	"rule.why":               "A rule has no why now: its description states the rule exactly, with the reason where it isn't obvious.",
	"rule.respects":          "A rule says where it comes from itself now, with source: and references:, such as the law or contract it respected.",
	"problem.subject-to":     "A problem names no constraints now: each is a rule, with its source, that the capabilities solving the problem follow.",
	"mechanism.respects":     "A mechanism names the technical rules it keeps to with follows: now.",
	"component.respects":     "A component names the technical rules it keeps to with follows: now.",
	"problem.personas":       "A problem names the personas who feel it with felt-by: now.",
	"problem.cost":           "Problems have no cost now: say what it costs in its description or body, and remove cost.",
	"initiative.personas":    "An initiative names the personas it's for with for: now.",
	"component.capabilities": "A component names the capabilities it serves with serves: now.",
	"persona.initiatives":    "An initiative names the personas it's for with for:; remove initiatives.",
}

// unknownFields reports each top-level field a doc of type typ doesn't have,
// in the order they're written, so a field that's misspelled, or that its
// type has never had, isn't silently ignored.
func unknownFields(file, typ string, node *yaml.Node, at func(int) int) []state.Finding {
	if node.Kind != yaml.DocumentNode || len(node.Content) == 0 || node.Content[0].Kind != yaml.MappingNode {
		return nil
	}
	fields := fieldsOf[typ]
	var findings []state.Finding
	m := node.Content[0]
	for i := 0; i+1 < len(m.Content); i += 2 {
		key := m.Content[i]
		if slices.Contains(fields, key.Value) || slices.Contains(embedded[typ], key.Value) {
			continue
		}
		msg := fmt.Sprintf("%s isn't a field a %s has: it has %s", key.Value, typ, strings.Join(fields, ", "))
		if hint, ok := movedFields[typ+"."+key.Value]; ok {
			msg = hint
		} else if key.Value == "domain" {
			msg = "Docs have no domain now: features name their area with within:, and rules and concepts are product-wide."
		}
		findings = append(findings, fileFinding(state.InvalidFrontmatter, file, at(key.Line), msg))
	}
	return findings
}

func isDocType(t string) bool {
	switch t {
	case state.TypeArea, state.TypeFeature, state.TypeCapability, state.TypeRule, state.TypeConcept, state.TypeEntry,
		state.TypePersona, state.TypeProblem, state.TypeInitiative, state.TypeMechanism, state.TypeComponent, state.TypeArchetype,
		state.TypeGap, state.TypeTradeoff, state.TypeDecision, state.TypeContribution:
		return true
	}
	return false
}

// trimBody is a body as state holds it: without the blank lines around it.
func trimBody(body string) string {
	body = strings.TrimLeft(body, "\n")
	return strings.TrimRight(body, " \t\n")
}

// list is l, never nil, so it's [] in JSON.
func list[T any](l []T) []T {
	if l == nil {
		return []T{}
	}
	return l
}

func evidence() state.Evidence {
	return state.Evidence{Implements: []state.Place{}, Verifies: []state.Place{}}
}
