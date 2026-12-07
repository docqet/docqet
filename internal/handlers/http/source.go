package http

import (
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/internal/services"
	"github.com/docqet/docqet/internal/state"
)

// maxSourceBytes bounds a file the UI is sent to show a place in.
const maxSourceBytes = 4 << 20

// SourceHandler hands the UI the files its places are in, from the working
// tree of the project `docqet ui` shows, so it can show the code a place is
// on. Only `docqet ui` mounts it, on this machine only: `docqet serve`
// never reads a repository, and holds no code.
type SourceHandler struct {
	root   *os.Root
	states services.StateSource
}

// NewSourceHandler returns a SourceHandler over the project folder at dir,
// serving the files that states name a place in.
func NewSourceHandler(dir string, states services.StateSource) (*SourceHandler, error) {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	return &SourceHandler{root: root, states: states}, nil
}

// RegisterRoutes mounts the source routes on r. GET /source answers 204, so
// the UI can tell it's there, and a server without it answers 404.
func (h *SourceHandler) RegisterRoutes(r chi.Router) {
	r.Get("/source", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	r.Get("/source/{project}/*", h.GetFile)
}

// SourceFileResource is a file in the working tree, as it is now, and
// whether it's changed since the state was indexed, so its places' lines
// may have moved.
type SourceFileResource struct {
	Text    string `json:"text"`
	Changed bool   `json:"changed"`
}

// GetFile answers with a file a place is in. Only a file the state names a
// place in can be read, so nothing else in the folder, or outside it, is.
func (h *SourceHandler) GetFile(w http.ResponseWriter, r *http.Request) {
	project, file := chi.URLParam(r, "project"), chi.URLParam(r, "*")
	states, err := h.states(r.Context())
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "the state couldn't be read")
		return
	}
	var st *state.State
	for _, s := range states {
		if s.Project.ID == project {
			st = s
		}
	}
	if st == nil || !placedIn(st)[file] {
		writeError(w, r, http.StatusNotFound, "no place is in this file")
		return
	}
	// A file that's gone, or a path out of the folder, which the root
	// refuses, isn't in the working tree.
	info, err := h.root.Stat(file)
	if err != nil {
		writeError(w, r, http.StatusNotFound, "this file isn't in the working tree")
		return
	}
	if info.Size() > maxSourceBytes {
		writeError(w, r, http.StatusRequestEntityTooLarge, "this file is too large to show")
		return
	}
	data, err := h.root.ReadFile(file)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "the file couldn't be read")
		return
	}
	changed := false
	if indexed, err := time.Parse(time.RFC3339, st.IndexedAt); err == nil {
		changed = info.ModTime().Truncate(time.Second).After(indexed)
	}
	w.Header().Set("Cache-Control", "no-store")
	render.JSON(w, r, SourceFileResource{Text: string(data), Changed: changed})
}

// placedIn is every file st names a place in.
func placedIn(st *state.State) map[string]bool {
	files := map[string]bool{}
	add := func(places []state.Place) {
		for _, p := range places {
			files[p.File] = true
		}
	}
	evidence := func(e state.Evidence) {
		add(e.Implements)
		add(e.Verifies)
	}
	for _, d := range st.Capabilities {
		evidence(d.Evidence)
	}
	for _, d := range st.Rules {
		evidence(d.Evidence)
	}
	for _, d := range st.Constraints {
		evidence(d.Evidence)
	}
	for _, d := range st.Mechanisms {
		evidence(d.Evidence)
	}
	for _, d := range st.Components {
		evidence(d.Evidence)
	}
	for _, g := range st.Gaps {
		add(g.Places)
	}
	for _, t := range st.Tradeoffs {
		add(t.Places)
	}
	for _, e := range st.Elsewhere {
		evidence(e.Evidence)
	}
	return files
}
