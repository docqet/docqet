package services

import (
	"slices"
	"strings"
	"unicode"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
)

// ListCapabilities returns the capabilities showing, in the product's order:
// only those within, when within isn't nil, and only those whose level in
// short is one of levels, when there are any.
func (v *View) ListCapabilities(within []*combine.Capability, levels []string) []*combine.Capability {
	out := []*combine.Capability{}
	for _, c := range v.Capabilities {
		if within != nil && !slices.Contains(within, c) {
			continue
		}
		if len(levels) > 0 && !slices.Contains(levels, c.Stability) {
			continue
		}
		out = append(out, c)
	}
	return out
}

// ListedGap is a gap in a list, with its score among the capabilities a for
// names, or nil without one.
type ListedGap struct {
	Gap    *combine.Gap
	Within *derive.Scored
}

// ListGaps returns the gaps showing, in the product's order, or riskiest
// first with byRisk. With within not nil, it's only the gaps that show on
// those capabilities, each with its score there, and riskiest is riskiest
// there. With impacts, it's only the gaps rated one of them.
func (v *View) ListGaps(within []*combine.Capability, impacts []string, byRisk bool) []ListedGap {
	rated := func(g *combine.Gap) bool {
		return len(impacts) == 0 || slices.Contains(impacts, g.Impact)
	}
	out := []ListedGap{}
	if within == nil {
		for _, g := range v.Gaps {
			if rated(g) {
				out = append(out, ListedGap{Gap: g})
			}
		}
		if byRisk {
			out = derive.InRiskOrder(v.Product, out, func(l ListedGap) *combine.Gap { return l.Gap })
		}
		return out
	}
	// RiskAcross puts them riskiest there first, keeping the product's order
	// among equals.
	across := derive.RiskAcross(v.Product, v.Gaps, within)
	scored := map[*combine.Gap]*derive.Scored{}
	for i := range across.Items {
		if s := &across.Items[i]; s.Shows && rated(s.Gap) {
			scored[s.Gap] = s
		}
	}
	if byRisk {
		for i := range across.Items {
			if s := &across.Items[i]; scored[s.Gap] != nil {
				out = append(out, ListedGap{Gap: s.Gap, Within: s})
			}
		}
		return out
	}
	for _, g := range v.Gaps {
		if s := scored[g]; s != nil {
			out = append(out, ListedGap{Gap: g, Within: s})
		}
	}
	return out
}

// ListDecisions returns every open decision showing, riskiest first: the
// rated ones by their risk, then those with none, each in the product's
// order.
func (v *View) ListDecisions() []*combine.Decision {
	out := slices.Clone(v.Decisions)
	scores := map[string]int{}
	for _, d := range out {
		scores[d.ID] = -1
		if r := derive.DecisionRiskOf(v.Product, d); r != nil {
			scores[d.ID] = r.Score
		}
	}
	slices.SortStableFunc(out, func(a, b *combine.Decision) int { return scores[b.ID] - scores[a.ID] })
	return out
}

// The places a search can match a doc, best first.
const (
	MatchName        = "name"
	MatchDescription = "description"
	MatchBody        = "body"
)

// SearchResult is a doc that matches a search, and where it matched best.
type SearchResult struct {
	Kind        string // project, or a doc's type
	ID          string
	Name        string
	Description string
	Match       string
}

// Search returns the projects and docs, gaps, tradeoffs and decisions
// among them whose text has every word of q, in any order, ignoring case and
// punctuation: those whose name has them all first, then those whose name and
// description do, then the rest, each in the product's order. Every project's
// contribution counts, and a concept's confusions, a tradeoff's
// drawback and benefit and a decision's question count as body.
// docqet:implements capability:search-the-docs
// docqet:gap gap:archetypes-not-found-by-search
func (v *View) Search(q string) []SearchResult {
	words := strings.Fields(searchable(q))
	if len(words) == 0 {
		return []SearchResult{}
	}
	byMatch := map[string][]SearchResult{}
	add := func(kind string, d combine.Doc) {
		names, descriptions, bodies := []string{d.Name}, []string{d.Description}, []string{d.Body}
		for _, f := range d.From {
			names = append(names, f.Name)
			descriptions = append(descriptions, f.Description)
			bodies = append(bodies, f.Body)
			for _, c := range f.ConfusedWith {
				bodies = append(bodies, c.Summary)
				if c.Term != nil {
					bodies = append(bodies, *c.Term)
				}
			}
		}
		// Each match looks at more of the doc than the one before, so words
		// split between its name and description still find it.
		var text strings.Builder
		for _, m := range []struct {
			match string
			texts []string
		}{{MatchName, names}, {MatchDescription, descriptions}, {MatchBody, bodies}} {
			text.WriteString(" " + searchable(strings.Join(m.texts, " ")))
			if hasWords(text.String(), words) {
				byMatch[m.match] = append(byMatch[m.match], SearchResult{Kind: kind, ID: d.ID, Name: d.Name, Description: d.Description, Match: m.match})
				return
			}
		}
	}
	for _, p := range v.Projects {
		add("project", combine.Doc{ID: p.ID, Name: p.Name})
	}
	for _, a := range v.Areas {
		add("area", a.Doc)
	}
	for _, f := range v.Features {
		add("feature", f.Doc)
	}
	for _, c := range v.Capabilities {
		add("capability", c.Doc)
	}
	for _, r := range v.Rules {
		add("rule", r.Doc)
	}
	for _, c := range v.Concepts {
		add("concept", c.Doc)
	}
	for _, e := range v.Entries {
		add("entry", e.Doc)
	}
	for _, p := range v.Personas {
		add("persona", p.Doc)
	}
	for _, pr := range v.Problems {
		add("problem", pr.Doc)
	}
	for _, i := range v.Initiatives {
		add("initiative", i.Doc)
	}
	for _, m := range v.Mechanisms {
		add("mechanism", m.Doc)
	}
	for _, c := range v.Components {
		add("component", c.Doc)
	}
	for _, g := range v.Gaps {
		add("gap", g.Doc)
	}
	for _, t := range v.Tradeoffs {
		d := t.Doc
		d.Body += "\n" + t.Drawback
		if t.Benefit != nil {
			d.Body += "\n" + *t.Benefit
		}
		add("tradeoff", d)
	}
	for _, dc := range v.Decisions {
		d := dc.Doc
		d.Body += "\n" + dc.Question
		add("decision", d)
	}
	out := []SearchResult{}
	for _, m := range []string{MatchName, MatchDescription, MatchBody} {
		out = append(out, byMatch[m]...)
	}
	return out
}

// searchable is s as search compares it: lower case, with apostrophes
// dropped, so "it's" and "its" are the same word, and any other character
// that isn't a letter or digit a space between words.
func searchable(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r == '\'' || r == '’' || r == '‘':
			return -1
		case unicode.IsLetter(r) || unicode.IsDigit(r):
			return unicode.ToLower(r)
		default:
			return ' '
		}
	}, s)
}

// hasWords reports whether text, already searchable, contains every one of
// words, each anywhere in it, so a word part-typed still matches.
func hasWords(text string, words []string) bool {
	for _, w := range words {
		if !strings.Contains(text, w) {
			return false
		}
	}
	return true
}
