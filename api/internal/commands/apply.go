package commands

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"time"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/check"
	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/git"
	"github.com/docqet/docqet/api/internal/index"
	"github.com/docqet/docqet/api/internal/project"
	"github.com/docqet/docqet/api/internal/state"
)

// ApplyCommand sends the main branch's last commit to the server.
func ApplyCommand() *cli.Command {
	return &cli.Command{
		Name:     "apply",
		Category: onServer,
		Usage:    "Send the main branch's last commit to the server",
		Description: `Indexes HEAD, read from git, and sends its state with its parents and commit
time, unless nothing in the project's folder has changed since the last commit
the server has for it. Another project's files inside that folder don't count.
When nothing changed but another version of docqet indexed that commit, that
commit is sent again.

The commits between the two aren't sent: --from sends every commit from one on,
along HEAD's first-parent line, oldest first.
Sending a commit twice changes nothing, so a retried job is harmless. Run it on
the main branch: CI decides when.

The server is --server, DOCQET_SERVER, or docqet.yaml's server field. It prints
the branch it's on before it sends anything.`,
		ArgValidator: maxArgs(0),
		Flags: []cli.Flag{
			&cli.StringFlag{Name: "from", Usage: "send every commit from `REV` on, not just the last"},
			&cli.BoolFlag{Name: "replace", Usage: "with --from, send again the commits the server already has"},
			&cli.BoolFlag{Name: "dry-run", Usage: "show what would be sent, without sending it"},
		},
		Action: apply,
	}
}

// sent is what apply did with one commit.
type sent struct {
	Commit      string `json:"commit"`
	CommittedAt string `json:"committedAt"`
	Findings    int    `json:"findings"`
	Result      string `json:"result"` // created, replaced, skipped or would-send
}

func apply(ctx context.Context, cmd *cli.Command) error {
	if cmd.Bool("replace") && cmd.String("from") == "" {
		return errors.New("--replace needs --from: which commits to send again")
	}
	wd, err := os.Getwd()
	if err != nil {
		return err
	}
	root, err := project.Find(wd)
	if err != nil {
		return err
	}
	cfg, err := project.ReadConfig(os.DirFS(root))
	if err != nil {
		return err
	}
	server, err := serverOf(cmd, root)
	if err != nil {
		return err
	}
	if server == "" {
		return errors.New("no server to send to: set server in docqet.yaml, DOCQET_SERVER or --server")
	}
	if !git.IsRepository(ctx, root) {
		return errors.New("apply sends commits, so the project must be in a git repository")
	}
	head, err := git.Resolve(ctx, root, "HEAD")
	if err != nil {
		return err
	}

	srv, err := serverClient(cmd, server)
	if err != nil {
		return err
	}
	branch := git.Branch(ctx, root)
	key := cfg.Key()
	commits, note, err := commitsToSend(ctx, cmd, srv, root, key, head)
	if err != nil {
		return err
	}

	out := cmd.Root().Writer
	asJSON := cmd.Bool("json")
	if !asJSON {
		from := "branch " + branch
		if branch == "" {
			from = "a detached HEAD at " + short(head)
		}
		_, _ = fmt.Fprintf(out, "%s → %s, from %s\n\n", key.Project, server, from)
		if note != "" {
			_, _ = fmt.Fprintf(out, "%s\n\n", note)
		}
	}

	var (
		results []sent
		last    indexedFolder
	)
	for _, sha := range commits {
		result, err := applyCommit(ctx, cmd, srv, root, key, sha, &last)
		if err != nil {
			return fmt.Errorf("%s: %w", short(sha), err)
		}
		results = append(results, result)
		if !asJSON {
			_, _ = fmt.Fprintf(out, "%s  %s  %-10s  %d findings\n", short(result.Commit), result.CommittedAt, result.Result, result.Findings)
		}
	}

	if asJSON {
		if results == nil {
			results = []sent{}
		}
		writeJSON(out, map[string]any{"server": server, "project": key.Project, "branch": branch, "head": head, "commits": results})
		return nil
	}
	if len(results) == 0 && note == "" {
		_, _ = fmt.Fprintf(out, "The server is up to date at %s.\n", short(head))
	}
	return nil
}

// commitsToSend works out which commits to send: HEAD alone, unless it's the
// server's last or changes nothing in the project's folder since, or with --from, every commit from there to HEAD along its
// first-parent line, oldest first.
// docqet:tradeoff tradeoff:only-the-last-commit-is-sent
// docqet:gap gap:commits-between-pushes-missing
func commitsToSend(ctx context.Context, cmd *cli.Command, srv *client.Client, root string, key state.ProjectKey, head string) (commits []string, note string, err error) {
	if from := cmd.String("from"); from != "" {
		start, err := git.Resolve(ctx, root, from)
		if err != nil {
			return nil, "", err
		}
		if ok, err := git.IsAncestor(ctx, root, start, head); err != nil || !ok {
			return nil, "", fmt.Errorf("%s isn't in HEAD's history", from)
		}
		rest, err := git.FirstParents(ctx, root, start, head)
		if err != nil {
			return nil, "", err
		}
		return append([]string{start}, rest...), "", nil
	}

	p, err := srv.GetProject(ctx, key)
	if errors.Is(err, client.ErrNotFound) {
		return []string{head}, "The server has nothing for this project yet, so this is its first. --from sends its history.", nil
	}
	if err != nil {
		return nil, "", err
	}
	last := p.LastCommit.Commit
	// What's there may be from a docqet that found less, or wrote another format.
	current := p.Docqet == state.Version && p.LastCommit.IndexedBy == cmd.Root().Version
	if last == head && current {
		return nil, "", nil
	}
	ok, err := git.IsAncestor(ctx, root, last, head)
	if err != nil {
		return nil, "", fmt.Errorf("the server's last commit, %s, isn't in this repository: %w", short(last), err)
	}
	if !ok {
		return nil, "", fmt.Errorf("the server's last commit, %s, isn't in HEAD's history, so the main branch may have been rewritten: --from says where to start", short(last))
	}
	same, err := sameFolder(ctx, root, last, head)
	if err != nil {
		return nil, "", err
	}
	switch {
	case !same:
		return []string{head}, "", nil
	case current:
		return nil, fmt.Sprintf("Nothing in the project's folder has changed since %s, the server's last commit.", short(last)), nil
	default:
		// The same commit, not HEAD, so the server's last is still the last that
		// changed the project.
		return []string{last}, fmt.Sprintf("Nothing in the project's folder has changed since %s, the server's last commit, but another version of docqet indexed it, so it's sent again.", short(last)), nil
	}
}

