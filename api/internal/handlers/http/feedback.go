package http

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"math"
	"mime"
	"net/http"
	"net/netip"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

const (
	// maxFeedbackBytes bounds what one piece of feedback can send: every file
	// at its largest, and room for its words.
	maxFeedbackBytes = services.MaxFeedbackFiles*services.MaxObjectBytes + 1<<20
	// maxFeedbackMemory is how much of it is held in memory at once. The rest
	// waits in temporary files.
	maxFeedbackMemory = 8 << 20
	// maxChangeBytes bounds a change the team makes to it.
	maxChangeBytes = 1 << 20
)

// FeedbackHandler takes feedback from the apps the server's projects are, and
// serves it to the team, who sort it.
type FeedbackHandler struct {
	logger   *slog.Logger
	feedback *services.FeedbackService
	apps     *services.FeedbackApps
	// proxies are believed when they say which address a request came from.
	proxies []netip.Prefix
}

// NewFeedbackHandler returns a FeedbackHandler over feedback, from the apps
// let in, behind proxies.
func NewFeedbackHandler(logger *slog.Logger, feedback *services.FeedbackService, apps *services.FeedbackApps, proxies []netip.Prefix) *FeedbackHandler {
	return &FeedbackHandler{logger: logger, feedback: feedback, apps: apps, proxies: proxies}
}

// RegisterAppRoutes mounts giving feedback on r, which is the one route an
// app's users reach. It's apart from the team's, so that it alone is outside
// sign-in: what keeps others out is the app's key.
// docqet:implements rule:feedback-needs-no-sign-in
func (h *FeedbackHandler) RegisterAppRoutes(r chi.Router) {
	r.Post("/api/v1/products/{product}/projects/{project}/feedback", h.GiveFeedback)
}

// RegisterRoutes mounts the team's feedback routes on r, which has to be
// behind sign-in. They answer with no CORS headers, and take only JSON, which
// a browser won't send to another site without them.
// docqet:implements rule:giving-feedback-shows-nothing
func (h *FeedbackHandler) RegisterRoutes(r chi.Router) {
	r.Get("/api/v1/products/{product}/feedback", h.ListFeedback)
	r.Post("/api/v1/products/{product}/feedback", h.AddFeedback)
	r.Patch("/api/v1/products/{product}/feedback/{id}", h.UpdateFeedback)
	r.Delete("/api/v1/products/{product}/feedback/{id}", h.DeleteFeedback)
	r.Post("/api/v1/products/{product}/feedback-groups", h.CreateGroup)
	r.Patch("/api/v1/products/{product}/feedback-groups/{id}", h.RenameGroup)
}

// GiveFeedbackRequest is what an app sends when a user gives feedback, as the
// feedback part of a form whose files parts are what they added.
type GiveFeedbackRequest struct {
	Type     string                  `json:"type"`
	Words    string                  `json:"words"`
	Summary  string                  `json:"summary"`
	Page     string                  `json:"page"`
	Address  string                  `json:"address"`
	User     string                  `json:"user"`
	Metadata []repositories.Metadata `json:"metadata"`
	About    []string                `json:"about"`
	// Update is the ID of the update the user was reading, if any.
	Update string `json:"update"`
	// Email is the user's, and CanBeEmailed whether they said the team can
	// write to it. Either, and the error, is kept only from an app whose team
	// has set it up to be.
	Email        string                     `json:"email"`
	CanBeEmailed bool                       `json:"canBeEmailed"`
	Error        *repositories.ErrorDetails `json:"error"`
}

// FeedbackResource is a piece of feedback, as the team sees it.
type FeedbackResource struct {
	ID       string                  `json:"id"`
	Project  string                  `json:"project"`
	Type     *string                 `json:"type"`
	Words    string                  `json:"words"`
	Summary  string                  `json:"summary"`
	Page     string                  `json:"page"`
	Address  string                  `json:"address"`
	User     string                  `json:"user"`
	From     string                  `json:"from"`
	Metadata []repositories.Metadata `json:"metadata"`
	Docs     []string                `json:"docs"`
	Group    *FeedbackGroupResource  `json:"group"`
	Update   *string                 `json:"update"`
	Closed   bool                    `json:"closed"`
	Files    []FeedbackFileResource  `json:"files"`
	GivenAt  time.Time               `json:"givenAt"`
	// Email is given only to someone reading it in the UI. Anyone else is told
	// only whether the user said they can be emailed.
	Email        *string                    `json:"email"`
	CanBeEmailed bool                       `json:"canBeEmailed"`
	Error        *repositories.ErrorDetails `json:"error"`
}

