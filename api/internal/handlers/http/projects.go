package http

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// maxStateBytes bounds what a commit's state can be. The largest example,
// a product of 36 capabilities and 368 rules, is under a megabyte.
const maxStateBytes = 64 << 20

// ProjectsHandler takes each project's states from `docqet apply`, and
// hands them back whole, as the CLI reads them.
type ProjectsHandler struct {
	logger *slog.Logger
	states *services.StateService
}

// NewProjectsHandler returns a ProjectsHandler over states.
func NewProjectsHandler(logger *slog.Logger, states *services.StateService) *ProjectsHandler {
	return &ProjectsHandler{logger: logger, states: states}
}

// RegisterRoutes mounts the project and commit routes on r.
// docqet:implements rule:intention-only-from-repository
func (h *ProjectsHandler) RegisterRoutes(r chi.Router) {
	r.Get("/products/{product}/projects/{project}", h.GetProject)
	r.Delete("/products/{product}/projects/{project}", h.RemoveProject)
	r.Get("/products/{product}/projects/{project}/state", h.GetLatestState)
	r.Put("/products/{product}/projects/{project}/commits/{sha}", h.ApplyCommit)
	r.Get("/products/{product}/projects/{project}/commits/{sha}", h.GetCommit)
}

// projectKey is the project the path names, in its product.
func projectKey(r *http.Request) state.ProjectKey {
	return state.ProjectKey{Product: chi.URLParam(r, "product"), Project: chi.URLParam(r, "project")}
}

// ApplyCommitRequest is a project's state at a commit on its main branch,
// with where the commit is in history.
type ApplyCommitRequest struct {
	Parents     []string    `json:"parents"`
	CommittedAt string      `json:"committedAt"`
	IndexedBy   string      `json:"indexedBy"`
	State       state.State `json:"state"`
}

// CommitResource is a commit applied for a project.
type CommitResource struct {
	Project     string    `json:"project"`
	Commit      string    `json:"commit"`
	Product     string    `json:"product"`
	Parents     []string  `json:"parents"`
	CommittedAt time.Time `json:"committedAt"`
	AppliedAt   time.Time `json:"appliedAt"`
	IndexedBy   string    `json:"indexedBy"`
}

// NewCommitResource returns c as a resource.
func NewCommitResource(c repositories.AppliedCommit) CommitResource {
	r := CommitResource{
		Project:     c.Key.Project,
		Product:     c.Key.Product,
		Commit:      c.SHA,
		Parents:     c.Parents,
		CommittedAt: c.CommittedAt.UTC(),
		AppliedAt:   c.AppliedAt.UTC(),
		IndexedBy:   c.IndexedBy,
	}
	if r.Parents == nil {
		r.Parents = []string{}
	}
	return r
}

// ProjectResource is a project the server has states for, as of its latest
// commit.
type ProjectResource struct {
	ID         string         `json:"id"`
	Name       string         `json:"name"`
	Product    state.Ident    `json:"product"`
	LastCommit CommitResource `json:"lastCommit"`
	// Docqet is the version of the format its state is in.
	Docqet string `json:"docqet"`
}

// ApplyCommit stores a project's state at a commit: 201 when the commit is
// new to the server, 200 when it replaces what was there.
// docqet:implements capability:apply-states
func (h *ProjectsHandler) ApplyCommit(w http.ResponseWriter, r *http.Request) {
	var req ApplyCommitRequest
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxStateBytes))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&req); err != nil {
		writeError(w, r, http.StatusBadRequest, "the body isn't a commit's state: "+err.Error())
		return
	}
	applied, created, err := h.states.Apply(r.Context(), projectKey(r), chi.URLParam(r, "sha"), state.Applied{
		Parents:     req.Parents,
		CommittedAt: req.CommittedAt,
		IndexedBy:   req.IndexedBy,
		State:       req.State,
	})
	if err != nil {
		h.writeStateError(w, r, err)
		return
	}
	status := http.StatusOK
	if created {
		status = http.StatusCreated
	}
	render.Status(r, status)
	render.JSON(w, r, NewCommitResource(applied.Commit))
}

// GetProject returns a project as of its latest commit.
func (h *ProjectsHandler) GetProject(w http.ResponseWriter, r *http.Request) {
	applied, err := h.states.GetLatest(r.Context(), projectKey(r))
	if err != nil {
		h.writeStateError(w, r, err)
		return
	}
	render.JSON(w, r, ProjectResource{
		ID:         applied.State.Project.ID,
		Name:       applied.State.Project.Name,
		Product:    applied.State.InProduct(),
		LastCommit: NewCommitResource(applied.Commit),
		Docqet:     applied.State.Docqet,
	})
}

// RemoveProject deletes a project, with every commit applied for it.
// docqet:implements capability:remove-a-project
func (h *ProjectsHandler) RemoveProject(w http.ResponseWriter, r *http.Request) {
	if err := h.states.Remove(r.Context(), projectKey(r)); err != nil {
		h.writeStateError(w, r, err)
		return
	}
	render.NoContent(w, r)
}

// GetCommit returns one of a project's applied commits, without its state.
func (h *ProjectsHandler) GetCommit(w http.ResponseWriter, r *http.Request) {
	c, err := h.states.GetCommit(r.Context(), projectKey(r), chi.URLParam(r, "sha"))
	if err != nil {
		h.writeStateError(w, r, err)
		return
	}
	render.JSON(w, r, NewCommitResource(c))
}

// GetLatestState returns a project's latest applied state, whole.
func (h *ProjectsHandler) GetLatestState(w http.ResponseWriter, r *http.Request) {
	applied, err := h.states.GetLatest(r.Context(), projectKey(r))
	if err != nil {
		h.writeStateError(w, r, err)
		return
	}
	render.JSON(w, r, applied.State)
}

// writeStateError maps the state service's errors to a status and a message
// safe to return. Anything unexpected is a 500, with its cause logged.
func (h *ProjectsHandler) writeStateError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, services.ErrInvalidState):
		writeError(w, r, http.StatusBadRequest, strings.TrimPrefix(err.Error(), "services: "))
	case errors.Is(err, services.ErrProjectNotFound):
		writeError(w, r, http.StatusNotFound, "nothing has been applied for this project")
	case errors.Is(err, services.ErrCommitNotFound):
		writeError(w, r, http.StatusNotFound, "this commit hasn't been applied for this project")
	default:
		h.logger.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		writeError(w, r, http.StatusInternalServerError, "something went wrong")
	}
}

// writeError writes the body every error has: {"error": msg}.
func writeError(w http.ResponseWriter, r *http.Request, status int, msg string) {
	render.Status(r, status)
	render.JSON(w, r, map[string]string{"error": msg})
}
