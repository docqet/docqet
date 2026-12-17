package http

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
)

const testPublicURL = "https://docqet.example.com"

// signInServer is a router with sign-in on, through provider, behind which
// every route answers 200.
func signInServer(t *testing.T, provider *oidctest.Issuer, allow string) http.Handler {
	t.Helper()
	a, err := auth.New(context.Background(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret,
		PublicURL: testPublicURL, Allow: allow,
	})
	if err != nil {
		t.Fatal(err)
	}
	h := NewAuthHandler(slog.New(slog.DiscardHandler), a)
	r := chi.NewRouter()
	r.Use(h.Middleware)
	h.RegisterRoutes(r)
	ok := func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) }
	r.Get("/api/v1/readyz", ok)
	r.Get("/api/v1/readyz/more", ok)
	r.Get("/api/v1/products", ok)
	r.Put("/api/v1/products/h/projects/p/commits/c", ok)
	r.Get("/*", ok)
	return r
}

func serve(h http.Handler, method, target string, mod func(*http.Request)) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, target, nil)
	if mod != nil {
		mod(req)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func bearer(token string) func(*http.Request) {
	return func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+token) }
}

func cookie(token string) func(*http.Request) {
	return func(r *http.Request) { r.AddCookie(&http.Cookie{Name: idCookie, Value: token}) }
}

func person(provider *oidctest.Issuer) string {
	return provider.Token(map[string]any{"sub": "ada", "aud": oidctest.ClientID})
}

// docqet:verifies mechanism:oidc-authentication capability:sign-in capability:programmatic-access
func TestMiddlewareLetsInOnlyWithAToken(t *testing.T) {
	provider := oidctest.New(t)
	srv := signInServer(t, provider, "")
	tests := []struct {
		name, method, target string
		mod                  func(*http.Request)
		want                 int
	}{
		{"the readiness probe is open", http.MethodGet, "/api/v1/readyz", nil, http.StatusOK},
		{"only the readiness probe is open", http.MethodGet, "/api/v1/readyz/more", nil, http.StatusUnauthorized},
		{"the API without a token", http.MethodGet, "/api/v1/products", nil, http.StatusUnauthorized},
		{"the API with a bearer token", http.MethodGet, "/api/v1/products", bearer(person(provider)), http.StatusOK},
		{"the API with the cookie, from the UI", http.MethodGet, "/api/v1/products", cookie(person(provider)), http.StatusOK},
		{"sending states with a bearer token", http.MethodPut, "/api/v1/products/h/projects/p/commits/c", bearer(person(provider)), http.StatusOK},
		{"sending states with only the cookie", http.MethodPut, "/api/v1/products/h/projects/p/commits/c", cookie(person(provider)), http.StatusUnauthorized},
		{"a page without a token goes to sign in", http.MethodGet, "/capabilities?x=1", nil, http.StatusSeeOther},
		{"a page with the cookie", http.MethodGet, "/capabilities", cookie(person(provider)), http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := serve(srv, tt.method, tt.target, tt.mod)
			if rec.Code != tt.want {
				t.Fatalf("%s %s = %d, want %d: %s", tt.method, tt.target, rec.Code, tt.want, rec.Body)
			}
		})
	}

	t.Run("the page asked for is where sign-in returns", func(t *testing.T) {
		rec := serve(srv, http.MethodGet, "/capabilities?x=1", nil)
		if got, want := rec.Header().Get("Location"), "/auth/sign-in?return="+url.QueryEscape("/capabilities?x=1"); got != want {
			t.Fatalf("Location = %q, want %q", got, want)
		}
	})
}

// docqet:verifies mechanism:oidc-authentication
func TestMiddlewareForUITakesTheCookieOnlyFromItsOwnPages(t *testing.T) {
	provider := oidctest.New(t)
	a, err := auth.New(context.Background(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret, PublicURL: testPublicURL,
	})
	if err != nil {
		t.Fatal(err)
	}
	var from auth.Identity
	srv := NewAuthHandler(slog.New(slog.DiscardHandler), a).MiddlewareForUI(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		from, _ = auth.IdentityFrom(r.Context())
	}))
	sent := func(name, value string) func(*http.Request) {
		return func(r *http.Request) {
			cookie(person(provider))(r)
			if name != "" {
				r.Header.Set(name, value)
			}
		}
	}
	for _, tt := range []struct {
		name string
		mod  func(*http.Request)
		want int
	}{
		{"its own page", sent("Sec-Fetch-Site", "same-origin"), http.StatusOK},
		{"its own page, in a browser that says only its origin", sent("Origin", testPublicURL), http.StatusOK},
		{"a neighboring site", sent("Sec-Fetch-Site", "same-site"), http.StatusUnauthorized},
		{"another site", sent("Sec-Fetch-Site", "cross-site"), http.StatusUnauthorized},
		{"another site, in a browser that says only its origin", sent("Origin", "https://desk.example.com"), http.StatusUnauthorized},
		{"nothing saying where it's from", sent("", ""), http.StatusUnauthorized},
		{"a bearer token, from anywhere", bearer(person(provider)), http.StatusOK},
		{"its own page, signed out", func(r *http.Request) { r.Header.Set("Sec-Fetch-Site", "same-origin") }, http.StatusUnauthorized},
	} {
		t.Run(tt.name, func(t *testing.T) {
			from = auth.Identity{}
			rec := serve(srv, http.MethodPatch, testPublicURL+"/api/v1/products/h/feedback/1", tt.mod)
			if rec.Code != tt.want {
				t.Fatalf("a change from %s = %d, want %d", tt.name, rec.Code, tt.want)
			}
			if tt.want == http.StatusOK && from.Subject != "ada" {
				t.Errorf("it's from %q, want ada", from.Subject)
			}
		})
	}
}

