package derive_test

import (
	"fmt"
	"maps"
	"testing"
	"testing/fstest"

	"github.com/docqet/docqet/api/internal/combine"
	"github.com/docqet/docqet/api/internal/derive"
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/state"
)

// A feature stands on a rule its area follows by what its started
// capabilities say, and by the evidence whose scope covers it.
// docqet:verifies capability:see-which-features-keep-to-an-areas-rules rule:drafts-claim-nothing
func TestFeaturesStandOnTheirAreasRules(t *testing.T) {
	// Split, so this repository's own index doesn't read it as an annotation.
	const verifies = "// docqet:" + "verifies rule:sound-never-plays-alone"
	in := func(id, level string) string { return capability(id, level) + "within: feature:memory-match\n" }
	short := gap("silent", "capability:play", "damaging", "possible", "all", "rule:sound-never-plays-alone")

	tests := []struct {
		name  string
		docs  map[string]string
		scope string // of the one test of the rule: "" when there's no test
		want  derive.RuleStanding
	}{
		{name: "on trust, with nothing said", want: derive.RuleTrust},
		{name: "evidence for everything", scope: " ", want: derive.RuleEvidence},
		{name: "evidence for the feature", scope: " scope:feature:memory-match", want: derive.RuleEvidence},
		{name: "evidence for its area", scope: " scope:area:games", want: derive.RuleEvidence},
		{name: "evidence for one of its capabilities", scope: " scope:capability:play", want: derive.RuleEvidence},
		{name: "evidence for another feature", scope: " scope:feature:word-race", want: derive.RuleTrust},
		{name: "evidence for a draft", scope: " scope:capability:replay", want: derive.RuleTrust},
		{name: "a gap wins over evidence", docs: map[string]string{"gap.md": short}, scope: " ", want: derive.RuleGap},
		{name: "a gap on a draft says nothing", docs: map[string]string{
			"gap.md": gap("silent", "capability:replay", "damaging", "possible", "all", "rule:sound-never-plays-alone"),
		}, want: derive.RuleTrust},
		{name: "nothing started has no standing", docs: map[string]string{"play.md": in("play", "draft")}, scope: " ", want: ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			docs := map[string]string{
				"area.md":   "docqet: area\nid: games\nname: Games\ndescription: Playing.\nfollows: [rule:sound-never-plays-alone]\n",
				"match.md":  "docqet: feature\nid: memory-match\nname: Memory match\ndescription: Finding pairs.\nwithin: area:games\n",
				"race.md":   "docqet: feature\nid: word-race\nname: Word race\ndescription: Racing.\nwithin: area:games\n",
				"rule.md":   "docqet: rule\nid: sound-never-plays-alone\nname: Sound never plays alone\nkind: product\ndescription: Whatever is heard is seen too.\n",
				"play.md":   in("play", "alpha"),
				"replay.md": in("replay", "draft"),
			}
			maps.Copy(docs, tt.docs)
			fs := fstest.MapFS{"docqet.yaml": &fstest.MapFile{Data: []byte("project:\n  id: games\n  name: Games\n")}}
			for name, fm := range docs {
				fs[name] = &fstest.MapFile{Data: []byte("---\n" + fm + "---\n")}
			}
			if tt.scope != "" {
				fs["sound_test.go"] = &fstest.MapFile{Data: fmt.Appendf(nil, "package games\n\n%s%s\nfunc TestSound() {}\n", verifies, tt.scope)}
			}
			st, err := index.Index(fs)
			if err != nil {
				t.Fatal(err)
			}
			for _, f := range st.Findings {
				if f.Type != state.SolvesNoProblem {
					t.Fatalf("the docs aren't valid: %s: %s", f.File, f.Message)
				}
			}
			p := combine.Combine([]*state.State{st})
			f, r := p.Feature("memory-match"), p.Rule("sound-never-plays-alone")
			got, ok := derive.FeatureRuleStanding(p, f, r)
			if got != tt.want || ok != (tt.want != "") {
				t.Errorf("standing = %q, %v, want %q", got, ok, tt.want)
			}
		})
	}
}
