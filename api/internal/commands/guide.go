package commands

import (
	"context"
	"fmt"
	"io"
	"os"
	"regexp"
	"slices"
	"strings"

	"github.com/mattn/go-isatty"
	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/guide"
)

// The parts of a doc's guidance that can be shown on their own, each a flag.
const (
	partTerm       = "term"
	partChoosing   = "choosing"
	partWriting    = "writing"
	partFields     = "fields"
	partBody       = "body"
	partNamedBy    = "named-by"
	partRevisiting = "revisiting"
)

var guideParts = []struct{ name, usage string }{
	{partTerm, "Show what it means"},
	{partChoosing, "Show choosing: whether it's this doc, something else or nothing"},
	{partWriting, "Show writing: whose words to use, how docs link, each field, the body and which docs name it"},
	{partFields, "Show only its fields: how to write each, and choose its value"},
	{partBody, "Show only what goes in its body"},
	{partNamedBy, "Show only which docs should name it once it's written"},
	{partRevisiting, "Show revisiting: whether it still stands, then each field"},
}

// GuideCommand shows the guide: what Docqet's words mean, and how to decide
// what to write.
// docqet:implements capability:look-up-a-docqet-word capability:decide-what-to-write
func GuideCommand() *cli.Command {
	flags := []cli.Flag{
		&cli.StringFlag{Name: "color", Value: "auto", Usage: "Style the output: auto, in a terminal unless NO_COLOR is set; always; or never"},
	}
	for _, p := range guideParts {
		flags = append(flags, &cli.BoolFlag{Name: p.name, Usage: p.usage})
	}
	return &cli.Command{
		Name:      "guide",
		Category:  reading,
		Usage:     "What Docqet's words mean, and how to choose, write and revisit a doc",
		ArgsUsage: "[<id> [<field>]]",
		Description: `Shows the guide built into docqet, the same for every project. With nothing
named, where choosing what to write starts, then every term by category. An
ID, such as gap or likelihood, shows what it means, and for a kind of doc, how
to choose one, write it and revisit it. A field after it, such as impact,
shows that field alone. A value, such as likelihood/certain, shows what it
means.

--term, --choosing, --writing, --fields, --body, --named-by and --revisiting
show only those parts, and combine: docqet guide gap --choosing --fields.
With nothing named, --choosing shows only where choosing starts, and --term
only the terms.`,
		Flags:        flags,
		ArgValidator: maxArgs(2),
		Action: func(_ context.Context, cmd *cli.Command) error {
			g, err := guide.Load()
			if err != nil {
				return err
			}
			color, err := guideColor(cmd.String("color"), cmd.Root().Writer)
			if err != nil {
				return err
			}
			p := &guidePrinter{w: cmd.Root().Writer, g: g, color: color}
			asJSON := cmd.Bool("json")
			show := map[string]bool{}
			for _, part := range guideParts {
				if cmd.Bool(part.name) {
					show[part.name] = true
				}
			}
			id, field := cmd.Args().Get(0), cmd.Args().Get(1)
			switch {
			case id == "":
				for _, part := range guideParts {
					if show[part.name] && part.name != partTerm && part.name != partChoosing {
						return fmt.Errorf("--%s shows part of one doc's guidance: name it, such as docqet guide gap --%s", part.name, part.name)
					}
				}
				if len(show) == 0 {
					show[partTerm], show[partChoosing] = true, true
				}
				return p.index(show, asJSON)
			case strings.Contains(id, "/"):
				if field != "" || len(show) > 0 {
					return fmt.Errorf("a value, such as %s, has nothing more to show", id)
				}
				return p.value(id, asJSON)
			}
			if slices.ContainsFunc(guideParts, func(part struct{ name, usage string }) bool { return part.name == field }) {
				return fmt.Errorf("%s is a flag now: docqet guide %s --%s", field, id, field)
			}
			term, ok := g.Terms[id]
			if !ok {
				return fmt.Errorf("%s isn't in the guide: docqet guide lists every term", id)
			}
			r, isDoc := g.Resolve(id)
			if !isDoc {
				if field != "" || (len(show) > 0 && !show[partTerm]) {
					return fmt.Errorf("%s isn't a kind of doc, so it has only what it means: docqet guide %s", id, id)
				}
				if asJSON {
					writeJSON(p.w, map[string]any{"id": id, "term": term})
					return nil
				}
				p.term(id, term)
				return nil
			}
			if field != "" {
				return p.oneField(r, field, show, asJSON)
			}
			if !guide.IsDocType(id) {
				for _, part := range []string{partFields, partBody, partNamedBy} {
					if show[part] {
						return fmt.Errorf("%s isn't a doc type, so it has no --%s", id, part)
					}
				}
			}
			if len(show) == 0 {
				for _, part := range guideParts {
					show[part.name] = true
				}
			}
			if asJSON {
				writeJSON(p.w, docJSON(id, term, r, show))
				return nil
			}
			p.doc(id, term, r, show)
			return nil
		},
	}
}

