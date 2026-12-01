package commands

import (
	"context"
	"errors"
	"fmt"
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

// readHere indexes the project the command is run in, with --at if it was
// given, and puts it together within initiative, when it isn't "". The reads
// built so far read this project's files only, so --remote, --product and
// --project are refused.
func readHere(ctx context.Context, cmd *cli.Command, initiative string) (local, error) {
	if err := notBuiltFlags(cmd.IsSet, "remote", "product", "project"); err != nil {
		return local{}, err
	}
	ix, err := indexHere(ctx, cmd.String("at"))
	if err != nil {
		return local{}, err
	}
	view, err := viewOf(ctx, ix.state, initiative)
	if err != nil {
		return local{}, err
	}
	return local{indexed: ix, view: view}, nil
}

// viewOf puts one state together on its own, as the read service would.
func viewOf(ctx context.Context, st *state.State, initiative string) (*services.View, error) {
	reads := services.NewReadService(func(context.Context) ([]*state.State, error) {
		return []*state.State{st}, nil
	})
	product := st.Project.ID
	if st.Product != nil {
		product = st.Product.ID
	}
	view, err := reads.View(ctx, product, services.Scope{Initiative: initiative})
	if errors.Is(err, services.ErrInvalidScope) {
		return nil, fmt.Errorf("initiative:%s isn't in this project", initiative)
	}
	return view, err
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

// levelsOf is a capability's level in each project that writes it, such as
// "Beta", or "Beta in Hotel Bookings" when it's written in several.
func levelsOf(p *combine.Product, c *combine.Capability) []string {
	var out []string
	for _, l := range c.Levels {
		if len(c.Levels) == 1 {
			out = append(out, levelName(l.Level))
			continue
		}
		out = append(out, fmt.Sprintf("%s in %s", levelName(l.Level), projectName(p, l.Project)))
	}
	return out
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
	ID          string        `json:"id"`
	Name        string        `json:"name"`
	Kind        string        `json:"kind"`
	On          []string      `json:"on"`
	Impact      string        `json:"impact"`
	Likelihood  string        `json:"likelihood"`
	Reach       string        `json:"reach"`
	Affects     []string      `json:"affects"`
	Risk        int           `json:"risk"`
	Verdict     string        `json:"verdict"`
	Description string        `json:"description,omitempty"`
	Places      []state.Place `json:"places,omitempty"`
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
	ID          string        `json:"id"`
	Name        string        `json:"name"`
	Kind        string        `json:"kind"`
	On          []string      `json:"on"`
	Affects     []string      `json:"affects"`
	Description string        `json:"description,omitempty"`
	Benefit     *string       `json:"benefit,omitempty"`
	Drawback    string        `json:"drawback,omitempty"`
	Places      []state.Place `json:"places,omitempty"`
}

func tradeoffViewOf(t *combine.Tradeoff) tradeoffView {
	return tradeoffView{
		ID: derive.TradeoffRef(t), Name: t.Name, Kind: t.Kind, On: t.On, Affects: t.Affects, Description: t.Description,
		Benefit: t.Benefit, Drawback: t.Drawback, Places: placesOf(t.Places),
	}
}

func placesOf(places []combine.Place) []state.Place {
	out := make([]state.Place, len(places))
	for i, p := range places {
		out[i] = p.Place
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
