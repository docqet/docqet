package commands

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"log/slog"
	"maps"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/cache/noop"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

// carrying sends a token with every request, as an assistant does.
type carrying string

func (c carrying) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(r.Context())
	r.Header.Set("Authorization", "Bearer "+string(c))
	return http.DefaultTransport.RoundTrip(r)
}

// assistants is a server people connect assistants to, holding the hotel
// example, with on's features.
type assistants struct {
	t        *testing.T
	handler  http.Handler
	server   *httptest.Server
	tokens   *services.TokenService
	provider *oidctest.Issuer
}

func newAssistants(t *testing.T, on features) *assistants {
	t.Helper()
	provider := oidctest.New(t)
	authn, err := auth.New(t.Context(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret, PublicURL: "https://docqet.example.com",
	})
	if err != nil {
		t.Fatal(err)
	}
	c := database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")}
	db, err := database.Open(t.Context(), c)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, c.Provider); err != nil {
		t.Fatal(err)
	}
	example, err := os.ReadFile("../../../examples/hotel-bookings/.docqet/state.json")
	if err != nil {
		t.Fatal(err)
	}
	bookings := state.ProjectKey{Product: "hotel", Project: "hotel-bookings"}
	apps := config.Config{Feedback: config.Feedback{
		PerAddress: config.AddressLimits{Burst: 100, PerMinute: 100, DataPerHour: 1 << 20},
		Apps: []config.App{
			{ID: "desk", Project: bookings, Sites: []string{"https://desk.example.com"}, Keys: []string{"k"}, SendsFeedback: true, ShowsUpdates: true, KeepsEmails: true, KeepsErrorDetails: true},
			{ID: "kiosk", Project: bookings, Sites: []string{"https://desk.example.com"}, Keys: []string{"kiosk-key"}, SendsFeedback: true},
		},
	}}
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, c.Provider, noop.NewProvider(), memory.NewProvider(), authn, nil, apps, on)
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	a := &assistants{t: t, handler: h, server: srv, tokens: services.NewTokenService(sqlite.NewTokenRepository(db), authn), provider: provider}
	r := httptest.NewRequestWithContext(t.Context(), http.MethodPut, "/api/v1/products/hotel/projects/hotel-bookings/commits/"+strings.Repeat("a", 40),
		strings.NewReader(`{"parents":[],"committedAt":"2026-12-01T09:00:00Z","state":`+string(example)+`}`))
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Authorization", "Bearer "+provider.Token(map[string]any{"sub": "ada", "aud": oidctest.ClientID}))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, r)
	if rec.Code != http.StatusCreated {
		t.Fatalf("applying the example = %d: %s", rec.Code, rec.Body)
	}
	return a
}

// connect is an assistant connected with access.
func (a *assistants) connect(access auth.Access) *sdk.ClientSession {
	a.t.Helper()
	secret := a.token(access)
	session, err := sdk.NewClient(&sdk.Implementation{Name: "test"}, nil).Connect(a.t.Context(),
		&sdk.StreamableClientTransport{Endpoint: a.server.URL + "/mcp", HTTPClient: &http.Client{Transport: carrying(secret)}}, nil)
	if err != nil {
		a.t.Fatal(err)
	}
	a.t.Cleanup(func() { _ = session.Close() })
	return session
}

// token issues a token that acts for someone, as a tool or the command line has.
func (a *assistants) token(access auth.Access) string {
	a.t.Helper()
	sum := sha256.Sum256([]byte("verifier"))
	code, err := a.tokens.Allow(a.t.Context(), services.TokenRequest{Name: "ChatGPT", Access: access, Days: 1, Challenge: base64.RawURLEncoding.EncodeToString(sum[:])}, auth.Identity{Issuer: a.provider.URL(), Subject: "ada"}, "")
	if err != nil {
		a.t.Fatal(err)
	}
	secret, _, err := a.tokens.Redeem(a.t.Context(), code, "verifier", "")
	if err != nil {
		a.t.Fatal(err)
	}
	return secret
}

// use calls a tool, and returns what it said and whether it was an error.
func (a *assistants) use(s *sdk.ClientSession, tool string, args map[string]any) (string, bool) {
	a.t.Helper()
	res, err := s.CallTool(context.WithoutCancel(a.t.Context()), &sdk.CallToolParams{Name: tool, Arguments: args})
	if err != nil {
		return err.Error(), true
	}
	var said strings.Builder
	for _, c := range res.Content {
		if text, ok := c.(*sdk.TextContent); ok {
			said.WriteString(text.Text)
		}
	}
	return said.String(), res.IsError
}