// Who feedback is from: a user, or the team itself.
const (
	fromUser = "user"
	fromTeam = "team"
)

// FeedbackFileResource is a picture or document added to feedback, which is
// the object with its ID. Image says whether a browser can show it.
type FeedbackFileResource struct {
	ObjectID string `json:"objectId"`
	Name     string `json:"name"`
	Size     int64  `json:"size"`
	Image    bool   `json:"image"`
}

// FeedbackGroupResource is a group of feedback about the same thing.
type FeedbackGroupResource struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// NewFeedbackResource returns f as a resource, as whoever sent req can see it.
// A user's address is for people signed in to the UI, never for a token, which
// agents and tools have, however it's sent: one Docqet issued is a token's even
// in the UI's cookie. On a server that no longer has sign-in, nobody is
// given that or an error's details.
// docqet:implements rule:emails-stay-in-docqet rule:emails-and-errors-need-sign-in
func NewFeedbackResource(req *http.Request, f repositories.Feedback) FeedbackResource {
	id, signedIn := auth.IdentityFrom(req.Context())
	r := FeedbackResource{
		ID: f.ID, Project: f.Project.Project, Words: f.Words, Summary: f.Summary, Page: f.Page, Address: f.Address, User: f.User, From: fromUser,
		Metadata: list(f.Metadata), Docs: list(f.Docs), Update: ptr(f.Update), Closed: f.Closed, Files: make([]FeedbackFileResource, len(f.Files)), GivenAt: f.GivenAt.UTC(),
	}
	if signedIn {
		r.CanBeEmailed, r.Error = f.CanBeEmailed, f.Error
		if req.Header.Get("Authorization") == "" && id.TokenID == "" {
			r.Email = ptr(f.Email)
		}
	}
	if f.FromTeam {
		r.From = fromTeam
	}
	if f.Type != "" {
		r.Type = &f.Type
	}
	if f.Group != nil {
		r.Group = &FeedbackGroupResource{ID: f.Group.ID, Name: f.Group.Name}
	}
	for i, file := range f.Files {
		r.Files[i] = FeedbackFileResource{ObjectID: file.ID, Name: file.Name, Size: file.Size, Image: strings.HasPrefix(file.ContentType, "image/")}
	}
	return r
}

// GiveFeedback keeps a piece of feedback from a user of a project's app, and
// answers with nothing about it or any other. Which app it is, and how much
// its address has sent, are checked before any of it is read.
// docqet:implements capability:give-feedback rule:feedback-needs-no-sign-in rule:giving-feedback-shows-nothing
func (h *FeedbackHandler) GiveFeedback(w http.ResponseWriter, r *http.Request) {
	// Apps are on sites of their own, and no credentials go with it. Any site
	// can read the answer, which is only whether it was kept and why not. It's
	// the check below that decides whose feedback is, since a browser sends
	// this whatever the headers say.
	w.Header().Set("Access-Control-Allow-Origin", "*")
	app, ok := h.letIn(w, r)
	if !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxFeedbackBytes)
	if err := r.ParseMultipartForm(maxFeedbackMemory); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			writeError(w, r, http.StatusRequestEntityTooLarge, "the feedback is too large")
			return
		}
		writeError(w, r, http.StatusBadRequest, "the body isn't a feedback form")
		return
	}
	defer func() { _ = r.MultipartForm.RemoveAll() }()

	var req GiveFeedbackRequest
	dec := json.NewDecoder(strings.NewReader(r.FormValue("feedback")))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&req); err != nil {
		writeError(w, r, http.StatusBadRequest, "the form's feedback part isn't feedback: "+err.Error())
		return
	}
	f := repositories.Feedback{
		Type: req.Type, Words: req.Words, Summary: req.Summary, Page: req.Page, Address: req.Address,
		User: req.User, Metadata: req.Metadata, Docs: req.About, Update: req.Update,
		Email: req.Email, CanBeEmailed: req.CanBeEmailed, Error: req.Error,
	}
	h.keepOnlyCollected(r, app, &f)
	var files []services.Upload
	for _, header := range r.MultipartForm.File["files"] {
		file, err := header.Open()
		if err != nil {
			h.writeFeedbackError(w, r, err)
			return
		}
		body, err := io.ReadAll(file)
		_ = file.Close()
		if err != nil {
			h.writeFeedbackError(w, r, err)
			return
		}
		files = append(files, services.Upload{Name: header.Filename, Body: body})
	}
	if err := h.feedback.Give(r.Context(), projectKey(r), f, files); err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusCreated)
}

