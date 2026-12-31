package commands

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/urfave/cli/v3"
)

// serveFlags parses args as serve's, over what the file gives, and hands the
// command to check.
func serveFlags(t *testing.T, file map[string]string, check func(cmd *cli.Command), args ...string) {
	t.Helper()
	serve := ServeCommand()
	serve.Action = func(_ context.Context, cmd *cli.Command) error {
		if err := setFromFile(cmd, file); err != nil {
			return err
		}
		check(cmd)
		return nil
	}
	if err := serve.Run(t.Context(), append([]string{"serve"}, args...)); err != nil {
		t.Fatal(err)
	}
}

// docqet:verifies rule:flags-win-over-the-file
func TestFlagsWinOverVariablesAndTheFile(t *testing.T) {
	t.Setenv("S3_BUCKET", "variable")
	t.Setenv("S3_REGION", "variable")
	t.Setenv("FEATURE_FEEDBACK_ENABLED", "false")
	file := map[string]string{
		"s3-bucket": "file", "s3-region": "file", "s3-endpoint": "file",
		"feature-feedback-enabled": "true", "feature-updates-enabled": "true",
	}
	serveFlags(t, file, func(cmd *cli.Command) {
		for name, want := range map[string]string{"s3-bucket": "flag", "s3-region": "variable", "s3-endpoint": "file", "storage-provider": "local"} {
			if got := cmd.String(name); got != want {
				t.Errorf("%s = %q, want %q", name, got, want)
			}
		}
		if cmd.Bool("feature-feedback-enabled") || !cmd.Bool("feature-updates-enabled") {
			t.Error("want feedback off, as its variable says, and updates on, as the file does")
		}
	}, "--s3-bucket", "flag")
}

func TestObjectStorage(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "objects")
	serveFlags(t, nil, func(cmd *cli.Command) {
		if p, err := objectStorage(cmd, false); p != nil || err != nil {
			t.Errorf("with nothing to keep = %v, %v, want no store", p, err)
		}
		if _, err := os.Stat(dir); err == nil {
			t.Error("with nothing to keep, it made a directory")
		}
		if p, err := objectStorage(cmd, true); p == nil || err != nil {
			t.Errorf("local = %v, %v", p, err)
		}
	}, "--storage-local-dir", dir)
	for _, args := range [][]string{{"--storage-provider", "s3", "--s3-bucket", "files"}, {"--storage-provider", "s4"},
		{"--storage-provider", "s3", "--s3-bucket", "files", "--s3-access-key-id", "id", "--s3-secret-access-key", "secret", "--s3-endpoint", "s3.example.com"}} {
		serveFlags(t, nil, func(cmd *cli.Command) {
			if _, err := objectStorage(cmd, false); err == nil {
				t.Errorf("%v: want it refused", args)
			}
		}, args...)
	}
}