// guideColor says whether to style the output: always, never, or, by
// default, only in a terminal, and not when NO_COLOR is set or the terminal
// is dumb. Piped, as agents read it, it's plain text.
func guideColor(when string, w io.Writer) (bool, error) {
	switch when {
	case "always":
		return true, nil
	case "never":
		return false, nil
	case "auto":
	default:
		return false, fmt.Errorf("--color is auto, always or never, not %q", when)
	}
	if os.Getenv("NO_COLOR") != "" || os.Getenv("TERM") == "dumb" {
		return false, nil
	}
	f, ok := w.(*os.File)
	return ok && (isatty.IsTerminal(f.Fd()) || isatty.IsCygwinTerminal(f.Fd())), nil
}

// docJSON is a doc's guidance as JSON, with only the parts asked for.
func docJSON(id string, term guide.Term, r *guide.Resolved, show map[string]bool) map[string]any {
	v := map[string]any{"id": id}
	if show[partTerm] {
		v["term"] = term
	}
	if show[partChoosing] {
		v["choosing"] = r.Choosing
	}
	if show[partWriting] {
		v["prose"], v["links"] = r.Prose, r.Links
	}
	if show[partWriting] || show[partFields] || show[partRevisiting] {
		v["fields"] = r.Fields
	}
	if show[partWriting] || show[partBody] {
		v["body"] = r.Body
	}
	if show[partWriting] || show[partNamedBy] {
		v["namedBy"] = r.NamedBy
	}
	if show[partRevisiting] {
		v["revisiting"] = r.Revisiting
	}
	return v
}

// guidePrinter prints the guide for people and agents alike: the same words
// and layout either way, styled only when color is on.
type guidePrinter struct {
	w     io.Writer
	g     *guide.Guide
	color bool
}

// index is docqet guide with nothing named: where choosing starts, then
// every term by category, or only the one asked for.
func (p *guidePrinter) index(show map[string]bool, asJSON bool) error {
	type entry struct {
		ID      string `json:"id"`
		Name    string `json:"name"`
		Summary string `json:"summary"`
	}
	type category struct {
		ID    string  `json:"id"`
		Name  string  `json:"name"`
		Terms []entry `json:"terms"`
	}
	var cats []category
	for _, c := range p.g.Categories {
		cat := category{ID: c.ID, Name: c.Name, Terms: []entry{}}
		for _, id := range c.IDs {
			t := p.g.Terms[id]
			cat.Terms = append(cat.Terms, entry{id, t.Name, t.Summary})
		}
		cats = append(cats, cat)
	}
	if asJSON {
		v := map[string]any{}
		if show[partChoosing] {
			v["choosing"] = p.g.Doc.Choosing
		}
		if show[partTerm] {
			v["categories"] = cats
		}
		writeJSON(p.w, v)
		return nil
	}
	if show[partChoosing] {
		p.section("Where choosing starts", "what to write, if anything")
		p.steps("  ", p.g.Doc.Choosing, nil)
	}
	if !show[partTerm] {
		return nil
	}
	for _, c := range cats {
		p.section(c.Name, "")
		width := 0
		for _, e := range c.Terms {
			width = max(width, len(e.ID))
		}
		for _, e := range c.Terms {
			for i, line := range wrap(e.Summary, guideWidth-width-4, 0) {
				id := ""
				if i == 0 {
					id = e.ID
				}
				p.line("  " + style(styleName, fmt.Sprintf("%-*s", width, id)) + "  " + line)
			}
		}
	}
	p.line("")
	p.line(style(styleDim, "docqet guide <id> shows one, such as docqet guide gap."))
	return nil
}

