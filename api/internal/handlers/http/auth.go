package http

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"
	"golang.org/x/oauth2"

	"github.com/docqet/docqet/api/internal/auth"
)

const (
	// idCookie carries a browser's ID token: the whole token, since the
	// server keeps no sessions.
	idCookie = "docqet_id"
	// loginCookie carries a browser sign-in's state, nonce, PKCE verifier and
	// return path, from /auth/login to /auth/callback.
	loginCookie = "docqet_login"
	// loginTTL bounds how long a browser has to come back from the provider.
	loginTTL = 10 * time.Minute
	// readinessPath is the readiness probe, which infrastructure, such as
	// Compose's healthcheck, reaches without a token.
	readinessPath = "/api/v1/readyz"
	// maxCookieToken is the largest ID token a cookie can carry: browsers
	// keep about 4 KB a cookie, its name and attributes included.
	maxCookieToken = 3800
	// cliState starts the state of a sign-in for the CLI, so the callback
	// passes its code on to the CLI rather than exchanging it.
	cliState = "cli."
)

// AuthHandler lets people and tools in, through the team's identity
// provider. With no authenticator, the server is open: every request is let
// in, and the sign-in routes say there's no sign-in.
type AuthHandler struct {
	logger *slog.Logger
	auth   *auth.Authenticator
	// provider is how the sign-in page names the team's provider.
	provider provider
}

// NewAuthHandler returns an AuthHandler over a, which is nil when the server
// is open.
func NewAuthHandler(logger *slog.Logger, a *auth.Authenticator) *AuthHandler {
	h := &AuthHandler{logger: logger, auth: a}
	if a != nil {
		h.provider = providerFor(a.Issuer())
	}
	return h
}

// RegisterRoutes mounts the sign-in routes under /auth.
func (h *AuthHandler) RegisterRoutes(r chi.Router) {
	r.Route("/auth", func(r chi.Router) {
		if h.auth == nil {
			r.HandleFunc("/*", func(w http.ResponseWriter, r *http.Request) {
				writeError(w, r, http.StatusNotFound, "this server has no sign-in set up: it lets in anyone who can reach it")
			})
			return
		}
		r.Get("/sign-in", h.SignIn)
		r.Get("/login", h.Login)
		r.Get("/callback", h.Callback)
		r.Get("/logout", h.Logout)
		r.Get("/cli", h.CLI)
		r.Post("/token", h.Token)
		r.Post("/refresh", h.Refresh)
		r.Post("/revoke", h.Revoke)
	})
}

// Middleware lets a request in only with a token the authenticator accepts,
// except the health checks and the sign-in routes. A browser's GET may carry
// it in the cookie. Anything else, such as sending states, takes a bearer
// token, so a page on another site can't send states as someone signed in.
// Without one, the API answers 401, and the UI's pages send the browser to
// sign in, which decides whether to show the sign-in page.
// What it lets in carries who the token says it is, as auth.IdentityFrom reads.
// docqet:implements mechanism:oidc-authentication capability:sign-in capability:programmatic-access
func (h *AuthHandler) Middleware(next http.Handler) http.Handler {
	return h.middleware(next, isRead)
}

// MiddlewareForUI is Middleware for what the UI itself changes, such as
// sorting feedback: there, the cookie counts for a change too, when it's the
// server's own pages that sent it.
// docqet:implements mechanism:oidc-authentication
func (h *AuthHandler) MiddlewareForUI(next http.Handler) http.Handler {
	return h.middleware(next, func(r *http.Request) bool { return isRead(r) || fromOwnPage(r) })
}

// isRead says whether r only reads.
func isRead(r *http.Request) bool {
	return r.Method == http.MethodGet || r.Method == http.MethodHead
}

// fromOwnPage says whether a browser says r, a change, came from a page this
// server served. A page on a neighboring site, such as an app's at another
// name under the same domain, isn't one, though the browser sends it the
// cookie. Every browser says so on a change, so one that doesn't isn't let by.
func fromOwnPage(r *http.Request) bool {
	if r.Header.Get("Sec-Fetch-Site") == "" && r.Header.Get("Origin") == "" {
		return false
	}
	return http.NewCrossOriginProtection().Check(r) == nil
}

