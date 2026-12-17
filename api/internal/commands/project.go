package commands

import (
	"context"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/docqet/docqet/api/internal/git"
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/project"
	"github.com/docqet/docqet/api/internal/state"
)

// source says which states a read was worked out from, as the first line of
// its text and its JSON's source field.
type source struct {
	When        string `json:"when"`
	Commit      string `json:"commit"`
	Uncommitted bool   `json:"uncommitted"`
	// Product is the product, with --product, whose other projects come
	// from the server.
	Product  string          `json:"product,omitempty"`
	Projects []sourceProject `json:"projects"`
	// Kept is how old the copies of the other projects are, when the server
	// couldn't be reached and --product read the copies kept from it.
	Kept string `json:"kept,omitempty"`
}

// sourceProject is one project a read is worked out from: from the working
// tree, the server, or the copy kept from it, and as of which commit.
type sourceProject struct {
	ID        string `json:"id"`
	From      string `json:"from"`
	Commit    string `json:"commit,omitempty"`
	IndexedAt string `json:"indexedAt,omitempty"`
}

// line is the source as the first line of a read's text, such as
// "hotel-bookings · working tree (4f2c9e1 + uncommitted)", or, with
// --product, "hotel product · hotel-bookings working tree (4f2c9e1), with
// hotel-billing from the server".
func (s source) line() string {
	id := ""
	if len(s.Projects) > 0 {
		id = s.Projects[0].ID
	}
	commit := short(s.Commit)
	tree := "working tree"
	switch {
	case commit == "":
	case s.Uncommitted:
		tree = fmt.Sprintf("working tree (%s + uncommitted)", commit)
	default:
		tree = fmt.Sprintf("working tree (%s)", commit)
	}
	if s.Product == "" {
		return fmt.Sprintf("%s · %s", id, tree)
	}
	line := fmt.Sprintf("%s product · %s %s", s.Product, id, tree)
	var others []string
	for _, p := range s.Projects[1:] {
		others = append(others, p.ID)
	}
	switch {
	case len(others) == 0:
		return line + ", and no other project on the server"
	case s.Kept != "":
		return fmt.Sprintf("%s, with %s as kept %s ago: the server couldn't be reached", line, strings.Join(others, ", "), s.Kept)
	default:
		return fmt.Sprintf("%s, with %s from the server", line, strings.Join(others, ", "))
	}
}

func short(sha string) string {
	if len(sha) > 7 {
		return sha[:7]
	}
	return sha
}

// indexed is a project's state, worked out from its files, and where from.
type indexed struct {
	root   string
	state  *state.State
	source source
}

// indexHere indexes the project the command is run in, from its working tree.
func indexHere(ctx context.Context) (indexed, error) {
	wd, err := os.Getwd()
	if err != nil {
		return indexed{}, err
	}
	root, err := project.Find(wd)
	if err != nil {
		return indexed{}, err
	}

	fsys, err := git.WorkingTree(ctx, root)
	if err != nil {
		return indexed{}, err
	}
	src := source{When: "working-tree"}
	branch := ""
	if git.IsRepository(ctx, root) {
		if sha, err := git.Resolve(ctx, root, "HEAD"); err == nil {
			src.Commit = sha
		}
		branch = git.Branch(ctx, root)
		if src.Uncommitted, err = git.IsDirty(ctx, root); err != nil {
			return indexed{}, err
		}
	}

	st, err := index.Index(fsys)
	if err != nil {
		return indexed{}, err
	}
	st.Commit = src.Commit
	st.Branch = branch
	st.IndexedAt = time.Now().UTC().Format(time.RFC3339)
	src.Projects = []sourceProject{{ID: st.Project.ID, From: src.When}}
	return indexed{root: root, state: st, source: src}, nil
}

// notBuiltFlags refuses the flags of cmd's draft that aren't built yet.
func notBuiltFlags(isSet func(string) bool, names ...string) error {
	for _, name := range names {
		if isSet(name) {
			return fmt.Errorf("--%s isn't built yet: api/cmd/docqet/README.md drafts what it will do", name)
		}
	}
	return nil
}
