package http

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"maps"
	"net/http"
	"net/url"
	"path"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/services"
)

const (
	// AssistantsPath is where assistants reach the server, over MCP.
	AssistantsPath = "/mcp"
	// protectedResourcePath and authorizationServerPath are where an assistant
	// reads how to sign in, which RFC 9728 and RFC 8414 fix.
	protectedResourcePath   = "/.well-known/oauth-protected-resource"
	authorizationServerPath = "/.well-known/oauth-authorization-server"
	authorizePath           = "/auth/authorize"
	assistantTokenPath      = "/auth/assistant-token" // #nosec G101 -- a path, not a token
	assistantSignOutPath    = "/auth/assistant-sign-out"

	// maxAssistantState and maxAssistantURL bound what an assistant's request
	// carries, so all of it fits in the cookie that takes it past the provider.
	maxAssistantState = 1024
	maxAssistantURL   = 400
	// maxClientDocument and clientDocumentTimeout bound reading an assistant's
	// document.
	maxClientDocument     = 64 << 10
	clientDocumentTimeout = 5 * time.Second
)

// assistantSites are the only sites an assistant is let in from: its document,
// which says who it is, is read only from one, and the code for its token goes
// only to one, or to a program on the person's own computer. So nobody else
// can pass for an assistant, or have the server fetch an address they choose.
// docqet:tradeoff tradeoff:only-assistants-docqet-knows
var assistantSites = []string{"claude.ai", "claude.com", "chatgpt.com"}

// AssistantsHandler signs assistants in: the part of OAuth that MCP asks for,
// in front of the team's identity provider. What an assistant gets is one of
// Docqet's own tokens, as any tool does.
type AssistantsHandler struct {
	*AuthHandler
	documents *http.Client
}