// middleware is Middleware, with the cookie counting where cookieCounts says.
func (h *AuthHandler) middleware(next http.Handler, cookieCounts func(*http.Request) bool) http.Handler {
	if h.auth == nil {
		return next
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := r.URL.Path
		if p == readinessPath || p == "/auth" || strings.HasPrefix(p, "/auth/") {
			next.ServeHTTP(w, r)
			return
		}
		read := isRead(r)
		raw, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok && cookieCounts(r) {
			if c, err := r.Cookie(idCookie); err == nil {
				raw = c.Value
			}
		}
		raw = strings.TrimSpace(raw)
		id, err := h.auth.Verify(r.Context(), raw)
		if err != nil {
			h.refuse(w, r, read, raw != "", err)
			return
		}
		level := slog.LevelDebug
		if !read {
			level = slog.LevelInfo
		}
		h.logger.Log(r.Context(), level, "let in", "method", r.Method, "path", p, "issuer", id.Issuer, "subject", id.Subject, "email", id.Email)
		next.ServeHTTP(w, r.WithContext(auth.WithIdentity(r.Context(), id)))
	})
}

// refuse answers a request without a token the server accepts, and logs why
// a token it was given didn't verify, such as the provider's keys being out
// of reach, so a server turning everyone away says why. The error never holds
// the token.
func (h *AuthHandler) refuse(w http.ResponseWriter, r *http.Request, read, gaveToken bool, err error) {
	api := strings.HasPrefix(r.URL.Path, "/api/")
	if gaveToken && !errors.Is(err, auth.ErrNotAllowed) {
		h.logger.InfoContext(r.Context(), "token refused", "path", r.URL.Path, "error", err)
	}
	switch {
	case errors.Is(err, auth.ErrNotAllowed):
		h.logger.InfoContext(r.Context(), "not let in by the allow rules", "path", r.URL.Path)
		if api {
			writeError(w, r, http.StatusForbidden, "signed in, but the server's allow rules don't let you in")
			return
		}
		writeText(w, http.StatusForbidden, "You're signed in, but this server's allow rules don't let you in. Ask whoever runs it to add you.")
	case api || !read:
		w.Header().Set("WWW-Authenticate", "Bearer")
		writeError(w, r, http.StatusUnauthorized, "this server needs sign-in: run `docqet login`, or send a token in DOCQET_TOKEN")
	default:
		http.Redirect(w, r, "/auth/sign-in?return="+url.QueryEscape(r.URL.RequestURI()), http.StatusSeeOther)
	}
}

// loginState is what a browser's sign-in carries from /auth/login to
// /auth/callback, in a cookie rather than on the server.
type loginState struct {
	State    string `json:"state"`
	Nonce    string `json:"nonce"`
	Verifier string `json:"verifier"`
	Return   string `json:"return"`
}

// Login starts a browser's sign-in at the provider: the sign-in page's
// button, and renewing a sign-in that's run out.
// docqet:implements capability:sign-in
func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	ls := loginState{State: rand.Text(), Nonce: rand.Text(), Verifier: oauth2.GenerateVerifier(), Return: localPath(r.URL.Query().Get("return"))}
	data, _ := json.Marshal(ls)
	http.SetCookie(w, &http.Cookie{
		Name: loginCookie, Value: base64.RawURLEncoding.EncodeToString(data), Path: "/auth",
		MaxAge: int(loginTTL.Seconds()), HttpOnly: true, Secure: h.auth.Secure(), SameSite: http.SameSiteLaxMode,
	})
	http.Redirect(w, r, h.auth.LoginURL(ls.State, ls.Nonce, ls.Verifier), http.StatusFound)
}

