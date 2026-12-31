// Package state holds the types of a project's state, state.json, as the
// spec's Index output describes them. It's docqet's model: what index writes,
// what check validates, what apply sends, and what the server stores.
package state

import (
	"fmt"
	"net/url"
	"regexp"
	"slices"
	"strings"
)

// Version is the version of the state format this docqet writes and reads.
const Version = "0.17"

// State is one project's state, indexed from its docs and annotations.
type State struct {
	Docqet    string  `json:"docqet"`
	Project   Ident   `json:"project"`
	Product   *Ident  `json:"product,omitempty"`
	Commit    string  `json:"commit"`
	Branch    string  `json:"branch,omitempty"`
	Source    *Source `json:"source,omitempty"`
	IndexedAt string  `json:"indexedAt"`
	// CommittedAt is when Commit was made, for a state the server has applied.
	// It isn't part of the format: what's applied says it beside the state.
	CommittedAt  string       `json:"-"`
	Summary      Summary      `json:"summary"`
	Areas        []Area       `json:"areas"`
	Features     []Feature    `json:"features"`
	Personas     []Persona    `json:"personas"`
	Problems     []Problem    `json:"problems"`
	Initiatives  []Initiative `json:"initiatives"`
	Capabilities []Capability `json:"capabilities"`
	Rules        []Rule       `json:"rules"`
	Concepts     []Concept    `json:"concepts"`
	Entries      []Entry      `json:"entries"`
	Mechanisms   []Mechanism  `json:"mechanisms"`
	Components   []Component  `json:"components"`
	Archetypes   []Archetype  `json:"archetypes"`
	Gaps         []Gap        `json:"gaps"`
	Tradeoffs    []Tradeoff   `json:"tradeoffs"`
	Decisions    []Decision   `json:"decisions"`
	// Contributions are this project's parts of capabilities another project
	// of the product declares.
	Contributions []Contribution `json:"contributions"`
	// Elsewhere is the evidence this project's annotations give for docs it
	// doesn't declare, which another project of the product may.
	Elsewhere []Elsewhere `json:"elsewhere"`
	Findings  []Finding   `json:"findings"`
}

// Ident is a project's or product's ID and name.
type Ident struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// ProjectKey names a project among every product's. A project's ID is its
// own only within its product, so it takes both.
type ProjectKey struct {
	Product string
	Project string
}

func (k ProjectKey) String() string { return k.Product + "/" + k.Project }

// InProduct is the product the state's project is part of: the one it
// declares, or else one of its own, named for it.
func (s *State) InProduct() Ident {
	if s.Product != nil {
		return *s.Product
	}
	return s.Project
}

// Key names the state's project among every product's.
func (s *State) Key() ProjectKey {
	return ProjectKey{Product: s.InProduct().ID, Project: s.Project.ID}
}

// Summary is the state at a glance.
type Summary struct {
	Areas        int             `json:"areas"`
	Features     int             `json:"features"`
	Personas     int             `json:"personas"`
	Problems     int             `json:"problems"`
	Initiatives  int             `json:"initiatives"`
	Capabilities CapabilityTally `json:"capabilities"`
	Rules        int             `json:"rules"`
	Entries      int             `json:"entries"`
	Gaps         int             `json:"gaps"`
	Findings     int             `json:"findings"`
	Tradeoffs    int             `json:"tradeoffs"`
	Decisions    int             `json:"decisions"`
	Mechanisms   int             `json:"mechanisms"`
	Components   int             `json:"components"`
	Archetypes   int             `json:"archetypes"`
}

// CapabilityTally is how many capabilities there are at each level, drafts
// among them.
type CapabilityTally struct {
	Draft     int `json:"draft"`
	Prototype int `json:"prototype"`
	Alpha     int `json:"alpha"`
	Beta      int `json:"beta"`
	GA        int `json:"ga"`
}

