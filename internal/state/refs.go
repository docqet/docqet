package state

import (
	"net/url"
	"regexp"
	"strings"
)

// Ref is a reference, parsed: <type>:<id>. Domain is an @<domain> written
// after the ID, as rules and concepts once were, and Key a #<key>, as gaps,
// tradeoffs and decisions once were on the doc they were about, so a reader
// can say what to write now.
type Ref struct {
	Type   string
	ID     string
	Domain string
	Key    string
}

var refPattern = regexp.MustCompile(`^([a-z]+):([a-z0-9]+(?:-[a-z0-9]+)*)(?:@([a-z0-9]+(?:-[a-z0-9]+)*))?(?:#([a-z0-9]+(?:-[a-z0-9]+)*))?$`)

// ParseRef parses a reference. Outcome references, outcome:<quality>/<level>/<id>,
// aren't doc references, so they don't parse: see IsOutcomeRef.
func ParseRef(s string) (Ref, bool) {
	m := refPattern.FindStringSubmatch(s)
	if m == nil {
		return Ref{}, false
	}
	return Ref{Type: m[1], ID: m[2], Domain: m[3], Key: m[4]}, true
}

// IsOutcomeRef reports whether s is written as an outcome's reference.
func IsOutcomeRef(s string) bool {
	return strings.HasPrefix(s, "outcome:")
}

// DocRef is the reference to a doc of type typ with id.
func DocRef(typ, id string) string {
	return typ + ":" + id
}

var kebab = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)

// IsKebab reports whether s is kebab case, as IDs and values are.
func IsKebab(s string) bool {
	return kebab.MatchString(s)
}

// IsWebURL reports whether s is an absolute http or https URL with a host,
// the only kind of link a doc may give, since whatever shows it makes it a
// link to follow: a javascript: or data: URL would run, or show, what the doc
// says.
func IsWebURL(s string) bool {
	u, err := url.Parse(s)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
}

// The doc types, as `docqet` names them.
const (
	TypeArea       = "area"
	TypeFeature    = "feature"
	TypeCapability = "capability"
	TypeRule       = "rule"
	TypeConcept    = "concept"
	TypePersona    = "persona"
	TypeProblem    = "problem"
	TypeConstraint = "constraint"
	TypeInitiative = "initiative"
	TypeMechanism  = "mechanism"
	TypeComponent  = "component"
	TypeArchetype  = "archetype"
	TypeGap        = "gap"
	TypeTradeoff   = "tradeoff"
	TypeDecision   = "decision"
	// TypeContribution is a project's part of another project's capability.
	// It has no ID, so nothing links to it.
	TypeContribution = "contribution"
)

// Scoped reports whether docs of type typ are scoped to their project:
// components, mechanisms, gaps and tradeoffs are named in the code's words, or
// by whoever wrote them, so the same ID in two projects of a product is two
// docs, and a link to one names the linking project's. Every other doc's ID is
// one across the product.
func Scoped(typ string) bool {
	switch typ {
	case TypeMechanism, TypeComponent, TypeGap, TypeTradeoff:
		return true
	}
	return false
}

// Stability levels, in order, after draft.
var Levels = []string{"prototype", "alpha", "beta", "ga"}

// The values a gap's ratings take, and a rated decision's, each in the order
// a finding lists them.
var (
	Impacts     = []string{"negligible", "inconvenient", "blocking", "damaging"}
	Likelihoods = []string{"certain", "expected", "possible", "unlikely"}
	Reaches     = []string{"all", "most", "some", "few"}
	// Applies is what a mechanism can apply to: its project, or its product.
	Applies = []string{"project", "product"}
)
