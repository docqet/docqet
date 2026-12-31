//go:build e2e

package e2e

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/auth/oidctest"
)

// server starts the built `docqet serve` on a free port, with a fresh
// database and the environment given, such as sign-in's settings, and
// returns its address once it's ready.
func server(t *testing.T, env ...string) string {
	t.Helper()
	ln, err := new(net.ListenConfig).Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	port := ln.Addr().(*net.TCPAddr).Port
	_ = ln.Close()
	addr := fmt.Sprintf("http://127.0.0.1:%d", port)

	ctx, cancel := context.WithCancel(context.Background())
	cmd := exec.CommandContext(ctx, docqet, "serve")
	cmd.Env = append(os.Environ(),
		fmt.Sprintf("PORT=%d", port),
		"DATABASE_PATH="+filepath.Join(t.TempDir(), "docqet.db"),
		"MIGRATE=true",
		"LOG_FORMAT=text",
		"PUBLIC_URL="+addr,
	)
	cmd.Env = append(cmd.Env, env...)
	var logs bytes.Buffer
	cmd.Stdout, cmd.Stderr = &logs, &logs
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		cancel()
		_ = cmd.Wait()
		if t.Failed() {
			t.Logf("docqet serve's log:\n%s", logs.String())
		}
	})

	for deadline := time.Now().Add(15 * time.Second); time.Now().Before(deadline); time.Sleep(100 * time.Millisecond) {
		if resp, err := request(t, http.MethodGet, addr+"/api/v1/readyz"); err == nil && resp.status == http.StatusOK {
			return addr
		}
	}
	t.Fatalf("docqet serve wasn't ready in 15s:\n%s", logs.String())
	return ""
}

// project is a git repository holding a copy of an example, with one commit,
// for apply to send.
func project(t *testing.T, example string) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.CopyFS(dir, os.DirFS(filepath.Join("../../../examples", example))); err != nil {
		t.Fatal(err)
	}
	for _, args := range [][]string{
		{"init", "-q", "-b", "main"},
		{"add", "."},
		{"-c", "user.name=e2e", "-c", "user.email=e2e@example.com", "commit", "-q", "-m", "Start"},
	} {
		git := exec.CommandContext(t.Context(), "git", append([]string{"-C", dir}, args...)...)
		if out, err := git.CombinedOutput(); err != nil {
			t.Fatalf("git %v: %v\n%s", args, err, out)
		}
	}
	return dir
}

// apply runs `docqet apply` in dir against srv, with the environment given,
// and returns what it printed and whether it succeeded.
func apply(t *testing.T, dir, srv string, env ...string) (string, bool) {
	t.Helper()
	cmd := exec.CommandContext(t.Context(), docqet, "-C", dir, "apply", "--server", srv)
	cmd.Env = append(os.Environ(), "DOCQET_TOKEN=")
	cmd.Env = append(cmd.Env, env...)
	out, err := cmd.CombinedOutput()
	return string(out), err == nil
}

var noRedirects = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

// answer is what a request was answered with, but its body.
type answer struct {
	status  int
	header  http.Header
	cookies []*http.Cookie
}

// request sends a request without following redirects, with each of mods
// applied to it.
func request(t *testing.T, method, u string, mods ...func(*http.Request)) (answer, error) {
	req, err := http.NewRequestWithContext(t.Context(), method, u, nil)
	if err != nil {
		return answer{}, err
	}
	for _, mod := range mods {
		mod(req)
	}
	resp, err := noRedirects.Do(req)
	if err != nil {
		return answer{}, err
	}
	_ = resp.Body.Close()
	return answer{resp.StatusCode, resp.Header, resp.Cookies()}, nil
}

func bearer(token string) func(*http.Request) {
	return func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+token) }
}

func cookies(cs ...*http.Cookie) func(*http.Request) {
	return func(r *http.Request) {
		for _, c := range cs {
			r.AddCookie(c)
		}
	}
}

func named(cs []*http.Cookie, name string) *http.Cookie {
	for _, c := range cs {
		if c.Name == name {
			return c
		}
	}
	return nil
}

