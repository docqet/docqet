package http

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"
	"golang.org/x/oauth2"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/services"
)

const (
	// idCookie carries a browser's ID token: the whole token, since the
	// server keeps no sessions.
	idCookie = "docqet_id"
	// loginCookie carries a browser sign-in's state, nonce and PKCE verifier,
	// and its return path or the token it's to allow, from where it starts to
	// /auth/callback.
	loginCookie = "docqet_login"
	// loginTTL bounds how long a browser has to come back from the provider.
	loginTTL = 10 * time.Minute
	// readinessPath is the readiness probe, which infrastructure, such as
	// Compose's healthcheck, reaches without a token.
	readinessPath = "/api/v1/readyz"
	// maxCookieToken is the largest ID token a cookie can carry: browsers
	// keep about 4 KB a cookie, its name and attributes included.
	maxCookieToken = 3800
	// maxCLIState is the longest state the CLI can ask for back.
	maxCLIState = 128
)

// AuthHandler lets people and tools in, through the team's identity
// provider. With no authenticator, the server is open: every request is let
// in, and the sign-in routes say there's no sign-in.
type AuthHandler struct {
	logger *slog.Logger
	auth   *auth.Authenticator
	tokens *services.TokenService
	// provider is how the sign-in page names the team's provider.
	provider provider
}

// NewAuthHandler returns an AuthHandler over a and the tokens Docqet issues,
// both nil when the server is open.
func NewAuthHandler(logger *slog.Logger, a *auth.Authenticator, tokens *services.TokenService) *AuthHandler {
	h := &AuthHandler{logger: logger, auth: a, tokens: tokens}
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
		r.Post("/cli", h.AllowCLI)
		r.Post("/token", h.Token)
	})
}

// Middleware lets a request in only with a token the authenticator accepts,
// except the health checks and the sign-in routes. A browser's GET may carry
// it in the cookie. Anything else, such as sending states, takes a bearer
// token, so a page on another site can't send states as someone signed in.
// Without one, the API answers 401, and the UI's pages send the browser to
// sign in, which decides whether to show the sign-in page.
// What it lets in carries who the token says it is, as auth.IdentityFrom reads.
// A token issued to a tool, whatever it may do, only reads here.
// docqet:implements mechanism:oidc-authentication capability:sign-in capability:programmatic-access
// docqet:implements rule:a-tool-does-only-what-was-allowed
func (h *AuthHandler) Middleware(next http.Handler) http.Handler {
	return h.middleware(next, isRead, auth.AccessAll)
}

// MiddlewareForUI is Middleware for what the UI itself changes, such as
// sorting feedback: there, the cookie counts for a change too, when it's the
// server's own pages that sent it, and so does a tool's token, when whoever it
// acts for let it change feedback and updates.
// docqet:implements mechanism:oidc-authentication rule:a-tool-does-only-what-was-allowed
func (h *AuthHandler) MiddlewareForUI(next http.Handler) http.Handler {
	return h.middleware(next, func(r *http.Request) bool { return isRead(r) || fromOwnPage(r) }, auth.AccessAll, auth.AccessChange)
}

