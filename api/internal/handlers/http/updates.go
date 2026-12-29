package http

import (
	"bytes"
	"cmp"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// UpdatesHandler serves updates: what's published to the apps the server's
// projects are, and all of them to the team, who write them.
type UpdatesHandler struct {
	logger  *slog.Logger
	updates *services.UpdateService
	apps    *services.FeedbackApps
}

// NewUpdatesHandler returns an UpdatesHandler over updates, shown in the apps
// let in.
func NewUpdatesHandler(logger *slog.Logger, updates *services.UpdateService, apps *services.FeedbackApps) *UpdatesHandler {
	return &UpdatesHandler{logger: logger, updates: updates, apps: apps}
}

// RegisterAppRoutes mounts reading what's published on r, which is all an
// app's users reach. Like giving feedback, it's outside sign-in, and takes the
// app's key instead.
func (h *UpdatesHandler) RegisterAppRoutes(r chi.Router) {
	r.Get("/api/v1/products/{product}/projects/{project}/updates", h.ListPublished)
	r.Get("/api/v1/products/{product}/projects/{project}/updates/{id}/files/{file}", h.GetPublishedFile)
}

// RegisterRoutes mounts the team's routes on r, which has to be behind
// sign-in. They answer with no CORS headers, and take only bodies that a
// browser won't send to another site without them.
func (h *UpdatesHandler) RegisterRoutes(r chi.Router) {
	const updates, releases = "/api/v1/products/{product}/updates", "/api/v1/products/{product}/releases"
	r.Get(updates, h.ListUpdates)
	r.Post(updates, h.DraftUpdate)
	r.Patch(updates+"/{id}", h.EditUpdate)
	r.Delete(updates+"/{id}", h.DeleteUpdate)
	r.Post(updates+"/{id}/publish", h.PublishUpdate)
	r.Post(updates+"/{id}/take-back", h.TakeBackUpdate)
	r.Post(updates+"/{id}/files", h.AddFile)
	r.Get(updates+"/{id}/files/{file}", h.GetFile)
	r.Delete(updates+"/{id}/files/{file}", h.RemoveFile)
	r.Get(releases, h.ListReleases)
	r.Post(releases, h.StartRelease)
	r.Patch(releases+"/{id}", h.EditRelease)
	r.Delete(releases+"/{id}", h.DeleteRelease)
	r.Post(releases+"/{id}/publish", h.PublishRelease)
	r.Post(releases+"/{id}/take-back", h.TakeBackRelease)
}

// PublishedResource is everything an app shows its users: only what the team
// wrote for them. What an update is about, the feedback it answers, its
// commits and who wrote it are never here.
// docqet:implements rule:only-updates-reach-users
type PublishedResource struct {
	Updates  []PublishedUpdateResource  `json:"updates"`
	Releases []PublishedReleaseResource `json:"releases"`
}

// PublishedUpdateResource is an update, as an app's users see it.
type PublishedUpdateResource struct {
	ID    string                  `json:"id"`
	Kind  string                  `json:"kind"`
	Title string                  `json:"title"`
	Body  string                  `json:"body"`
	Files []PublishedFileResource `json:"files"`
	// AskedFor is whether the team chose to say that people asked for it.
	AskedFor    bool      `json:"askedFor"`
	Release     *string   `json:"release"`
	PublishedAt time.Time `json:"publishedAt"`
}

// PublishedFileResource is an image or video on an update.
type PublishedFileResource struct {
	ID          string `json:"id"`
	Description string `json:"description"`
	Video       bool   `json:"video"`
}

// PublishedReleaseResource is a release, as an app's users see it.
type PublishedReleaseResource struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Intro       string    `json:"intro"`
	PublishedAt time.Time `json:"publishedAt"`
}

// ListPublished gives an app what to show its users. Anyone with the app's
// key can read it, from any site.
// docqet:implements capability:read-updates rule:only-updates-reach-users
// docqet:tradeoff tradeoff:app-keys-are-public
func (h *UpdatesHandler) ListPublished(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	if !h.letIn(w, r) {
		return
	}
	updates, releases, err := h.updates.Published(r.Context(), projectKey(r))
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	body := PublishedResource{Updates: make([]PublishedUpdateResource, len(updates)), Releases: make([]PublishedReleaseResource, len(releases))}
	for i, u := range updates {
		files := make([]PublishedFileResource, len(u.Files))
		for n, f := range u.Files {
			files[n] = PublishedFileResource{ID: f.ID, Description: f.Description, Video: isVideo(f)}
		}
		body.Updates[i] = PublishedUpdateResource{
			ID: u.ID, Kind: u.Kind, Title: u.Title, Body: u.Body, Files: files, AskedFor: u.AskedFor && len(u.Answers) > 0,
			Release: ptr(u.Release), PublishedAt: u.PublishedAt.UTC(),
		}
	}
	for i, rel := range releases {
		body.Releases[i] = PublishedReleaseResource{ID: rel.ID, Name: rel.Name, Intro: rel.Intro, PublishedAt: rel.PublishedAt.UTC()}
	}
	w.Header().Set("Cache-Control", "no-cache")
	render.JSON(w, r, body)
}

