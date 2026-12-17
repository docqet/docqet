package commands

import (
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/database"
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
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, config.Provider, authn, false)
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