func toolsOf(t *testing.T, s *sdk.ClientSession) map[string]*sdk.Tool {
	t.Helper()
	res, err := s.ListTools(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	tools := map[string]*sdk.Tool{}
	for _, tool := range res.Tools {
		tools[tool.Name] = tool
	}
	return tools
}

// docqet:verifies capability:connect-an-assistant rule:a-tool-does-only-what-was-allowed
func TestAnAssistantSeesOnlyTheToolsItWasAllowed(t *testing.T) {
	a := newAssistants(t, features{feedback: true, updates: true, assistants: true})
	look, change := toolsOf(t, a.connect(auth.AccessLook)), toolsOf(t, a.connect(auth.AccessChange))
	for name, tool := range look {
		if !tool.Annotations.ReadOnlyHint {
			t.Errorf("one that only looks is shown %s, which changes something", name)
		}
	}
	for _, name := range []string{"edit_feedback", "publish_update", "take_back_release"} {
		if change[name] == nil || look[name] != nil {
			t.Errorf("%s is shown to one that may change things: %t, and to one that only looks: %t", name, change[name] != nil, look[name] != nil)
		} else if hint := change[name].Annotations.DestructiveHint; hint == nil || !*hint {
			t.Errorf("%s isn't marked as one to ask about", name)
		}
	}
	// Only what's asked about first can have an update publish itself.
	for name, tool := range change {
		schema, err := json.Marshal(tool.InputSchema)
		if err != nil {
			t.Fatal(err)
		}
		if has := strings.Contains(string(schema), "publishWhenLive"); has != (name == "edit_update") {
			t.Errorf("%s can have an update publish itself: %t", name, has)
		}
	}
	for name := range change {
		if strings.Contains(name, "delete") {
			t.Errorf("an assistant can %s", name)
		}
	}

	only := newAssistants(t, features{assistants: true})
	for name := range toolsOf(t, only.connect(auth.AccessChange)) {
		if strings.Contains(name, "feedback") || strings.Contains(name, "update") || strings.Contains(name, "release") {
			t.Errorf("a server with neither feedback nor updates shows %s", name)
		}
	}
}

// docqet:verifies capability:connect-an-assistant
func TestAnAssistantReadsDocs(t *testing.T) {
	a := newAssistants(t, features{assistants: true})
	s := a.connect(auth.AccessLook)
	product := func(more map[string]any) map[string]any {
		out := map[string]any{"product": "hotel"}
		maps.Copy(out, more)
		return out
	}
	for _, tt := range []struct {
		tool  string
		args  map[string]any
		wants []string
	}{
		{"list_products", nil, []string{`"id":"hotel"`, `"id":"hotel-bookings"`}},
		{"get_status", product(nil), []string{`"readiness"`, `"nextSteps"`}},
		{"get_status", product(map[string]any{"feature": "front-desk"}), []string{`"readiness"`}},
		{"search_docs", product(map[string]any{"query": "check"}), []string{"check-out", `"total"`}},
		{"list_docs", product(map[string]any{"type": "capability"}), []string{`"id":"check-out"`, `"stability"`, `"percent"`}},
		{"get_doc", product(map[string]any{"doc": "capability:check-out"}), []string{`"body"`, `"readiness"`}},
		{"get_doc", product(map[string]any{"doc": "component:hotel-bookings/bookings"}), []string{`"id":"hotel-bookings/bookings"`}},
		{"get_guide", nil, []string{`"choosing"`, `"capability"`}},
		{"get_guide", map[string]any{"type": "capability"}, []string{`"fields"`}},
	} {
		got, failed := a.use(s, tt.tool, tt.args)
		t.Logf("%s %v: %d bytes", tt.tool, tt.args, len(got))
		if failed || slices.ContainsFunc(tt.wants, func(w string) bool { return !strings.Contains(got, w) }) {
			t.Errorf("%s %v = %.1500s, want it to have %q", tt.tool, tt.args, got, tt.wants)
		}
	}
	for _, tt := range []struct {
		name, tool string
		args       map[string]any
	}{
		{"a doc that isn't there", "get_doc", product(map[string]any{"doc": "capability:none"})},
		{"a type that isn't one", "list_docs", product(map[string]any{"type": "screen"})},
		{"an ID that climbs to another route", "get_doc", map[string]any{"product": "hotel", "doc": "capability:../../tokens"}},
		{"a product that does", "get_status", map[string]any{"product": "../tokens?"}},
	} {
		if got, failed := a.use(s, tt.tool, tt.args); !failed {
			t.Errorf("%s = %.200s, want an error", tt.name, got)
		}
	}
}

// docqet:verifies capability:connect-an-assistant rule:nothing-only-an-agent-can-do
func TestAnAssistantChangesFeedbackAndUpdates(t *testing.T) {
	a := newAssistants(t, features{feedback: true, updates: true, assistants: true})
	s := a.connect(auth.AccessChange)
	does := func(tool string, args map[string]any, wants ...string) string {
		t.Helper()
		args["product"] = "hotel"
		got, failed := a.use(s, tool, args)
		for _, want := range wants {
			if failed || !strings.Contains(got, want) {
				t.Fatalf("%s = %s, want it to have %q", tool, got, want)
			}
		}
		var made struct {
			ID string `json:"id"`
		}
		_ = json.Unmarshal([]byte(got), &made)
		return made.ID
	}

	given := does("add_feedback", map[string]any{"project": "hotel-bookings", "from": "team", "words": "Splitting a bill takes too long", "type": "issue"}, "Splitting a bill")
	another := does("add_feedback", map[string]any{"project": "hotel-bookings", "from": "user", "words": "Let us split the bill"}, "Let us split")
	group := does("group_feedback", map[string]any{"name": "Bills", "feedback": []string{given, another}}, "Bills")
	does("rename_feedback_group", map[string]any{"id": group, "name": "Splitting bills"}, "Splitting bills")
	does("edit_feedback", map[string]any{"id": given, "docs": []string{"capability:check-out"}, "summary": "Slow bills"}, "capability:check-out", "Slow bills", `"type":"issue"`)

	release := does("draft_release", map[string]any{"project": "hotel-bookings", "name": "December"}, "December")
	update := does("draft_update", map[string]any{"project": "hotel-bookings", "kind": "new", "title": "Split a bill", "answers": []string{given}, "docs": []string{"capability:check-out"}}, "Split a bill", given)
	does("edit_update", map[string]any{"id": update, "body": "Between any number of guests."}, "any number", "Split a bill")
	does("publish_update", map[string]any{"id": update, "closeFeedback": true}, "publishedAt")
	does("list_feedback", map[string]any{}, `"closed":true`, `"total":2`)
	does("take_back_update", map[string]any{"id": update}, "Split a bill")
	does("edit_update", map[string]any{"id": update, "release": release}, release)
	does("edit_release", map[string]any{"id": release, "intro": "What's new"}, "What's new")
	does("publish_release", map[string]any{"id": release}, "publishedAt")
	does("take_back_release", map[string]any{"id": release}, "December")
	does("list_releases", map[string]any{}, "December")
	does("list_updates", map[string]any{}, "Split a bill")

	if got, failed := a.use(s, "draft_update", map[string]any{"product": "hotel", "project": "hotel-bookings", "kind": "new"}); !failed || !strings.Contains(got, "title") {
		t.Errorf("an update with no title = %s, want the API's own reason", got)
	}
}

// Who gave feedback, and what an app says about them, never goes to the
// company behind an assistant.
// docqet:verifies capability:connect-an-assistant
func TestAnAssistantIsntToldWhoGaveFeedback(t *testing.T) {
	a := newAssistants(t, features{feedback: true, assistants: true})
	r := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/products/hotel/feedback",
		strings.NewReader(`{"project":"hotel-bookings","from":"user","user":"guest-4411","words":"It's slow","type":"","summary":"","docs":[],"source":"CLI"}`))
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Sec-Fetch-Site", "same-origin")
	r.Header.Set("Authorization", "Bearer "+a.provider.Token(map[string]any{"sub": "ada", "email": "ada@example.com", "email_verified": true, "aud": oidctest.ClientID}))
	rec := httptest.NewRecorder()
	a.handler.ServeHTTP(rec, r)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), "guest-4411") {
		t.Fatalf("adding it = %d: %s", rec.Code, rec.Body)
	}
	got, failed := a.use(a.connect(auth.AccessChange), "list_feedback", map[string]any{"product": "hotel"})
	if failed || !strings.Contains(got, "It's slow") || strings.Contains(got, "guest-4411") || strings.Contains(got, "ada@example.com") {
		t.Errorf("list_feedback = %s, want the words, and nobody named", got)
	}
}

