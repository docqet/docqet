package http

import (
	"bytes"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// ObjectsHandler serves the files people upload to the team: what feedback and
// updates have, by the ID each has it by.
type ObjectsHandler struct {
	logger  *slog.Logger
	objects *services.ObjectService
}

// NewObjectsHandler returns an ObjectsHandler over objects.
func NewObjectsHandler(logger *slog.Logger, objects *services.ObjectService) *ObjectsHandler {
	return &ObjectsHandler{logger: logger, objects: objects}
}

// RegisterRoutes mounts the object routes on r, which has to be behind
// sign-in: they reach every object a product has. An app reads those on its
// published updates through UpdatesHandler.
func (h *ObjectsHandler) RegisterRoutes(r chi.Router) {
	const objects = "/api/v1/products/{product}/objects"
	r.Post(objects, h.CreateObject)
	r.Get(objects+"/{id}", h.GetObject)
	r.Get(objects+"/{id}/content", h.GetContent)
	r.Delete(objects+"/{id}", h.DeleteObject)
}

// ObjectResource is an uploaded file. Where its bytes are is never here.
type ObjectResource struct {
	ID          string    `json:"id"`
	Project     string    `json:"project"`
	Name        string    `json:"name"`
	ContentType string    `json:"contentType"`
	Size        int64     `json:"size"`
	CreatedAt   time.Time `json:"createdAt"`
}

// NewObjectResource returns o as a resource.
func NewObjectResource(o repositories.Object) ObjectResource {
	return ObjectResource{ID: o.ID, Project: o.Project.Project, Name: o.Name, ContentType: o.ContentType, Size: o.Size, CreatedAt: o.CreatedAt.UTC()}
}

// CreateObject keeps a file, which is the whole body, for something to have.
// Its project and name are in the query. The body has to be sent as
// application/octet-stream, which a page on another site can't do.
func (h *ObjectsHandler) CreateObject(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Content-Type") != "application/octet-stream" {
		writeError(w, r, http.StatusUnsupportedMediaType, "send the file itself, as application/octet-stream")
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, services.MaxObjectBytes))
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		writeError(w, r, http.StatusRequestEntityTooLarge, "the file is over 10 MB")
		return
	}
	if err != nil {
		writeError(w, r, http.StatusBadRequest, "the file couldn't be read")
		return
	}
	q := r.URL.Query()
	project := state.ProjectKey{Product: chi.URLParam(r, "product"), Project: q.Get("project")}
	o, err := h.objects.Create(r.Context(), project, services.Upload{Name: q.Get("name"), Body: body})
	if err != nil {
		h.writeObjectError(w, r, err)
		return
	}
	render.Status(r, http.StatusCreated)
	render.JSON(w, r, NewObjectResource(o))
}

// GetObject returns what an object is, without its bytes.
func (h *ObjectsHandler) GetObject(w http.ResponseWriter, r *http.Request) {
	o, err := h.objects.Get(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"))
	if err != nil {
		h.writeObjectError(w, r, err)
		return
	}
	render.JSON(w, r, NewObjectResource(o))
}

// GetContent returns an object's bytes.
func (h *ObjectsHandler) GetContent(w http.ResponseWriter, r *http.Request) {
	o, err := h.objects.Get(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"))
	if err == nil {
		err = writeObject(w, r, h.objects, o)
	}
	if err != nil {
		h.writeObjectError(w, r, err)
	}
}

// DeleteObject deletes an object nothing has.
func (h *ObjectsHandler) DeleteObject(w http.ResponseWriter, r *http.Request) {
	if err := h.objects.Delete(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id")); err != nil {
		h.writeObjectError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// writeObjectError maps the object service's errors to a status and a message
// safe to return. Anything unexpected is a 500, with its cause logged.
func (h *ObjectsHandler) writeObjectError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, services.ErrInvalidObject):
		writeError(w, r, http.StatusBadRequest, strings.TrimPrefix(err.Error(), "services: "))
	case errors.Is(err, services.ErrProjectNotFound):
		writeError(w, r, http.StatusNotFound, "nothing has been applied for this project")
	case errors.Is(err, services.ErrObjectNotFound):
		writeError(w, r, http.StatusNotFound, "there's no such file")
	case errors.Is(err, services.ErrObjectInUse):
		writeError(w, r, http.StatusConflict, "something has this file: take it off that instead")
	default:
		h.logger.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		writeError(w, r, http.StatusInternalServerError, "something went wrong")
	}
}

// writeObject writes o's bytes, in parts when a player asks for them, or
// returns why it can't, having written nothing. An image or video is shown,
// and anything else downloaded. Its type was worked out from what's in it,
// and nothing in it can run.
func writeObject(w http.ResponseWriter, r *http.Request, objects *services.ObjectService, o repositories.Object) error {
	body, err := objects.Open(r.Context(), o)
	if err != nil {
		return err
	}
	defer func() { _ = body.Close() }()
	// Serving a part needs to seek, which a bucket's answer can't do. No object
	// is over services.MaxObjectBytes, so one can be read whole.
	seeker, ok := body.(io.ReadSeeker)
	if !ok {
		data, err := io.ReadAll(body)
		if err != nil {
			return err
		}
		seeker = bytes.NewReader(data)
	}
	shown := "attachment"
	if strings.HasPrefix(o.ContentType, "image/") || strings.HasPrefix(o.ContentType, "video/") {
		shown = "inline"
	}
	if o.Name != "" {
		if disposition := mime.FormatMediaType(shown, map[string]string{"filename": o.Name}); disposition != "" {
			shown = disposition
		}
	}
	w.Header().Set("Content-Type", o.ContentType)
	w.Header().Set("Content-Disposition", shown)
	w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-cache")
	http.ServeContent(w, r, "", time.Time{}, seeker)
	return nil
}
