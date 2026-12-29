package commands

import (
	"context"
	"fmt"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/login"
)

// LogoutCommand ends the sign-in to a server, and forgets it.
func LogoutCommand() *cli.Command {
	return &cli.Command{
		Name:     "logout",
		Category: onServer,
		Usage:    "Sign out of the server, ending your sign-in and forgetting it",
		Description: `Ends your sign-in to the server at once, any copy of it included, and forgets
it. It doesn't sign you out of the identity provider itself, or end tokens
made with docqet token create.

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
			if err := store.SignOut(ctx, server); err != nil {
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
