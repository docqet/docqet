package http

import (
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"
)

// docqet:verifies capability:read-the-api-reference component:api-docs
func TestTheReferenceIsServedWhole(t *testing.T) {
	h, err := NewDocsHandler()
	if err != nil {
		t.Fatal(err)
	}
	r := chi.NewRouter()
	h.RegisterRoutes(r)
	policy := ""
	get := func(path string) string {
		t.Helper()
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		if rec.Code != http.StatusOK {
			t.Fatalf("GET %s = %d, want 200", path, rec.Code)
		}
		policy = rec.Header().Get("Content-Security-Policy")
		return rec.Body.String()
	}

	page := get("/docs/api")
	if !strings.Contains(policy, "script-src 'self' ") || !strings.Contains(policy, "connect-src 'self'") {
		t.Errorf("Content-Security-Policy = %q, want scripts and requests kept to the server", policy)
	}
	// Everything the page loads is the server's own, so nobody else's script
	// runs with the reader's sign-in.
	loaded := regexp.MustCompile(`(?:src|href)="([^"]+)"`).FindAllStringSubmatch(page, -1)
	if len(loaded) != 3 {
		t.Errorf("the page loads %v, want Scalar, and the marks' script and styles", loaded)
	}
	for _, file := range loaded {
		if strings.Contains(file[1], "//") {
			t.Errorf("the page loads %s, want only the server's own files", file[1])
			continue
		}
		get("/docs/" + file[1])
	}
	if spec := get("/docs/openapi.yaml"); !strings.Contains(spec, "/products/{product}/projects/{project}/commits/{sha}") || strings.Contains(spec, "$ref: ./") {
		t.Error("the spec isn't the whole of it, in one document")
	}
}