// signIn is a server's sign-in settings, through provider, with the allow
// rules given.
func signIn(provider *oidctest.Issuer, allow ...map[string]any) []string {
	env := []string{"OIDC_ISSUER=" + provider.URL(), "OIDC_CLIENT_ID=" + oidctest.ClientID, "OIDC_CLIENT_SECRET=" + oidctest.ClientSecret}
	if len(allow) > 0 {
		rules, _ := json.Marshal(allow)
		env = append(env, "OIDC_ALLOW="+string(rules))
	}
	return env
}

// A server with no sign-in set up, as one run locally is, takes states from
// anyone, with no login and no token.
// docqet:verifies capability:apply-states
func TestApplyToAServerWithNoSignIn(t *testing.T) {
	srv := server(t)
	if out, ok := apply(t, project(t, "hotel-bookings"), srv); !ok {
		t.Fatalf("apply to an open server failed:\n%s", out)
	}
	if resp, err := request(t, http.MethodGet, srv+"/api/v1/products/hotel/projects/hotel-bookings"); err != nil || resp.status != http.StatusOK {
		t.Fatalf("GET the applied project = %v, %v, want 200", resp, err)
	}
}

// CI sends only the last commit of a push, and a job run again sends nothing,
// nor does one for a push that changed nothing in the project's folder.
// The commits before it are sent when someone asks for them.
// docqet:verifies capability:apply-states rule:applying-twice-changes-nothing
func TestApplySendsOnlyTheLastCommit(t *testing.T) {
	srv, dir := server(t), project(t, "hotel-bookings")
	if out, ok := apply(t, dir, srv); !ok {
		t.Fatalf("the first apply failed:\n%s", out)
	}
	git := func(args ...string) string {
		t.Helper()
		out, err := exec.CommandContext(t.Context(), "git", append([]string{"-C", dir, "-c", "user.name=e2e", "-c", "user.email=e2e@example.com"}, args...)...).CombinedOutput()
		if err != nil {
			t.Fatalf("git %v: %v\n%s", args, err, out)
		}
		return strings.TrimSpace(string(out))
	}
	first := git("rev-parse", "HEAD")
	git("commit", "-q", "--allow-empty", "-m", "Second")
	second := git("rev-parse", "HEAD")
	// The second changed nothing here, and this does.
	doc := filepath.Join(dir, "docqet.yaml")
	config, err := os.ReadFile(doc)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(doc, append(config, "# Changed\n"...), 0o600); err != nil {
		t.Fatal(err)
	}
	git("commit", "-q", "-a", "-m", "Third")
	third := git("rev-parse", "HEAD")

	out, ok := apply(t, dir, srv)
	if !ok {
		t.Fatalf("applying two new commits failed:\n%s", out)
	}
	has := func(sha string, want int) {
		t.Helper()
		if resp, err := request(t, http.MethodGet, srv+"/api/v1/products/hotel/projects/hotel-bookings/commits/"+sha); err != nil || resp.status != want {
			t.Errorf("GET commit %s = %v, %v, want %d", sha[:7], resp, err, want)
		}
	}
	has(first, http.StatusOK)
	has(second, http.StatusNotFound)
	has(third, http.StatusOK)
	if out, ok := apply(t, dir, srv); !ok || !strings.Contains(out, "up to date at "+third[:7]) {
		t.Errorf("applying again = %t, want it up to date at %s:\n%s", ok, third[:7], out)
	}

	if out, err := exec.CommandContext(t.Context(), docqet, "-C", dir, "apply", "--server", srv, "--from", first).CombinedOutput(); err != nil {
		t.Fatalf("applying from the first commit failed: %v\n%s", err, out)
	}
	has(second, http.StatusOK)
	if out, ok := apply(t, dir, srv); !ok || !strings.Contains(out, "up to date at "+third[:7]) {
		t.Errorf("applying after --from = %t, want the latest still %s:\n%s", ok, third[:7], out)
	}

	git("commit", "-q", "--allow-empty", "-m", "Another project's")
	fourth := git("rev-parse", "HEAD")
	if out, ok := apply(t, dir, srv); !ok || !strings.Contains(out, "changed since "+third[:7]) {
		t.Errorf("applying a commit that changes nothing here = %t, want nothing sent since %s:\n%s", ok, third[:7], out)
	}
	has(fourth, http.StatusNotFound)

	// Another project inside this one's folder isn't part of it.
	inner := filepath.Join(dir, "inner")
	if err := os.Mkdir(inner, 0o750); err != nil {
		t.Fatal(err)
	}
	for _, text := range []string{"project: {id: inner, name: Inner}\n", "project: {id: inner, name: Changed}\n"} {
		if err := os.WriteFile(filepath.Join(inner, "docqet.yaml"), []byte(text), 0o600); err != nil {
			t.Fatal(err)
		}
		git("add", "inner")
		git("commit", "-q", "-m", "Inner")
		if text != "project: {id: inner, name: Changed}\n" {
			if out, ok := apply(t, dir, srv); !ok {
				t.Fatalf("applying with a project inside failed:\n%s", out)
			}
		}
	}
	if out, ok := apply(t, dir, srv); !ok || !strings.Contains(out, "Nothing in the project's folder has changed") {
		t.Errorf("applying a change to the project inside = %t, want nothing sent:\n%s", ok, out)
	}

	// Another version of docqet may find more in the same files, so it sends the
	// last commit again, once, and that's still the last.
	last := git("rev-parse", "HEAD~1")
	newer := filepath.Join(t.TempDir(), "docqet")
	if out, err := exec.CommandContext(t.Context(), "go", "build", "-ldflags", "-X main.version=v99.0.0", "-o", newer, "github.com/docqet/docqet/api/cmd/docqet").CombinedOutput(); err != nil {
		t.Fatalf("building another version: %v\n%s", err, out)
	}
	for _, want := range []string{last[:7] + "  ", "Nothing in the project's folder has changed since " + last[:7] + ", the server's last commit.\n"} {
		if out, err := exec.CommandContext(t.Context(), newer, "-C", dir, "apply", "--server", srv).CombinedOutput(); err != nil || !strings.Contains(string(out), want) {
			t.Errorf("applying with another version = %v, want %q:\n%s", err, want, out)
		}
	}
	has(git("rev-parse", "HEAD"), http.StatusNotFound)
}

