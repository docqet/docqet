package login_test

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/database"
	httphandlers "github.com/docqet/docqet/api/internal/handlers/http"
	"github.com/docqet/docqet/api/internal/login"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/services"
)

// server is a Docqet server's sign-in routes, through provider.
func server(t *testing.T, provider *oidctest.Issuer) string {
	t.Helper()
	srv := httptest.NewUnstartedServer(nil)
	a, err := auth.New(context.Background(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret,
		PublicURL: "http://" + srv.Listener.Addr().String(),
	})
	if err != nil {
		t.Fatal(err)
	}
	db, err := database.Open(t.Context(), database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, database.SQLite); err != nil {
		t.Fatal(err)
	}
	log := slog.New(slog.DiscardHandler)
	tokens := services.NewTokenService(sqlite.NewTokenRepository(db), a)
	h := httphandlers.NewAuthHandler(log, a, tokens)
	r := chi.NewRouter()
	r.Use(h.Middleware)
	h.RegisterRoutes(r)
	r.Route("/api/v1", func(api chi.Router) {
		httphandlers.NewTokensHandler(log, tokens).RegisterRoutes(api.With(h.OnlyInPerson))
	})
	srv.Config.Handler = r
	srv.Start()
	t.Cleanup(srv.Close)
	return srv.URL
}

var noRedirects = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

// send sends a request through c, ending with the test, and returns where it
// was sent on to, with the cookies it was given.
func send(t *testing.T, c *http.Client, method, u string, form url.Values, cookies ...*http.Cookie) (string, []*http.Cookie, error) {
	req, err := http.NewRequestWithContext(t.Context(), method, u, strings.NewReader(form.Encode()))
	if err != nil {
		return "", nil, err
	}
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.Header.Set("Sec-Fetch-Site", "same-origin")
	}
	for _, c := range cookies {
		req.AddCookie(c)
	}
	resp, err := c.Do(req)
	if err != nil {
		return "", nil, err
	}
	_ = resp.Body.Close()
	return resp.Header.Get("Location"), resp.Cookies(), nil
}

// browser does what a person's browser does with the URL the CLI opens:
// allows what the page asks, signs in at the provider, and comes back through
// the server to the CLI.
func browser(t *testing.T, provider *oidctest.Issuer) func(string) {
	return func(page string) {
		go func() {
			at, _ := url.Parse(page)
			form := at.Query()
			at.RawQuery = ""
			to, cookies, err := send(t, noRedirects, http.MethodPost, at.String(), form)
			if err != nil {
				t.Error(err)
				return
			}
			signIn, _ := url.Parse(to)
			q := signIn.Query()
			code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce")})
			at.Path, at.RawQuery = "/auth/callback", url.Values{"state": {q.Get("state")}, "code": {code}}.Encode()
			if to, _, err = send(t, noRedirects, http.MethodGet, at.String(), nil, cookies...); err != nil {
				t.Error(err)
				return
			}
			if _, _, err = send(t, http.DefaultClient, http.MethodGet, to, nil); err != nil {
				t.Error(err)
			}
		}()
	}
}

// docqet:verifies capability:sign-in capability:sign-out
func TestSignInAndOut(t *testing.T) {
	provider := oidctest.New(t)
	srv := server(t, provider)
	store := &login.Store{Dir: t.TempDir()}
	ctx := context.Background()

	first, err := store.SignIn(ctx, srv, client.New(srv, nil), browser(t, provider))
	if err != nil {
		t.Fatal(err)
	}
	l, err := store.SignIn(ctx, srv, client.New(srv, nil), browser(t, provider))
	if err != nil {
		t.Fatal(err)
	}
	token, err := store.Credentials(srv, "")(ctx)
	if err != nil || token == "" || token != l.Token || token == first.Token {
		t.Fatalf("Credentials = %q, %v, want the last sign-in's token", token, err)
	}
	signedIn := client.New(srv, store.Credentials(srv, ""))
	if tokens, err := signedIn.ListTokens(ctx); err != nil || len(tokens) != 1 || !tokens[0].Current || tokens[0].Access != "all" {
		t.Fatalf("signed in twice, the tokens = %+v, %v, want only the last", tokens, err)
	}

	if err := store.SignOut(ctx, srv); err != nil {
		t.Fatal(err)
	}
	if token, err := store.Credentials(srv, "")(ctx); err != nil || token != "" {
		t.Fatalf("Credentials after signing out = %q, %v, want none", token, err)
	}
	copied := client.New(srv, store.Credentials(srv, l.Token))
	if _, err := copied.ListTokens(ctx); !errors.Is(err, client.ErrUnauthenticated) {
		t.Fatalf("a copy of the sign-in, after signing out: %v, want it refused", err)
	}
}

// docqet:verifies capability:let-a-tool-act-for-you
func TestAllowKeepsNoSignIn(t *testing.T) {
	provider := oidctest.New(t)
	srv := server(t, provider)
	got, err := login.Allow(context.Background(), client.New(srv, nil), client.TokenRequest{Name: "nightly report", Access: "look", Days: 30}, browser(t, provider))
	if err != nil || got.Secret == "" || got.Name != "nightly report" || got.Access != "look" {
		t.Fatalf("Allow = %+v, %v, want a token that can look", got, err)
	}
}

// A sign-in kept from before the server issued tokens, and one that's run
// out, say to sign in again.
// docqet:verifies capability:sign-in
func TestASignInThatHasRunOutSaysSo(t *testing.T) {
	const srv = "https://docqet.example.com"
	for name, l := range map[string]login.Login{
		"from before tokens": {Server: srv},
		"run out":            {Server: srv, Token: "dqt_old", ExpiresAt: time.Now().Add(-time.Minute)},
	} {
		store := &login.Store{Dir: t.TempDir()}
		if err := store.Save(l); err != nil {
			t.Fatal(err)
		}
		if _, err := store.Credentials(srv, "")(context.Background()); !errors.Is(err, login.ErrNotSignedIn) {
			t.Errorf("%s: %v, want ErrNotSignedIn", name, err)
		}
	}
}

// docqet:verifies capability:programmatic-access
func TestCredentialsPreferAGivenToken(t *testing.T) {
	store := &login.Store{Dir: t.TempDir()}
	const srv = "https://docqet.example.com"
	if err := store.Save(login.Login{Server: srv, Token: "stored", ExpiresAt: time.Now().Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	if got, _ := store.Credentials(srv+"/", "given")(context.Background()); got != "given" {
		t.Fatalf("with a token given, Credentials = %q, want it", got)
	}
	if got, _ := store.Credentials(srv+"/", "")(context.Background()); got != "stored" {
		t.Fatalf("with none given, Credentials = %q, want the stored sign-in", got)
	}
	if got, _ := store.Credentials("https://another.example.com", "")(context.Background()); got != "" {
		t.Fatalf("for another server, Credentials = %q, want none", got)
	}
}