// value shows one value of a term, named as <term>/<value>.
func (p *guidePrinter) value(ref string, asJSON bool) error {
	id, value, _ := strings.Cut(ref, "/")
	term, ok := p.g.Terms[id]
	if !ok {
		return fmt.Errorf("%s isn't in the guide: docqet guide lists every term", id)
	}
	v, ok := term.Value(value)
	if !ok {
		var ids []string
		for _, v := range term.Values {
			ids = append(ids, v.ID)
		}
		if len(ids) == 0 {
			return fmt.Errorf("%s has no values", id)
		}
		return fmt.Errorf("%s isn't one of %s's values: they're %s", value, id, strings.Join(ids, ", "))
	}
	if asJSON {
		writeJSON(p.w, map[string]any{"id": ref, "value": v})
		return nil
	}
	p.title(term.Name+" › "+v.Name, ref)
	p.text("", style(styleBold, v.Summary))
	if v.Expanded != "" {
		p.line("")
		p.text("", v.Expanded)
	}
	if v.Example != "" {
		p.line("")
		p.labelled("Example", v.Example)
	}
	return nil
}

// term shows what a word means.
func (p *guidePrinter) term(id string, t guide.Term) {
	heading := t.Name
	if parent, ok := p.g.Terms[t.Within]; ok {
		heading = parent.Name + " › " + heading
	}
	p.title(heading, id)
	p.text("", style(styleBold, t.Summary))
	if t.Expanded != "" {
		p.line("")
		p.text("", t.Expanded)
	}
	if t.Example != "" || len(t.See) > 0 {
		p.line("")
	}
	if t.Example != "" {
		p.labelled("Example", t.Example)
	}
	if len(t.See) > 0 {
		p.labelled("See", strings.Join(t.See, ", "))
	}
	if len(t.Values) > 0 {
		p.line("")
		p.line(style(styleBold, "Values"))
		width := 0
		for _, v := range t.Values {
			width = max(width, len(v.ID))
		}
		for _, v := range t.Values {
			for i, line := range wrap(v.Summary, guideWidth-width-4, 0) {
				label := ""
				if i == 0 {
					label = v.ID
				}
				p.line("  " + style(styleValue, fmt.Sprintf("%-*s", width, label)) + "  " + line)
			}
		}
		p.line(style(styleDim, fmt.Sprintf("docqet guide %s/<value> says more about one.", id)))
	}
}

// doc shows the parts of a doc's guidance asked for.
func (p *guidePrinter) doc(id string, t guide.Term, r *guide.Resolved, show map[string]bool) {
	if show[partTerm] {
		p.term(id, t)
	} else {
		p.title(t.Name, id)
	}
	if show[partChoosing] {
		p.choosing(t, r)
	}
	if show[partWriting] {
		p.writing(r)
	} else {
		if show[partFields] {
			p.section("Fields", "in the order they're written")
			p.fields(r)
		}
		if show[partBody] {
			p.section("Body", "")
			if r.Body != nil {
				p.body(r)
			} else {
				p.text("  ", "Nothing: it has no body.")
			}
		}
		if show[partNamedBy] {
			p.section("Named by", "once it's written")
			if len(r.NamedBy) > 0 {
				p.namedBy(r.NamedBy)
			} else {
				p.text("  ", "No other doc names it.")
			}
		}
	}
	if show[partRevisiting] {
		p.revisiting(r)
	}
}