// The server sets itself up from its configuration file, with its variables
// filled in.
// docqet:verifies capability:configure-a-server
func TestServeFromAConfigurationFile(t *testing.T) {
	file := filepath.Join(t.TempDir(), "config.yaml")
	const settings = `
feature: {feedback: {enabled: true}}
feedback:
  apps:
    front-desk: {product: hotel, project: hotel-bookings, sites: [https://desk.example.com], keys: ["${DESK_KEY}"]}
`
	if err := os.WriteFile(file, []byte(settings), 0o600); err != nil {
		t.Fatal(err)
	}
	srv := server(t, "CONFIG_FILE="+file, "DESK_KEY=made-up-key", "STORAGE_PROVIDER=memory")
	// Only a server with feedback on has this, and only an app the file lets in,
	// with its key, gets past the refusal of one it doesn't know.
	if resp, err := request(t, http.MethodGet, srv+"/api/v1/products/hotel/feedback"); err != nil || resp.status == http.StatusNotFound {
		t.Errorf("GET feedback = %v, %v, want the file to have turned it on", resp, err)
	}
	from := func(key string) int {
		t.Helper()
		resp, err := request(t, http.MethodPost, srv+"/api/v1/products/hotel/projects/hotel-bookings/feedback?key="+key, func(r *http.Request) {
			r.Header.Set("Origin", "https://desk.example.com")
		})
		if err != nil {
			t.Fatal(err)
		}
		return resp.status
	}
	if known, unknown := from("made-up-key"), from("another"); known == http.StatusForbidden || unknown != http.StatusForbidden {
		t.Errorf("the app's key got %d and one the file hasn't got %d, want only the second refused as not let in", known, unknown)
	}
}

