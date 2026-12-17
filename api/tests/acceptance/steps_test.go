//go:build acceptance

package acceptance

import (
	"fmt"
	"strings"
	"testing/fstest"

	"github.com/cucumber/godog"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/state"
)

// world is one scenario's project, as its docs, and what someone saw of it.
type world struct {
	docs    fstest.MapFS
	product *combine.Product
	seen    derive.Readiness
	of      []*combine.Capability
}

func (w *world) steps(sc *godog.ScenarioContext) {
	sc.Step(`^a persona "([^"]*)" who uses "([^"]*)" at (\w+) and "([^"]*)" at (\w+)$`, w.personaWhoUses)
	sc.Step(`^someone looks at what "([^"]*)" uses$`, w.looksAtWhatTheyUse)
	sc.Step(`^its readiness and maturity count "([^"]*)" only$`, w.countOnly)
}

// write adds a doc to the project.
func (w *world) write(name, frontmatter string) {
	w.docs[name] = &fstest.MapFile{Data: []byte("---\n" + frontmatter + "---\n")}
}

func (w *world) personaWhoUses(persona, first, firstLevel, second, secondLevel string) error {
	w.docs = fstest.MapFS{}
	w.docs["docqet.yaml"] = &fstest.MapFile{Data: []byte("project:\n  id: hotel\n  name: Hotel\n")}
	// A persona's capabilities are those that say they're used by them, each
	// in a feature solving a problem they have.
	w.write("docqet/personas/"+persona+".md", fmt.Sprintf("docqet: persona\nid: %s\nname: %s\ndescription: Someone the hotel serves.\n", persona, persona))
	w.write("docqet/problems/their-problem.md", fmt.Sprintf("docqet: problem\nid: their-problem\nname: Their problem\ndescription: What they need.\nfelt-by: [persona:%s]\n", persona))
	w.write("docqet/features/stays.md", "docqet: feature\nid: stays\nname: Stays\ndescription: What the hotel does for a stay.\nsolves:\n  - problem: problem:their-problem\n")
	for _, c := range []struct{ id, level string }{{first, firstLevel}, {second, secondLevel}} {
		w.write("docqet/capabilities/"+c.id+".md", fmt.Sprintf(
			"docqet: capability\nid: %s\nname: %s\ndescription: Something the hotel does.\nstability: %s\nwithin: feature:stays\nused-by: [persona:%s]\n",
			c.id, c.id, strings.ToLower(c.level), persona))
	}
	st, err := index.Index(w.docs)
	if err != nil {
		return err
	}
	for _, f := range st.Findings {
		if f.Type == state.InvalidFrontmatter {
			return fmt.Errorf("the scenario's docs aren't valid: %s: %s", f.File, f.Message)
		}
	}
	w.product = combine.Combine([]*state.State{st})
	return nil
}

func (w *world) looksAtWhatTheyUse(persona string) error {
	p := w.product.Persona(persona)
	if p == nil {
		return fmt.Errorf("persona %q isn't in the product", persona)
	}
	w.of = derive.PersonaCapabilities(w.product, p)
	w.seen = derive.ReadinessOf(w.product, w.of, derive.ByFeature)
	return nil
}

// countOnly checks that what was seen is what the one capability alone
// gives, and that only it was counted.
func (w *world) countOnly(capability string) error {
	var only []*combine.Capability
	for _, c := range w.of {
		if c.ID == capability {
			only = append(only, c)
		}
	}
	if len(only) != 1 {
		return fmt.Errorf("%q doesn't serve them", capability)
	}
	alone := derive.ReadinessOf(w.product, only, derive.ByFeature)
	switch {
	case w.seen.Started != 1:
		return fmt.Errorf("readiness counts %d capabilities, want 1", w.seen.Started)
	case w.seen.Percent == nil || alone.Percent == nil || *w.seen.Percent != *alone.Percent:
		return fmt.Errorf("readiness is %v, want %v, %q's alone", deref(w.seen.Percent), deref(alone.Percent), capability)
	case *derive.CapabilitiesMaturity(w.product, w.of) != *derive.CapabilitiesMaturity(w.product, only):
		return fmt.Errorf("maturity is %+v, want %+v, %q's alone", *derive.CapabilitiesMaturity(w.product, w.of), *derive.CapabilitiesMaturity(w.product, only), capability)
	}
	return nil
}

func deref(p *int) any {
	if p == nil {
		return nil
	}
	return *p
}
