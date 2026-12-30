package http

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCompressNegotiates(t *testing.T) {
	h := CacheControl(NeverKept)(Compress(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(strings.Repeat(`{"a":1}`, 1000)))
	})))
	for accept, want := range map[string]string{
		"": "", "gzip": "gzip", "gzip, deflate, br": "gzip", "gzip;q=0": "", "gzip;q=0, deflate": "", "identity": "",
	} {
		t.Run(accept, func(t *testing.T) {
			r := httptest.NewRequest(http.MethodGet, "/", nil)
			if accept != "" {
				r.Header.Set("Accept-Encoding", accept)
			}
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, r)
			if got := rec.Header().Get("Content-Encoding"); got != want {
				t.Errorf("Content-Encoding = %q, want %q", got, want)
			}
			if got := rec.Header().Values("Vary"); len(got) != 1 || got[0] != "Accept-Encoding" {
				t.Errorf("Vary = %q, want Accept-Encoding, compressed or not", got)
			}
			if got := rec.Header().Get("Cache-Control"); got != "no-store" {
				t.Errorf("Cache-Control = %q, want no-store", got)
			}
		})
	}
}

func TestCompressLeavesFontsAsTheyAre(t *testing.T) {
	h := Compress(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "font/woff2")
		_, _ = w.Write(make([]byte, 5000))
	}))
	r := httptest.NewRequest(http.MethodGet, "/", nil)
	r.Header.Set("Accept-Encoding", "gzip")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, r)
	if got := rec.Header().Get("Content-Encoding"); got != "" || rec.Body.Len() != 5000 {
		t.Errorf("Content-Encoding = %q with %d bytes, want it as it was", got, rec.Body.Len())
	}
}