// OnlyInPerson lets in only a request that may do all its person can, for what
// no tool may, even to read, such as the tokens acting for them.
// docqet:implements rule:a-tool-does-only-what-was-allowed
func (h *AuthHandler) OnlyInPerson(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if id, ok := auth.IdentityFrom(r.Context()); !ok || id.Access != auth.AccessAll {
			writeError(w, r, http.StatusForbidden, notAllowedToTools)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// notAllowedToTools is what a tool is told when it tries what its token
// doesn't allow.
const notAllowedToTools = "this token isn't allowed to do that: whoever it acts for can, once they've run `docqet login`"

// verify says who a token is from: one Docqet issued, or an issuer's own.
func (h *AuthHandler) verify(ctx context.Context, raw string) (auth.Identity, error) {
	if h.tokens.Issued(raw) {
		return h.tokens.Verify(ctx, raw)
	}
	return h.auth.Verify(ctx, raw)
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

// middleware is Middleware, with the cookie counting where cookieCounts says,
// and only a token with one of the kinds of access in canChange changing
// anything.
func (h *AuthHandler) middleware(next http.Handler, cookieCounts func(*http.Request) bool, canChange ...auth.Access) http.Handler {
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
		id, err := h.verify(r.Context(), raw)
		if err != nil {
			h.refuse(w, r, read, raw != "", err)
			return
		}
		if !read && !slices.Contains(canChange, id.Access) {
			h.logger.InfoContext(r.Context(), "not allowed by its token", "method", r.Method, "path", p, "token", id.TokenID)
			writeError(w, r, http.StatusForbidden, notAllowedToTools)
			return
		}
		level := slog.LevelDebug
		if !read {
			level = slog.LevelInfo
		}
		h.logger.Log(r.Context(), level, "let in", "method", r.Method, "path", p, "issuer", id.Issuer, "subject", id.Subject, "email", id.Email, "token", id.TokenID)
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
	case !errors.Is(err, auth.ErrNotAllowed) && !errors.Is(err, auth.ErrUnauthenticated):
		// Nothing's wrong with the token: it couldn't be looked up, or the
		// provider couldn't be asked about its owner.
		writeError(w, r, http.StatusServiceUnavailable, "the server can't check who you are right now: try again soon")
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
	Return   string `json:"return,omitempty"`
	// Allow is the token signing in is to allow, for the command line, in
	// place of signing the browser itself in.
	Allow *cliRequest `json:"allow,omitempty"`
	// Assistant is the same, for an assistant.
	Assistant *assistantRequest `json:"assistant,omitempty"`
}

// Login starts a browser's sign-in at the provider: the sign-in page's
// button, and renewing a sign-in that's run out.
// docqet:implements capability:sign-in
func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	ls := newLoginState()
	ls.Return = localPath(r.URL.Query().Get("return"))
	h.setLoginState(w, ls)
	http.Redirect(w, r, h.auth.LoginURL(ls.State, ls.Nonce, ls.Verifier), http.StatusFound)
}

func newLoginState() loginState {
	return loginState{State: rand.Text(), Nonce: rand.Text(), Verifier: oauth2.GenerateVerifier()}
}

// setLoginState keeps ls in the browser until it comes back.
func (h *AuthHandler) setLoginState(w http.ResponseWriter, ls loginState) {
	data, _ := json.Marshal(ls)
	http.SetCookie(w, &http.Cookie{
		Name: loginCookie, Value: base64.RawURLEncoding.EncodeToString(data), Path: "/auth",
		MaxAge: int(loginTTL.Seconds()), HttpOnly: true, Secure: h.auth.Secure(), SameSite: http.SameSiteLaxMode,
	})
}

// Callback is where the provider sends the browser back. A sign-in that's to
// allow the command line or an assistant a token sends it a code for one. A browser's own has
// its ID token kept in a cookie, whole. The cookie lasts until the browser
// closes, past the token, so a token that runs out while the browser is open
// is renewed without the sign-in page: an expired one lets nothing in.
// docqet:implements capability:sign-in
// docqet:tradeoff tradeoff:no-sessions
func (h *AuthHandler) Callback(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	ls, ok := h.loginState(r)
	if !ok || subtle.ConstantTimeCompare([]byte(ls.State), []byte(q.Get("state"))) != 1 {
		writeText(w, http.StatusBadRequest, "This sign-in has expired, or didn't start here. Go back to Docqet to sign in again.")
		return
	}
	if ls.Allow != nil {
		h.allow(w, r, ls)
		return
	}
	if ls.Assistant != nil {
		h.allowAssistant(w, r, ls)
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
	h.forgetLoginState(w)
	http.SetCookie(w, &http.Cookie{
		Name: idCookie, Value: tokens.IDToken, Path: "/",
		HttpOnly: true, Secure: h.auth.Secure(), SameSite: http.SameSiteLaxMode,
	})
	http.Redirect(w, r, ls.Return, http.StatusSeeOther)
}

func (h *AuthHandler) forgetLoginState(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{Name: loginCookie, Path: "/auth", MaxAge: -1, HttpOnly: true, Secure: h.auth.Secure()})
}

// allow finishes a sign-in someone started by allowing the command line a
// token: it sends the CLI, listening on 127.0.0.1, a code only it can swap for
// the token. The browser itself isn't signed in.
// docqet:implements capability:sign-in capability:let-a-tool-act-for-you
func (h *AuthHandler) allow(w http.ResponseWriter, r *http.Request, ls loginState) {
	h.forgetLoginState(w)
	q := r.URL.Query()
	if e := q.Get("error"); e != "" {
		ls.Allow.back(w, r, url.Values{"error": {"the identity provider didn't sign you in: " + e}})
		return
	}
	tokens, id, err := h.auth.Exchange(r.Context(), q.Get("code"), ls.Verifier, ls.Nonce)
	if err != nil {
		h.logger.InfoContext(r.Context(), "sign-in refused", "error", err)
		why := "the sign-in didn't go through"
		if errors.Is(err, auth.ErrNotAllowed) {
			why = "signed in, but the server's allow rules don't let you in"
		}
		ls.Allow.back(w, r, url.Values{"error": {why}})
		return
	}
	code, err := h.tokens.Allow(r.Context(), ls.Allow.token(), id, tokens.RefreshToken)
	if err != nil {
		h.logger.ErrorContext(r.Context(), "issuing a code failed", "error", err)
		ls.Allow.back(w, r, url.Values{"error": {"something went wrong on the server"}})
		return
	}
	h.logger.InfoContext(r.Context(), "allowed a token", "issuer", id.Issuer, "subject", id.Subject, "email", id.Email, "name", ls.Allow.Name, "access", ls.Allow.Access, "days", ls.Allow.Days)
	ls.Allow.back(w, r, url.Values{"code": {code}})
}

// Logout forgets a browser's sign-in. It doesn't sign the person out of the
// provider, and can't end a copy of the token taken elsewhere. It shows the
// sign-in page, saying so, rather than going back to the UI, which would send
// the browser straight back through sign-in.
// docqet:implements capability:sign-out
func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: idCookie, Path: "/", MaxAge: -1, HttpOnly: true, Secure: h.auth.Secure(), SameSite: http.SameSiteLaxMode})
	h.writePage(w, signInPage, signInView{Provider: h.provider, Return: "/", SignedOut: true})
}

