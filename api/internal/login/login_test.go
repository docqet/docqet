package login_test

import (
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"sync"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/client"
	httphandlers "github.com/docqet/docqet/api/internal/handlers/http"
	"github.com/docqet/docqet/api/internal/login"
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
	r := chi.NewRouter()
	httphandlers.NewAuthHandler(slog.New(slog.DiscardHandler), a).RegisterRoutes(r)
	srv.Config.Handler = r
	srv.Start()
	t.Cleanup(srv.Close)
	return srv.URL
}

var noRedirects = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

// get GETs u through c, ending with the test, and says where it was sent
// on to.
func get(t *testing.T, c *http.Client, u string) (string, error) {
	req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, u, nil)
	if err != nil {
		return "", err
	}
	resp, err := c.Do(req)
	if err != nil {
		return "", err
	}
	_ = resp.Body.Close()
	return resp.Header.Get("Location"), nil
}

// browser does what a person's browser does with the sign-in URL: follows
// it to the provider, signs in there, and comes back through the server to
// the CLI.
func browser(t *testing.T, provider *oidctest.Issuer) func(string) {
	return func(signIn string) {
		go func() {
			to, err := get(t, noRedirects, signIn)
			if err != nil {
				t.Error(err)
				return
			}
			at, _ := url.Parse(to)
			q := at.Query()
			code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce")})
			back, _ := url.Parse(signIn)
			back.Path, back.RawQuery = "/auth/callback", url.Values{"state": {q.Get("state")}, "code": {code}}.Encode()
			if to, err = get(t, noRedirects, back.String()); err != nil {
				t.Error(err)
				return
			}
			if _, err = get(t, http.DefaultClient, to); err != nil {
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

	l, err := store.SignIn(context.Background(), srv, client.New(srv, nil), browser(t, provider))
	if err != nil {
		t.Fatal(err)
	}
	if l.IDToken == "" || l.RefreshToken == "" {
		t.Fatalf("signed in with %+v, want an ID token and a refresh token", l)
	}
	token, err := store.Credentials(srv, "")(context.Background())
	if err != nil || token != l.IDToken {
		t.Fatalf("Credentials = %q, %v, want the stored ID token", token, err)
	}

	if err := store.SignOut(context.Background(), srv, client.New(srv, nil)); err != nil {
		t.Fatal(err)
	}
	if got := provider.Revoked(); len(got) != 1 || got[0] != l.RefreshToken {
		t.Fatalf("revoked %v, want the refresh token", got)
	}
	if token, err := store.Credentials(srv, "")(context.Background()); err != nil || token != "" {
		t.Fatalf("Credentials after signing out = %q, %v, want none", token, err)
	}
}

// docqet:verifies capability:programmatic-access
func TestCredentialsPreferAGivenToken(t *testing.T) {
	store := &login.Store{Dir: t.TempDir()}
	const srv = "https://docqet.example.com"
	if err := store.Save(login.Login{Server: srv, Tokens: client.Tokens{IDToken: "stored", Expiry: time.Now().Add(time.Hour)}}); err != nil {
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

// docqet:verifies mechanism:oidc-authentication
func TestRenewingAtOnceRedeemsTheRefreshTokenOnce(t *testing.T) {
	provider := oidctest.New(t)
	provider.Rotate = true
	srv := server(t, provider)
	store := &login.Store{Dir: t.TempDir()}
	provider.SetClaims("first", map[string]any{"sub": "ada", "aud": oidctest.ClientID})
	if err := store.Save(login.Login{Server: srv, Tokens: client.Tokens{IDToken: "expired", RefreshToken: "first", Expiry: time.Now().Add(-time.Minute)}}); err != nil {
		t.Fatal(err)
	}

	var wg sync.WaitGroup
	errs := make(chan error, 5)
	for range 5 {
		wg.Go(func() {
			_, err := store.Token(context.Background(), srv, client.New(srv, nil))
			errs <- err
		})
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatalf("renewing at once: %v", err)
		}
	}
	if provider.Refreshes != 1 {
		t.Fatalf("the refresh token was redeemed %d times, want once", provider.Refreshes)
	}
}