// NewAssistantsHandler returns an AssistantsHandler over signIn, which must
// have an authenticator, reading assistants' documents through transport, or
// Go's own when it's nil.
func NewAssistantsHandler(signIn *AuthHandler, transport http.RoundTripper) *AssistantsHandler {
	return &AssistantsHandler{AuthHandler: signIn, documents: &http.Client{
		Transport: transport,
		Timeout:   clientDocumentTimeout,
		// A document is read from the site that vouches for it or not at all.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
}

// RegisterRoutes mounts what an assistant needs to sign in, all of it reached
// before it has.
func (h *AssistantsHandler) RegisterRoutes(r chi.Router) {
	r.Get(protectedResourcePath, h.ProtectedResource)
	r.Get(protectedResourcePath+AssistantsPath, h.ProtectedResource)
	r.Get(authorizationServerPath, h.AuthorizationServer)
	r.Get(authorizePath, h.Authorize)
	r.Post(authorizePath, h.AllowAssistant)
	r.Post(assistantTokenPath, h.AssistantToken)
	r.Post(assistantSignOutPath, h.SignOutAssistant)
}

// ProtectedResourceResource says where to sign in for the server's MCP
// endpoint, as RFC 9728 has it.
type ProtectedResourceResource struct {
	Resource               string   `json:"resource"`
	ResourceName           string   `json:"resource_name"`
	AuthorizationServers   []string `json:"authorization_servers"`
	ScopesSupported        []string `json:"scopes_supported"`
	BearerMethodsSupported []string `json:"bearer_methods_supported"`
}

// assistantScopes are what an assistant can be allowed, as OAuth's scopes.
// Whichever it asks for, the person chooses on the page that asks them.
var assistantScopes = []string{string(auth.AccessLook), string(auth.AccessChange)}

// ProtectedResource says where an assistant signs in.
func (h *AssistantsHandler) ProtectedResource(w http.ResponseWriter, r *http.Request) {
	render.JSON(w, r, ProtectedResourceResource{
		Resource: h.resource(), ResourceName: "Docqet", AuthorizationServers: []string{h.auth.PublicURL()},
		ScopesSupported: assistantScopes, BearerMethodsSupported: []string{"header"},
	})
}

// resource is the MCP endpoint's address, as assistants name it.
func (h *AssistantsHandler) resource() string {
	return h.auth.PublicURL() + AssistantsPath
}

// AuthorizationServerResource says how to sign in, as RFC 8414 has it.
type AuthorizationServerResource struct {
	Issuer                            string   `json:"issuer"`
	AuthorizationEndpoint             string   `json:"authorization_endpoint"`
	TokenEndpoint                     string   `json:"token_endpoint"`
	RevocationEndpoint                string   `json:"revocation_endpoint"`
	ScopesSupported                   []string `json:"scopes_supported"`
	ResponseTypesSupported            []string `json:"response_types_supported"`
	GrantTypesSupported               []string `json:"grant_types_supported"`
	TokenEndpointAuthMethodsSupported []string `json:"token_endpoint_auth_methods_supported"`
	CodeChallengeMethodsSupported     []string `json:"code_challenge_methods_supported"`
	// RevocationEndpointAuthMethodsSupported says holding a token is enough to
	// end it. Left out, it would mean an assistant needs a secret.
	RevocationEndpointAuthMethodsSupported []string `json:"revocation_endpoint_auth_methods_supported"`
	// ClientIDMetadataDocumentSupported says an assistant is known by the
	// address of its document, so it needn't register.
	ClientIDMetadataDocumentSupported bool `json:"client_id_metadata_document_supported"`
	// AuthorizationResponseIssParameterSupported says every answer names the
	// server, as RFC 9207 has it.
	AuthorizationResponseIssParameterSupported bool `json:"authorization_response_iss_parameter_supported"`
}

// AuthorizationServer says how an assistant signs in.
func (h *AssistantsHandler) AuthorizationServer(w http.ResponseWriter, r *http.Request) {
	issuer := h.auth.PublicURL()
	render.JSON(w, r, AuthorizationServerResource{
		Issuer: issuer, AuthorizationEndpoint: issuer + authorizePath, TokenEndpoint: issuer + assistantTokenPath,
		RevocationEndpoint: issuer + assistantSignOutPath, RevocationEndpointAuthMethodsSupported: []string{"none"},
		ScopesSupported: assistantScopes, ResponseTypesSupported: []string{"code"}, GrantTypesSupported: []string{"authorization_code"},
		TokenEndpointAuthMethodsSupported: []string{"none"}, CodeChallengeMethodsSupported: []string{"S256"},
		ClientIDMetadataDocumentSupported: true, AuthorizationResponseIssParameterSupported: true,
	})
}

// assistantRequest is what an assistant asks someone to allow, and where its
// code goes. Access is what they chose.
type assistantRequest struct {
	Client    string      `json:"client"`
	Name      string      `json:"name"`
	Redirect  string      `json:"redirect"`
	State     string      `json:"state,omitempty"`
	Challenge string      `json:"challenge"`
	Access    auth.Access `json:"access"`
}

func (a assistantRequest) token() services.TokenRequest {
	return services.TokenRequest{Name: a.Name, Access: a.Access, Days: services.DefaultTokenDays, Challenge: a.Challenge, Client: a.Client}
}

// ClientSite is the site that says who the assistant is, and RedirectHost
// where its code goes, for the page that asks to show.
func (a assistantRequest) ClientSite() string   { return hostOf(a.Client) }
func (a assistantRequest) RedirectHost() string { return hostOf(a.Redirect) }

// OnThisComputer says whether its code goes to a program on the person's own
// computer, which any program there could be listening for.
func (a assistantRequest) OnThisComputer() bool {
	u, err := url.Parse(a.Redirect)
	return err == nil && isLoopback(u)
}

func hostOf(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	return u.Hostname()
}

// oauthError is what went wrong, as OAuth names it.
type oauthError struct{ code, why string }

// back sends the browser to the assistant with answer, which always says which
// server it's from, so an assistant signing in to two can't mix them up.
func (h *AuthHandler) back(w http.ResponseWriter, r *http.Request, to assistantRequest, answer url.Values) {
	u, err := url.Parse(to.Redirect)
	if err != nil || !codeCanGoTo(u) {
		writeText(w, http.StatusBadRequest, "This sign-in is for somewhere Docqet doesn't send anyone. Start again from the assistant.")
		return
	}
	q := u.Query()
	maps.Copy(q, answer)
	if to.State != "" {
		q.Set("state", to.State)
	}
	q.Set("iss", h.auth.PublicURL())
	u.RawQuery = q.Encode()
	http.Redirect(w, r, u.String(), http.StatusSeeOther)
}

func (e oauthError) values() url.Values {
	return url.Values{"error": {e.code}, "error_description": {e.why}}
}

// readRequest reads what an assistant asks for from a query or a form, and
// answers itself, returning false, when it can't be asked. Until the assistant
// and where its code goes are known to be right, that's a page, and nobody is
// sent anywhere.
func (h *AssistantsHandler) readRequest(w http.ResponseWriter, r *http.Request, v url.Values) (assistantRequest, bool) {
	req := assistantRequest{Client: v.Get("client_id"), Redirect: v.Get("redirect_uri"), State: v.Get("state"), Challenge: v.Get("code_challenge"), Access: auth.AccessLook}
	name, err := h.knownAssistant(r.Context(), req.Client, req.Redirect)
	if err != nil {
		h.logger.InfoContext(r.Context(), "assistant refused", "client", req.Client, "error", err)
		status, why := http.StatusBadGateway, "Docqet couldn't check which assistant this is right now. Try again soon."
		if errors.Is(err, errUnknownAssistant) {
			status, why = http.StatusBadRequest, "Docqet doesn't know this assistant, so it isn't let in. It knows Claude and ChatGPT."
		}
		writeText(w, status, why)
		return req, false
	}
	req.Name = name

	var wrong *oauthError
	switch resource := v.Get("resource"); {
	case len(req.State) > maxAssistantState:
		req.State = ""
		wrong = &oauthError{"invalid_request", fmt.Sprintf("state is longer than %d characters", maxAssistantState)}
	case v.Get("response_type") != "code":
		wrong = &oauthError{"unsupported_response_type", "response_type must be code"}
	case v.Get("code_challenge_method") != "S256":
		wrong = &oauthError{"invalid_request", "code_challenge_method must be S256"}
	case resource != "" && strings.TrimRight(resource, "/") != h.resource():
		wrong = &oauthError{"invalid_target", "resource must be " + h.resource()}
	default:
		if _, err := req.token().Check(); err != nil {
			wrong = &oauthError{"invalid_request", strings.TrimPrefix(err.Error(), services.ErrInvalidToken.Error()+": ")}
		}
	}
	if wrong != nil {
		h.back(w, r, req, wrong.values())
		return req, false
	}
	return req, true
}

// errUnknownAssistant is for an assistant that isn't one Docqet lets in, or
// that says something about itself its document doesn't.
var errUnknownAssistant = errors.New("not an assistant this server lets in")

// clientDocument is what an assistant's document says about it.
type clientDocument struct {
	ClientID     string   `json:"client_id"`
	ClientName   string   `json:"client_name"`
	RedirectURIs []string `json:"redirect_uris"`
}

// knownAssistant returns the name of the assistant whose document is at
// client, once that document says its codes can go to redirect.
// docqet:implements capability:connect-an-assistant
func (h *AssistantsHandler) knownAssistant(ctx context.Context, client, redirect string) (string, error) {
	u, err := url.Parse(client)
	if err != nil || len(client) > maxAssistantURL || u.Scheme != "https" || !slices.Contains(assistantSites, u.Host) || u.User != nil ||
		u.RawQuery != "" || u.Fragment != "" || len(u.Path) < 2 || path.Clean(u.Path) != u.Path || u.String() != client {
		return "", fmt.Errorf("%w: its ID isn't a document's address on a site it knows", errUnknownAssistant)
	}
	to, err := url.Parse(redirect)
	if err != nil || len(redirect) > maxAssistantURL || !codeCanGoTo(to) {
		return "", fmt.Errorf("%w: its code would go somewhere else", errUnknownAssistant)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, client, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("Accept", "application/json")
	res, err := h.documents.Do(req)
	if err != nil {
		return "", fmt.Errorf("reading the assistant's document: %w", err)
	}
	defer func() { _ = res.Body.Close() }()
	if res.StatusCode >= http.StatusInternalServerError || res.StatusCode == http.StatusTooManyRequests {
		return "", fmt.Errorf("reading the assistant's document: its site answered %d", res.StatusCode)
	}
	var doc clientDocument
	if res.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(res.Body, maxClientDocument)).Decode(&doc) != nil {
		return "", fmt.Errorf("%w: there's no document at its ID", errUnknownAssistant)
	}
	switch {
	case doc.ClientID != client:
		return "", fmt.Errorf("%w: its document is another's", errUnknownAssistant)
	case !slices.ContainsFunc(doc.RedirectURIs, func(declared string) bool { return sameRedirect(declared, to) }):
		return "", fmt.Errorf("%w: its document doesn't name where its code would go", errUnknownAssistant)
	case doc.ClientName == "":
		return u.Host, nil
	}
	return doc.ClientName, nil
}

// codeCanGoTo says whether a code can be sent to u: a site assistants are let
// in from, or a program on the person's own computer.
func codeCanGoTo(u *url.URL) bool {
	if u.User != nil || u.Fragment != "" {
		return false
	}
	return u.Scheme == "https" && slices.Contains(assistantSites, u.Host) || isLoopback(u)
}

func isLoopback(u *url.URL) bool {
	return u.Scheme == "http" && slices.Contains([]string{"localhost", "127.0.0.1", "::1"}, u.Hostname())
}

// sameRedirect says whether to is the address declared is, whole. On the
// person's own computer it can have any port, since a program there takes
// whichever is free.
func sameRedirect(declared string, to *url.URL) bool {
	if declared == to.String() {
		return true
	}
	d, err := url.Parse(declared)
	return err == nil && isLoopback(d) && isLoopback(to) &&
		d.Hostname() == to.Hostname() && d.EscapedPath() == to.EscapedPath() && d.RawQuery == to.RawQuery
}

// Authorize asks someone whether to let an assistant act for them: a page
// saying which, where its code goes, and what it could do, for them to choose.
// docqet:implements capability:connect-an-assistant
func (h *AssistantsHandler) Authorize(w http.ResponseWriter, r *http.Request) {
	if req, ok := h.readRequest(w, r, r.URL.Query()); ok {
		h.writePage(w, assistantPage, assistantView{Provider: h.provider, Request: req, Resource: h.resource(), Days: services.DefaultTokenDays})
	}
}

// AllowAssistant is that page's button: it starts signing in at the provider,
// which decides who the assistant acts for. Only the page itself can press it.
// docqet:implements capability:connect-an-assistant
func (h *AssistantsHandler) AllowAssistant(w http.ResponseWriter, r *http.Request) {
	if !fromOwnPage(r) {
		writeText(w, http.StatusForbidden, "This didn't come from Docqet's own page. Start again from the assistant.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := r.ParseForm(); err != nil {
		writeText(w, http.StatusBadRequest, "The form can't be read. Start again from the assistant.")
		return
	}
	req, ok := h.readRequest(w, r, r.PostForm)
	if !ok {
		return
	}
	// Anything but the choice to let it change things only looks. No assistant
	// is ever let do all its person can.
	// docqet:implements rule:a-tool-does-only-what-was-allowed
	if r.PostForm.Get("access") == string(auth.AccessChange) {
		req.Access = auth.AccessChange
	}
	ls := newLoginState()
	ls.Assistant = &req
	h.setLoginState(w, ls)
	http.Redirect(w, r, h.auth.OfflineLoginURL(ls.State, ls.Nonce, ls.Verifier), http.StatusSeeOther)
}

// allowAssistant finishes a sign-in someone started by letting an assistant
// act for them: it sends the assistant a code only it can swap for its token.
// docqet:implements capability:connect-an-assistant
func (h *AuthHandler) allowAssistant(w http.ResponseWriter, r *http.Request, ls loginState) {
	h.forgetLoginState(w)
	q, req := r.URL.Query(), *ls.Assistant
	if e := q.Get("error"); e != "" {
		h.back(w, r, req, oauthError{"access_denied", "the identity provider didn't sign you in: " + e}.values())
		return
	}
	tokens, id, err := h.auth.Exchange(r.Context(), q.Get("code"), ls.Verifier, ls.Nonce)
	if err != nil {
		h.logger.InfoContext(r.Context(), "sign-in refused", "error", err)
		why := "the sign-in didn't go through"
		if errors.Is(err, auth.ErrNotAllowed) {
			why = "signed in, but the server's allow rules don't let you in"
		}
		h.back(w, r, req, oauthError{"access_denied", why}.values())
		return
	}
	code, err := h.tokens.Allow(r.Context(), req.token(), id, tokens.RefreshToken)
	if err != nil {
		h.logger.ErrorContext(r.Context(), "issuing a code failed", "error", err)
		h.back(w, r, req, oauthError{"server_error", "something went wrong on the server"}.values())
		return
	}
	h.logger.InfoContext(r.Context(), "allowed an assistant", "issuer", id.Issuer, "subject", id.Subject, "email", id.Email, "client", req.Client, "access", req.Access)
	h.back(w, r, req, url.Values{"code": {code}})
}

// AssistantTokenResource is an assistant's token, as OAuth answers with one.
// There's no refresh token: when it runs out, the person connects again.
// docqet:tradeoff tradeoff:assistants-connect-again
type AssistantTokenResource struct {
	AccessToken string `json:"access_token"`
	TokenType   string `json:"token_type"`
	ExpiresIn   int64  `json:"expires_in"`
	Scope       string `json:"scope"`
}

// OAuthErrorResource is why an assistant didn't get its token.
type OAuthErrorResource struct {
	Error       string `json:"error"`
	Description string `json:"error_description"`
}

// AssistantToken swaps a code for the token someone allowed an assistant.
// docqet:implements capability:connect-an-assistant
func (h *AssistantsHandler) AssistantToken(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	refuse := func(status int, e oauthError) {
		render.Status(r, status)
		render.JSON(w, r, OAuthErrorResource{Error: e.code, Description: e.why})
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := r.ParseForm(); err != nil {
		refuse(http.StatusBadRequest, oauthError{"invalid_request", "the form can't be read"})
		return
	}
	form := r.PostForm
	if form.Get("grant_type") != "authorization_code" {
		refuse(http.StatusBadRequest, oauthError{"unsupported_grant_type", "grant_type must be authorization_code"})
		return
	}
	if form.Get("client_id") == "" {
		refuse(http.StatusBadRequest, oauthError{"invalid_request", "client_id must be given"})
		return
	}
	if resource := form.Get("resource"); resource != "" && strings.TrimRight(resource, "/") != h.resource() {
		refuse(http.StatusBadRequest, oauthError{"invalid_target", "resource must be " + h.resource()})
		return
	}
	secret, t, err := h.tokens.Redeem(r.Context(), form.Get("code"), form.Get("code_verifier"), form.Get("client_id"))
	if errors.Is(err, services.ErrTokenCodeRefused) {
		refuse(http.StatusBadRequest, oauthError{"invalid_grant", "that code has run out, been used, or isn't yours: start again"})
		return
	}
	if err != nil {
		h.logger.ErrorContext(r.Context(), "issuing a token failed", "error", err)
		refuse(http.StatusInternalServerError, oauthError{"server_error", "something went wrong"})
		return
	}
	h.logger.InfoContext(r.Context(), "issued a token", "token", t.ID, "issuer", t.Owner.Issuer, "subject", t.Owner.Subject, "email", t.Email, "access", t.Access)
	scope := string(auth.AccessLook)
	if t.Access == string(auth.AccessChange) {
		scope = strings.Join(assistantScopes, " ")
	}
	render.JSON(w, r, AssistantTokenResource{AccessToken: secret, TokenType: "Bearer", ExpiresIn: int64(time.Until(t.ExpiresAt).Seconds()), Scope: scope})
}

// SignOutAssistant ends an assistant's token when the person signs out of
// Docqet there, as RFC 7009 has it. Whoever holds a token can end it. The
// answer is the same when it isn't one, so it says nothing about which are.
// docqet:implements capability:connect-an-assistant
func (h *AssistantsHandler) SignOutAssistant(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := r.ParseForm(); err != nil || r.PostForm.Get("token") == "" {
		render.Status(r, http.StatusBadRequest)
		render.JSON(w, r, OAuthErrorResource{Error: "invalid_request", Description: "token must be given, in a form"})
		return
	}
	if err := h.tokens.End(r.Context(), r.PostForm.Get("token")); err != nil {
		h.logger.ErrorContext(r.Context(), "ending a token failed", "error", err)
		// It may still work, so the assistant is told to try again.
		render.Status(r, http.StatusServiceUnavailable)
		render.JSON(w, r, OAuthErrorResource{Error: "server_error", Description: "something went wrong: try again"})
		return
	}
	h.logger.InfoContext(r.Context(), "an assistant signed out")
	w.WriteHeader(http.StatusOK)
}

// Middleware lets a request to the MCP endpoint in only with a token Docqet
// issued, in its header: never a browser's cookie, nor a provider's or a CI's
// own token. One without is told where to sign in.
// docqet:implements mechanism:oidc-authentication capability:connect-an-assistant
// docqet:implements rule:a-tool-goes-when-its-person-does
func (h *AssistantsHandler) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		raw = strings.TrimSpace(raw)
		challenge := fmt.Sprintf(`Bearer resource_metadata="%s", scope="%s"`, h.auth.PublicURL()+protectedResourcePath+AssistantsPath, strings.Join(assistantScopes, " "))
		if !h.tokens.Issued(raw) {
			w.Header().Set("WWW-Authenticate", challenge)
			writeError(w, r, http.StatusUnauthorized, "this server needs sign-in, which the assistant starts")
			return
		}
		id, err := h.tokens.Verify(r.Context(), raw)
		if err != nil {
			level := slog.LevelInfo
			if !errors.Is(err, auth.ErrUnauthenticated) {
				level = slog.LevelWarn
			}
			h.logger.Log(r.Context(), level, "token refused", "path", r.URL.Path, "error", err)
			if !errors.Is(err, auth.ErrUnauthenticated) {
				writeError(w, r, http.StatusServiceUnavailable, "the server can't check who you are right now: try again soon")
				return
			}
			w.Header().Set("WWW-Authenticate", challenge+`, error="invalid_token"`)
			writeError(w, r, http.StatusUnauthorized, "that sign-in has ended: connect again")
			return
		}
		next.ServeHTTP(w, r.WithContext(auth.WithIdentity(r.Context(), id)))
	})
}
