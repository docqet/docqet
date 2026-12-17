package commands

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/state"
)

// PreviewCommand sends the working tree to a server running on this machine,
// in place of whatever it last showed for the project. It only ever sends to
// localhost, and never asks where the team's server is, so work in progress
// can't reach it by mistake.
// docqet:implements capability:preview-a-change
// docqet:tradeoff tradeoff:previewed-through-a-local-server
func PreviewCommand() *cli.Command {
	return &cli.Command{
		Name:     "preview",
		Category: onServer,
		Usage:    "Show the working tree on a server running on this machine",
		Description: `Indexes the working tree, uncommitted changes included, and sends it to the
Docqet server on this machine, in place of what it showed for this project. Run
it again after each change, then reload the page.

Start the server once, with Docker:

` + indent(startServer(defaultPreviewPort)) + `

It only sends to localhost, whatever --server, DOCQET_SERVER or docqet.yaml
say, so work in progress never reaches your team's server. To see a product's
projects together, run it in each one.`,
		ArgValidator: maxArgs(0),
		Flags: []cli.Flag{
			&cli.IntFlag{Name: "port", Usage: "the `PORT` the server is on", Value: defaultPreviewPort},
		},
		Action: preview,
	}
}

// defaultPreviewPort is the port `docqet serve` listens on unless told.
const defaultPreviewPort = 8080

func preview(ctx context.Context, cmd *cli.Command) error {
	port := cmd.Int("port")
	server := "http://" + net.JoinHostPort("localhost", strconv.Itoa(port))
	ix, err := indexHere(ctx)
	if err != nil {
		return err
	}
	// The server keeps a state by its commit, so the working tree takes the
	// place of HEAD's. Before a project's first commit there's none to name.
	sha := ix.state.Commit
	if sha == "" {
		sha = strings.Repeat("0", 40)
	}
	// The server shows the state with the latest commit time, so this one's is
	// now, or going back to an older commit would leave the newer one showing.
	_, err = client.New(server, nil).ApplyCommit(ctx, ix.state.Key(), sha, state.Applied{
		Parents:     []string{},
		CommittedAt: time.Now().UTC().Format(time.RFC3339),
		State:       *ix.state,
	})
	switch {
	case errors.Is(err, client.ErrUnreachable):
		return fmt.Errorf("no server answers at %s. Start one, then run this again:\n\n%s", server, indent(startServer(port)))
	case errors.Is(err, client.ErrNotFound):
		return fmt.Errorf("what answers at %s can't take this. If it's a Docqet server, it's likely older than this docqet: update it. Otherwise, give the port yours is on with --port", server)
	case err != nil:
		return fmt.Errorf("%s: %w", server, err)
	}

	// A server can hold several products, and opens on the first unless told.
	page := server + "/?product=" + url.QueryEscape(ix.state.Key().Product)
	out := cmd.Root().Writer
	if cmd.Bool("json") {
		writeJSON(out, map[string]any{"source": ix.source, "server": server, "url": page, "summary": ix.state.Summary})
		return nil
	}
	_, _ = fmt.Fprintf(out, "%s\n\nShowing, with %d findings. Open it, or reload if it's open:\n\n  %s\n", ix.source.line(), ix.state.Summary.Findings, page)
	return nil
}

// startServer is the command that starts a server for previews on port,
// reachable from this machine only.
func startServer(port int) string {
	return fmt.Sprintf("docker run -d --name docqet -p 127.0.0.1:%d:8080 -e MIGRATE=true ghcr.io/docqet/docqet", port)
}

// indent sets a command apart from the prose around it.
func indent(s string) string { return "  " + s }
