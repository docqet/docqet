package commands

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"

	"github.com/urfave/cli/v3"

	httphandlers "github.com/docqet/docqet/internal/handlers/http"
	"github.com/docqet/docqet/internal/logs"
	"github.com/docqet/docqet/internal/project"
	"github.com/docqet/docqet/internal/services"
	"github.com/docqet/docqet/internal/state"
)

// uiAddr is where `docqet ui` listens. It's loopback only, and can't be
// changed to listen anywhere else, so it can never be deployed as the server
// by mistake.
const uiAddr = "127.0.0.1:4100"

// UICommand serves the UI over this project, on this machine only: the
// server's API, over the project's .docqet/state.json as docqet index wrote
// it, read on every request, so re-indexing shows on reload. It doesn't
// index the working tree itself. With --product, the rest of the product is
// shown with it, as the server had it when the UI started, or as kept from
// it. --remote and --project aren't built. It also hands the UI the files
// this project's places are in, from the working tree, which `docqet serve`
// never does.
// docqet:implements capability:preview-a-change
func UICommand() *cli.Command {
	return &cli.Command{
		Name:         "ui",
		Category:     serving,
		ArgValidator: maxArgs(0),
		Usage:        "Show the UI over the working tree, on this machine",
		Flags:        sourceFlags(),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			if cmd.Bool("remote") || cmd.IsSet("project") {
				return errors.New("ui's --remote and --project aren't built yet: it shows the working tree, with --product among the rest of its product")
			}

			wd, err := os.Getwd()
			if err != nil {
				return err
			}
			root, err := project.Find(wd)
			if err != nil {
				return err
			}
			statePath := project.StatePath(root)
			if _, err := os.Stat(statePath); errors.Is(err, os.ErrNotExist) {
				return fmt.Errorf("%s has no .docqet/state.json to show: run docqet index first", root)
			}

			logger := logs.New(os.Stderr, "info", "text")
			logger.InfoContext(ctx, "showing the project's state as it is, without re-indexing", "state", statePath, "url", "http://"+uiAddr)

			local := fileState(statePath)
			states := local
			if given, _ := product(cmd); given {
				here, err := local(ctx)
				if err != nil {
					return err
				}
				ix := indexed{root: root, state: here[0], source: source{When: "working-tree", Projects: []sourceProject{{ID: here[0].Project.ID, From: "working-tree"}}}}
				others, err := productStates(ctx, cmd, &ix)
				if err != nil {
					return err
				}
				logger.InfoContext(ctx, "showing it among the rest of its product", "source", ix.source.line())
				states = func(ctx context.Context) ([]*state.State, error) {
					here, err := local(ctx)
					if err != nil {
						return nil, err
					}
					return append(here, others...), nil
				}
			}
			// Only this project's files are here to show.
			files, err := httphandlers.NewSourceHandler(root, local)
			if err != nil {
				return err
			}
			handler, err := router(logger, cmd.Root().Version, states, nil, "", files, nil)
			if err != nil {
				return err
			}
			return run(ctx, logger, uiAddr, handler)
		},
	}
}

// fileState is the state.json at path, read on every call, as the only
// project's latest state.
func fileState(path string) services.StateSource {
	return func(context.Context) ([]*state.State, error) {
		body, err := os.ReadFile(path)
		if err != nil {
			return nil, err
		}
		var st state.State
		if err := json.Unmarshal(body, &st); err != nil {
			return nil, fmt.Errorf("%s: %w", path, err)
		}
		return []*state.State{&st}, nil
	}
}
