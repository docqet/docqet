package git_test

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"github.com/docqet/docqet/api/internal/git"
)

func TestFolderID(t *testing.T) {
	root := t.TempDir()
	run := func(args ...string) {
		t.Helper()
		out, err := exec.CommandContext(t.Context(), "git", append([]string{"-C", root, "-c", "user.name=test", "-c", "user.email=test@example.com"}, args...)...).CombinedOutput()
		if err != nil {
			t.Fatalf("git %v: %v\n%s", args, err, out)
		}
	}
	write := func(name, text string) {
		t.Helper()
		file := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(file), 0o750); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(text), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	id := func() string {
		t.Helper()
		run("add", "-A")
		run("commit", "-q", "--allow-empty", "-m", "Change")
		got, err := git.FolderID(t.Context(), filepath.Join(root, "ui"), "HEAD", "docqet.yaml")
		if err != nil {
			t.Fatal(err)
		}
		return got
	}

	run("init", "-q")
	write("README.md", "one")
	if err := os.Mkdir(filepath.Join(root, "ui"), 0o750); err != nil {
		t.Fatal(err)
	}
	run("add", "-A")
	run("commit", "-q", "-m", "First")
	if got, err := git.FolderID(t.Context(), filepath.Join(root, "ui"), "HEAD", "docqet.yaml"); err == nil {
		t.Errorf("FolderID of a folder that isn't in the commit = %s, want an error", got)
	}

	write("ui/docqet.yaml", "one")
	write("ui/src/app.ts", "one")
	write("ui/src/games/chess/docqet.yaml", "one")
	write("ui/src/games/chess/src/board.ts", "one")
	before := id()
	for _, tt := range []struct {
		name, file string
		same       bool
	}{
		{"a file outside the folder", "README.md", true},
		{"a file of the project inside", "ui/src/games/chess/src/board.ts", true},
		{"the project inside's own docqet.yaml", "ui/src/games/chess/docqet.yaml", true},
		{"a new file of the project inside", "ui/src/games/chess/src/clock.ts", false},
		{"a file beside the project inside", "ui/src/games/list.ts", false},
		{"a file of its own", "ui/src/app.ts", false},
		{"its own docqet.yaml", "ui/docqet.yaml", false},
	} {
		write(tt.file, "two")
		after := id()
		if (after == before) != tt.same {
			t.Errorf("after changing %s, the same = %t, want %t", tt.name, after == before, tt.same)
		}
		before = after
	}
}
