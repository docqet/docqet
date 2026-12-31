package http

import (
	"bytes"
	"context"
	"log/slog"
	"maps"
	"net/http"
	"sync"
)

// KeepAnswers returns a middleware that keeps each answer in memory until
// revision, which says what the answers are worked out from, changes. An
// answer is kept by its URL and the encodings it may be in, so it's only for
// routes that answer everyone who may ask the same. Around Compress, it keeps
// them compressed. It keeps up to maxBytes of them.
func KeepAnswers(logger *slog.Logger, revision func(context.Context) (string, error), maxBytes int) func(http.Handler) http.Handler {
	kept := &answers{max: maxBytes}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodGet {
				next.ServeHTTP(w, r)
				return
			}
			before, err := revision(r.Context())
			if err != nil {
				logger.WarnContext(r.Context(), "can't tell whether kept answers still hold", "error", err)
				next.ServeHTTP(w, r)
				return
			}
			asked := r.URL.String() + " " + r.Header.Get("Accept-Encoding")
			a, ok := kept.get(before, asked)
			if !ok {
				a = &answer{header: http.Header{}, status: http.StatusOK}
				next.ServeHTTP(a, r)
				// One worked out while something was applied could be from
				// either side of it, so it isn't kept.
				if after, err := revision(r.Context()); err == nil && after == before && a.status == http.StatusOK {
					kept.put(before, asked, a)
				}
			}
			a.writeTo(w)
		})
	}
}

// answers are the answers kept for one revision.
type answers struct {
	max int

	mu       sync.Mutex
	revision string
	byAsked  map[string]*answer // by URL and accepted encodings
	size     int
}

func (k *answers) get(revision, asked string) (*answer, bool) {
	k.mu.Lock()
	defer k.mu.Unlock()
	if revision != k.revision {
		return nil, false
	}
	a, ok := k.byAsked[asked]
	return a, ok
}

// put keeps a, forgetting every answer for another revision, and all of them
// when there's no room left.
func (k *answers) put(revision, asked string, a *answer) {
	size := len(asked) + a.body.Len()
	if size > k.max {
		return
	}
	k.mu.Lock()
	defer k.mu.Unlock()
	if _, ok := k.byAsked[asked]; ok && revision == k.revision {
		return
	}
	if revision != k.revision || k.size+size > k.max {
		k.revision, k.byAsked, k.size = revision, map[string]*answer{}, 0
	}
	k.byAsked[asked] = a
	k.size += size
}

// answer is a response held whole. Its header has only what the handler set,
// never what's particular to a request, such as a cookie, which the
// middleware around it sets on the response itself. Nothing changes it once
// it's kept.
type answer struct {
	header http.Header
	status int
	body   bytes.Buffer
}

func (a *answer) Header() http.Header { return a.header }

func (a *answer) WriteHeader(status int) { a.status = status }

func (a *answer) Write(b []byte) (int, error) { return a.body.Write(b) }

func (a *answer) writeTo(w http.ResponseWriter) {
	maps.Copy(w.Header(), a.header)
	w.WriteHeader(a.status)
	_, _ = w.Write(a.body.Bytes())
}
