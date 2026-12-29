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
	version           string
	feedback, updates bool
}

// NewVersionHandler returns a VersionHandler that reports version, and
// whether feedback and updates are on.
func NewVersionHandler(version string, feedback, updates bool) *VersionHandler {
	return &VersionHandler{version: version, feedback: feedback, updates: updates}
}

// RegisterRoutes mounts the version.
func (h *VersionHandler) RegisterRoutes(r chi.Router) {
	r.Get("/version", h.GetVersion)
}

// VersionResource is which docqet is running. Feedback is there while the
// server takes feedback, and Updates while it keeps updates. Each is a
// prototype that's off unless it's asked for.
type VersionResource struct {
	Version  string `json:"version"`
	Feedback bool   `json:"feedback,omitempty"`
	Updates  bool   `json:"updates,omitempty"`
}

// GetVersion reports the version.
func (h *VersionHandler) GetVersion(w http.ResponseWriter, r *http.Request) {
	render.JSON(w, r, VersionResource{Version: h.version, Feedback: h.feedback, Updates: h.updates})
}
