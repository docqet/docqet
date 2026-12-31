package http

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestKeepAnswers(t *testing.T) {
	var (
		revision  = "one"
		broken    error
		worked    int
		meanwhile = func() {}
	)
	keep := KeepAnswers(slog.New(slog.DiscardHandler), func(context.Context) (string, error) { return revision, broken }, 100)
	// Around it, as sign-in does, something sets a cookie for whoever asks.
	h := func(cookie string) http.Handler {
		next := keep(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			worked++
			meanwhile()
			w.Header().Set("X-Total-Count", "7")
			if r.URL.Path == "/missing" {
				w.WriteHeader(http.StatusNotFound)
			}
			_, _ = fmt.Fprintf(w, "%s at %s", r.URL, revision)
		}))
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Set-Cookie", cookie)
			next.ServeHTTP(w, r)
		})
	}
	ask := func(url, want string, wantWorked int) {
		t.Helper()
		before := worked
		w := httptest.NewRecorder()
		h("someone").ServeHTTP(w, httptest.NewRequest(http.MethodGet, url, nil))
		if got := w.Body.String(); got != want || w.Header().Get("X-Total-Count") != "7" {
			t.Errorf("%s = %q, %v, want %q with its header", url, got, w.Header(), want)
		}
		if worked-before != wantWorked {
			t.Errorf("%s was worked out %d times, want %d", url, worked-before, wantWorked)
		}
	}

	ask("/gaps", "/gaps at one", 1)
	ask("/gaps", "/gaps at one", 0)
	ask("/gaps?project=ui", "/gaps?project=ui at one", 1)
	ask("/missing", "/missing at one", 1)
	ask("/missing", "/missing at one", 1)

	w := httptest.NewRecorder()
	h("someone-else").ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/gaps", nil))
	if got := w.Header().Values("Set-Cookie"); len(got) != 1 || got[0] != "someone-else" {
		t.Errorf("a kept answer's cookie = %v, want only the asker's own", got)
	}

	revision = "two"
	ask("/gaps", "/gaps at two", 1)
	ask("/gaps", "/gaps at two", 0)

	// Something applied while an answer is worked out: it isn't kept.
	meanwhile = func() { revision = "three" }
	ask("/areas", "/areas at three", 1)
	meanwhile = func() {}
	revision = "two"
	ask("/areas", "/areas at two", 1)

	// Full, it starts over rather than growing.
	for i := range 20 {
		ask(fmt.Sprintf("/search?q=%d", i), fmt.Sprintf("/search?q=%d at two", i), 1)
	}
	ask("/gaps", "/gaps at two", 1)

	broken = errors.New("the database is away")
	ask("/gaps", "/gaps at two", 1)
}