// Callback is where the provider sends the browser back. A sign-in for the
// CLI has its code passed on to the CLI. A browser's has it exchanged, and
// its ID token kept in a cookie, whole. The cookie lasts until the browser
// closes, past the token, so a token that runs out while the browser is open
// is renewed without the sign-in page: an expired one lets nothing in.
// docqet:implements capability:sign-in
// docqet:tradeoff tradeoff:no-sessions
func (h *AuthHandler) Callback(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	if rest, ok := strings.CutPrefix(q.Get("state"), cliState); ok {
		h.toCLI(w, r, rest)
		return
	}
	ls, ok := h.loginState(r)
	if !ok || subtle.ConstantTimeCompare([]byte(ls.State), []byte(q.Get("state"))) != 1 {
		writeText(w, http.StatusBadRequest, "This sign-in has expired, or didn't start here. Go back to Docqet to sign in again.")
		return
	}
	if e := q.Get("error"); e != "" {
		writeText(w, http.StatusUnauthorized, "The identity provider didn't sign you in: "+e)
		return
	}
	tokens, id, err := h.auth.Exchange(r.Context(), q.Get("code"), ls.Verifier, ls.Nonce)
	if err != nil {
		h.logger.InfoContext(r.Context(), "sign-in refused", "error", err)
		if errors.Is(err, auth.ErrNotAllowed) {
			writeText(w, http.StatusForbidden, "You're signed in, but this server's allow rules don't let you in. Ask whoever runs it to add you.")
			return
		}
		writeText(w, http.StatusUnauthorized, "The sign-in didn't go through. Go back to Docqet to sign in again.")
		return
	}
	if len(tokens.IDToken) > maxCookieToken {
		h.logger.ErrorContext(r.Context(), "ID token too big for a cookie", "bytes", len(tokens.IDToken))
		writeText(w, http.StatusInternalServerError, fmt.Sprintf("Your ID token is %d bytes, more than a browser keeps in a cookie, usually because of a large groups claim. Whoever runs this server can ask for fewer claims.", len(tokens.IDToken)))
		return
	}
	h.logger.InfoContext(r.Context(), "signed in", "issuer", id.Issuer, "subject", id.Subject, "email", id.Email)
	http.SetCookie(w, &http.Cookie{Name: loginCookie, Path: "/auth", MaxAge: -1, HttpOnly: true, Secure: h.auth.Secure()})
	http.SetCookie(w, &http.Cookie{
		Name: idCookie, Value: tokens.IDToken, Path: "/",
		HttpOnly: true, Secure: h.auth.Secure(), SameSite: http.SameSiteLaxMode,
	})
	http.Redirect(w, r, ls.Return, http.StatusSeeOther)
}

// toCLI passes a CLI sign-in's code on to the CLI listening on 127.0.0.1,
// without exchanging it: only the CLI holds its verifier.
func (h *AuthHandler) toCLI(w http.ResponseWriter, r *http.Request, rest string) {
	portText, state, _ := strings.Cut(rest, ".")
	port, err := strconv.Atoi(portText)
	if err != nil || port < 1 || port > 65535 {
		writeText(w, http.StatusBadRequest, "This sign-in didn't come from docqet login. Run it again.")
		return
	}
	back := url.Values{"state": {state}}
	for _, k := range []string{"code", "error"} {
		if v := r.URL.Query().Get(k); v != "" {
			back.Set(k, v)
		}
	}
	http.Redirect(w, r, fmt.Sprintf("http://127.0.0.1:%d/callback?%s", port, back.Encode()), http.StatusFound)
}

// Logout forgets a browser's sign-in. It doesn't sign the person out of the
// provider, and can't end a copy of the token taken elsewhere. It shows the
// sign-in page, saying so, rather than going back to the UI, which would send
// the browser straight back through sign-in.
// docqet:implements capability:sign-out
func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: idCookie, Path: "/", MaxAge: -1, HttpOnly: true, Secure: h.auth.Secure(), SameSite: http.SameSiteLaxMode})
	h.writeSignInPage(w, signInView{Provider: h.provider, Return: "/", SignedOut: true})
}

// CLI starts a sign-in for `docqet login`, with the CLI's own code challenge
// and nonce, and a state carrying the port it's listening on.
// docqet:implements capability:sign-in
func (h *AuthHandler) CLI(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	port, err := strconv.Atoi(q.Get("port"))
	if err != nil || port < 1 || port > 65535 {
		writeError(w, r, http.StatusBadRequest, "port must be the port docqet login listens on")
		return
	}
	for _, k := range []string{"state", "nonce", "code_challenge"} {
		if v := q.Get(k); v == "" || len(v) > 128 {
			writeError(w, r, http.StatusBadRequest, k+" must be given, in at most 128 characters")
			return
		}
	}
	state := fmt.Sprintf("%s%d.%s", cliState, port, q.Get("state"))
	http.Redirect(w, r, h.auth.CLILoginURL(state, q.Get("nonce"), q.Get("code_challenge")), http.StatusFound)
}

// TokenRequest is a CLI sign-in's code, with the verifier and nonce the CLI
// asked for it with.
type TokenRequest struct {
	Code     string `json:"code"`
	Verifier string `json:"verifier"`
	Nonce    string `json:"nonce"`
}

