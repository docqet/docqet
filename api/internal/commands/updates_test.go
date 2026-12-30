package commands

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/cache/noop"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

// updatesProject is a project in a folder of its own repository, and a server
// that keeps its updates, for the command to run against.
type updatesProject struct {
	t            *testing.T
	repo, server string
}

func newUpdatesProject(t *testing.T) updatesProject {
	t.Helper()
	c := database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")}
	db, err := database.Open(t.Context(), c)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, c.Provider); err != nil {
		t.Fatal(err)
	}
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, c.Provider, noop.NewProvider(), memory.NewProvider(), nil, nil, config.Config{}, features{feedback: true, updates: true})
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)

	p := updatesProject{t: t, repo: t.TempDir(), server: srv.URL}
	// The command's -C changes this process's folder, which this puts back.
	t.Chdir(p.repo)
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	t.Setenv("DOCQET_TOKEN", "")
	p.git("init", "-q", "-b", "main")
	p.write("app/docqet.yaml", "project:\n  id: desk\n  name: Desk\n")
	return p
}

func (p updatesProject) git(args ...string) string {
	p.t.Helper()
	out, err := exec.CommandContext(p.t.Context(), "git", append([]string{"-C", p.repo, "-c", "user.name=A", "-c", "user.email=a@example.com", "-c", "commit.gpgsign=false"}, args...)...).CombinedOutput()
	if err != nil {
		p.t.Fatalf("git %v: %v: %s", args, err, out)
	}
	return strings.TrimSpace(string(out))
}

func (p updatesProject) write(name, text string) {
	p.t.Helper()
	name = filepath.Join(p.repo, name)
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		p.t.Fatal(err)
	}
	if err := os.WriteFile(name, []byte(text), 0o644); err != nil {
		p.t.Fatal(err)
	}
}

// commit commits a change to a file in dir, and returns its SHA.
func (p updatesProject) commit(dir, file, subject string) string {
	p.t.Helper()
	p.write(filepath.Join(dir, file), subject)
	p.git("add", "-A")
	p.git("commit", "-m", subject, "-m", "Why it was made.")
	return p.git("rev-parse", "HEAD")
}

func (p updatesProject) docqet(args ...string) (string, error) {
	p.t.Helper()
	var out bytes.Buffer
	root := Root("docqet", "dev")
	root.Writer, root.ErrWriter = &out, &out
	err := root.Run(p.t.Context(), append([]string{"docqet", "-C", filepath.Join(p.repo, "app"), "--json", "--server", p.server}, args...))
	return out.String(), err
}

func (p updatesProject) must(args ...string) string {
	p.t.Helper()
	out, err := p.docqet(args...)
	if err != nil {
		p.t.Fatalf("docqet %v: %v: %s", args, err, out)
	}
	return out
}

// draft drafts an update, and returns its ID.
func (p updatesProject) draft(args ...string) string {
	p.t.Helper()
	out := p.must(append([]string{"updates", "draft"}, args...)...)
	var got struct{ Updates []struct{ ID string } }
	if err := json.Unmarshal([]byte(out), &got); err != nil || len(got.Updates) != 1 {
		p.t.Fatalf("drafted %s: %v", out, err)
	}
	return got.Updates[0].ID
}

