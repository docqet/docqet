package commands

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"runtime"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/login"
	"github.com/docqet/docqet/api/internal/project"
)

// LoginCommand signs in to a server through its identity provider, in a
// browser.
func LoginCommand() *cli.Command {
	return &cli.Command{
		Name:     "login",
		Category: onServer,
		Usage:    "Sign in to the server through its identity provider, in a browser",
		Description: `Opens the server's sign-in in a browser, and keeps the sign-in in your config
directory, outside every repository, one for each server. Commands that talk
to the server send it. It lasts 90 days, or until you're no longer let in or
sign out. Only this and docqet token create open a browser.

The server is --server, DOCQET_SERVER, or docqet.yaml's server field. A server
with no sign-in set up lets in anyone who can reach it, so there's nothing to
sign in to.`,
		ArgValidator: maxArgs(0),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			server, err := loginServer(cmd)
			if err != nil {
				return err
			}
			store, err := login.DefaultStore()
			if err != nil {
				return err
			}
			out := cmd.Root().Writer
			asJSON := cmd.Bool("json")
			_, err = store.SignIn(ctx, server, client.New(server, nil), browserOpener(ctx, cmd))
			if errors.Is(err, client.ErrNoSignIn) {
				if asJSON {
					writeJSON(out, map[string]any{"server": server, "signedIn": false, "signInSetUp": false})
					return nil
				}
				_, _ = fmt.Fprintf(out, "%s has no sign-in set up: it lets in anyone who can reach it, so there's nothing to sign in to.\n", server)
				return nil
			}
			if err != nil {
				return err
			}
			if asJSON {
				writeJSON(out, map[string]any{"server": server, "signedIn": true, "signInSetUp": true})
				return nil
			}
			_, _ = fmt.Fprintf(out, "Signed in to %s.\n", server)
			return nil
		},
	}
}

// loginServer is the server login and logout act on, from --server or
// DOCQET_SERVER, or else the project's docqet.yaml, if there is one.
func loginServer(cmd *cli.Command) (string, error) {
	root := ""
	if wd, err := os.Getwd(); err == nil {
		if r, err := project.Find(wd); err == nil {
			root = r
		}
	}
	server, err := serverOf(cmd, root)
	if err != nil {
		return "", err
	}
	if server == "" {
		return "", errors.New("which server? Set --server or DOCQET_SERVER, or run it in a project whose docqet.yaml names one")
	}
	return server, nil
}

// browserOpener says it's opening a URL, unless the command prints only JSON,
// and opens it.
func browserOpener(ctx context.Context, cmd *cli.Command) func(url string) {
	return func(url string) {
		// With --json, stdout is only JSON, and someone may still need the URL.
		out := cmd.Root().Writer
		if cmd.Bool("json") {
			out = cmd.Root().ErrWriter
		}
		_, _ = fmt.Fprintf(out, "Opening %s in your browser. If it doesn't open, go there yourself.\n", url)
		openBrowser(ctx, url)
	}
}

// openBrowser opens url in the user's browser, as well as it can.
func openBrowser(ctx context.Context, url string) {
	var c *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		c = exec.CommandContext(ctx, "open", url)
	case "windows":
		c = exec.CommandContext(ctx, "rundll32", "url.dll,FileProtocolHandler", url)
	default:
		c = exec.CommandContext(ctx, "xdg-open", url)
	}
	if err := c.Start(); err == nil {
		go func() { _ = c.Wait() }()
	}
}