// Source is where a project's files can be read at a commit, as its
// docqet.yaml declares: URL templates with {commit}, {path}, {line} and {end}
// in them. View is a page to open at a place, and Raw the file's bytes, for
// a browser to fetch. Either can be empty.
type Source struct {
	View string `json:"view,omitempty"`
	Raw  string `json:"raw,omitempty"`
}

var placeholder = regexp.MustCompile(`\{[^{}]*\}`)

// Check reports what's wrong with s's templates, if anything: each is an
// http or https URL, names {path}, and has only the placeholders it takes,
// since the UI makes a link and a fetch of them.
func (s Source) Check() error {
	if err := checkTemplate("view", s.View, "{commit}", "{path}", "{line}", "{end}"); err != nil {
		return err
	}
	return checkTemplate("raw", s.Raw, "{commit}", "{path}")
}

func checkTemplate(name, tmpl string, allowed ...string) error {
	if tmpl == "" {
		return nil
	}
	u, err := url.Parse(placeholder.ReplaceAllString(tmpl, "x"))
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" {
		return fmt.Errorf("source.%s needs to be an http or https URL", name)
	}
	if !strings.Contains(tmpl, "{path}") {
		return fmt.Errorf("source.%s needs {path} in it", name)
	}
	for _, p := range placeholder.FindAllString(tmpl, -1) {
		if !slices.Contains(allowed, p) {
			return fmt.Errorf("source.%s can't have %s: it takes %s", name, p, strings.Join(allowed, ", "))
		}
	}
	return nil
}

// Place is where an annotation is: its file, from the project's folder, and
// the lines of what it's on, Line to End. It never holds what's written
// there, which stays in the repository.
// docqet:implements rule:client-code-stays-with-the-client
type Place struct {
	File string `json:"file"`
	Line int    `json:"line"`
	End  int    `json:"end"`
	// Scope is the areas, features and capabilities a rule's evidence is
	// for, as references, or empty when it's for everything that follows the
	// rule.
	Scope []string `json:"scope,omitempty"`
}

// Evidence is the places that verify or implement a doc.
type Evidence struct {
	Implements []Place `json:"implements"`
	Verifies   []Place `json:"verifies"`
}

// Area is an area doc: a plain grouping of features. Its features, those
// that name it, are worked out, not declared. Rules is the product rules it
// follows for every feature in it, left out when it follows none.
type Area struct {
	ID          string   `json:"id"`
	File        string   `json:"file"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Rules       []string `json:"rules,omitempty"`
	Features    []string `json:"features"`
	Tradeoffs   []string `json:"tradeoffs"`
	Decisions   []string `json:"decisions"`
	Body        string   `json:"body"`
}

// Feature is a feature doc. It names the area it's in, if any, and the
// problems it solves. Its capabilities, those that name it, are worked out,
// not declared.
type Feature struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Description  string   `json:"description"`
	Area         *string  `json:"area"`
	Solves       []Claim  `json:"solves"`
	Capabilities []string `json:"capabilities"`
	Tradeoffs    []string `json:"tradeoffs"`
	Decisions    []string `json:"decisions"`
	Body         string   `json:"body"`
}

// Claim is a problem a feature solves: how, if it says, and the capabilities
// in the feature the answer relies on, Through, as written, empty when it's
// all of them.
type Claim struct {
	Problem string   `json:"problem"`
	How     *string  `json:"how"`
	Through []string `json:"through"`
}

// Capability is a capability doc. It names the feature it's in, if any, and
// the personas who use it. The problems it solves, those of its feature's
// claims that rely on it, and its personas, those of the problems it solves,
// whom it serves, are worked out, not declared. Rules is the product rules it
// follows.
type Capability struct {
	ID          string   `json:"id"`
	File        string   `json:"file"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Stability   string   `json:"stability"`
	Feature     *string  `json:"feature"`
	Solves      []string `json:"solves"`
	Personas    []string `json:"personas"`
	UsedBy      []string `json:"usedBy"`
	Initiatives []string `json:"initiatives"`
	Rules       []string `json:"rules"`
	Concepts    []string `json:"concepts"`
	Entries     []string `json:"entries"`
	Gaps        []string `json:"gaps"`
	Tradeoffs   []string `json:"tradeoffs"`
	Decisions   []string `json:"decisions"`
	Evidence    Evidence `json:"evidence"`
	Body        string   `json:"body"`
}

