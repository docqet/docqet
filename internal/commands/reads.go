package commands

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/internal/combine"
	"github.com/docqet/docqet/internal/derive"
	"github.com/docqet/docqet/internal/services"
	"github.com/docqet/docqet/internal/state"
)

// local is this project's state, read from the working tree or a commit, and
// put together the way the read service puts any states together, so every
// figure a CLI read shows is worked out by the same code as the server's and
// the UI's.
type local struct {
	indexed
	view *services.View
}

// readHere indexes the project the command is run in, from its working tree,
// and puts it together within initiative, when it isn't "": on its own, or,
// with --product, with the rest of its product as the server has it.
// --remote and --project aren't built yet, so they're refused.
func readHere(ctx context.Context, cmd *cli.Command, initiative string) (local, error) {
	if err := notBuiltFlags(cmd.IsSet, "remote", "project"); err != nil {
		return local{}, err
	}
	ix, err := indexHere(ctx)
	if err != nil {
		return local{}, err
	}
	states := []*state.State{ix.state}
	if given, _ := product(cmd); given {
		others, err := productStates(ctx, cmd, &ix)
		if err != nil {
			return local{}, err
		}
		states = append(states, others...)
	}
	view, err := viewOf(ctx, states, initiative)
	if err != nil {
		return local{}, err
	}
	return local{indexed: ix, view: view}, nil
}

// viewOf puts states together, the first being this project's, as the read
// service would.
func viewOf(ctx context.Context, states []*state.State, initiative string) (*services.View, error) {
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) {
		return states, nil
	})
	st := states[0]
	product := st.Project.ID
	if st.Product != nil {
		product = st.Product.ID
	}
	view, err := reads.View(ctx, product, services.Scope{Initiative: initiative})
	if errors.Is(err, services.ErrInvalidScope) {
		return nil, fmt.Errorf("initiative:%s isn't showing", initiative)
	}
	return view, err
}

// keyIn is ref as the view keys it. In a product, each project's components,
// mechanisms, gaps and tradeoffs are its own, keyed <project>/<id>, so one
// written by its ID alone is this project's.
func (l local) keyIn(ref string) string {
	if l.state.Product == nil || strings.Contains(ref, "/") {
		return ref
	}
	r, ok := state.ParseRef(ref)
	if !ok || !state.Scoped(r.Type) || r.Key != "" || r.Domain != "" {
		return ref
	}
	return state.DocRef(r.Type, l.state.Project.ID+"/"+r.ID)
}

// parseRef parses a reference, one naming a component, mechanism, gap or
// tradeoff by its key across a product, <type>:<project>/<id>, among them.
func parseRef(ref string) (state.Ref, bool) {
	typ, rest, _ := strings.Cut(ref, ":")
	if project, id, keyed := strings.Cut(rest, "/"); keyed && state.Scoped(typ) && state.IsKebab(project) {
		r, ok := state.ParseRef(typ + ":" + id)
		r.ID = project + "/" + r.ID
		return r, ok
	}
	return state.ParseRef(ref)
}

// writer is w, naming this project's own components, mechanisms, gaps and
// tradeoffs by their IDs, as its docs and annotations do, rather than by
// their keys across the product. Another project's keep their keys.
func (l local) writer(w io.Writer) io.Writer {
	if l.state.Product == nil {
		return w
	}
	var pairs []string
	for _, typ := range []string{state.TypeMechanism, state.TypeComponent, state.TypeGap, state.TypeTradeoff} {
		pairs = append(pairs, typ+":"+l.state.Project.ID+"/", typ+":")
	}
	return ownKeys{w: w, r: strings.NewReplacer(pairs...)}
}

type ownKeys struct {
	w io.Writer
	r *strings.Replacer
}

func (o ownKeys) Write(p []byte) (int, error) {
	if _, err := o.r.WriteString(o.w, string(p)); err != nil {
		return 0, err
	}
	return len(p), nil
}

// relToRoot turns a path given on the command line, relative to where it was
// run, into one relative to the project's root, as the state's files are.
func relToRoot(root, p string) (string, error) {
	wd, err := os.Getwd()
	if err != nil {
		return "", err
	}
	abs := p
	if !filepath.IsAbs(p) {
		abs = filepath.Join(wd, p)
	}
	rel, err := filepath.Rel(root, abs)
	if err != nil || rel == ".." || strings.HasPrefix(rel, "../") {
		return "", fmt.Errorf("%s isn't in the project at %s", p, root)
	}
	return filepath.ToSlash(rel), nil
}

// under reports whether file is p, or in the folder p.
func under(file, p string) bool {
	return p == "." || file == p || strings.HasPrefix(file, strings.TrimSuffix(p, "/")+"/")
}

// levelName is a level as people read it: Prototype, Alpha, Beta, GA, Draft.
func levelName(level string) string {
	switch level {
	case "ga":
		return "GA"
	case "":
		return ""
	default:
		return strings.ToUpper(level[:1]) + level[1:]
	}
}

// projectName is a project's name, or its ID when it isn't one showing.
func projectName(p *combine.Product, id string) string {
	for _, pr := range p.Projects {
		if pr.ID == id {
			return pr.Name
		}
	}
	return id
}

// gapView is a gap as reads show it, by its reference.
type gapView struct {
	ID          string      `json:"id"`
	Name        string      `json:"name"`
	Kind        string      `json:"kind"`
	On          []string    `json:"on"`
	Impact      string      `json:"impact"`
	Likelihood  string      `json:"likelihood"`
	Reach       string      `json:"reach"`
	Affects     []string    `json:"affects"`
	Risk        int         `json:"risk"`
	Verdict     string      `json:"verdict"`
	Description string      `json:"description,omitempty"`
	Places      []placeView `json:"places,omitempty"`
}