// letIn says whether r is from an app the team has let in, at an address that
// can still send more, and writes the refusal itself when it isn't. The key is
// in the query, where it can be read before the body and needs no preflight.
// It logs the app, and never the key or the address, which is a person's.
func (h *FeedbackHandler) letIn(w http.ResponseWriter, r *http.Request) (config.App, bool) {
	site := r.Header.Get("Origin")
	app, err := h.apps.LetIn(r.URL.Query().Get("key"), site, projectKey(r))
	if err != nil {
		h.logger.InfoContext(r.Context(), "feedback refused", "app", app.ID, "site", site, "error", err)
		writeError(w, r, http.StatusForbidden, strings.TrimPrefix(err.Error(), "services: "))
		return app, false
	}
	switch {
	case r.ContentLength < 0:
		writeError(w, r, http.StatusLengthRequired, "say how long the feedback is, in Content-Length")
		return app, false
	case r.ContentLength > maxFeedbackBytes:
		writeError(w, r, http.StatusRequestEntityTooLarge, "the feedback is too large")
		return app, false
	}
	var tooMuch *services.TooMuchFeedbackError
	if err := h.apps.Count(clientAddress(r, h.proxies), r.ContentLength); errors.As(err, &tooMuch) {
		h.logger.WarnContext(r.Context(), "feedback limited", "app", app.ID, "retry_after", tooMuch.RetryAfter)
		w.Header().Set("Retry-After", strconv.Itoa(int(math.Ceil(tooMuch.RetryAfter.Seconds()))))
		writeError(w, r, http.StatusTooManyRequests, "this address has sent too much feedback for now")
		return app, false
	}
	return app, true
}

// keepOnlyCollected takes out of f an email or an error's details that its
// app isn't set up to collect, and logs which, for whoever sets it up.
// docqet:implements rule:only-chosen-details-kept capability:choose-what-feedback-captures
func (h *FeedbackHandler) keepOnlyCollected(r *http.Request, app config.App, f *repositories.Feedback) {
	var left []string
	if f.Email != "" && !app.KeepsEmails {
		f.Email, left = "", append(left, "email")
	}
	if f.Error != nil && !app.KeepsErrorDetails {
		f.Error, left = nil, append(left, "error-details")
	}
	if left != nil {
		h.logger.WarnContext(r.Context(), "left out of feedback what its app isn't set up to collect", "app", app.ID, "left_out", left)
	}
}

// ListFeedback lists a product's feedback, newest first.
// docqet:implements capability:view-feedback
func (h *FeedbackHandler) ListFeedback(w http.ResponseWriter, r *http.Request) {
	all, err := h.feedback.List(r.Context(), chi.URLParam(r, "product"))
	if err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	resources := make([]FeedbackResource, len(all))
	for i, f := range all {
		resources[i] = NewFeedbackResource(r, f)
	}
	writePage(w, r, resources)
}

// AddFeedbackRequest is feedback someone on the team adds: their own, or what
// a user told them, as From says. Source is where they added it, such as CLI.
type AddFeedbackRequest struct {
	Project string   `json:"project"`
	From    string   `json:"from"`
	User    string   `json:"user"`
	Type    string   `json:"type"`
	Words   string   `json:"words"`
	Summary string   `json:"summary"`
	Docs    []string `json:"docs"`
	Source  string   `json:"source"`
}

// AddFeedback keeps feedback someone on the team adds, and answers with it.
// Who added it is who signed in, never what the request says, and it isn't
// known on a server with no sign-in.
// docqet:implements capability:add-feedback rule:feedback-from-the-team-or-its-apps
func (h *FeedbackHandler) AddFeedback(w http.ResponseWriter, r *http.Request) {
	var req AddFeedbackRequest
	if !decodeChange(w, r, &req) {
		return
	}
	if req.From != fromUser && req.From != fromTeam {
		writeError(w, r, http.StatusBadRequest, "say who it's from: user or team")
		return
	}
	f := repositories.Feedback{
		FromTeam: req.From == fromTeam, User: req.User,
		Type: req.Type, Words: req.Words, Summary: req.Summary, Docs: req.Docs,
	}
	if req.Source != "" {
		f.Metadata = append(f.Metadata, repositories.Metadata{Name: "Source", Value: req.Source})
	}
	if by := signedInAs(r); by != "" {
		f.Metadata = append(f.Metadata, repositories.Metadata{Name: "Added by", Value: by})
	}
	f, err := h.feedback.Add(r.Context(), state.ProjectKey{Product: chi.URLParam(r, "product"), Project: req.Project}, f)
	if err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	render.Status(r, http.StatusCreated)
	render.JSON(w, r, NewFeedbackResource(r, f))
}