func TestOpenServerLetsEveryoneIn(t *testing.T) {
	h := NewAuthHandler(slog.New(slog.DiscardHandler), nil)
	r := chi.NewRouter()
	r.Use(h.Middleware)
	h.RegisterRoutes(r)
	r.Get("/api/v1/products", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	if rec := serve(r, http.MethodGet, "/api/v1/products", nil); rec.Code != http.StatusOK {
		t.Fatalf("an open server's API = %d, want 200", rec.Code)
	}
	if rec := serve(r, http.MethodGet, "/auth/cli", nil); rec.Code != http.StatusNotFound {
		t.Fatalf("an open server's sign-in = %d, want 404", rec.Code)
	}
}

// docqet:verifies capability:sign-in capability:sign-out
func TestBrowserSignIn(t *testing.T) {
	provider := oidctest.New(t)
	srv := signInServer(t, provider, "")

	start := func(t *testing.T, ret string) (*http.Cookie, url.Values) {
		t.Helper()
		rec := serve(srv, http.MethodGet, "/auth/login?return="+url.QueryEscape(ret), nil)
		if rec.Code != http.StatusFound {
			t.Fatalf("/auth/login = %d, want 302", rec.Code)
		}
		to, _ := url.Parse(rec.Header().Get("Location"))
		return rec.Result().Cookies()[0], to.Query()
	}
	callback := func(login *http.Cookie, q url.Values, code string) *httptest.ResponseRecorder {
		return serve(srv, http.MethodGet, "/auth/callback?"+url.Values{"state": {q.Get("state")}, "code": {code}}.Encode(),
			func(r *http.Request) { r.AddCookie(login) })
	}

	t.Run("signs in, keeps the ID token in a cookie, and goes back", func(t *testing.T) {
		login, q := start(t, "/capabilities/deposits")
		code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce")})
		rec := callback(login, q, code)
		if rec.Code != http.StatusSeeOther || rec.Header().Get("Location") != "/capabilities/deposits" {
			t.Fatalf("/auth/callback = %d to %q, want 303 to /capabilities/deposits: %s", rec.Code, rec.Header().Get("Location"), rec.Body)
		}
		id := findCookie(rec.Result().Cookies(), idCookie)
		if id == nil || !id.HttpOnly || !id.Secure {
			t.Fatalf("docqet_id = %+v, want an HttpOnly, Secure cookie", id)
		}
		if !id.Expires.IsZero() || id.MaxAge != 0 {
			t.Fatalf("docqet_id = %+v, want it kept until the browser closes, so a token that runs out renews without the sign-in page", id)
		}
		if got := serve(srv, http.MethodGet, "/api/v1/products", cookie(id.Value)); got.Code != http.StatusOK {
			t.Fatalf("the API with the new cookie = %d, want 200", got.Code)
		}

		out := serve(srv, http.MethodGet, "/auth/logout", cookie(id.Value))
		if gone := findCookie(out.Result().Cookies(), idCookie); gone == nil || gone.MaxAge >= 0 {
			t.Fatalf("/auth/logout's docqet_id = %+v, want it cleared", gone)
		}
		if out.Code != http.StatusOK || out.Header().Get("Location") != "" {
			t.Fatalf("/auth/logout = %d to %q, want a page that stays, so the provider doesn't sign the person straight back in", out.Code, out.Header().Get("Location"))
		}
		if body := out.Body.String(); !strings.Contains(body, "signed out of Docqet") || !strings.Contains(body, `href="/auth/login?return=%2f"`) {
			t.Fatalf("/auth/logout's page = %s, want the sign-in page, saying they're signed out", body)
		}
	})

	t.Run("a return path to another site goes home instead", func(t *testing.T) {
		for _, ret := range []string{"//evil.example.com", "/\\evil.example.com", "/\t/evil.example.com", "/\n/evil.example.com", "https://evil.example.com", "evil.example.com"} {
			login, q := start(t, ret)
			code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce")})
			if rec := callback(login, q, code); rec.Header().Get("Location") != "/" {
				t.Errorf("returning to %q, Location = %q, want /", ret, rec.Header().Get("Location"))
			}
		}
	})

	t.Run("a nonce other than sign-in's is refused", func(t *testing.T) {
		login, q := start(t, "/")
		code := provider.Code(q.Get("code_challenge"), map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": "another"})
		if rec := callback(login, q, code); rec.Code != http.StatusUnauthorized {
			t.Fatalf("/auth/callback = %d, want 401", rec.Code)
		}
	})

	t.Run("a state other than the cookie's is refused", func(t *testing.T) {
		login, q := start(t, "/")
		q.Set("state", "forged")
		if rec := callback(login, q, "x"); rec.Code != http.StatusBadRequest {
			t.Fatalf("/auth/callback = %d, want 400", rec.Code)
		}
	})
}

// docqet:verifies capability:sign-in
func TestSignInPage(t *testing.T) {
	provider := oidctest.New(t)
	srv := signInServer(t, provider, "")
	ret := "/capabilities?x=1"

	t.Run("without a sign-in, shows the page, with a button to the provider", func(t *testing.T) {
		rec := serve(srv, http.MethodGet, "/auth/sign-in?return="+url.QueryEscape(ret), nil)
		if rec.Code != http.StatusOK || !strings.HasPrefix(rec.Header().Get("Content-Type"), "text/html") {
			t.Fatalf("/auth/sign-in = %d, %s, want the page", rec.Code, rec.Header().Get("Content-Type"))
		}
		body := rec.Body.String()
		if !strings.Contains(body, "Sign in with 127.0.0.1") {
			t.Errorf("the page doesn't name the provider by its host: %s", body)
		}
		if want := `href="/auth/login?return=` + url.QueryEscape(ret) + `"`; !strings.Contains(strings.ToLower(body), strings.ToLower(want)) {
			t.Errorf("the page's button isn't %s: %s", want, body)
		}
		if strings.Contains(body, "signed out") {
			t.Errorf("the page says they've signed out, when they haven't: %s", body)
		}
		if !strings.Contains(rec.Header().Get("Content-Security-Policy"), "frame-ancestors 'none'") {
			t.Errorf("Content-Security-Policy = %q, want the page never framed", rec.Header().Get("Content-Security-Policy"))
		}
	})

	t.Run("with a sign-in that ran out, renews it without the page", func(t *testing.T) {
		expired := provider.Token(map[string]any{"sub": "ada", "aud": oidctest.ClientID, "exp": 1})
		rec := serve(srv, http.MethodGet, "/auth/sign-in?return="+url.QueryEscape(ret), cookie(expired))
		if got, want := rec.Header().Get("Location"), "/auth/login?return="+url.QueryEscape(ret); rec.Code != http.StatusSeeOther || got != want {
			t.Fatalf("/auth/sign-in = %d to %q, want 303 to %q", rec.Code, got, want)
		}
	})

	t.Run("a return path to another site goes home instead", func(t *testing.T) {
		rec := serve(srv, http.MethodGet, "/auth/sign-in?return="+url.QueryEscape("//evil.example.com"), nil)
		if !strings.Contains(rec.Body.String(), `href="/auth/login?return=%2f"`) {
			t.Fatalf("the page's button = %s, want it to come back home", rec.Body)
		}
	})
}

func TestProviderFor(t *testing.T) {
	tests := []struct{ issuer, name, logo string }{
		{"https://accounts.google.com", "Google", "google"},
		{"https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0", "Microsoft", "microsoft"},
		{"https://acme.okta.com/oauth2/default", "Okta", "okta"},
		{"https://acme.eu.auth0.com/", "Auth0", "auth0"},
		{"https://gitlab.com", "GitLab", "gitlab"},
		{"https://acme.fusionauth.io", "FusionAuth", "fusionauth"},
		{"https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_abc123", "Amazon Cognito", "cognito"},
		{"https://acme.onelogin.com/oidc/2", "OneLogin", "key"},
		{"https://auth.pingone.eu/c2c2b4f8-0000-0000-0000-000000000000/as", "PingOne", "key"},
		{"https://oauth.id.jumpcloud.com/", "JumpCloud", "jumpcloud"},
		{"https://acme-abc.zitadel.cloud", "ZITADEL", "zitadel"},
		{"https://sso.acme.com/realms/staff", "Keycloak", "keycloak"},
		{"https://id.acme.com/application/o/docqet/", "authentik", "authentik"},
		{"https://login.acme.com", "login.acme.com", "key"},
		{"https://notokta.com", "notokta.com", "key"},
	}
	for _, tt := range tests {
		t.Run(tt.issuer, func(t *testing.T) {
			got := providerFor(tt.issuer)
			if got.Name != tt.name || got.Logo != logo(tt.logo) {
				t.Fatalf("providerFor(%q) = %q, want %q with the %s logo", tt.issuer, got.Name, tt.name, tt.logo)
			}
		})
	}
	for _, p := range knownProviders {
		logo(p.logo) // panics if its file is missing
	}
}

// docqet:verifies capability:sign-in capability:sign-out
func TestCLISignIn(t *testing.T) {
	provider := oidctest.New(t)
	group := fmt.Sprintf(`[{"iss": %q, "groups": "docqet-users"}]`, provider.URL())
	srv := signInServer(t, provider, group)

	verifier := "a-verifier-long-enough-for-pkce-0123456789abcdef"
	sum := sha256.Sum256([]byte(verifier))
	challenge := base64.RawURLEncoding.EncodeToString(sum[:])

	rec := serve(srv, http.MethodGet, "/auth/cli?"+url.Values{"port": {"4321"}, "state": {"s1"}, "nonce": {"n1"}, "code_challenge": {challenge}}.Encode(), nil)
	if rec.Code != http.StatusFound {
		t.Fatalf("/auth/cli = %d, want 302: %s", rec.Code, rec.Body)
	}
	to, _ := url.Parse(rec.Header().Get("Location"))
	q := to.Query()
	if q.Get("code_challenge") != challenge || q.Get("access_type") != "offline" || !strings.Contains(q.Get("scope"), "offline_access") {
		t.Fatalf("the provider's sign-in = %s, want the CLI's challenge, asking for a refresh token", to)
	}

	claims := map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": q.Get("nonce"), "groups": []string{"docqet-users"}}
	code := provider.Code(q.Get("code_challenge"), claims)
	back := serve(srv, http.MethodGet, "/auth/callback?"+url.Values{"state": {q.Get("state")}, "code": {code}}.Encode(), nil)
	if loc := back.Header().Get("Location"); loc != "http://127.0.0.1:4321/callback?code="+code+"&state=s1" {
		t.Fatalf("/auth/callback sent the CLI's code to %q", loc)
	}

	token := func(verifier string) *httptest.ResponseRecorder {
		body, _ := json.Marshal(TokenRequest{Code: code, Verifier: verifier, Nonce: "n1"})
		return serve(srv, http.MethodPost, "/auth/token", func(r *http.Request) { r.Body = io.NopCloser(bytes.NewReader(body)) })
	}
	if got := token("someone-elses-verifier-0123456789abcdef0123456789"); got.Code != http.StatusUnauthorized {
		t.Fatalf("/auth/token with another verifier = %d, want 401", got.Code)
	}
	code = provider.Code(challenge, claims)
	got := token(verifier)
	if got.Code != http.StatusOK {
		t.Fatalf("/auth/token = %d, want 200: %s", got.Code, got.Body)
	}
	var tokens auth.Tokens
	if err := json.Unmarshal(got.Body.Bytes(), &tokens); err != nil || tokens.IDToken == "" || tokens.RefreshToken == "" {
		t.Fatalf("/auth/token = %s, want an ID token and a refresh token", got.Body)
	}

	refresh := func() *httptest.ResponseRecorder {
		body, _ := json.Marshal(RefreshRequest{RefreshToken: tokens.RefreshToken})
		return serve(srv, http.MethodPost, "/auth/refresh", func(r *http.Request) { r.Body = io.NopCloser(bytes.NewReader(body)) })
	}
	if got := refresh(); got.Code != http.StatusOK {
		t.Fatalf("/auth/refresh = %d, want 200: %s", got.Code, got.Body)
	}
	t.Run("renewing checks the allow rules again", func(t *testing.T) {
		provider.SetClaims(tokens.RefreshToken, map[string]any{"sub": "ada", "aud": oidctest.ClientID, "groups": []string{"left"}})
		if got := refresh(); got.Code != http.StatusForbidden {
			t.Fatalf("/auth/refresh after leaving the group = %d, want 403", got.Code)
		}
	})

	t.Run("signing out revokes the refresh token", func(t *testing.T) {
		body, _ := json.Marshal(RefreshRequest{RefreshToken: tokens.RefreshToken})
		got := serve(srv, http.MethodPost, "/auth/revoke", func(r *http.Request) { r.Body = io.NopCloser(bytes.NewReader(body)) })
		if got.Code != http.StatusNoContent || len(provider.Revoked()) != 1 {
			t.Fatalf("/auth/revoke = %d, revoked %v", got.Code, provider.Revoked())
		}
	})
}

func findCookie(cookies []*http.Cookie, name string) *http.Cookie {
	for _, c := range cookies {
		if c.Name == name {
			return c
		}
	}
	return nil
}