// oneField shows one field of a doc, or only the parts of it asked for.
func (p *guidePrinter) oneField(r *guide.Resolved, name string, show map[string]bool, asJSON bool) error {
	i := slices.IndexFunc(r.Fields, func(f guide.ResolvedField) bool { return f.Name == name })
	if i < 0 && len(r.Fields) == 0 {
		return fmt.Errorf("%s isn't a doc type, so it has no fields", r.ID)
	}
	if i < 0 {
		var names []string
		for _, f := range r.Fields {
			names = append(names, f.Name)
		}
		return fmt.Errorf("%s isn't one of %s's fields: they're %s", name, r.ID, strings.Join(names, ", "))
	}
	for part := range show {
		if part != partWriting && part != partChoosing && part != partRevisiting {
			return fmt.Errorf("a field has only --writing, --choosing and --revisiting, not --%s", part)
		}
	}
	all := len(show) == 0
	f := r.Fields[i]
	if asJSON {
		v := map[string]any{"name": f.Name, "term": f.Term, "values": f.Values}
		if all || show[partWriting] {
			v["writing"], v["examples"] = f.Writing, f.Examples
		}
		if all || show[partChoosing] {
			v["choosing"] = f.Choosing
		}
		if all || show[partRevisiting] {
			v["revisiting"] = f.Revisiting
		}
		writeJSON(p.w, map[string]any{"id": r.ID, "field": v})
		return nil
	}
	p.title(f.Name, r.ID+" › "+f.Name)
	term := p.fieldTerm(f)
	if all || show[partWriting] {
		p.section("Writing", "")
		p.fieldWriting("  ", f)
	}
	if (all || show[partChoosing]) && len(f.Choosing) > 0 {
		p.section("Choosing", "")
		p.fieldChoosing("  ", f, term)
	}
	if (all || show[partRevisiting]) && len(f.Revisiting) > 0 {
		p.section("Revisiting", "")
		p.steps("  ", f.Revisiting, term)
	}
	return nil
}

func (p *guidePrinter) choosing(t guide.Term, r *guide.Resolved) {
	if len(r.Choosing) == 0 {
		return
	}
	name := plainName(t.Name)
	switch {
	case len(r.Includes) > 0:
		p.section("Choosing", "which it is")
	case !guide.IsDocType(r.ID):
		p.section("Choosing", "which, if any")
		p.text("  ", style(styleDim, "Each yes adds one, and several can be on one place."))
	default:
		p.section("Choosing", "is it "+withArticle(name)+"?")
	}
	p.steps("  ", r.Choosing, nil)
	if last := r.Choosing[len(r.Choosing)-1]; last.Otherwise == "" {
		p.text("  ", style(styleOtherwise, "Every no:")+" it's "+style(styleTarget, withArticle(name))+". Write it, choosing its fields as Writing says.")
	}
}

func (p *guidePrinter) writing(r *guide.Resolved) {
	p.section("Writing", "")
	for i, pr := range r.Prose {
		if i > 0 {
			p.line("")
		}
		from := pr.From
		if t, ok := p.g.Terms[pr.From]; ok {
			from, _, _ = strings.Cut(t.Name, " · ")
		}
		if pr.Kind != "" {
			from += ", for " + pr.Kind + " ones"
		}
		p.line("  " + style(styleName, capitalize(from)))
		p.text("    ", pr.Text)
		p.examples("    ", pr.Examples)
	}
	if r.Links != "" {
		p.line("")
		p.line("  " + style(styleName, "Links"))
		p.text("    ", r.Links)
	}
	if len(r.Fields) > 0 {
		p.section("Fields", "in the order they're written")
		p.fields(r)
	}
	if r.Body != nil {
		p.section("Body", "")
		p.body(r)
	}
	if len(r.NamedBy) > 0 {
		p.section("Named by", "once it's written")
		p.namedBy(r.NamedBy)
	}
}

func (p *guidePrinter) fields(r *guide.Resolved) {
	for i, f := range r.Fields {
		if i > 0 {
			p.line("")
		}
		p.line("  " + style(styleField, f.Name))
		p.fieldWriting("    ", f)
		if len(f.Choosing) > 0 {
			p.fieldChoosing("    ", f, p.fieldTerm(f))
		}
	}
}

func (p *guidePrinter) fieldWriting(indent string, f guide.ResolvedField) {
	if f.Writing != "" {
		p.text(indent, f.Writing)
	}
	p.examples(indent, f.Examples)
}

func (p *guidePrinter) fieldChoosing(indent string, f guide.ResolvedField, term *guide.Term) {
	lead := "Choose it: the first yes is its value."
	if len(f.Values) == 0 {
		lead = "Fill it in: each yes adds what it says."
	}
	p.text(indent, style(styleDim, lead))
	p.steps(indent, f.Choosing, term)
}

func (p *guidePrinter) fieldTerm(f guide.ResolvedField) *guide.Term {
	if t, ok := p.g.Terms[f.Term]; ok {
		return &t
	}
	return nil
}

func (p *guidePrinter) body(r *guide.Resolved) {
	p.text("  ", r.Body.Writing)
	p.examples("  ", r.Body.Examples)
}

