package http

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
)

func TestVersionHandlerReportsTheVersionItWasGiven(t *testing.T) {
	r := chi.NewRouter()
	NewVersionHandler("v1.2.0", false, false).RegisterRoutes(r)

	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/version", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	if got, want := strings.TrimSpace(rec.Body.String()), `{"version":"v1.2.0"}`; got != want {
		t.Errorf("body = %s, want %s", got, want)
	}
}
