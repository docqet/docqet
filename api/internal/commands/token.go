package commands

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"text/tabwriter"
	"time"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/login"
)

// accessWords is what each kind of access is called in a list.
var accessWords = map[string]string{"look": "look", "change": "look and change", "all": "everything you can"}

// TokenCommand lets a tool act for whoever runs it, and cuts one off.
func TokenCommand() *cli.Command {
	return &cli.Command{
		Name:     "token",
		Category: onServer,
		Usage:    "Let a tool act for you on the server, and cut one off",
		Description: `A token lets a script or tool in to the server as you, but only to look, or to
look and change feedback and updates. It can never send states, remove a
project or make another token. Give it to the tool in DOCQET_TOKEN.

It stops working within about an hour of the identity provider, or the
server's allow rules, no longer letting you in. CI has an identity of its own
to use instead.

These need a server with sign-in, and to be signed in with docqet login,
except create, which signs you in in a browser.`,
		Commands: []*cli.Command{tokenCreateCommand(), tokenListCommand(), tokenRevokeCommand()},
		Action: func(_ context.Context, cmd *cli.Command) error {
			if arg := cmd.Args().First(); arg != "" {
				return fmt.Errorf("token has no %q: it's create, list or revoke", arg)
			}
			return errors.New("token needs what to do: create, list or revoke")
		},
	}
}

// docqet:implements capability:let-a-tool-act-for-you
func tokenCreateCommand() *cli.Command {
	return &cli.Command{
		Name:      "create",
		Usage:     "Make a token for a tool, allowing it in a browser",
		ArgsUsage: "<name>",
		Description: `Opens the server in a browser, which says what you're allowing and signs you in,
then prints the token, once: it can't be shown again. <name> says what it's
for, so you can tell it from your others.`,
		ArgValidator: maxArgs(1),
		Flags: []cli.Flag{
			&cli.BoolFlag{Name: "change", Usage: "let it change feedback and updates, publishing them too, not only look"},
			&cli.IntFlag{Name: "days", Usage: "how many `DAYS` it lasts, up to 365", Value: 90},
		},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			name := strings.TrimSpace(cmd.Args().First())
			if name == "" {
				return errors.New("what's it for? Name it, as in docqet token create \"nightly report\"")
			}
			server, err := loginServer(cmd)
			if err != nil {
				return err
			}
			access := "look"
			if cmd.Bool("change") {
				access = "change"
			}
			out := cmd.Root().Writer
			asJSON := cmd.Bool("json")
			t, err := login.Allow(ctx, client.New(server, nil), client.TokenRequest{Name: name, Access: access, Days: cmd.Int("days")}, browserOpener(ctx, cmd))
			if errors.Is(err, client.ErrNoSignIn) {
				return fmt.Errorf("%s has no sign-in set up: it lets in anyone who can reach it, so a tool needs no token", server)
			}
			if err != nil {
				return err
			}
			if asJSON {
				writeJSON(out, t)
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s can act for you on %s until %s: %s.\n\n  %s\n\nGive it to the tool in DOCQET_TOKEN. It won't be shown again.\n",
				t.Name, server, t.ExpiresAt.Local().Format(time.DateOnly), accessWords[t.Access], t.Secret)
			return nil
		},
	}
}

// docqet:implements capability:cut-off-a-tool
func tokenListCommand() *cli.Command {
	return &cli.Command{
		Name:         "list",
		Usage:        "List every tool acting for you, and each machine you're signed in on",
		ArgValidator: maxArgs(0),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			server, tokens, _, err := readTokens(ctx, cmd)
			if err != nil {
				return err
			}
			out := cmd.Root().Writer
			if cmd.Bool("json") {
				writeJSON(out, tokens)
				return nil
			}
			if len(tokens) == 0 {
				_, _ = fmt.Fprintf(out, "Nothing is acting for you on %s.\n", server)
				return nil
			}
			tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
			_, _ = fmt.Fprintln(tw, "ID\tName\tMay do\tMade\tLast used\tRuns out")
			for _, t := range tokens {
				name, used := t.Name, "never"
				if t.Current {
					name += " (this one)"
				}
				if t.LastUsedAt != nil {
					used = t.LastUsedAt.Local().Format(time.DateOnly)
				}
				_, _ = fmt.Fprintf(tw, "%s\t%s\t%s\t%s\t%s\t%s\n", shortOf(t.ID), name, accessWords[t.Access], t.CreatedAt.Local().Format(time.DateOnly), used, t.ExpiresAt.Local().Format(time.DateOnly))
			}
			return tw.Flush()
		},
	}
}

// docqet:implements capability:cut-off-a-tool
func tokenRevokeCommand() *cli.Command {
	return &cli.Command{
		Name:         "revoke",
		Usage:        "Cut off a tool, or a machine you're signed in on, at once",
		ArgsUsage:    "<id>",
		Description:  `Name it by its ID, or by the end of it, as docqet token list shows.`,
		ArgValidator: maxArgs(1),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			arg := cmd.Args().First()
			if arg == "" {
				return errors.New("which one? Name it by its ID, as docqet token list shows")
			}
			server, tokens, srv, err := readTokens(ctx, cmd)
			if err != nil {
				return err
			}
			var found []client.Token
			for _, t := range tokens {
				if named(t.ID, arg) {
					found = append(found, t)
				}
			}
			switch len(found) {
			case 0:
				return fmt.Errorf("you have no token %s on %s", arg, server)
			case 1:
			default:
				return fmt.Errorf("%d of your tokens end in %s: give more of its ID", len(found), arg)
			}
			t := found[0]
			if err := srv.CutOffToken(ctx, t.ID); err != nil {
				return err
			}
			if cmd.Bool("json") {
				writeJSON(cmd.Root().Writer, t)
				return nil
			}
			_, _ = fmt.Fprintf(cmd.Root().Writer, "Cut off %s. It no longer works on %s.\n", t.Name, server)
			return nil
		},
	}
}

// readTokens returns the server, the tokens acting for whoever is signed in
// there, and a client for it.
func readTokens(ctx context.Context, cmd *cli.Command) (string, []client.Token, *client.Client, error) {
	server, err := loginServer(cmd)
	if err != nil {
		return "", nil, nil, err
	}
	srv, err := serverClient(cmd, server)
	if err != nil {
		return "", nil, nil, err
	}
	tokens, err := srv.ListTokens(ctx)
	if errors.Is(err, client.ErrNotFound) {
		return "", nil, nil, fmt.Errorf("%s has no sign-in set up, so it has no tokens", server)
	}
	if tokens == nil {
		tokens = []client.Token{}
	}
	return server, tokens, srv, err
}
