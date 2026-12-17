//go:build kiteval

// Package kiteval measures how well a coding agent following the Docqet kit
// records what it's told: whether it picks the right type of doc, puts it on
// the right docs, rates it sensibly and words it as the kit says. Each
// scenario in scenarios/ gives an agent one situation in a copy of the
// hotel-bookings example, with the kit installed, and scores the docs it
// writes against what the kit says they should be. It runs a real agent, so
// it costs tokens and its results vary from run to run: it's run by hand,
// with make eval-kit, never in CI.
package kiteval

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

// docqet is the command the agent runs, built once by TestMain from this
// checkout, so the kit it installs is the kit as it stands here.
var docqet string

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "docqet-kiteval")
	if err != nil {
		panic(err)
	}
	docqet = filepath.Join(dir, "docqet")
	build := exec.CommandContext(context.Background(), "go", "build", "-o", docqet, "../../cmd/docqet")
	build.Stdout, build.Stderr = os.Stdout, os.Stderr
	if err := build.Run(); err != nil {
		panic(err)
	}
	code := m.Run()
	_ = os.RemoveAll(dir)
	os.Exit(code)
}

// TestKit runs every scenario as a subtest named after its file, so
// -run 'TestKit/<name>' runs one.
// docqet:verifies capability:guide-an-agent
func TestKit(t *testing.T) {
	agent := os.Getenv("KITEVAL_CLAUDE")
	if agent == "" {
		var err error
		if agent, err = exec.LookPath("claude"); err != nil {
			t.Skip("claude isn't on PATH: set KITEVAL_CLAUDE to its path")
		}
	}
	files, err := filepath.Glob("scenarios/*.yaml")
	if err != nil || len(files) == 0 {
		t.Fatalf("no scenarios in scenarios/: %v", err)
	}

	sem := make(chan struct{}, envInt(t, "KITEVAL_PARALLEL", 4))
	timeout := time.Duration(envInt(t, "KITEVAL_TIMEOUT_MINUTES", 10)) * time.Minute
	var (
		mu      sync.Mutex
		results []result
	)
	t.Cleanup(func() { summarize(t, results) })

	for _, file := range files {
		name := strings.TrimSuffix(filepath.Base(file), ".yaml")
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			sc, err := loadScenario(file)
			if err != nil {
				t.Fatal(err)
			}
			sem <- struct{}{}
			defer func() { <-sem }()

			r := runScenario(t, agent, sc, timeout)
			r.name = name
			mu.Lock()
			results = append(results, r)
			mu.Unlock()
		})
	}
}

// runScenario gives the agent the scenario's prompt in a fresh copy of the
// example, then scores the docs it wrote.
func runScenario(t *testing.T, agent string, sc scenario, timeout time.Duration) result {
	t.Helper()
	dir := t.TempDir()
	if err := os.CopyFS(dir, os.DirFS("../../../examples/hotel-bookings")); err != nil {
		t.Fatalf("copying the example: %v", err)
	}
	git(t, dir, "init", "-q")
	git(t, dir, "add", "-A")
	git(t, dir, "commit", "-qm", "The example")
	if out, err := command(t.Context(), dir, nil, docqet, "kit", "install", "--agent", "claude"); err != nil {
		t.Fatalf("docqet kit install: %v\n%s", err, out)
	}
	git(t, dir, "add", "-A")
	git(t, dir, "commit", "-qm", "The kit")

	ctx, cancel := context.WithTimeout(t.Context(), timeout)
	defer cancel()
	args := []string{
		"-p",
		"--permission-mode", "dontAsk",
		"--allowedTools", "Read,Edit,Write,Glob,Grep,Bash(docqet:*),Bash(git status:*),Bash(git diff:*),Bash(git log:*),Bash(ls:*)",
		"--setting-sources", "project",
		"--strict-mcp-config",
		"--no-session-persistence",
		"--output-format", "text",
	}
	if model := os.Getenv("KITEVAL_MODEL"); model != "" {
		args = append(args, "--model", model)
	}
	transcript, err := command(ctx, dir, strings.NewReader(sc.Prompt), agent, args...)
	if err != nil {
		t.Fatalf("the agent didn't finish: %v\n%s", err, tail(transcript))
	}

	docs, deleted, err := changedDocs(t, dir)
	if err != nil {
		t.Fatal(err)
	}
	checkOut, checkErr := command(t.Context(), dir, nil, docqet, "check")

	r := score(sc, docs, deleted, checkErr == nil, checkOut)
	for _, f := range r.failures {
		t.Error(f)
	}
	for _, d := range docs {
		if d.added {
			t.Logf("wrote %s", describe(d))
		}
	}
	t.Logf("score %d/%d", r.passed, r.total)
	if t.Failed() || os.Getenv("KITEVAL_SHOW") != "" {
		t.Logf("the agent said:\n%s", tail(transcript))
	}
	return r
}