// CI sends states with a token it minted, which an allow rule lets in, and
// reads them back with it. Without it, the server turns the CLI away.
// docqet:verifies capability:programmatic-access mechanism:oidc-authentication
func TestAccessTheServerProgrammatically(t *testing.T) {
	provider := oidctest.New(t)
	srv := server(t, signIn(provider, map[string]any{"iss": provider.URL(), "repository": "exalynt/hotel"})...)
	dir := project(t, "hotel-bookings")

	if out, ok := apply(t, dir, srv); ok || !strings.Contains(out, "docqet login") {
		t.Fatalf("apply with no token succeeded, or didn't say to sign in:\n%s", out)
	}

	token := provider.Token(map[string]any{"sub": "repo:exalynt/hotel:ref:refs/heads/main", "aud": srv, "repository": "exalynt/hotel"})
	if out, ok := apply(t, dir, srv, "DOCQET_TOKEN="+token); !ok {
		t.Fatalf("apply with CI's token failed:\n%s", out)
	}
	if resp, err := request(t, http.MethodGet, srv+"/api/v1/products/hotel/projects/hotel-bookings", bearer(token)); err != nil || resp.status != http.StatusOK {
		t.Fatalf("GET the applied project with CI's token = %v, %v, want 200", resp, err)
	}
}

// A person signs in from a browser through the team's provider, reads the
// API with the cookie it sets, and signs out.
// docqet:verifies capability:sign-in capability:sign-out
func TestSignInAndOutInABrowser(t *testing.T) {
	provider := oidctest.New(t)
	srv := server(t, signIn(provider)...)

	resp, err := request(t, http.MethodGet, srv+"/auth/login?return=/capabilities")
	if err != nil || resp.status != http.StatusFound && resp.status != http.StatusSeeOther {
		t.Fatalf("GET /auth/login = %v, %v, want a redirect to the provider", resp, err)
	}
	login := named(resp.cookies, "docqet_login")
	at, err := url.Parse(resp.header.Get("Location"))
	if login == nil || err != nil || !strings.HasPrefix(at.String(), provider.URL()) {
		t.Fatalf("/auth/login sent the browser to %q with cookies %v, want the provider and docqet_login", at, resp.cookies)
	}

	q := at.Query()
	code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce")})
	back := url.Values{"state": {q.Get("state")}, "code": {code}}
	resp, err = request(t, http.MethodGet, srv+"/auth/callback?"+back.Encode(), cookies(login))
	if err != nil || resp.header.Get("Location") != "/capabilities" {
		t.Fatalf("GET /auth/callback = %v, %v, want a redirect back to /capabilities", resp, err)
	}
	id := named(resp.cookies, "docqet_id")
	if id == nil || id.Value == "" {
		t.Fatalf("/auth/callback set %v, want docqet_id", resp.cookies)
	}

	if resp, err := request(t, http.MethodGet, srv+"/api/v1/products", cookies(id)); err != nil || resp.status != http.StatusOK {
		t.Fatalf("GET /api/v1/products signed in = %v, %v, want 200", resp, err)
	}

	resp, err = request(t, http.MethodGet, srv+"/auth/logout", cookies(id))
	if gone := named(resp.cookies, "docqet_id"); err != nil || gone == nil || gone.MaxAge >= 0 {
		t.Fatalf("GET /auth/logout = %v, %v, want docqet_id cleared", resp, err)
	}
}