// sameFolder reports whether the project's own files are the same at two
// commits, so its state is too. A folder that wasn't there at the first,
// as when the project was moved, isn't the same.
// docqet:implements rule:same-files-same-state
func sameFolder(ctx context.Context, root, before, after string) (bool, error) {
	now, err := folderID(ctx, root, after)
	if err != nil {
		return false, fmt.Errorf("the project's folder isn't in this commit: %w", err)
	}
	was, err := folderID(ctx, root, before)
	return err == nil && was == now, nil
}

// folderID identifies the project's own files at a commit: not what's in those
// of another project inside its folder, which aren't part of it.
// docqet:implements rule:nested-projects-are-separate
func folderID(ctx context.Context, root, sha string) (string, error) {
	return git.FolderID(ctx, root, sha, "docqet.yaml")
}

// applyCommit indexes one commit from git and sends it, unless the server
// has it already and --replace wasn't given with --from, or it's a dry run.
// last is what the commit before it was indexed as, which it's sent as too
// when it changes nothing in the project's folder.
func applyCommit(ctx context.Context, cmd *cli.Command, srv *client.Client, root string, key state.ProjectKey, sha string, last *indexedFolder) (sent, error) {
	info, err := git.Show(ctx, root, sha)
	if err != nil {
		return sent{}, err
	}
	result := sent{Commit: sha, CommittedAt: info.CommittedAt.UTC().Format(time.RFC3339)}

	if cmd.String("from") != "" && !cmd.Bool("replace") {
		has, err := srv.HasCommit(ctx, key, sha)
		if err != nil {
			return sent{}, err
		}
		if has {
			result.Result = "skipped"
			return result, nil
		}
	}

	st, err := last.at(ctx, root, sha)
	if err != nil {
		return sent{}, err
	}
	if was := st.Key(); was != key {
		return sent{}, fmt.Errorf("the project was %s of product %s at this commit, not %s of %s: --from says to start after it became that", was.Project, was.Product, key.Project, key.Product)
	}
	st.Commit = sha
	// Every commit sent is on HEAD's first-parent line, so on the branch
	// checked out, when there is one.
	st.Branch = git.Branch(ctx, root)
	st.IndexedAt = time.Now().UTC().Format(time.RFC3339)
	// The server refuses a state that isn't one with this same check, so a
	// state that fails it here is docqet's bug, not the project's.
	if err := check.Validate(st); err != nil {
		return sent{}, fmt.Errorf("the state indexed isn't valid: %w", err)
	}
	result.Findings = len(st.Findings)

	parents := info.Parents
	if parents == nil {
		parents = []string{}
	}

	if cmd.Bool("dry-run") {
		result.Result = "would-send"
		return result, nil
	}
	created, err := srv.ApplyCommit(ctx, key, sha, state.Applied{
		Parents:     parents,
		CommittedAt: info.CommittedAt.UTC().Format(time.RFC3339),
		IndexedBy:   cmd.Root().Version,
		State:       *st,
	})
	if err != nil {
		return sent{}, err
	}
	result.Result = "replaced"
	if created {
		result.Result = "created"
	}
	return result, nil
}

// indexedFolder is a project's folder as it was last indexed.
type indexedFolder struct {
	id    string // folderID's
	state *state.State
}

// at returns the state of the project in root at commit sha, for the caller to
// fill in the header of. It indexes the commit only when something in the
// folder differs from what was last indexed: most commits in a repository of
// many projects change one of them.
// docqet:implements rule:same-files-same-state
func (f *indexedFolder) at(ctx context.Context, root, sha string) (*state.State, error) {
	id, err := folderID(ctx, root, sha)
	if err != nil {
		return nil, fmt.Errorf("the project's folder isn't in this commit: %w", err)
	}
	if id != f.id {
		files, err := git.Tree(ctx, root, sha)
		if err != nil {
			return nil, err
		}
		defer func() { _ = files.Close() }()
		st, err := index.Index(files)
		if errors.Is(err, fs.ErrNotExist) {
			return nil, errors.New("the project has no docqet.yaml at this commit")
		}
		if err != nil {
			return nil, err
		}
		f.id, f.state = id, st
	}
	st := *f.state
	return &st, nil
}
