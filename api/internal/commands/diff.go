package commands

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"text/tabwriter"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/diff"
	"github.com/docqet/docqet/api/internal/git"
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/project"
	"github.com/docqet/docqet/api/internal/state"
)

// DiffCommand shows how the project's docs changed between two points.
// docqet:implements capability:view-doc-changes
func DiffCommand() *cli.Command {
	return &cli.Command{
		Name:         "diff",
		Category:     reading,
		ArgValidator: maxArgs(2),
		Usage:        "How the docs changed between two commits (Prototype)",
		ArgsUsage:    "[<from>] [<to>]",
		Description: `Prototype. Compares two states of the project in Docqet's words: docs added
and removed, capabilities changing level, evidence gained and lost, and
findings made and fixed. Each point is a commit, branch or tag. <from> is the
last commit when it's left out, and <to> is the working tree, or with
--staged, what's staged. Something removed shows as removed, even when it
became something else.`,
		Flags: []cli.Flag{
			&cli.BoolFlag{Name: "staged", Usage: "compare with what's staged"},
		},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			wd, err := os.Getwd()
			if err != nil {
				return err
			}
			root, err := project.Find(wd)
			if err != nil {
				return err
			}
			args := cmd.Args().Slice()
			if cmd.Bool("staged") && len(args) > 1 {
				return errors.New("--staged compares with what's staged, so it takes at most <from>")
			}
			fromPoint, toPoint := "HEAD", ""
			if len(args) > 0 {
				fromPoint = args[0]
			}
			if len(args) > 1 {
				toPoint = args[1]
			}
			from, err := statePoint(ctx, root, fromPoint, false)
			if err != nil {
				return err
			}
			to, err := statePoint(ctx, root, toPoint, cmd.Bool("staged"))
			if err != nil {
				return err
			}
			d := diff.Compare(from.state, to.state)
			out := cmd.Root().Writer
			if cmd.Bool("json") {
				writeJSON(out, map[string]any{"project": to.state.Project.ID, "from": from.label, "to": to.label, "changes": d.Changes})
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s · %s → %s\n\n", to.state.Project.ID, from.label, to.label)
			printDiff(out, d)
			return nil
		},
	}
}

// point is one side of a diff: its state, and what to call it.
type point struct {
	state *state.State
	label string
}

// statePoint indexes one side of a diff: a commit, branch or tag, the
// working tree when p is "", or what's staged.
func statePoint(ctx context.Context, root, p string, staged bool) (point, error) {
	var (
		fsys  fs.FS
		files *git.Files // fsys, when it's read from git
		err   error
		label string
		sha   string
	)
	switch {
	case staged:
		files, err = git.StagedTree(ctx, root)
		label = "staged"
	case p == "":
		fsys, err = git.WorkingTree(ctx, root)
		label = "working tree"
	default:
		if sha, err = git.Resolve(ctx, root, p); err != nil {
			return point{}, err
		}
		files, err = git.Tree(ctx, root, sha)
		label = fmt.Sprintf("%s (%s)", p, short(sha))
		if p == "HEAD" {
			label = fmt.Sprintf("last commit (%s)", short(sha))
		}
	}
	if err != nil {
		return point{}, err
	}
	if files != nil {
		defer func() { _ = files.Close() }()
		fsys = files
	}
	st, err := index.Index(fsys)
	if errors.Is(err, fs.ErrNotExist) && sha != "" {
		// Before the project had a docqet.yaml, it declared nothing.
		return point{state: &state.State{}, label: label}, nil
	}
	if err != nil {
		return point{}, err
	}
	return point{state: st, label: label}, nil
}

func printDiff(out io.Writer, d diff.Diff) {
	if len(d.Changes) == 0 {
		_, _ = fmt.Fprintln(out, "Nothing changed in Docqet.")
		return
	}
	tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	for _, c := range d.Changes {
		switch {
		case c.Kind == diff.Level:
			_, _ = fmt.Fprintf(tw, "%s\t%s\t%s → %s\n", c.Kind, c.Ref, levelName(c.From), levelName(c.To))
		case c.Detail != "":
			_, _ = fmt.Fprintf(tw, "%s\t%s\t%s\n", c.Kind, c.Ref, oneLine(c.Detail, 100))
		default:
			_, _ = fmt.Fprintf(tw, "%s\t%s\t\n", c.Kind, c.Ref)
		}
	}
	_ = tw.Flush()
}