// Rule is a rule doc: a constraint on the solution that must always hold. Its
// ID is one across the product. Kind is KindProduct, for one on what the
// software does, or KindTechnical, for one on how it's built, as written, so
// one that's neither is still shown with its finding. Source says where it
// comes from when that's outside, such as a law or a contract, and References
// the documents or clauses it's in, if any are named. Capabilities follow a
// product rule, and mechanisms and components a technical one: those that do
// are worked out, not declared.
type Rule struct {
	ID           string      `json:"id"`
	File         string      `json:"file"`
	Name         string      `json:"name"`
	Kind         string      `json:"kind"`
	Description  string      `json:"description"`
	Source       *string     `json:"source"`
	References   []Reference `json:"references"`
	Capabilities []string    `json:"capabilities"`
	Mechanisms   []string    `json:"mechanisms"`
	Components   []string    `json:"components"`
	Concepts     []string    `json:"concepts"`
	Evidence     Evidence    `json:"evidence"`
	Body         string      `json:"body"`
}

// Reference is a document or clause a rule comes from: its name, and where to
// read it, for one with a public link.
type Reference struct {
	Name string  `json:"name"`
	URL  *string `json:"url"`
}

// Concept is a concept doc. Its ID is one across the product. Its entries,
// those that say they are one, are worked out.
type Concept struct {
	ID           string      `json:"id"`
	File         string      `json:"file"`
	Name         string      `json:"name"`
	Description  string      `json:"description"`
	Entries      []string    `json:"entries"`
	Capabilities []string    `json:"capabilities"`
	Rules        []string    `json:"rules"`
	ConfusedWith []Confusion `json:"confusedWith"`
	Body         string      `json:"body"`
}

// Entry is an entry doc: one of the known things a concept names. Its ID is
// one across the product. Is is the concept that says what kind of thing it
// is, and Within the bigger entry it's part of, as references. Its parts, the
// entries within it, and the capabilities that use it are worked out.
type Entry struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Description  string   `json:"description"`
	Is           *string  `json:"is"`
	Within       *string  `json:"within"`
	Parts        []string `json:"parts"`
	Capabilities []string `json:"capabilities"`
	Body         string   `json:"body"`
}

// Confusion is something a concept is easily mistaken for: another concept,
// or a term that isn't one.
type Confusion struct {
	Concept *string `json:"concept"`
	Term    *string `json:"term"`
	Summary string  `json:"summary"`
}

// Persona is a persona doc. Its capabilities, those that name it in used-by,
// the features those are in, and its initiatives, those that name it, are
// worked out.
type Persona struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Role         *string  `json:"role"`
	Title        *string  `json:"title"`
	Description  string   `json:"description"`
	Image        *string  `json:"image"`
	Problems     []string `json:"problems"`
	Capabilities []string `json:"capabilities"`
	Features     []string `json:"features"`
	Initiatives  []string `json:"initiatives"`
	Decisions    []string `json:"decisions"`
	Body         string   `json:"body"`
}

// Problem is a problem doc: a pain point the personas it names share, said
// without naming the software. Its capabilities,
// those that solve it, are worked out, not declared.
type Problem struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Description  string   `json:"description"`
	Personas     []string `json:"personas"`
	Capabilities []string `json:"capabilities"`
	Decisions    []string `json:"decisions"`
	Body         string   `json:"body"`
}

// Initiative is an initiative doc. It names the personas its work is for.
type Initiative struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Description  string   `json:"description"`
	Capabilities []string `json:"capabilities"`
	Features     []string `json:"features"`
	Personas     []string `json:"personas"`
	Body         string   `json:"body"`
}