// cliRequest is a token the command line asks someone to allow, and where it's
// listening for the code.
type cliRequest struct {
	Port      int         `json:"port"`
	State     string      `json:"state"`
	Challenge string      `json:"challenge"`
	Name      string      `json:"name"`
	Access    auth.Access `json:"access"`
	Days      int         `json:"days"`
}

// parseCLIRequest reads a cliRequest from a query or a form.
func parseCLIRequest(v url.Values) (cliRequest, error) {
	c := cliRequest{State: v.Get("state"), Challenge: v.Get("code_challenge"), Name: v.Get("name"), Access: auth.Access(v.Get("access"))}
	var err error
	if c.Port, err = strconv.Atoi(v.Get("port")); err != nil || c.Port < 1 || c.Port > 65535 {
		return c, errors.New("port must be the port docqet listens on")
	}
	if c.State == "" || len(c.State) > maxCLIState {
		return c, fmt.Errorf("state must be given, in at most %d characters", maxCLIState)
	}
	if c.Days, err = strconv.Atoi(v.Get("days")); err != nil {
		return c, errors.New("days must be a number")
	}
	checked, err := c.token().Check()
	if err != nil {
		return c, errors.New(strings.TrimPrefix(err.Error(), services.ErrInvalidToken.Error()+": "))
	}
	c.Name = checked.Name
	return c, nil
}

func (c cliRequest) token() services.TokenRequest {
	return services.TokenRequest{Name: c.Name, Access: c.Access, Days: c.Days, Challenge: c.Challenge}
}

// back sends the browser to the command line, on the same machine as it, with
// answer.
func (c cliRequest) back(w http.ResponseWriter, r *http.Request, answer url.Values) {
	answer.Set("state", c.State)
	http.Redirect(w, r, fmt.Sprintf("http://127.0.0.1:%d/callback?%s", c.Port, answer.Encode()), http.StatusFound)
}

// CLI asks someone whether to allow the command line a token: a page saying
// what for, whose button goes on to the provider.
// docqet:implements capability:sign-in capability:let-a-tool-act-for-you
// docqet:tradeoff tradeoff:cli-signs-in-through-the-server
func (h *AuthHandler) CLI(w http.ResponseWriter, r *http.Request) {
	req, err := parseCLIRequest(r.URL.Query())
	if err != nil {
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	h.writePage(w, allowPage, allowView{Provider: h.provider, Request: req})
}

// AllowCLI is that page's button: it starts signing in at the provider, which
// decides who the token acts for. Only the page itself can press it, so no
// other site can allow a token for someone who's still signed in there.
// docqet:implements capability:sign-in capability:let-a-tool-act-for-you
func (h *AuthHandler) AllowCLI(w http.ResponseWriter, r *http.Request) {
	if !fromOwnPage(r) {
		writeText(w, http.StatusForbidden, "This didn't come from Docqet's own page. Start again from the command line.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := r.ParseForm(); err != nil {
		writeError(w, r, http.StatusBadRequest, "the form can't be read")
		return
	}
	req, err := parseCLIRequest(r.PostForm)
	if err != nil {
		writeError(w, r, http.StatusBadRequest, err.Error())
		return
	}
	ls := newLoginState()
	ls.Allow = &req
	h.setLoginState(w, ls)
	http.Redirect(w, r, h.auth.OfflineLoginURL(ls.State, ls.Nonce, ls.Verifier), http.StatusSeeOther)
}

// TokenCodeRequest is a code the browser brought the command line, with the
// verifier it was asked for with.
type TokenCodeRequest struct {
	Code     string `json:"code"`
	Verifier string `json:"verifier"`
}

// IssuedTokenResource is a token just issued, with the token itself, which is
// never shown again.
type IssuedTokenResource struct {
	TokenResource
	Token string `json:"token"`
}

// Token swaps a code for the token someone allowed.
// docqet:implements capability:sign-in capability:let-a-tool-act-for-you
func (h *AuthHandler) Token(w http.ResponseWriter, r *http.Request) {
	var req TokenCodeRequest
	if !decodeAuthRequest(w, r, &req) {
		return
	}
	secret, t, err := h.tokens.Redeem(r.Context(), req.Code, req.Verifier, "")
	if err != nil {
		if errors.Is(err, services.ErrTokenCodeRefused) {
			writeError(w, r, http.StatusUnauthorized, "that code has run out, been used, or isn't yours: start again")
			return
		}
		h.logger.ErrorContext(r.Context(), "issuing a token failed", "error", err)
		writeError(w, r, http.StatusInternalServerError, "something went wrong")
		return
	}
	h.logger.InfoContext(r.Context(), "issued a token", "token", t.ID, "issuer", t.Owner.Issuer, "subject", t.Owner.Subject, "email", t.Email, "access", t.Access)
	w.Header().Set("Cache-Control", "no-store")
	render.JSON(w, r, IssuedTokenResource{TokenResource: NewTokenResource(t, ""), Token: secret})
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
