package http

import (
	"io/fs"
	"net/http"
	"path"
	"strings"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/ui"
)

// UIHandler serves the UI built into the binary. The UI names its views by
// path, such as /capabilities/deposits/gaps/no-claim-beside-evidence, so any
// path that isn't one of its files is answered with its page, which reads the
// path and shows that view.
type UIHandler struct {
	dist  fs.FS
	files http.Handler
}

// NewUIHandler returns a UIHandler over the embedded build.
func NewUIHandler() (*UIHandler, error) {
	dist, err := fs.Sub(ui.Dist, "dist")
	if err != nil {
		return nil, err
	}
	return newUIHandler(dist), nil
}

func newUIHandler(dist fs.FS) *UIHandler {
	return &UIHandler{dist: dist, files: http.FileServerFS(dist)}
}

// RegisterRoutes mounts the UI under every path no other route takes.
func (h *UIHandler) RegisterRoutes(r chi.Router) {
	r.Handle("/*", h)
}

// ServeHTTP serves the file the path names, or else the UI's page. A path
// under /api or /assets that isn't there is a missing resource or file, not
// a view, so it's a 404 rather than the page.
func (h *UIHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	p := r.URL.Path
	if p == "/api" || strings.HasPrefix(p, "/api/") {
		http.NotFound(w, r)
		return
	}
	name := strings.TrimPrefix(path.Clean(p), "/")
	info, err := fs.Stat(h.dist, name)
	isFile := err == nil && !info.IsDir()
	if strings.HasPrefix(p, "/assets/") {
		if isFile {
			w.Header().Set("Cache-Control", keptForGood)
		}
		h.files.ServeHTTP(w, r)
		return
	}
	// The page names the assets of its own build, so an old copy of it would
	// ask for files a new build doesn't have. Its other files, such as its icon,
	// keep their names when they change.
	w.Header().Set("Cache-Control", AskedAgain)
	if isFile {
		h.files.ServeHTTP(w, r)
		return
	}
	http.ServeFileFS(w, r, h.dist, "index.html")
}
