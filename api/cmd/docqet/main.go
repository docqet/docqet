// Command docqet is the CLI, the Docqet server, and what serves the UI.
package main

import (
	"context"
	"os"
	"os/signal"
	"syscall"

	"github.com/docqet/docqet/api/internal/commands"
)

// version is stamped at build time:
//
//	go build -ldflags "-X main.version=$(git describe --tags)" ./api/cmd/docqet
var version = "dev"

// docqet:implements component:cli
func main() {
	// Stopped by Ctrl-C or `docker stop`, so a server shuts down cleanly.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)

	// Run as dqt, the shorter name installed beside it, it calls itself dqt.
	root := commands.Root(commands.Name(os.Args[0]), version)
	err := root.Run(ctx, os.Args)
	stop()
	os.Exit(commands.Finish(root, os.Args, err))
}