func TestPendingAreCommitsNoUpdateNames(t *testing.T) {
	p := newUpdatesProject(t)
	pending := func(want []string, args ...string) {
		t.Helper()
		var got struct {
			Commits []struct{ Subject, Body string }
		}
		out := p.must(append([]string{"updates", "pending"}, args...)...)
		if err := json.Unmarshal([]byte(out), &got); err != nil {
			t.Fatalf("%v: %s", err, out)
		}
		var subjects []string
		for _, c := range got.Commits {
			subjects = append(subjects, c.Subject)
			if c.Body != "Why it was made." {
				t.Errorf("%q has the body %q", c.Subject, c.Body)
			}
		}
		if !slices.Equal(subjects, want) {
			t.Errorf("pending %v = %q, want %q", args, subjects, want)
		}
	}

	first := p.commit("app", "log.txt", "Start")
	p.commit("app", "log.txt", "Tidy up")
	p.must("apply")
	if out, err := p.docqet("updates", "pending"); err == nil || !strings.Contains(err.Error(), "--base") {
		t.Errorf("with no update to start after: %v, want to be asked for --base: %s", err, out)
	}
	pending([]string{"Tidy up"}, "--base", first)

	split := p.commit("app", "log.txt", "Split a bill")
	id := p.draft("Split a bill", "--kind", "new", "--commit", split[:8])
	p.commit("app", "log.txt", "Print bills")
	p.commit("elsewhere", "log.txt", "Another project's change")
	pending([]string{"Print bills"})
	pending([]string{"Print bills", "Tidy up"}, "--base", first)

	p.write("bill.png", "\x89PNG\x0D\x0A\x1A\x0A")
	if out := p.must("updates", "attach", id, filepath.Join(p.repo, "bill.png"), "--description", "A bill in two parts"); !strings.Contains(out, "A bill in two parts") {
		t.Errorf("attached, the update doesn't have it: %s", out)
	}
}

// docqet:verifies capability:publish-an-update
func TestPublishLive(t *testing.T) {
	p := newUpdatesProject(t)
	first := p.commit("app", "log.txt", "Start")
	p.must("apply")
	p.git("checkout", "-q", "-b", "split")
	split := p.commit("app", "split.txt", "Split a bill")
	p.git("checkout", "-q", "main")
	printed := p.commit("app", "print.txt", "Print bills")

	marked := p.draft("Split a bill", "--kind", "new", "--commit", split, "--commit", printed[:8], "--when-live")
	p.draft("Not marked", "--kind", "new", "--commit", first)
	live := func(rev string, wantPublished, wantWaiting []string, args ...string) {
		t.Helper()
		var got struct {
			Published []string
			Waiting   []struct {
				ID      string
				NotLive []string
			}
		}
		out := p.must(append([]string{"updates", "publish", "--live", rev}, args...)...)
		if err := json.Unmarshal([]byte(out), &got); err != nil {
			t.Fatalf("%v: %s", err, out)
		}
		var waiting []string
		for _, w := range got.Waiting {
			waiting = append(waiting, w.NotLive...)
		}
		if !slices.Equal(got.Published, wantPublished) || !slices.Equal(waiting, wantWaiting) {
			t.Errorf("live at %s, published %v and waiting for %v, want %v and %v", rev, got.Published, waiting, wantPublished, wantWaiting)
		}
	}

	live("main", nil, []string{split})
	p.git("merge", "-q", "--no-ff", "-m", "Merge split", "split")
	live(printed, nil, []string{split}) // merged, but an earlier commit was deployed
	live("main", []string{marked}, nil, "--dry-run")
	live("main", []string{marked}, nil)
	live("main", nil, nil)

	// Taken back, it isn't published again.
	p.must("updates", "take-back", marked)
	live("main", nil, nil)

	// In a release, it's only ever published by hand.
	var started struct{ Releases []struct{ ID string } }
	if err := json.Unmarshal([]byte(p.must("updates", "start-release", "Winter release")), &started); err != nil || len(started.Releases) != 1 {
		t.Fatalf("started %v: %v", started, err)
	}
	winter := started.Releases[0].ID
	p.must("updates", "edit", marked, "--when-live")
	p.must("updates", "edit", marked, "--release", winter)
	live("main", nil, nil)
	for why, args := range map[string][]string{
		"in a release":   {"updates", "edit", marked, "--when-live"},
		"with no commit": {"updates", "draft", "No commit", "--kind", "new", "--when-live"},
	} {
		if out, err := p.docqet(args...); err == nil {
			t.Errorf("%s, it was marked: %s", why, out)
		}
	}
}
