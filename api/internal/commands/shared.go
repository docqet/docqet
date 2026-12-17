package commands

import (
	"os"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/login"
	"github.com/docqet/docqet/api/internal/project"
)

// serverOf is the server a command talks to: --server or DOCQET_SERVER, or
// else the one the docqet.yaml in root names, or "" when none says. root may
// be "", outside a project.
func serverOf(cmd *cli.Command, root string) (string, error) {
	if server := cmd.String("server"); server != "" {
		return login.Normalize(server), nil
	}
	if root == "" {
		return "", nil
	}
	cfg, err := project.ReadConfig(os.DirFS(root))
	if err != nil {
		return "", err
	}
	return login.Normalize(cfg.Server), nil
}

// serverClient is a client for server, sending it the first credential
// there is: --token or DOCQET_TOKEN, or else the docqet login for that
// server, or else nothing, which an open server needs.
func serverClient(cmd *cli.Command, server string) (*client.Client, error) {
	store, err := login.DefaultStore()
	if err != nil {
		return nil, err
	}
	return client.New(server, store.Credentials(server, cmd.String("token"))), nil
}
