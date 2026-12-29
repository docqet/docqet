package commands

import (
	"io/fs"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/docqet/docqet/kit"
)

// Every skill is named docqet-<category>-<action>, the same in its folder and
// its SKILL.md, as the kit README's "Naming a skill" says, and is installed.
// docqet:verifies component:agent-kit
func TestKitSkillsAreNamedForTheirCategoryAndAction(t *testing.T) {
	named := regexp.MustCompile(`^docqet-(docs|project|gap|tradeoff|decision|updates)-[a-z0-9]+$`)
	dirs, err := fs.ReadDir(kit.Files, "skills")
	if err != nil {
		t.Fatal(err)
	}
	var folders []string
	for _, d := range dirs {
		folders = append(folders, d.Name())
		if !named.MatchString(d.Name()) {
			t.Errorf("kit/skills/%s isn't named docqet-<category>-<action>, with a category from the kit README", d.Name())
		}
		skill, err := fs.ReadFile(kit.Files, "skills/"+d.Name()+"/SKILL.md")
		if err != nil {
			t.Error(err)
			continue
		}
		if !strings.HasPrefix(string(skill), "---\nname: "+d.Name()+"\n") {
			t.Errorf("kit/skills/%s/SKILL.md's name isn't its folder's", d.Name())
		}
	}
	installed := slices.Sorted(slices.Values(kitSkills))
	if !slices.Equal(folders, installed) {
		t.Errorf("kit/skills has %v, and kitSkills installs %v", folders, installed)
	}
	for _, s := range retiredKitSkills {
		if slices.Contains(kitSkills, s) {
			t.Errorf("%s is both installed and retired", s)
		}
	}
}
