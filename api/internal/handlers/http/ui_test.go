package http

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func TestUIHandlerServesItsPageForViews(t *testing.T) {
	h := newUIHandler(fstest.MapFS{
		"index.html":    {Data: []byte("page")},
		"favicon.svg":   {Data: []byte("icon")},
		"assets/app.js": {Data: []byte("app")},
	})
	tests := []struct {
		name       string
		path       string
		wantStatus int
		wantBody   string
		wantCache  string
	}{
		{name: "the overview", path: "/", wantStatus: http.StatusOK, wantBody: "page", wantCache: "no-cache"},
		{name: "a section", path: "/gaps", wantStatus: http.StatusOK, wantBody: "page", wantCache: "no-cache"},
		{name: "a nested doc", path: "/capabilities/deposits/gaps/no-claim-beside-evidence", wantStatus: http.StatusOK, wantBody: "page", wantCache: "no-cache"},
		{name: "a file", path: "/favicon.svg", wantStatus: http.StatusOK, wantBody: "icon", wantCache: "no-cache"},
		{name: "an asset", path: "/assets/app.js", wantStatus: http.StatusOK, wantBody: "app", wantCache: "private, max-age=31536000, immutable"},
		{name: "a missing asset", path: "/assets/gone.js", wantStatus: http.StatusNotFound},
		{name: "an unknown API path", path: "/api/v2/products", wantStatus: http.StatusNotFound},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, tt.path, nil))
			if rec.Code != tt.wantStatus {
				t.Fatalf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			if tt.wantBody != "" && rec.Body.String() != tt.wantBody {
				t.Errorf("body = %q, want %q", rec.Body.String(), tt.wantBody)
			}
			if got := rec.Header().Get("Cache-Control"); got != tt.wantCache {
				t.Errorf("Cache-Control = %q, want %q", got, tt.wantCache)
			}
		})
	}
}
