package commands

import (
	"context"
	"fmt"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/login"
)

// LogoutCommand forgets the sign-in to a server, revoking it at its
// identity provider.
func LogoutCommand() *cli.Command {
	return &cli.Command{
		Name:     "logout",
		Category: onServer,
		Usage:    "Sign out of the server, revoking your sign-in and forgetting it",
		Description: `Revokes your sign-in to the server at its identity provider, and forgets it.
It doesn't sign you out of the identity provider itself.

The server is --server, DOCQET_SERVER, or docqet.yaml's server field.`,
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
			if err := store.SignOut(ctx, server, client.New(server, nil)); err != nil {
				return err
			}
			if cmd.Bool("json") {
				writeJSON(cmd.Root().Writer, map[string]any{"server": server, "signedIn": false})
				return nil
			}
			_, _ = fmt.Fprintf(cmd.Root().Writer, "Signed out of %s.\n", server)
			return nil
		},
	}
}