// GetPublishedFile gives an app an image or video on a published update.
// docqet:implements capability:read-updates
func (h *UpdatesHandler) GetPublishedFile(w http.ResponseWriter, r *http.Request) {
	if !h.letIn(w, r) {
		return
	}
	f, err := h.updates.PublishedFile(r.Context(), projectKey(r), chi.URLParam(r, "id"), chi.URLParam(r, "file"))
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	writeUpdateFile(w, r, f)
}

// letIn says whether r has the key of an app that's this project and can show
// its updates, and writes the refusal itself when it doesn't.
func (h *UpdatesHandler) letIn(w http.ResponseWriter, r *http.Request) bool {
	if h.apps.ShowsUpdates(r.URL.Query().Get("key"), projectKey(r)) {
		return true
	}
	writeError(w, r, http.StatusForbidden, "no app that can show this project's updates has this key")
	return false
}

// UpdateResource is an update, as the team sees it.
type UpdateResource struct {
	ID              string               `json:"id"`
	Project         string               `json:"project"`
	Kind            string               `json:"kind"`
	Title           string               `json:"title"`
	Body            string               `json:"body"`
	Files           []UpdateFileResource `json:"files"`
	Docs            []string             `json:"docs"`
	Answers         []string             `json:"answers"`
	AskedFor        bool                 `json:"askedFor"`
	Commits         []string             `json:"commits"`
	PublishWhenLive bool                 `json:"publishWhenLive"`
	Release         *string              `json:"release"`
	DraftedBy       string               `json:"draftedBy"`
	PublishedBy     string               `json:"publishedBy"`
	CreatedAt       time.Time            `json:"createdAt"`
	PublishedAt     *time.Time           `json:"publishedAt"`
}

// UpdateFileResource is an image or video on an update, as the team sees it.
type UpdateFileResource struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Size        int64  `json:"size"`
	Video       bool   `json:"video"`
}

// NewUpdateResource returns u as a resource.
func NewUpdateResource(u repositories.Update) UpdateResource {
	r := UpdateResource{
		ID: u.ID, Project: u.Project.Project, Kind: u.Kind, Title: u.Title, Body: u.Body, Files: make([]UpdateFileResource, len(u.Files)),
		Docs: list(u.Docs), Answers: list(u.Answers), AskedFor: u.AskedFor, Commits: list(u.Commits), PublishWhenLive: u.PublishWhenLive, Release: ptr(u.Release),
		DraftedBy: u.DraftedBy, PublishedBy: u.PublishedBy, CreatedAt: u.CreatedAt.UTC(), PublishedAt: utc(u.PublishedAt),
	}
	for i, f := range u.Files {
		r.Files[i] = UpdateFileResource{ID: f.ID, Name: f.Name, Description: f.Description, Size: f.Size, Video: isVideo(f)}
	}
	return r
}

// ReleaseResource is a release, as the team sees it. What's in it is every
// update that names it.
type ReleaseResource struct {
	ID          string     `json:"id"`
	Project     string     `json:"project"`
	Name        string     `json:"name"`
	Intro       string     `json:"intro"`
	CreatedAt   time.Time  `json:"createdAt"`
	PublishedAt *time.Time `json:"publishedAt"`
}

// NewReleaseResource returns rel as a resource.
func NewReleaseResource(rel repositories.Release) ReleaseResource {
	return ReleaseResource{
		ID: rel.ID, Project: rel.Project.Project, Name: rel.Name, Intro: rel.Intro,
		CreatedAt: rel.CreatedAt.UTC(), PublishedAt: utc(rel.PublishedAt),
	}
}

// ListUpdates lists a product's updates, drafts among them, newest first.
// docqet:implements capability:view-updates
func (h *UpdatesHandler) ListUpdates(w http.ResponseWriter, r *http.Request) {
	all, err := h.updates.List(r.Context(), chi.URLParam(r, "product"))
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	resources := make([]UpdateResource, len(all))
	for i, u := range all {
		resources[i] = NewUpdateResource(u)
	}
	writePage(w, r, resources)
}