// changedDocs reads every Docqet doc the agent added or changed, and lists
// the Markdown files it deleted.
func changedDocs(t *testing.T, dir string) ([]doc, []string, error) {
	t.Helper()
	out := git(t, dir, "status", "--porcelain", "--untracked-files=all")
	var docs []doc
	var deleted []string
	for _, line := range strings.Split(strings.TrimRight(out, "\n"), "\n") {
		if len(line) < 4 {
			continue
		}
		status, path := line[:2], line[3:]
		if !strings.HasSuffix(path, ".md") {
			continue
		}
		if strings.Contains(status, "D") {
			deleted = append(deleted, path)
			continue
		}
		data, err := os.ReadFile(filepath.Join(dir, path))
		if err != nil {
			return nil, nil, fmt.Errorf("reading %s: %w", path, err)
		}
		d, ok, err := parseDoc(path, data)
		if err != nil {
			return nil, nil, err
		}
		if ok {
			d.added = status == "??" || strings.Contains(status, "A")
			docs = append(docs, d)
		}
	}
	return docs, deleted, nil
}

// command runs name in dir, with docqet first on PATH and none of a parent
// Claude Code session's variables, so the agent starts as a session of its
// own would.
func command(ctx context.Context, dir string, stdin *strings.Reader, name string, args ...string) (string, error) {
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Dir = dir
	if stdin != nil {
		cmd.Stdin = stdin
	}
	var env []string
	for _, kv := range os.Environ() {
		key, _, _ := strings.Cut(kv, "=")
		if strings.HasPrefix(key, "CLAUDE") && key != "CLAUDE_CONFIG_DIR" {
			continue
		}
		if key == "PATH" {
			kv = "PATH=" + filepath.Dir(docqet) + string(os.PathListSeparator) + kv[len("PATH="):]
		}
		env = append(env, kv)
	}
	cmd.Env = env
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	err := cmd.Run()
	if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		err = fmt.Errorf("timed out: %w", ctx.Err())
	}
	return out.String(), err
}

func git(t *testing.T, dir string, args ...string) string {
	t.Helper()
	args = append([]string{"-c", "user.name=kiteval", "-c", "user.email=kiteval@example.invalid", "-c", "commit.gpgsign=false"}, args...)
	out, err := command(t.Context(), dir, nil, "git", args...)
	if err != nil {
		t.Fatalf("git %v: %v\n%s", args, err, out)
	}
	return out
}

func envInt(t *testing.T, key string, fallback int) int {
	t.Helper()
	v := os.Getenv(key)
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil || n < 1 {
		t.Fatalf("%s=%q: want a whole number above 0", key, v)
	}
	return n
}

// tail keeps the end of a long transcript, where the agent's report is.
func tail(s string) string {
	const keep = 6000
	if len(s) <= keep {
		return s
	}
	return "…" + s[len(s)-keep:]
}

func summarize(t *testing.T, results []result) {
	if len(results) == 0 {
		return
	}
	sort.Slice(results, func(i, j int) bool { return results[i].name < results[j].name })
	var b strings.Builder
	passed, total, clean := 0, 0, 0
	for _, r := range results {
		mark := "ok  "
		if len(r.failures) > 0 {
			mark = "FAIL"
		} else {
			clean++
		}
		fmt.Fprintf(&b, "  %s %-40s %d/%d\n", mark, r.name, r.passed, r.total)
		passed += r.passed
		total += r.total
	}
	fmt.Fprintf(&b, "  %d of %d scenarios right, %d of %d checks", clean, len(results), passed, total)
	t.Logf("kit eval:\n%s", b.String())
}