// allowToken has ada allow a token with access on srv, as the page the CLI
// opens does, and returns it.
func allowToken(t *testing.T, provider *oidctest.Issuer, srv, access string) string {
	t.Helper()
	const verifier = "a-verifier-long-enough-for-pkce-0123456789abcdef"
	sum := sha256.Sum256([]byte(verifier))
	form := url.Values{"port": {"4321"}, "state": {"s1"}, "code_challenge": {base64.RawURLEncoding.EncodeToString(sum[:])}, "name": {"nightly report"}, "access": {access}, "days": {"30"}}
	pressed, err := request(t, http.MethodPost, srv+"/auth/cli", func(r *http.Request) {
		r.Body = io.NopCloser(strings.NewReader(form.Encode()))
		r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		r.Header.Set("Sec-Fetch-Site", "same-origin")
	})
	at, _ := url.Parse(pressed.header.Get("Location"))
	if err != nil || !strings.HasPrefix(at.String(), provider.URL()) {
		t.Fatalf("POST /auth/cli = %v, %v, want a redirect to the provider", pressed, err)
	}

	q := at.Query()
	code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce")})
	back, err := request(t, http.MethodGet, srv+"/auth/callback?"+url.Values{"state": {q.Get("state")}, "code": {code}}.Encode(), cookies(pressed.cookies...))
	at, _ = url.Parse(back.header.Get("Location"))
	if err != nil || at.Host != "127.0.0.1:4321" {
		t.Fatalf("GET /auth/callback = %v, %v, want a redirect to the CLI", back, err)
	}

	body, _ := json.Marshal(map[string]string{"code": at.Query().Get("code"), "verifier": verifier})
	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, srv+"/auth/token", bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	var token struct{ Token string }
	if err := json.NewDecoder(resp.Body).Decode(&token); err != nil || token.Token == "" {
		t.Fatalf("POST /auth/token = %d, %v, want a token", resp.StatusCode, err)
	}
	return token.Token
}

// Someone lets a tool read for them, sees it listed from the command line,
// and cuts it off there.
// docqet:verifies capability:let-a-tool-act-for-you capability:cut-off-a-tool
func TestLetAToolActAndCutItOff(t *testing.T) {
	provider := oidctest.New(t)
	srv := server(t, signIn(provider)...)
	mine, tool := allowToken(t, provider, srv, "all"), allowToken(t, provider, srv, "look")
	if resp, err := request(t, http.MethodGet, srv+"/api/v1/products", bearer(tool)); err != nil || resp.status != http.StatusOK {
		t.Fatalf("GET /api/v1/products with the tool's token = %v, %v, want 200", resp, err)
	}

	run := func(args ...string) string {
		t.Helper()
		cmd := exec.CommandContext(t.Context(), docqet, append([]string{"--server", srv, "--json", "token"}, args...)...)
		cmd.Env = append(os.Environ(), "DOCQET_TOKEN="+mine)
		out, err := cmd.Output()
		if err != nil {
			t.Fatalf("docqet token %v: %v\n%s", args, err, out)
		}
		return string(out)
	}
	var list []struct {
		ID, Access string
	}
	if err := json.Unmarshal([]byte(run("list")), &list); err != nil || len(list) != 2 || list[0].Access != "look" {
		t.Fatalf("docqet token list = %+v, %v, want the tool's first, then this one", list, err)
	}
	run("revoke", list[0].ID)
	if resp, err := request(t, http.MethodGet, srv+"/api/v1/products", bearer(tool)); err != nil || resp.status != http.StatusUnauthorized {
		t.Fatalf("GET /api/v1/products with it cut off = %v, %v, want 401", resp, err)
	}
}

// An assistant someone let in finds a product over MCP.
// docqet:verifies capability:connect-an-assistant
func TestAnAssistantReachesTheServer(t *testing.T) {
	provider := oidctest.New(t)
	srv := server(t, append(signIn(provider), "FEATURE_ASSISTANTS_ENABLED=true")...)
	mine := allowToken(t, provider, srv, "all")
	if out, ok := apply(t, project(t, "hotel-bookings"), srv, "DOCQET_TOKEN="+mine); !ok {
		t.Fatalf("apply failed:\n%s", out)
	}

	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, srv+"/mcp",
		strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_products","arguments":{}}}`))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	bearer(allowToken(t, provider, srv, "look"))(req)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = resp.Body.Close() }()
	if body, err := io.ReadAll(resp.Body); err != nil || resp.StatusCode != http.StatusOK || !strings.Contains(string(body), "hotel-bookings") {
		t.Fatalf("list_products = %d, %v: %s", resp.StatusCode, err, body)
	}
}