// namedBy shows which docs should link to a doc once it's written.
func (p *guidePrinter) namedBy(steps []guide.Step) {
	p.text("  ", style(styleDim, "Each yes adds it to that doc's link."))
	for i, s := range steps {
		p.text("  ", style(styleNumber, fmt.Sprintf("%d.", i+1))+" "+s.Ask)
		line := style(styleYes, "Yes →") + " add it to " + linkFields(s.To)
		if s.Why != "" {
			line += ". " + style(styleDim, s.Why)
		}
		p.text("     ", line)
		p.examples("       ", s.Examples)
	}
}

// linkFields names link fields, given as <type>.<field>, the way a step
// reads: "that capability's follows", or "that mechanism's or component's
// follows" when the field is the same.
func linkFields(to []string) string {
	var parts []string
	for i := 0; i < len(to); {
		_, field, _ := strings.Cut(to[i], ".")
		var types []string
		for ; i < len(to); i++ {
			typ, f, _ := strings.Cut(to[i], ".")
			if f != field {
				break
			}
			types = append(types, typ+"'s")
		}
		parts = append(parts, "that "+joinOr(types)+" "+style(styleTarget, field))
	}
	return strings.Join(parts, ", and ")
}

// joinOr joins words as a list ending in "or".
func joinOr(words []string) string {
	if len(words) < 2 {
		return strings.Join(words, "")
	}
	return strings.Join(words[:len(words)-1], ", ") + " or " + words[len(words)-1]
}

func (p *guidePrinter) revisiting(r *guide.Resolved) {
	if len(r.Revisiting) == 0 {
		return
	}
	p.section("Revisiting", "does it still stand?")
	p.steps("  ", r.Revisiting, nil)
	end := " it still stands."
	if len(r.Fields) > 0 {
		end += " Then revisit its fields."
	}
	p.text("  ", style(styleOtherwise, "Every no:")+end)
	for _, f := range r.Fields {
		if len(f.Revisiting) == 0 {
			continue
		}
		p.line("")
		p.line("  " + style(styleField, f.Name))
		p.steps("    ", f.Revisiting, p.fieldTerm(f))
	}
}

// steps prints steps in order, each a question and what a yes does. term is
// the field's term, for a field's steps: a step choosing a value with no
// question of its own asks whether the value's summary holds.
func (p *guidePrinter) steps(indent string, steps []guide.Step, term *guide.Term) {
	n, asks := 0, 0
	for _, s := range steps {
		if s.Otherwise == "" {
			asks++
		}
	}
	digits := len(fmt.Sprint(asks))
	under := indent + strings.Repeat(" ", digits+2)
	for _, s := range steps {
		if s.Otherwise != "" {
			line := style(styleOtherwise, "Otherwise:") + " "
			if _, ok := p.g.Docs[s.Otherwise]; ok && term == nil {
				line += "it's "
			}
			line += p.answer(s.Otherwise, term)
			if s.Why != "" {
				line += ". " + style(styleDim, s.Why)
			}
			p.text(indent, line)
			p.examples(indent+"  ", s.Examples)
			continue
		}
		n++
		ask := s.Ask
		if ask == "" && term != nil {
			if v, ok := term.Value(s.Value); ok {
				ask = "Is this so: " + v.Summary
			}
		}
		p.text(indent, style(styleNumber, fmt.Sprintf("%*d.", digits, n))+" "+ask)
		var yes []string
		if s.Do != "" {
			yes = append(yes, s.Do)
		}
		switch {
		case s.Instead == guide.Nothing && s.Do != "":
			// What to do already says it: nothing follows.
		case s.Instead == guide.Nothing:
			yes = append(yes, style(styleNothing, "write nothing, or delete it"))
		case s.Instead != "":
			yes = append(yes, "it's "+p.answer(s.Instead, nil))
		case s.Value != "":
			yes = append(yes, p.answer(s.Value, term))
		}
		line := style(styleYes, "Yes →") + " " + strings.Join(yes, " Then ")
		if s.Why != "" {
			line = strings.TrimSuffix(line, ".") + ". " + style(styleDim, s.Why)
		}
		p.text(under, line)
		p.examples(under+"  ", s.Examples)
	}
}