// RefreshRequest is a refresh token the CLI holds.
type RefreshRequest struct {
	RefreshToken string `json:"refreshToken"`
}

// Token exchanges a CLI sign-in's code for its tokens, with the server's
// client secret and the CLI's verifier.
// docqet:implements capability:sign-in
// docqet:tradeoff tradeoff:cli-signs-in-through-the-server
func (h *AuthHandler) Token(w http.ResponseWriter, r *http.Request) {
	var req TokenRequest
	if !decodeAuthRequest(w, r, &req) {
		return
	}
	tokens, id, err := h.auth.Exchange(r.Context(), req.Code, req.Verifier, req.Nonce)
	if err != nil {
		h.writeAuthError(w, r, err)
		return
	}
	h.logger.InfoContext(r.Context(), "signed in from the command line", "issuer", id.Issuer, "subject", id.Subject, "email", id.Email)
	render.JSON(w, r, tokens)
}

// Refresh renews the CLI's tokens, checking the allow rules again.
// docqet:implements capability:sign-in
func (h *AuthHandler) Refresh(w http.ResponseWriter, r *http.Request) {
	var req RefreshRequest
	if !decodeAuthRequest(w, r, &req) {
		return
	}
	tokens, _, err := h.auth.Refresh(r.Context(), req.RefreshToken)
	if err != nil {
		h.writeAuthError(w, r, err)
		return
	}
	if tokens.RefreshToken == "" {
		tokens.RefreshToken = req.RefreshToken
	}
	render.JSON(w, r, tokens)
}

// Revoke revokes a CLI's refresh token at the provider, for `docqet logout`.
// docqet:implements capability:sign-out
func (h *AuthHandler) Revoke(w http.ResponseWriter, r *http.Request) {
	var req RefreshRequest
	if !decodeAuthRequest(w, r, &req) {
		return
	}
	if err := h.auth.Revoke(r.Context(), req.RefreshToken); err != nil {
		h.logger.WarnContext(r.Context(), "couldn't revoke a refresh token", "error", err)
		writeError(w, r, http.StatusBadGateway, "the identity provider didn't revoke it")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *AuthHandler) writeAuthError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, auth.ErrNotAllowed):
		writeError(w, r, http.StatusForbidden, "signed in, but the server's allow rules don't let you in")
	case errors.Is(err, auth.ErrRefused), errors.Is(err, auth.ErrUnauthenticated):
		h.logger.InfoContext(r.Context(), "sign-in refused", "error", err)
		writeError(w, r, http.StatusUnauthorized, "the sign-in didn't go through: run `docqet login` again")
	default:
		h.logger.ErrorContext(r.Context(), "sign-in failed", "error", err)
		writeError(w, r, http.StatusInternalServerError, "sign-in failed")
	}
}

// loginState reads a browser sign-in's cookie.
func (h *AuthHandler) loginState(r *http.Request) (loginState, bool) {
	var ls loginState
	c, err := r.Cookie(loginCookie)
	if err != nil {
		return ls, false
	}
	data, err := base64.RawURLEncoding.DecodeString(c.Value)
	if err != nil || json.Unmarshal(data, &ls) != nil || ls.State == "" {
		return ls, false
	}
	ls.Return = localPath(ls.Return)
	return ls, true
}

// decodeAuthRequest reads a small JSON body into v, answering 400 when it
// isn't one.
func decodeAuthRequest(w http.ResponseWriter, r *http.Request, v any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 64<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		writeError(w, r, http.StatusBadRequest, "the body isn't what this route takes: "+err.Error())
		return false
	}
	return true
}

// localPath is p when it's a path on this server, or else /, so sign-in
// can't send someone to another site. Browsers drop tabs and newlines from a
// URL and read a backslash as a slash, so a path holding any of them, such as
// "/\t/evil.com", could become "//evil.com", another site: it's refused.
func localPath(p string) string {
	if p == "" || p[0] != '/' || strings.HasPrefix(p, "//") || strings.ContainsFunc(p, func(c rune) bool { return c < 0x20 || c == 0x7f || c == '\\' }) {
		return "/"
	}
	if u, err := url.Parse(p); err != nil || u.Scheme != "" || u.Host != "" {
		return "/"
	}
	return p
}

// writeText answers with a line for a person to read in their browser.
func writeText(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_, _ = fmt.Fprintln(w, msg)
}