// Mechanism is a mechanism doc. Rules is the technical rules it follows. Its
// capabilities are worked out, not declared.
type Mechanism struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Description  string   `json:"description"`
	Applies      string   `json:"applies"`
	Rules        []string `json:"rules"`
	Capabilities []string `json:"capabilities"`
	Meets        []string `json:"meets"`
	Gaps         []string `json:"gaps"`
	Tradeoffs    []string `json:"tradeoffs"`
	Evidence     Evidence `json:"evidence"`
	Decisions    []string `json:"decisions"`
	Body         string   `json:"body"`
}

// Component is a component doc. It can be within a bigger component, and
// say which archetype it is. Rules is the technical rules it follows. Its archetype is its own, or else the nearest
// bigger component's, and its parts, those within it, are worked out.
type Component struct {
	ID           string   `json:"id"`
	File         string   `json:"file"`
	Name         string   `json:"name"`
	Description  string   `json:"description"`
	Within       *string  `json:"within"`
	Is           *string  `json:"is"`
	Archetype    *string  `json:"archetype"`
	Parts        []string `json:"parts"`
	Capabilities []string `json:"capabilities"`
	Rules        []string `json:"rules"`
	Meets        []string `json:"meets"`
	Gaps         []string `json:"gaps"`
	Tradeoffs    []string `json:"tradeoffs"`
	Evidence     Evidence `json:"evidence"`
	Decisions    []string `json:"decisions"`
	Body         string   `json:"body"`
}

// Archetype is an archetype doc: a kind of thing components are, such as a
// CLI, a service or a job, as the project defines it. Its components, those
// that are it, directly or through a bigger component, are worked out.
type Archetype struct {
	ID          string   `json:"id"`
	File        string   `json:"file"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Components  []string `json:"components"`
	Body        string   `json:"body"`
}

// Gap is a gap doc: something missing that someone means to fix. Kind is
// product or technical, and On the docs it's on, by reference. The docs it's
// on never name it: their lists of gaps are worked out.
type Gap struct {
	ID          string   `json:"id"`
	File        string   `json:"file"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Kind        string   `json:"kind"`
	On          []string `json:"on"`
	Affects     []string `json:"affects"`
	Impact      string   `json:"impact"`
	Likelihood  string   `json:"likelihood"`
	Reach       string   `json:"reach"`
	Places      []Place  `json:"places"`
	Body        string   `json:"body"`
}

