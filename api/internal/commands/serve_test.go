package commands

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/cache/noop"
	settings "github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

// docqet:verifies mechanism:oidc-authentication
func TestRouterWithSignInLeavesOnlyTheProbeOpen(t *testing.T) {
	provider := oidctest.New(t)
	authn, err := auth.New(context.Background(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret,
		PublicURL: "https://docqet.example.com",
	})
	if err != nil {
		t.Fatal(err)
	}
	// Neither path reads the database, so it needs no tables.
	config := database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")}
	db, err := database.Open(t.Context(), config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, config.Provider, noop.NewProvider(), nil, authn, nil, settings.Config{}, features{})
	if err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]int{
		"/api/v1/readyz":   http.StatusOK,
		"/api/v1/products": http.StatusUnauthorized,
	} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil))
		if rec.Code != want {
			t.Errorf("GET %s with no token = %d, want %d", path, rec.Code, want)
		}
	}
}

// docqet:verifies mechanism:oidc-authentication rule:feedback-needs-no-sign-in
func TestOnlyWhatAppsDoIsOutsideSignIn(t *testing.T) {
	provider := oidctest.New(t)
	authn, err := auth.New(context.Background(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret,
		PublicURL: "https://docqet.example.com",
	})
	if err != nil {
		t.Fatal(err)
	}
	// Each is answered before the database is read, so it needs no tables.
	c := database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")}
	db, err := database.Open(t.Context(), c)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, c.Provider, noop.NewProvider(), memory.NewProvider(), authn, nil, settings.Config{}, features{feedback: true, updates: true})
	if err != nil {
		t.Fatal(err)
	}
	for _, tt := range []struct {
		name, method, target string
		want                 int
	}{
		{"giving it, with no app's key", http.MethodPost, "/api/v1/products/h/projects/p/feedback", http.StatusForbidden},
		{"reading where it's given", http.MethodGet, "/api/v1/products/h/projects/p/feedback", http.StatusUnauthorized},
		{"listing it", http.MethodGet, "/api/v1/products/h/feedback", http.StatusUnauthorized},
		{"adding it as the team", http.MethodPost, "/api/v1/products/h/feedback", http.StatusUnauthorized},
		{"uploading a file", http.MethodPost, "/api/v1/products/h/objects", http.StatusUnauthorized},
		{"what a file is", http.MethodGet, "/api/v1/products/h/objects/1", http.StatusUnauthorized},
		{"a file, as the team", http.MethodGet, "/api/v1/products/h/objects/1/content", http.StatusUnauthorized},
		{"deleting a file", http.MethodDelete, "/api/v1/products/h/objects/1", http.StatusUnauthorized},
		{"sorting it", http.MethodPatch, "/api/v1/products/h/feedback/1", http.StatusUnauthorized},
		{"grouping it", http.MethodPost, "/api/v1/products/h/feedback-groups", http.StatusUnauthorized},
		{"another route, with slashes escaped to look like giving it", http.MethodPost, "/api/v1/products/h%2Fprojects%2Fp/feedback", http.StatusUnauthorized},
		{"reading published updates, with no app's key", http.MethodGet, "/api/v1/products/h/projects/p/updates", http.StatusForbidden},
		{"a file on one, with no app's key", http.MethodGet, "/api/v1/products/h/projects/p/objects/1/content", http.StatusForbidden},
		{"listing every update", http.MethodGet, "/api/v1/products/h/updates", http.StatusUnauthorized},
		{"drafting one", http.MethodPost, "/api/v1/products/h/updates", http.StatusUnauthorized},
		{"publishing one", http.MethodPost, "/api/v1/products/h/updates/1/publish", http.StatusUnauthorized},
		{"putting a file on one", http.MethodPost, "/api/v1/products/h/updates/1/files", http.StatusUnauthorized},
		{"listing releases", http.MethodGet, "/api/v1/products/h/releases", http.StatusUnauthorized},
		{"another route, with slashes escaped to look like reading them", http.MethodGet, "/api/v1/products/h%2Fprojects%2Fp/updates", http.StatusUnauthorized},
		{"sending a state", http.MethodPut, "/api/v1/products/h/projects/p/commits/c", http.StatusUnauthorized},
		{"anything else in the API", http.MethodGet, "/api/v1/products", http.StatusUnauthorized},
		{"the UI", http.MethodGet, "/feedback", http.StatusSeeOther},
	} {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), tt.method, tt.target, nil))
			if rec.Code != tt.want {
				t.Errorf("%s %s with no token = %d, want %d", tt.method, tt.target, rec.Code, tt.want)
			}
		})
	}
}

// Every route the server has is tried, so one added later that a tool
// shouldn't reach is caught here.
// docqet:verifies rule:a-tool-does-only-what-was-allowed
func TestAToolReachesOnlyWhatItWasAllowed(t *testing.T) {
	provider := oidctest.New(t)
	authn, err := auth.New(t.Context(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret,
		PublicURL: "https://docqet.example.com",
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
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, c.Provider, noop.NewProvider(), memory.NewProvider(), authn, nil, settings.Config{}, features{feedback: true, updates: true})
	if err != nil {
		t.Fatal(err)
	}

	tokens := services.NewTokenService(sqlite.NewTokenRepository(db), authn)
	issue := func(access auth.Access) string {
		sum := sha256.Sum256([]byte("verifier"))
		code, err := tokens.Allow(t.Context(), services.TokenRequest{Name: "tool", Access: access, Days: 1, Challenge: base64.RawURLEncoding.EncodeToString(sum[:])}, auth.Identity{Issuer: provider.URL(), Subject: "ada"}, "")
		if err != nil {
			t.Fatal(err)
		}
		secret, _, err := tokens.Redeem(t.Context(), code, "verifier", "")
		if err != nil {
			t.Fatal(err)
		}
		return secret
	}
	look, change := issue(auth.AccessLook), issue(auth.AccessChange)

	// Feedback, updates and their files are all a tool can be let change.
	changeable := regexp.MustCompile(`^/api/v1/products/\{product\}/(feedback|feedback-groups|updates|releases|objects)(/|$)`)
	changes := 0
	err = chi.Walk(h.(chi.Routes), func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		read := method == http.MethodGet || method == http.MethodHead
		own := strings.HasPrefix(route, "/api/v1/tokens")
		// An app gives feedback with its key, not a token.
		app := method == http.MethodPost && route == "/api/v1/products/{product}/projects/{project}/feedback"
		if !strings.HasPrefix(route, "/api/v1/") || app || read && !own {
			return nil
		}
		changes++
		target := regexp.MustCompile(`\{[^}]*\}`).ReplaceAllString(route, "x")
		for token, allowed := range map[string]bool{look: false, change: changeable.MatchString(route)} {
			req := httptest.NewRequestWithContext(t.Context(), method, target, nil)
			req.Header.Set("Authorization", "Bearer "+token)
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if refused := rec.Code == http.StatusForbidden; refused == allowed {
				t.Errorf("%s %s, with a token that may change feedback and updates: %t = %d, want it refused: %t", method, route, token == change, rec.Code, !allowed)
			}
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if changes < 20 {
		t.Errorf("tried %d routes, want all of them", changes)
	}
}