func gapViewOf(p *combine.Product, g *combine.Gap) gapView {
	r := derive.RiskOf(p, g)
	return gapView{
		ID: derive.GapRef(g), Name: g.Name, Kind: g.Kind, On: g.On, Impact: g.Impact, Likelihood: r.Likelihood, Reach: r.Reach,
		Affects: g.Affects, Risk: r.Score, Verdict: string(r.Verdict),
		Description: g.Description, Places: placesOf(g.Places),
	}
}

// ratings is a gap's impact, likelihood and reach, as "blocking, certain, all".
func (g gapView) ratings() string {
	return fmt.Sprintf("%s, %s, %s", g.Impact, g.Likelihood, g.Reach)
}

// riskText is a gap's risk score and verdict.
func (g gapView) riskText() string {
	return fmt.Sprintf("risk %d (%s)", g.Risk, g.Verdict)
}

// tradeoffView is a tradeoff as reads show it, by its reference.
type tradeoffView struct {
	ID          string      `json:"id"`
	Name        string      `json:"name"`
	Kind        string      `json:"kind"`
	On          []string    `json:"on"`
	Affects     []string    `json:"affects"`
	Description string      `json:"description,omitempty"`
	Benefit     *string     `json:"benefit,omitempty"`
	Drawback    string      `json:"drawback,omitempty"`
	Places      []placeView `json:"places,omitempty"`
}

func tradeoffViewOf(t *combine.Tradeoff) tradeoffView {
	return tradeoffView{
		ID: derive.TradeoffRef(t), Name: t.Name, Kind: t.Kind, On: t.On, Affects: t.Affects, Description: t.Description,
		Benefit: t.Benefit, Drawback: t.Drawback, Places: placesOf(t.Places),
	}
}

// placeView is a place as reads show it, with its project when the read
// shows more than one.
type placeView struct {
	Project string `json:"project,omitempty"`
	state.Place
}

// placesOf is places as reads show them, each labelled with its project when
// they're in more than one.
func placesOf(places []combine.Place) []placeView {
	return labelled(places, inSeveral(places))
}

// inSeveral reports whether places are in more than one project's files.
func inSeveral(places ...[]combine.Place) bool {
	projects := map[string]bool{}
	for _, list := range places {
		for _, p := range list {
			projects[p.Project] = true
		}
	}
	return len(projects) > 1
}

func labelled(places []combine.Place, several bool) []placeView {
	out := make([]placeView, len(places))
	for i, p := range places {
		out[i] = placeView{Place: p.Place}
		if several {
			out[i].Project = p.Project
		}
	}
	return out
}

// decisionView is an open decision as reads show it, by its reference, with
// its ratings and risk when it's rated.
type decisionView struct {
	ID         string   `json:"id"`
	Name       string   `json:"name"`
	Kind       string   `json:"kind"`
	On         []string `json:"on"`
	Question   string   `json:"question"`
	Affects    []string `json:"affects"`
	Impact     *string  `json:"impact"`
	Likelihood *string  `json:"likelihood"`
	Reach      *string  `json:"reach"`
	Risk       *int     `json:"risk,omitempty"`
	Verdict    string   `json:"verdict,omitempty"`
}

func decisionViewOf(p *combine.Product, d *combine.Decision) decisionView {
	v := decisionView{
		ID: state.DocRef(state.TypeDecision, d.ID), Name: d.Name, Kind: d.Kind, On: d.On, Question: d.Question, Affects: d.Affects,
		Impact: d.Impact, Likelihood: d.Likelihood, Reach: d.Reach,
	}
	if r := derive.DecisionRiskOf(p, d); r != nil {
		v.Risk, v.Verdict = &r.Score, string(r.Verdict)
	}
	return v
}

func decisionViews(p *combine.Product, ds []*combine.Decision) []decisionView {
	out := []decisionView{}
	for _, d := range ds {
		out = append(out, decisionViewOf(p, d))
	}
	return out
}

// ratingsText is a rated decision's ratings and risk in a few words, or ""
// when it isn't rated.
func (v decisionView) ratingsText() string {
	if v.Impact == nil || v.Likelihood == nil || v.Reach == nil {
		return ""
	}
	text := *v.Impact + ", " + *v.Likelihood + ", " + *v.Reach
	if v.Risk != nil {
		text += fmt.Sprintf("  risk %d (%s)", *v.Risk, v.Verdict)
	}
	return text
}

// oneLine folds text onto one line, cut to n runes.
func oneLine(text string, n int) string {
	text = strings.Join(strings.Fields(text), " ")
	if r := []rune(text); len(r) > n {
		return string(r[:n-1]) + "…"
	}
	return text
}

// gapsOf returns the gaps with the given IDs, riskiest first.
func gapsOf(p *combine.Product, ids []string) []*combine.Gap {
	var gaps []*combine.Gap
	for _, id := range ids {
		if g := p.Gap(id); g != nil {
			gaps = append(gaps, g)
		}
	}
	return derive.InRiskOrder(p, gaps, func(g *combine.Gap) *combine.Gap { return g })
}

// tradeoffsOf returns the tradeoffs with the given IDs.
func tradeoffsOf(p *combine.Product, ids []string) []*combine.Tradeoff {
	var out []*combine.Tradeoff
	for _, id := range ids {
		if t := p.Tradeoff(id); t != nil {
			out = append(out, t)
		}
	}
	return out
}
