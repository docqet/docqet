package http

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/services"
)

// currentToken stands for the ID of the token a request came with.
const currentToken = "current"

// TokensHandler shows someone the tokens acting for them, and cuts them off.
type TokensHandler struct {
	logger *slog.Logger
	tokens *services.TokenService
}

// NewTokensHandler returns a TokensHandler over tokens.
func NewTokensHandler(logger *slog.Logger, tokens *services.TokenService) *TokensHandler {
	return &TokensHandler{logger: logger, tokens: tokens}
}

// RegisterRoutes mounts the token routes on r, which lets in only someone who
// may do all they can.
func (h *TokensHandler) RegisterRoutes(r chi.Router) {
	r.Get("/tokens", h.ListTokens)
	r.Delete("/tokens/{id}", h.CutOffToken)
}

// TokenResource is a token acting for someone, without the token itself.
type TokenResource struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Access string `json:"access"`
	// Current is whether it's the one the request came with.
	Current    bool       `json:"current"`
	CreatedAt  time.Time  `json:"createdAt"`
	ExpiresAt  time.Time  `json:"expiresAt"`
	LastUsedAt *time.Time `json:"lastUsedAt,omitempty"`
}

// NewTokenResource returns t as a resource, for a request that came with the
// token whose ID is current.
func NewTokenResource(t repositories.Token, current string) TokenResource {
	return TokenResource{ID: t.ID, Name: t.Name, Access: t.Access, Current: t.ID == current, CreatedAt: t.CreatedAt.UTC(), ExpiresAt: t.ExpiresAt.UTC(), LastUsedAt: utc(t.UsedAt)}
}

// ListTokens lists the tokens acting for whoever asks, newest first.
// docqet:implements capability:cut-off-a-tool
func (h *TokensHandler) ListTokens(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFrom(r.Context())
	tokens, err := h.tokens.List(r.Context(), id)
	if err != nil {
		h.fail(w, r, err)
		return
	}
	list := make([]TokenResource, len(tokens))
	for i, t := range tokens {
		list[i] = NewTokenResource(t, id.TokenID)
	}
	writePage(w, r, list)
}

// CutOffToken ends one of them, or, as current, the one the request came with.
// docqet:implements capability:cut-off-a-tool capability:sign-out
func (h *TokensHandler) CutOffToken(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFrom(r.Context())
	token := chi.URLParam(r, "id")
	if token == currentToken {
		token = id.TokenID
	}
	err := h.tokens.CutOff(r.Context(), id, token)
	if errors.Is(err, services.ErrTokenNotFound) {
		writeError(w, r, http.StatusNotFound, "you have no such token")
		return
	}
	if err != nil {
		h.fail(w, r, err)
		return
	}
	h.logger.InfoContext(r.Context(), "cut off a token", "token", token, "issuer", id.Issuer, "subject", id.Subject, "email", id.Email)
	render.NoContent(w, r)
}

func (h *TokensHandler) fail(w http.ResponseWriter, r *http.Request, err error) {
	h.logger.ErrorContext(r.Context(), "a token request failed", "error", err)
	writeError(w, r, http.StatusInternalServerError, "something went wrong")
}