// docqet:verifies capability:connect-an-assistant
func TestAssistantsAreOffUnlessTurnedOn(t *testing.T) {
	a := newAssistants(t, features{feedback: true, updates: true})
	for _, at := range []string{"/mcp", "/auth/authorize", "/auth/assistant-token", "/.well-known/oauth-authorization-server"} {
		req := httptest.NewRequestWithContext(t.Context(), http.MethodPost, at, nil)
		rec := httptest.NewRecorder()
		a.handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotFound && rec.Code != http.StatusUnauthorized && rec.Code != http.StatusMethodNotAllowed || strings.Contains(rec.Header().Get("WWW-Authenticate"), "resource_metadata") {
			t.Errorf("%s = %d, want nothing there", at, rec.Code)
		}
	}
}

// docqet:verifies capability:connect-an-assistant rule:no-start-on-bad-configuration
func TestAssistantsNeedSignIn(t *testing.T) {
	t.Setenv("OIDC_ISSUER", "")
	t.Setenv("OIDC_ALLOW", "")
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "docqet.db"))
	root := &cli.Command{Name: "docqet", Commands: []*cli.Command{ServeCommand()}}
	if err := root.Run(t.Context(), []string{"docqet", "serve", "--feature-assistants-enabled"}); err == nil || !strings.Contains(err.Error(), "OIDC_ISSUER") {
		t.Errorf("serving assistants with no sign-in = %v, want it refused, saying what to set", err)
	}
}