// answer is how a step's value or otherwise reads.
func (p *guidePrinter) answer(v string, term *guide.Term) string {
	switch v {
	case guide.Nothing:
		return style(styleNothing, "write nothing")
	case guide.Ask:
		return style(styleTarget, "ask a person") + ", since it's theirs to choose"
	case guide.None:
		return style(styleTarget, "leave it out")
	}
	if term != nil {
		if val, ok := term.Value(v); ok {
			return style(styleTarget, v) + " (" + val.Name + ")"
		}
		return style(styleTarget, v)
	}
	name := v
	if t, ok := p.g.Terms[v]; ok {
		name = plainName(t.Name)
	}
	see := style(styleDim, "("+nbsp("docqet guide "+v)+")")
	if d, ok := p.g.Docs[v]; ok && d.Includes != nil {
		return "one of the " + style(styleTarget, name) + " " + see
	}
	return style(styleTarget, withArticle(name)) + " " + see
}

// examples prints examples: what to write, and what's often written instead.
func (p *guidePrinter) examples(indent string, examples []guide.Example) {
	for _, e := range examples {
		if e.Wrong == "" {
			p.text(indent, style(styleDim, "e.g.")+" "+e.Right)
			continue
		}
		p.text(indent, style(styleWrong, "✗")+" "+e.Wrong)
		p.text(indent, style(styleRight, "✓")+" "+e.Right)
		if e.Why != "" {
			p.text(indent+"  ", style(styleDim, e.Why))
		}
	}
}

// title is the first line: the name, and the ID to look it up by.
func (p *guidePrinter) title(name, id string) {
	p.line(style(styleTitle, name) + "  " + style(styleDim, id))
}

// section starts a part of the guidance with a rule across, so each part
// stands out from the one before.
func (p *guidePrinter) section(name, sub string) {
	head := "── " + name
	if sub != "" {
		head += " · " + sub
	}
	head += " "
	if pad := guideWidth - len([]rune(head)); pad > 0 {
		head += strings.Repeat("─", pad)
	}
	p.line("")
	p.line(style(styleSection, head))
}

// labelled prints text after a label, such as Example, wrapped past it.
func (p *guidePrinter) labelled(label, text string) {
	p.text("", style(styleDim, label+":")+" "+text)
}

// guideWidth is the width the guide's text is wrapped to.
const guideWidth = 80

// text prints Markdown text wrapped to guideWidth, indented: each paragraph
// and each list item on its own, with a blank line between paragraphs.
func (p *guidePrinter) text(indent, text string) {
	text = guideLink.ReplaceAllStringFunc(text, func(link string) string {
		m := guideLink.FindStringSubmatch(link)
		if words := strings.ToLower(m[1]); words == m[2] || words == m[2]+"s" {
			return m[1]
		}
		return m[1] + " (" + m[2] + ")"
	})
	text = mdBold.ReplaceAllStringFunc(text, func(b string) string { return style(styleBold, strings.Trim(b, "*")) })
	text = mdCode.ReplaceAllStringFunc(text, func(c string) string { return style(styleCode, nbsp(strings.Trim(c, "`"))) })
	for i, para := range strings.Split(strings.TrimSpace(text), "\n\n") {
		if i > 0 {
			p.line("")
		}
		var items []string
		for line := range strings.SplitSeq(para, "\n") {
			if strings.HasPrefix(line, "- ") || len(items) == 0 {
				items = append(items, line)
			} else {
				items[len(items)-1] += " " + strings.TrimSpace(line)
			}
		}
		for _, item := range items {
			for _, line := range wrap(item, guideWidth-len(indent), len(hanging.FindString(plain(item)))) {
				p.line(indent + line)
			}
		}
	}
}

// line prints one line, styled or plain.
func (p *guidePrinter) line(s string) {
	_, _ = fmt.Fprintln(p.w, render(s, p.color))
}

// guideLink is a link in the guide's text, [words](id). In a terminal it's
// the words, with the ID after them when it isn't the words themselves.
var guideLink = regexp.MustCompile(`\[([^\]]+)\]\(([a-z0-9-/]+)\)`)

var (
	mdBold = regexp.MustCompile(`\*\*[^*]+\*\*`)
	mdCode = regexp.MustCompile("`[^`]+`")
)