// EditUpdateRequest is what the team changes of an update. Only the fields
// sent change. An empty release is none.
type EditUpdateRequest struct {
	Kind            *string   `json:"kind"`
	Title           *string   `json:"title"`
	Body            *string   `json:"body"`
	Docs            *[]string `json:"docs"`
	Answers         *[]string `json:"answers"`
	AskedFor        *bool     `json:"askedFor"`
	Commits         *[]string `json:"commits"`
	PublishWhenLive *bool     `json:"publishWhenLive"`
	Release         *string   `json:"release"`
}

// DraftUpdateRequest is a new update, for one of the product's projects.
type DraftUpdateRequest struct {
	Project string `json:"project"`
	EditUpdateRequest
}

// DraftUpdate keeps a new update as a draft, and answers with it. Who drafted
// it is who signed in, never what the request says.
func (h *UpdatesHandler) DraftUpdate(w http.ResponseWriter, r *http.Request) {
	var req DraftUpdateRequest
	if !decodeChange(w, r, &req) {
		return
	}
	project := state.ProjectKey{Product: chi.URLParam(r, "product"), Project: req.Project}
	u, err := h.updates.Draft(r.Context(), project, services.UpdateChange(req.EditUpdateRequest), signedInAs(r))
	h.answer(w, r, http.StatusCreated, NewUpdateResource(u), err)
}

// EditUpdate changes an update.
func (h *UpdatesHandler) EditUpdate(w http.ResponseWriter, r *http.Request) {
	var req EditUpdateRequest
	if !decodeChange(w, r, &req) {
		return
	}
	u, err := h.updates.Edit(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), services.UpdateChange(req))
	h.answer(w, r, http.StatusOK, NewUpdateResource(u), err)
}

// DeleteUpdate deletes a draft.
func (h *UpdatesHandler) DeleteUpdate(w http.ResponseWriter, r *http.Request) {
	h.answerNothing(w, r, h.updates.Delete(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id")))
}

// PublishRequest is how to publish an update or a release.
type PublishRequest struct {
	// CloseFeedback closes the feedback it answers too.
	CloseFeedback bool `json:"closeFeedback"`
}

// PublishUpdate shows an update to the app's users.
func (h *UpdatesHandler) PublishUpdate(w http.ResponseWriter, r *http.Request) {
	var req PublishRequest
	if !decodeChange(w, r, &req) {
		return
	}
	u, err := h.updates.Publish(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), signedInAs(r), req.CloseFeedback)
	h.answer(w, r, http.StatusOK, NewUpdateResource(u), err)
}

// TakeBackUpdate makes an update a draft again.
func (h *UpdatesHandler) TakeBackUpdate(w http.ResponseWriter, r *http.Request) {
	if !decodeChange(w, r, &struct{}{}) {
		return
	}
	u, err := h.updates.TakeBack(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"))
	h.answer(w, r, http.StatusOK, NewUpdateResource(u), err)
}

// AddFile puts an image or video, which is the whole body, on an update. Its
// name and description are in the query. The body has to be sent as
// application/octet-stream, which a page on another site can't do.
func (h *UpdatesHandler) AddFile(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Content-Type") != "application/octet-stream" {
		writeError(w, r, http.StatusUnsupportedMediaType, "send the file itself, as application/octet-stream")
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, services.MaxUpdateFileBytes))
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
	u, err := h.updates.AddFile(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"),
		repositories.UpdateFile{Name: q.Get("name"), Description: q.Get("description"), Body: body})
	h.answer(w, r, http.StatusCreated, NewUpdateResource(u), err)
}

// RemoveFile takes a file off an update.
func (h *UpdatesHandler) RemoveFile(w http.ResponseWriter, r *http.Request) {
	u, err := h.updates.RemoveFile(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), chi.URLParam(r, "file"))
	h.answer(w, r, http.StatusOK, NewUpdateResource(u), err)
}

// GetFile returns a file on an update, drafts' too.
func (h *UpdatesHandler) GetFile(w http.ResponseWriter, r *http.Request) {
	f, err := h.updates.GetFile(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), chi.URLParam(r, "file"))
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	writeUpdateFile(w, r, f)
}

// ListReleases lists a product's releases, drafts among them, newest first.
// docqet:implements capability:view-updates
func (h *UpdatesHandler) ListReleases(w http.ResponseWriter, r *http.Request) {
	all, err := h.updates.ListReleases(r.Context(), chi.URLParam(r, "product"))
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	resources := make([]ReleaseResource, len(all))
	for i, rel := range all {
		resources[i] = NewReleaseResource(rel)
	}
	writePage(w, r, resources)
}

