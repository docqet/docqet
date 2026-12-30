//go:build integration

package commands

import (
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/cache/noop"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/database/postgrestest"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

// A server on Postgres keeps states, feedback and updates there, and text with
// NUL characters in it, which Postgres refuses, is kept without them.
func TestRouterKeepsEverythingInPostgres(t *testing.T) {
	c := database.Config{Provider: database.Postgres, URL: postgrestest.New(t)}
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
	call := func(want int, method, target, body string) string {
		t.Helper()
		r := httptest.NewRequestWithContext(t.Context(), method, "/api/v1/products/hotel"+target, strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, r)
		if rec.Code != want {
			t.Fatalf("%s %s = %d, want %d: %s", method, target, rec.Code, want, rec.Body)
		}
		return rec.Body.String()
	}

	example, err := os.ReadFile("../../../examples/hotel-bookings/.docqet/state.json")
	if err != nil {
		t.Fatal(err)
	}
	call(http.StatusCreated, http.MethodPut, "/projects/hotel-bookings/commits/"+strings.Repeat("a", 40),
		`{"parents":[],"committedAt":"2026-12-01T09:00:00Z","state":`+string(example)+`}`)
	call(http.StatusCreated, http.MethodPost, "/feedback",
		`{"project":"hotel-bookings","from":"user","words":"It is \u0000slow","summary":"Slow\u0000 pages","user":"u\u00001"}`)
	call(http.StatusCreated, http.MethodPost, "/updates",
		`{"project":"hotel-bookings","kind":"fixed","title":"Faster\u0000 pages","body":"Much\u0000 faster"}`)

	feedback, updates := call(http.StatusOK, http.MethodGet, "/feedback", ""), call(http.StatusOK, http.MethodGet, "/updates", "")
	for _, want := range []string{"It is slow", "Slow pages", `"u1"`} {
		if !strings.Contains(feedback, want) {
			t.Errorf("feedback has no %q: %s", want, feedback)
		}
	}
	for _, want := range []string{"Faster pages", "Much faster"} {
		if !strings.Contains(updates, want) {
			t.Errorf("updates have no %q: %s", want, updates)
		}
	}
}
