// Command docqet is the CLI, the Docqet server, and what serves the UI.
package main

import (
	"context"
	"os"
	"os/signal"
	"runtime/debug"
	"syscall"

	"github.com/docqet/docqet/api/internal/commands"
)

// version is stamped at build time:
//
//	go build -ldflags "-X main.version=$(git describe --tags)" ./api/cmd/docqet
//
// Without that, as with go install, it's the version Go puts in the build.
var version = ""

// versionOf is stamped, or else the version of the module Go built, or dev when
// it was built from files with neither.
func versionOf(stamped string, info *debug.BuildInfo) string {
	if stamped != "" {
		return stamped
	}
	if info == nil || info.Main.Version == "" || info.Main.Version == "(devel)" {
		return "dev"
	}
	return info.Main.Version
}

// docqet:implements component:cli
func main() {
	// Stopped by Ctrl-C or `docker stop`, so a server shuts down cleanly.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)

	// Run as dqt, the shorter name installed beside it, it calls itself dqt.
	info, _ := debug.ReadBuildInfo()
	root := commands.Root(commands.Name(os.Args[0]), versionOf(version, info))
	err := root.Run(ctx, os.Args)
	stop()
	os.Exit(commands.Finish(root, os.Args, err))
}
