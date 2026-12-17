package commands

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/project"
	"github.com/docqet/docqet/api/internal/state"
)

// IndexCommand writes the project's state, for the working tree.
func IndexCommand() *cli.Command {
	return &cli.Command{
		Name:     "index",
		Category: settingUp,
		Usage:    "Write the state for the working tree",
		Description: `Reads the project's docs and annotations and writes the working tree's state,
uncommitted changes included, to .docqet/state.json.`,
		ArgValidator: maxArgs(0),
		Flags: []cli.Flag{
			&cli.BoolFlag{Name: "stdout", Usage: "print the state instead of writing it"},
		},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			ix, err := indexHere(ctx)
			if err != nil {
				return err
			}
			out := cmd.Root().Writer
			if cmd.Bool("stdout") {
				writeJSON(out, ix.state)
				return nil
			}

			path := project.StatePath(ix.root)
			if err := writeState(path, ix.state); err != nil {
				return err
			}
			rel, _ := filepath.Rel(ix.root, path)
			if cmd.Bool("json") {
				writeJSON(out, map[string]any{"source": ix.source, "file": rel, "summary": ix.state.Summary})
				return nil
			}
			s := ix.state.Summary
			caps := s.Capabilities.Draft + s.Capabilities.Prototype + s.Capabilities.Alpha + s.Capabilities.Beta + s.Capabilities.GA
			_, _ = fmt.Fprintf(out, "%s\n\nWrote %s: %d capabilities, %d rules, %d gaps, %d tradeoffs, %d decisions, %d findings.\n",
				ix.source.line(), rel, caps, s.Rules, s.Gaps, s.Tradeoffs, s.Decisions, s.Findings)
			return nil
		},
	}
}

// writeState writes st to path as indented JSON, making its folder.
func writeState(path string, st *state.State) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(st, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, append(data, '\n'), 0o644)
}