// EditReleaseRequest is what the team changes of a release. Only the fields
// sent change.
type EditReleaseRequest struct {
	Name  *string `json:"name"`
	Intro *string `json:"intro"`
}

// StartReleaseRequest is a new release, for one of the product's projects.
type StartReleaseRequest struct {
	Project string `json:"project"`
	EditReleaseRequest
}

// StartRelease keeps a new release as a draft, and answers with it.
func (h *UpdatesHandler) StartRelease(w http.ResponseWriter, r *http.Request) {
	var req StartReleaseRequest
	if !decodeChange(w, r, &req) {
		return
	}
	project := state.ProjectKey{Product: chi.URLParam(r, "product"), Project: req.Project}
	rel, err := h.updates.StartRelease(r.Context(), project, services.ReleaseChange(req.EditReleaseRequest))
	h.answer(w, r, http.StatusCreated, NewReleaseResource(rel), err)
}

// EditRelease changes a release.
func (h *UpdatesHandler) EditRelease(w http.ResponseWriter, r *http.Request) {
	var req EditReleaseRequest
	if !decodeChange(w, r, &req) {
		return
	}
	rel, err := h.updates.EditRelease(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), services.ReleaseChange(req))
	h.answer(w, r, http.StatusOK, NewReleaseResource(rel), err)
}

// DeleteRelease deletes a draft release, leaving its updates in none.
func (h *UpdatesHandler) DeleteRelease(w http.ResponseWriter, r *http.Request) {
	h.answerNothing(w, r, h.updates.DeleteRelease(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id")))
}

// PublishRelease shows a release to the app's users, with all that's in it.
func (h *UpdatesHandler) PublishRelease(w http.ResponseWriter, r *http.Request) {
	var req PublishRequest
	if !decodeChange(w, r, &req) {
		return
	}
	rel, err := h.updates.PublishRelease(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), signedInAs(r), req.CloseFeedback)
	h.answer(w, r, http.StatusOK, NewReleaseResource(rel), err)
}

// TakeBackRelease makes a release, and all that's in it, drafts again.
func (h *UpdatesHandler) TakeBackRelease(w http.ResponseWriter, r *http.Request) {
	if !decodeChange(w, r, &struct{}{}) {
		return
	}
	rel, err := h.updates.TakeBackRelease(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"))
	h.answer(w, r, http.StatusOK, NewReleaseResource(rel), err)
}

// answer writes what a change made, or why it couldn't be.
func (h *UpdatesHandler) answer(w http.ResponseWriter, r *http.Request, status int, body any, err error) {
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	render.Status(r, status)
	render.JSON(w, r, body)
}

func (h *UpdatesHandler) answerNothing(w http.ResponseWriter, r *http.Request, err error) {
	if err != nil {
		h.writeUpdateError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// writeUpdateError maps the update service's errors to a status and a message
// safe to return. Anything unexpected is a 500, with its cause logged.
func (h *UpdatesHandler) writeUpdateError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, services.ErrInvalidUpdate):
		writeError(w, r, http.StatusBadRequest, strings.TrimPrefix(err.Error(), "services: "))
	case errors.Is(err, services.ErrProjectNotFound):
		writeError(w, r, http.StatusNotFound, "nothing has been applied for this project")
	case errors.Is(err, services.ErrUpdateNotFound):
		writeError(w, r, http.StatusNotFound, "there's no such update")
	case errors.Is(err, services.ErrReleaseNotFound):
		writeError(w, r, http.StatusNotFound, "there's no such release")
	default:
		h.logger.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		writeError(w, r, http.StatusInternalServerError, "something went wrong")
	}
}

// writeUpdateFile writes an image or video, in parts when a player asks for
// them. Its type was worked out from what's in it, and nothing in it can run.
func writeUpdateFile(w http.ResponseWriter, r *http.Request, f repositories.UpdateFile) {
	w.Header().Set("Content-Type", f.ContentType)
	w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-cache")
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(f.Body))
}

func isVideo(f repositories.UpdateFile) bool { return strings.HasPrefix(f.ContentType, "video/") }

func utc(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()
	return &u
}

// signedInAs is who r is from, by email or else ID, or empty on a server with
// no sign-in.
func signedInAs(r *http.Request) string {
	id, ok := auth.IdentityFrom(r.Context())
	if !ok {
		return ""
	}
	return cmp.Or(id.Email, id.Subject)
}
