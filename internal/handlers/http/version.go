package http

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"
)

// VersionHandler serves which docqet is running, for the UI to show: the
// version stamped when it was built, such as the image's tag, or dev when
// nothing stamped it, as with `go run`.
type VersionHandler struct {
	version string
}

// NewVersionHandler returns a VersionHandler that reports version.
func NewVersionHandler(version string) *VersionHandler {
	return &VersionHandler{version: version}
}

// RegisterRoutes mounts the version.
func (h *VersionHandler) RegisterRoutes(r chi.Router) {
	r.Get("/version", h.GetVersion)
}

// VersionResource is which docqet is running.
type VersionResource struct {
	Version string `json:"version"`
}

// GetVersion reports the version.
func (h *VersionHandler) GetVersion(w http.ResponseWriter, r *http.Request) {
	render.JSON(w, r, VersionResource{Version: h.version})
}