// Tradeoff is a tradeoff doc: something chosen over an alternative, with a
// drawback. It's on docs as a gap is.
type Tradeoff struct {
	ID          string   `json:"id"`
	File        string   `json:"file"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	Kind        string   `json:"kind"`
	On          []string `json:"on"`
	Affects     []string `json:"affects"`
	Benefit     *string  `json:"benefit"`
	Drawback    string   `json:"drawback"`
	Places      []Place  `json:"places"`
	Body        string   `json:"body"`
}

// Decision is an open decision doc: a question about intention nobody has
// answered, on docs as a gap is. Impact, Likelihood and Reach rate what its
// answer could change for the people relying on what's there now: all
// three, or all nil when it isn't rated, and it then has no risk.
type Decision struct {
	ID         string   `json:"id"`
	File       string   `json:"file"`
	Name       string   `json:"name"`
	Kind       string   `json:"kind"`
	On         []string `json:"on"`
	Question   string   `json:"question"`
	Affects    []string `json:"affects"`
	Impact     *string  `json:"impact"`
	Likelihood *string  `json:"likelihood"`
	Reach      *string  `json:"reach"`
	Body       string   `json:"body"`
}

// Contribution is a contribution doc: this project's part of a capability
// another project of the product declares, To, by reference. It has no ID of
// its own, and says only its body: the capability's name, level and links are
// its declaration's.
type Contribution struct {
	File string `json:"file"`
	To   string `json:"to"`
	Body string `json:"body"`
}

// Elsewhere is the evidence for a capability or rule this project doesn't
// declare, Ref, by reference: annotations into another project of the
// product, kept until the product is put together.
type Elsewhere struct {
	Ref      string   `json:"ref"`
	Evidence Evidence `json:"evidence"`
}

// Rated reports whether a decision has all three ratings, and so a risk.
func (d Decision) Rated() bool {
	return d.Impact != nil && d.Likelihood != nil && d.Reach != nil
}

// The kinds of rule, gap, tradeoff and decision: one someone using the
// product would notice, in the business's words, or one only someone working
// on the code or running it would, in the code's.
const (
	KindProduct   = "product"
	KindTechnical = "technical"
)

// Finding is something wrong in the docs or annotations. A finding about a
// doc names it as its subject. One found reading files, such
// as an annotation naming nothing, or frontmatter that isn't valid YAML, has
// no subject, and says where it is with File and Line instead. Target is the
// doc a defined-elsewhere finding names, by reference, so the rest of the
// product can settle it.
type Finding struct {
	Type         string   `json:"type"`
	Subject      string   `json:"subject"`
	Capabilities []string `json:"capabilities"`
	Message      string   `json:"message"`
	Target       string   `json:"target,omitempty"`
	File         string   `json:"file,omitempty"`
	Line         int      `json:"line,omitempty"`
}

// The types of finding the spec defines.
const (
	UnknownID          = "unknown-id"
	InvalidFrontmatter = "invalid-frontmatter"
	DuplicateID        = "duplicate-id"
	BrokenLink         = "broken-link"
	UnlinkedRule       = "unlinked-rule"
	InvalidAnnotation  = "invalid-annotation"
	UnknownOutcome     = "unknown-outcome"
	SolvesNoProblem    = "solves-no-problem"
	KeptByNothing      = "kept-by-nothing"
	DefinedElsewhere   = "defined-elsewhere"
	FollowedElsewhere  = "followed-elsewhere"
)

// Advisory reports whether findings of type typ are advisory: shown and
// counted like any other, but never failing a check, so a project can adopt
// what they ask for one doc at a time. A defined-elsewhere or
// followed-elsewhere finding is one this project can't settle alone: a check
// of the whole product settles it, or makes it an unknown-id or an
// unlinked-rule.
func Advisory(typ string) bool {
	switch typ {
	case SolvesNoProblem, KeptByNothing, DefinedElsewhere, FollowedElsewhere:
		return true
	}
	return false
}

// Rubric is the stability rubric: what each stability level expects, as the
// project was indexed against it.
type Rubric struct {
	Kinds     []Kind    `json:"kinds"`
	Qualities []Quality `json:"qualities"`
}

// Kind is a kind of software an example in the rubric can suit.
type Kind struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Quality is one of the rubric's qualities, with its levels in order.
type Quality struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Question string  `json:"question"`
	Why      string  `json:"why"`
	Levels   []Level `json:"levels"`
}

// Level is what a quality expects at one stability level.
type Level struct {
	Level           string    `json:"level"`
	Summary         *string   `json:"summary"`
	Outcomes        []Outcome `json:"outcomes"`
	Implementation  []Example `json:"implementation"`
	Overengineering []Example `json:"overengineering"`
}

// Outcome is something that should be true of the work at a level. Its ID is
// its reference: outcome:<quality>/<level>/<id>. Its Expectation is the
// sentence saying what should be true, and its Name a headline labelling
// it, for lists.
type Outcome struct {
	ID          string  `json:"id"`
	Level       string  `json:"level"`
	Name        string  `json:"name"`
	Expectation string  `json:"expectation"`
	Until       *string `json:"until"`
	// From says where it's worked out from, when nobody writes it: Follows
	// for whether the rules a capability follows hold.
	From            *string   `json:"from"`
	Implementation  []Example `json:"implementation"`
	Overengineering []Example `json:"overengineering"`
}

// FromFollows marks an outcome worked out from the rules a capability
// follows: unmet where a gap affects one of them.
const FromFollows = "follows"

// Example illustrates meeting an outcome, or overengineering it.
type Example struct {
	Text  string   `json:"text"`
	Kinds []string `json:"kinds"`
}