// hanging is the label a line starts with, such as a step's number, which
// the lines it wraps onto are indented past.
var hanging = regexp.MustCompile(`^(- | *\d+\. |(Yes|Otherwise|Every no|Example|See): |Yes → |[✗✓] |e\.g\. )`)

// Styles are marked in the text as it's built, so it can be wrapped by the
// width it shows at: an opening mark and the style's letter, then the text,
// then a closing mark. render turns them into ANSI codes, or takes them out.
const (
	markOpen  = '\x01'
	markClose = '\x02'
	// markSpace is a space that wrapping never breaks at, such as inside a
	// command.
	markSpace = '\x03'
)

// The styles, by the letter that marks them.
const (
	styleTitle     = 't'
	styleSection   = 's'
	styleBold      = 'b'
	styleDim       = 'd'
	styleName      = 'n'
	styleField     = 'f'
	styleValue     = 'v'
	styleNumber    = '#'
	styleYes       = 'y'
	styleOtherwise = 'o'
	styleTarget    = 'g'
	styleNothing   = 'x'
	styleWrong     = 'w'
	styleRight     = 'r'
	styleCode      = 'c'
)

var ansi = map[byte]string{
	styleTitle:     "\x1b[1;4m",
	styleSection:   "\x1b[1;34m",
	styleBold:      "\x1b[1m",
	styleDim:       "\x1b[2m",
	styleName:      "\x1b[1;36m",
	styleField:     "\x1b[1;36m",
	styleValue:     "\x1b[1;33m",
	styleNumber:    "\x1b[1;36m",
	styleYes:       "\x1b[1;32m",
	styleOtherwise: "\x1b[1;35m",
	styleTarget:    "\x1b[1;33m",
	styleNothing:   "\x1b[33m",
	styleWrong:     "\x1b[1;31m",
	styleRight:     "\x1b[1;32m",
	styleCode:      "\x1b[36m",
}

// style marks s to be shown in a style. Styles don't nest.
func style(st byte, s string) string {
	if s == "" {
		return s
	}
	return string(markOpen) + string(st) + s + string(markClose)
}

// nbsp keeps s on one line when it's wrapped.
func nbsp(s string) string { return strings.ReplaceAll(s, " ", string(markSpace)) }

// render turns a line's marks into ANSI codes, or, without color, takes them
// out.
func render(s string, color bool) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		switch s[i] {
		case markOpen:
			if i+1 < len(s) {
				i++
				if color {
					b.WriteString(ansi[s[i]])
				}
			}
		case markClose:
			if color {
				b.WriteString("\x1b[0m")
			}
		case markSpace:
			b.WriteByte(' ')
		default:
			b.WriteByte(s[i])
		}
	}
	return b.String()
}

// plain is s without its marks, as it shows.
func plain(s string) string { return render(s, false) }

// wrap breaks text into lines of at most width shown runes, at spaces,
// indenting every line after the first by hang. A style that runs onto the
// next line is closed at the end of one and opened again on the next.
func wrap(text string, width, hang int) []string {
	var lines []string
	line, open := "", ""
	for w := range strings.FieldsSeq(text) {
		switch {
		case line == "":
			line = w
			if len(lines) > 0 {
				line = strings.Repeat(" ", hang) + open + w
			}
		case len([]rune(plain(line)))+1+len([]rune(plain(w))) > width:
			if open != "" {
				line += string(markClose)
			}
			lines = append(lines, line)
			line = strings.Repeat(" ", hang) + open + w
		default:
			line += " " + w
		}
		open = openStyle(w, open)
	}
	if line != "" {
		lines = append(lines, line)
	}
	return lines
}

// openStyle is the style still open after w, given the one open before it.
func openStyle(w, open string) string {
	for i := 0; i < len(w); i++ {
		switch w[i] {
		case markOpen:
			if i+1 < len(w) {
				open = w[i : i+2]
				i++
			}
		case markClose:
			open = ""
		}
	}
	return open
}

// plainName is a term's name as a word in running text, without what it
// says after a dot: "Product docs · What" reads "product docs".
func plainName(name string) string {
	name, _, _ = strings.Cut(name, " · ")
	return strings.ToLower(name)
}

// withArticle puts a or an before a word, by its first letter.
func withArticle(word string) string {
	if word != "" && strings.ContainsRune("aeiou", rune(word[0])) {
		return "an " + word
	}
	return "a " + word
}

func capitalize(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}
