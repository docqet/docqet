// Package commands holds every `docqet` command, one file each, as
// api/cmd/docqet/README.md drafts them. Most are scaffolded and not built yet:
// they take their drafted flags and answer that they aren't built.
package commands

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/urfave/cli/v3"
)

// The categories commands are grouped under in help, as in the draft.
const (
	settingUp = "Setting up"
	reading   = "Reading"
	onServer  = "Acting on the server"
	serving   = "Serving"
)

// Exit codes, the same for every command.
const (
	// exitOK is for when everything's fine.
	exitOK = 0
	// exitFound is for when a command ran and found what it was asked to fail
	// on, such as a finding in check.
	exitFound = 1
	// exitCouldNotRun is for when a command couldn't run: bad usage, not in a
	// project, a server it couldn't reach, or a command not built yet.
	exitCouldNotRun = 2
)

// errFound is returned by a command that ran and found what it was asked to
// fail on, once it has printed what it found. It exits 1, with nothing more
// printed.
var errFound = errors.New("found what it was asked to fail on")

// The command's name, and the shorter one installed beside it.
const (
	longName  = "docqet"
	shortName = "dqt"
)

// Name is what to call the command, from how it was run: dqt when it was run
// as dqt, so its help and completion use the name that was typed, and docqet
// otherwise.
func Name(arg0 string) string {
	base := strings.TrimSuffix(filepath.Base(arg0), ".exe")
	if base == shortName {
		return shortName
	}
	return longName
}

// Root builds the command, called name, and every command under it.
// docqet:implements mechanism:commands
func Root(name, version string) *cli.Command {
	root := &cli.Command{
		Name:    name,
		Usage:   "What software can do, who it serves, and how ready it is",
		Version: version,
		// `completion <shell>` prints a script that completes the command
		// under the name it was run as.
		EnableShellCompletion: true,
		ConfigureShellCompletionCommand: func(cmd *cli.Command) {
			cmd.Hidden = false
			cmd.Category = settingUp
			cmd.Usage = "Print a script that completes commands and flags in bash, zsh, fish or PowerShell"
		},
		Flags: []cli.Flag{
			&cli.BoolFlag{
				Name:  "json",
				Usage: "print only JSON to stdout, even on failure",
			},
			&cli.StringFlag{
				Name:    "directory",
				Aliases: []string{"C"},
				Usage:   "run as if started in `DIR`, as git's -C does",
			},
			&cli.StringFlag{
				Name:    "server",
				Usage:   "the Docqet server's `URL`, for the commands that talk to one. Unset, it's server in docqet.yaml",
				Sources: cli.EnvVars("DOCQET_SERVER"),
			},
			&cli.StringFlag{
				Name:    "token",
				Usage:   "a `TOKEN` to send the server, from docqet token create, or one a CI minted, sent only to a server --server or DOCQET_SERVER names. Unset, the server gets your docqet login, if you have one",
				Sources: cli.EnvVars("DOCQET_TOKEN"),
			},
		},
		Before: func(ctx context.Context, cmd *cli.Command) (context.Context, error) {
			if dir := cmd.String("directory"); dir != "" {
				if err := os.Chdir(dir); err != nil {
					return ctx, err
				}
			}
			return ctx, nil
		},
		Commands: []*cli.Command{
			InitCommand(),
			KitCommand(),
			IndexCommand(),
			CheckCommand(),
			TouchesCommand(),
			ShowCommand(),
			ListCommand(),
			StatusCommand(),
			RubricCommand(),
			GuideCommand(),
			DiffCommand(),
			PreviewCommand(),
			ApplyCommand(),
			RemoveCommand(),
			ResultsCommand(),
			FeedbackCommand(),
			UpdatesCommand(),
			LoginCommand(),
			LogoutCommand(),
			TokenCommand(),
			ServeCommand(),
			MigrateCommand(),
		},
	}
	returnUsageErrors(root)
	return root
}

// returnUsageErrors makes cmd and every command under it return a usage
// error, such as an unknown flag, rather than print it and the help, so
// Finish reports it like any other error and --json keeps stdout to JSON.
func returnUsageErrors(cmd *cli.Command) {
	cmd.OnUsageError = func(_ context.Context, _ *cli.Command, err error, _ bool) error {
		return err
	}
	for _, sub := range cmd.Commands {
		returnUsageErrors(sub)
	}
}

// Finish reports err, if there is one, and returns the code to exit with.
// With --json, the error is a JSON object with an error field on stdout, so
// stdout is only ever JSON. Otherwise it's a line on stderr.
func Finish(root *cli.Command, args []string, err error) int {
	if err == nil {
		return exitOK
	}
	if errors.Is(err, errFound) {
		return exitFound
	}
	if wantsJSON(root, args) {
		writeJSON(root.Writer, map[string]string{"error": err.Error()})
	} else {
		_, _ = fmt.Fprintf(root.ErrWriter, "%s: %s\n", root.Name, err)
	}
	return exitCouldNotRun
}

// wantsJSON reports whether --json was given. A usage error can stop parsing
// before it reaches --json, so the arguments are checked too.
func wantsJSON(root *cli.Command, args []string) bool {
	return root.Bool("json") || slices.Contains(args, "--json")
}

// writeJSON writes v to w as indented JSON.
func writeJSON(w io.Writer, v any) {
	enc := json.NewEncoder(w)
	enc.SetIndent("", "  ")
	_ = enc.Encode(v)
}

// notBuilt is what a scaffolded command answers until it's built.
func notBuilt(cmd *cli.Command) error {
	return fmt.Errorf("%s isn't built yet: api/cmd/docqet/README.md drafts what it will do", strings.TrimPrefix(cmd.FullName(), cmd.Root().Name+" "))
}

// notBuiltAction is the action of every command not built yet.
func notBuiltAction(_ context.Context, cmd *cli.Command) error {
	return notBuilt(cmd)
}
