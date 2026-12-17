package commands

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/state"
)

// RemoveCommand removes a project from the server, such as the old copy of
// one whose ID changed.
// docqet:implements capability:remove-a-project
func RemoveCommand() *cli.Command {
	return &cli.Command{
		Name:      "remove",
		Category:  onServer,
		Usage:     "Remove a project from the server, such as one that was renamed",
		ArgsUsage: "<product>/<project>",
		Description: `Deletes every commit the server has for a project, so it stops showing. Use it
for a project that was retired, or whose ID or product changed: the server
keeps the old one beside the new until it's removed. A project that names no
product is its own, so give its ID twice, as in docqet/docqet.

Without --yes it removes nothing, says what it would remove, and exits 2.

Nothing in a repository changes, so docqet apply can send the project again
from a commit that still has it. It comes back if CI still applies it.

It runs anywhere. The server is --server, DOCQET_SERVER, or docqet.yaml's
server field.`,
		ArgValidator: maxArgs(1),
		Flags: []cli.Flag{
			&cli.BoolFlag{Name: "yes", Usage: "remove it, rather than say what would be removed"},
		},
		Action: remove,
	}
}

func remove(ctx context.Context, cmd *cli.Command) error {
	key, err := projectNamed(cmd.Args().First())
	if err != nil {
		return err
	}
	server, err := loginServer(cmd)
	if err != nil {
		return err
	}
	srv, err := serverClient(cmd, server)
	if err != nil {
		return err
	}

	p, err := srv.GetProject(ctx, key)
	if errors.Is(err, client.ErrNotFound) {
		return fmt.Errorf("%s has no project %s", server, key)
	}
	if err != nil {
		return err
	}
	last := p.LastCommit
	if !cmd.Bool("yes") {
		return fmt.Errorf("nothing was removed. With --yes, this removes %s (%s) from %s, with every commit applied for it, the last one %s from %s",
			key, p.Name, server, short(last.Commit), last.CommittedAt.Format(time.DateOnly))
	}
	if err := srv.RemoveProject(ctx, key); err != nil {
		return err
	}

	out := cmd.Root().Writer
	if cmd.Bool("json") {
		writeJSON(out, map[string]any{"server": server, "product": key.Product, "project": key.Project, "lastCommit": last.Commit})
		return nil
	}
	_, _ = fmt.Fprintf(out, "Removed %s (%s) from %s. Its last commit there was %s.\n", key, p.Name, server, last.Commit)
	return nil
}

// projectNamed reads <product>/<project>. It takes both, since a project's
// ID is its own only within its product.
func projectNamed(arg string) (state.ProjectKey, error) {
	product, id, _ := strings.Cut(arg, "/")
	if product == "" || id == "" || strings.Contains(id, "/") {
		return state.ProjectKey{}, errors.New("which project? Name it with its product, as in docqet remove hotel/hotel-bookings")
	}
	return state.ProjectKey{Product: product, Project: id}, nil
}