// UpdateFeedbackRequest is what the team changes of a piece of feedback. Only
// the fields sent change. An empty type or group is none.
type UpdateFeedbackRequest struct {
	Type    *string   `json:"type"`
	Summary *string   `json:"summary"`
	Docs    *[]string `json:"docs"`
	Closed  *bool     `json:"closed"`
	Group   *string   `json:"group"`
}

// UpdateFeedback changes a piece of feedback.
func (h *FeedbackHandler) UpdateFeedback(w http.ResponseWriter, r *http.Request) {
	var req UpdateFeedbackRequest
	if !decodeChange(w, r, &req) {
		return
	}
	f, err := h.feedback.Update(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), services.FeedbackChange(req))
	if err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	render.JSON(w, r, NewFeedbackResource(r, f))
}

// DeleteFeedback deletes a piece of feedback, for good.
// docqet:implements capability:delete-feedback
func (h *FeedbackHandler) DeleteFeedback(w http.ResponseWriter, r *http.Request) {
	if err := h.feedback.Delete(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id")); err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// CreateGroupRequest is a new group, and the feedback that starts it.
type CreateGroupRequest struct {
	Name     string   `json:"name"`
	Feedback []string `json:"feedback"`
}

// CreateGroup puts feedback about the same thing together in a new group.
// docqet:implements capability:group-matching-feedback
func (h *FeedbackHandler) CreateGroup(w http.ResponseWriter, r *http.Request) {
	var req CreateGroupRequest
	if !decodeChange(w, r, &req) {
		return
	}
	g, err := h.feedback.Group(r.Context(), chi.URLParam(r, "product"), req.Name, req.Feedback)
	if err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	render.Status(r, http.StatusCreated)
	render.JSON(w, r, FeedbackGroupResource(g))
}

// RenameGroupRequest is a group's new name.
type RenameGroupRequest struct {
	Name string `json:"name"`
}

// RenameGroup renames a group.
func (h *FeedbackHandler) RenameGroup(w http.ResponseWriter, r *http.Request) {
	var req RenameGroupRequest
	if !decodeChange(w, r, &req) {
		return
	}
	g, err := h.feedback.RenameGroup(r.Context(), chi.URLParam(r, "product"), chi.URLParam(r, "id"), req.Name)
	if err != nil {
		h.writeFeedbackError(w, r, err)
		return
	}
	render.JSON(w, r, FeedbackGroupResource(g))
}

// decodeChange reads a change the team makes into req, writing the error
// itself when it can't. The body must say it's JSON: a page on another site
// can't send that without asking first, which the server refuses.
func decodeChange(w http.ResponseWriter, r *http.Request, req any) bool {
	if mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || mediaType != "application/json" {
		writeError(w, r, http.StatusUnsupportedMediaType, "send JSON, as application/json")
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxChangeBytes))
	dec.DisallowUnknownFields()
	if err := dec.Decode(req); err != nil {
		writeError(w, r, http.StatusBadRequest, "the body isn't what this takes: "+err.Error())
		return false
	}
	return true
}

// writeFeedbackError maps the feedback service's errors to a status and a
// message safe to return. Anything unexpected is a 500, with its cause logged.
func (h *FeedbackHandler) writeFeedbackError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, services.ErrInvalidFeedback):
		writeError(w, r, http.StatusBadRequest, strings.TrimPrefix(err.Error(), "services: "))
	case errors.Is(err, services.ErrProjectNotFound):
		writeError(w, r, http.StatusNotFound, "nothing has been applied for this project")
	case errors.Is(err, services.ErrFeedbackNotFound):
		writeError(w, r, http.StatusNotFound, "there's no such feedback")
	case errors.Is(err, services.ErrFeedbackGroupNotFound):
		writeError(w, r, http.StatusNotFound, "there's no such group")
	default:
		h.logger.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		writeError(w, r, http.StatusInternalServerError, "something went wrong")
	}
}
