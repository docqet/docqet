package http

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
)

// sites answers for the assistants' own sites, by a document's address, so no
// test reaches them.
type sites map[string]string

func (s sites) RoundTrip(r *http.Request) (*http.Response, error) {
	doc, ok := s[r.URL.String()]
	switch {
	case doc == "down":
		return nil, errors.New("connection refused")
	case strings.HasPrefix(doc, "https://"):
		return &http.Response{StatusCode: http.StatusFound, Header: http.Header{"Location": {doc}}, Body: http.NoBody, Request: r}, nil
	case !ok:
		return &http.Response{StatusCode: http.StatusNotFound, Header: http.Header{}, Body: http.NoBody, Request: r}, nil
	}
	return &http.Response{StatusCode: http.StatusOK, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(doc)), Request: r}, nil
}

const (
	chatGPT      = "https://chatgpt.com/oauth/client.json"
	chatGPTBack  = "https://chatgpt.com/connector_platform_oauth_redirect"
	claudeCode   = "https://claude.ai/oauth/claude-code-client-metadata"
	testResource = testPublicURL + "/mcp"
)

var testSites = sites{
	chatGPT:                       `{"client_id":"` + chatGPT + `","client_name":"ChatGPT","redirect_uris":["` + chatGPTBack + `"]}`,
	claudeCode:                    `{"client_id":"` + claudeCode + `","client_name":"Claude Code","redirect_uris":["http://localhost/callback","http://127.0.0.1/callback"]}`,
	"https://claude.ai/another":   `{"client_id":"` + claudeCode + `","client_name":"Claude","redirect_uris":["http://localhost/callback"]}`,
	"https://claude.ai/elsewhere": `{"client_id":"https://claude.ai/elsewhere","client_name":"Claude","redirect_uris":["https://evil.example.com/callback"]}`,
	"https://claude.ai/moved":     "https://evil.example.com/client.json",
	"https://claude.ai/down":      "down",
}

// assistantServer is a server people can connect assistants to, whose MCP
// endpoint answers with what the token it was reached with may do.
func assistantServer(t *testing.T, provider *oidctest.Issuer, allow string) http.Handler {
	t.Helper()
	a, err := auth.New(context.Background(), auth.Config{
		Issuer: provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret,
		PublicURL: testPublicURL + "/", Allow: allow,
	})
	if err != nil {
		t.Fatal(err)
	}
	signIn := NewAuthHandler(slog.New(slog.DiscardHandler), a, testTokens(t, a))
	h := NewAssistantsHandler(signIn, testSites)
	r := chi.NewRouter()
	h.RegisterRoutes(r)
	signIn.RegisterRoutes(r)
	r.With(h.Middleware).HandleFunc(AssistantsPath, func(w http.ResponseWriter, r *http.Request) {
		id, _ := auth.IdentityFrom(r.Context())
		_, _ = io.WriteString(w, string(id.Access)+" "+id.Subject)
	})
	return r
}

// connecting is what an assistant asks someone to allow.
func connecting(client, redirect string) url.Values {
	return url.Values{
		"response_type": {"code"}, "client_id": {client}, "redirect_uri": {redirect}, "state": {"s1"},
		"code_challenge": {challengeOf(testVerifier)}, "code_challenge_method": {"S256"}, "resource": {testResource}, "scope": {"look change"},
	}
}

func post(srv http.Handler, target, site string, form url.Values) *httptest.ResponseRecorder {
	return serve(srv, http.MethodPost, target, func(r *http.Request) {
		r.Body = io.NopCloser(strings.NewReader(form.Encode()))
		r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		r.Header.Set("Sec-Fetch-Site", site)
	})
}

// connect lets an assistant in with access, signing in with claims, and
// returns where its answer went.
func connect(t *testing.T, srv http.Handler, provider *oidctest.Issuer, form url.Values, access string, claims map[string]any) *url.URL {
	t.Helper()
	form.Set("access", access)
	pressed := post(srv, "/auth/authorize", "same-origin", form)
	if pressed.Code != http.StatusSeeOther {
		t.Fatalf("allowing it = %d, want 303 to the provider: %s", pressed.Code, pressed.Body)
	}
	to, _ := url.Parse(pressed.Header().Get("Location"))
	claims["nonce"] = to.Query().Get("nonce")
	code := provider.Code(to.Query().Get("code_challenge"), claims)
	back := serve(srv, http.MethodGet, "/auth/callback?"+url.Values{"state": {to.Query().Get("state")}, "code": {code}}.Encode(),
		func(r *http.Request) { r.AddCookie(pressed.Result().Cookies()[0]) })
	if findCookie(back.Result().Cookies(), idCookie) != nil {
		t.Error("letting an assistant in signed the browser in too")
	}
	at, _ := url.Parse(back.Header().Get("Location"))
	if q := at.Query(); q.Get("state") != "s1" || q.Get("iss") != testPublicURL {
		t.Fatalf("sent the browser to %q, want its state and the server as iss", at)
	}
	return at
}

func swap(srv http.Handler, client, code string, change func(url.Values)) *httptest.ResponseRecorder {
	form := url.Values{"grant_type": {"authorization_code"}, "client_id": {client}, "code": {code}, "code_verifier": {testVerifier}, "resource": {testResource}}
	if change != nil {
		change(form)
	}
	return post(srv, "/auth/assistant-token", "", form)
}

// docqet:verifies capability:connect-an-assistant rule:a-tool-does-only-what-was-allowed
func TestConnectingAnAssistant(t *testing.T) {
	provider := oidctest.New(t)
	srv := assistantServer(t, provider, "")
	ada := func() map[string]any { return map[string]any{"sub": "ada", "aud": oidctest.ClientID} }

	for _, tt := range []struct{ name, client, redirect, access, scope string }{
		{"ChatGPT, to look", chatGPT, chatGPTBack, "look", "look"},
		{"ChatGPT, to look and change", chatGPT, chatGPTBack, "change", "look change"},
		{"Claude Code, on whichever port it has", claudeCode, "http://localhost:3118/callback", "look", "look"},
		{"asking for all its person can do", claudeCode, "http://127.0.0.1:3118/callback", "all", "look"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			at := connect(t, srv, provider, connecting(tt.client, tt.redirect), tt.access, ada())
			if !strings.HasPrefix(at.String(), tt.redirect+"?") {
				t.Fatalf("sent the browser to %q, want %q", at, tt.redirect)
			}
			rec := swap(srv, tt.client, at.Query().Get("code"), nil)
			var got AssistantTokenResource
			if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil || rec.Code != http.StatusOK || rec.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("its token = %d, want one: %s", rec.Code, rec.Body)
			}
			if got.TokenType != "Bearer" || got.Scope != tt.scope || got.ExpiresIn <= 0 {
				t.Errorf("its token = %s for %d seconds, scope %q, want scope %q", got.TokenType, got.ExpiresIn, got.Scope, tt.scope)
			}
			access := strings.Fields(tt.scope)
			if rec := serve(srv, http.MethodPost, "/mcp", bearer(got.AccessToken)); rec.Code != http.StatusOK || rec.Body.String() != access[len(access)-1]+" ada" {
				t.Errorf("reaching /mcp with it = %d as %q", rec.Code, rec.Body)
			}
		})
	}
}

// docqet:verifies capability:connect-an-assistant
func TestTheConnectPageSaysWhoAsks(t *testing.T) {
	srv := assistantServer(t, oidctest.New(t), "")
	for _, tt := range []struct {
		name, client, redirect string
		says                   []string
	}{
		{"on its own site", chatGPT, chatGPTBack, []string{"ChatGPT", "back to <strong>chatgpt.com</strong>", "company behind it", "90 days"}},
		{"on this computer", claudeCode, "http://localhost:3118/callback", []string{"Claude Code", "from claude.ai", "program on this computer"}},
	} {
		rec := serve(srv, http.MethodGet, "/auth/authorize?"+connecting(tt.client, tt.redirect).Encode(), nil)
		for _, want := range tt.says {
			if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), want) {
				t.Errorf("%s, the page = %d, want it to say %q: %s", tt.name, rec.Code, want, rec.Body)
			}
		}
		if !strings.Contains(rec.Body.String(), `value="look" checked`) || strings.Contains(rec.Body.String(), `value="change" checked`) {
			t.Errorf("%s, the page doesn't start from only looking", tt.name)
		}
		if !strings.Contains(rec.Header().Get("Content-Security-Policy"), "frame-ancestors 'none'") {
			t.Errorf("%s, the page can be framed", tt.name)
		}
	}
}

// Nobody is sent anywhere, and no address of theirs fetched, for an assistant
// Docqet doesn't know.
// docqet:verifies capability:connect-an-assistant
func TestOnlyKnownAssistantsAreLetIn(t *testing.T) {
	srv := assistantServer(t, oidctest.New(t), "")
	for _, tt := range []struct {
		name, client, redirect string
		want                   int
	}{
		{"another site's", "https://evil.example.com/client.json", chatGPTBack, http.StatusBadRequest},
		{"a site under a known one's name", "https://chatgpt.com.example.com/oauth/client.json", chatGPTBack, http.StatusBadRequest},
		{"a known site on another port", "https://chatgpt.com:8443/oauth/client.json", chatGPTBack, http.StatusBadRequest},
		{"a known site as someone's user name", "https://chatgpt.com@evil.example.com/client.json", chatGPTBack, http.StatusBadRequest},
		{"not over https", "http://chatgpt.com/oauth/client.json", chatGPTBack, http.StatusBadRequest},
		{"a path that climbs", "https://chatgpt.com/a/../oauth/client.json", chatGPTBack, http.StatusBadRequest},
		{"no ID", "", chatGPTBack, http.StatusBadRequest},
		{"no document", "https://chatgpt.com/none", chatGPTBack, http.StatusBadRequest},
		{"another's document", "https://claude.ai/another", "http://localhost/callback", http.StatusBadRequest},
		{"a document that's moved to another site", "https://claude.ai/moved", chatGPTBack, http.StatusBadRequest},
		{"a document naming another site to go back to", "https://claude.ai/elsewhere", "https://evil.example.com/callback", http.StatusBadRequest},
		{"going back where its document doesn't say", chatGPT, "https://chatgpt.com/share/x", http.StatusBadRequest},
		{"another path on this computer", claudeCode, "http://localhost:3118/other", http.StatusBadRequest},
		{"a site that's down", "https://claude.ai/down", chatGPTBack, http.StatusBadGateway},
	} {
		t.Run(tt.name, func(t *testing.T) {
			form := connecting(tt.client, tt.redirect)
			for how, rec := range map[string]*httptest.ResponseRecorder{
				"asking": serve(srv, http.MethodGet, "/auth/authorize?"+form.Encode(), nil), "allowing it": post(srv, "/auth/authorize", "same-origin", form),
			} {
				if rec.Code != tt.want || rec.Header().Get("Location") != "" || len(rec.Result().Cookies()) != 0 {
					t.Errorf("%s = %d to %q, want %d and nowhere", how, rec.Code, rec.Header().Get("Location"), tt.want)
				}
			}
		})
	}
}

// docqet:verifies capability:connect-an-assistant
func TestAnAssistantIsToldWhatsWrong(t *testing.T) {
	provider := oidctest.New(t)
	srv := assistantServer(t, provider, `[{"iss": "`+provider.URL()+`", "groups": "docqet-users"}]`)
	for _, tt := range []struct{ field, value, want string }{
		{"response_type", "token", "unsupported_response_type"},
		{"code_challenge_method", "plain", "invalid_request"},
		{"code_challenge", "short", "invalid_request"},
		{"state", strings.Repeat("s", 1025), "invalid_request"},
		{"resource", "https://another.example.com/mcp", "invalid_target"},
	} {
		form := connecting(chatGPT, chatGPTBack)
		form.Set(tt.field, tt.value)
		rec := serve(srv, http.MethodGet, "/auth/authorize?"+form.Encode(), nil)
		at, _ := url.Parse(rec.Header().Get("Location"))
		if at.Host != "chatgpt.com" || at.Query().Get("error") != tt.want || at.Query().Get("iss") != testPublicURL {
			t.Errorf("with another %s, sent to %q, want %s, with iss", tt.field, at, tt.want)
		}
	}

	at := connect(t, srv, provider, connecting(chatGPT, chatGPTBack), "look", map[string]any{"sub": "eve", "aud": oidctest.ClientID})
	if q := at.Query(); q.Get("code") != "" || q.Get("error") != "access_denied" {
		t.Errorf("for someone the rules don't let in, it's sent %v, want access_denied and no code", q)
	}
	if rec := post(srv, "/auth/authorize", "cross-site", connecting(chatGPT, chatGPTBack)); rec.Code != http.StatusForbidden {
		t.Errorf("allowing it from another site's page = %d, want 403", rec.Code)
	}
}

// docqet:verifies capability:connect-an-assistant
func TestAnAssistantsCodeIsOnlyForIt(t *testing.T) {
	provider := oidctest.New(t)
	srv := assistantServer(t, provider, "")
	code := func() string {
		return connect(t, srv, provider, connecting(chatGPT, chatGPTBack), "look", map[string]any{"sub": "ada", "aud": oidctest.ClientID}).Query().Get("code")
	}
	for _, tt := range []struct{ name, field, value, want string }{
		{"another assistant", "client_id", claudeCode, "invalid_grant"},
		{"another verifier", "code_verifier", "someone-elses", "invalid_grant"},
		{"no assistant named", "client_id", "", "invalid_request"},
		{"another server's token", "resource", "https://another.example.com/mcp", "invalid_target"},
		{"another grant", "grant_type", "refresh_token", "unsupported_grant_type"},
	} {
		rec := swap(srv, chatGPT, code(), func(form url.Values) { form.Set(tt.field, tt.value) })
		var got OAuthErrorResource
		_ = json.Unmarshal(rec.Body.Bytes(), &got)
		if rec.Code != http.StatusBadRequest || got.Error != tt.want {
			t.Errorf("%s = %d %q, want 400 %q", tt.name, rec.Code, got.Error, tt.want)
		}
	}
	if rec := redeem(srv, code(), testVerifier); rec.Code != http.StatusUnauthorized {
		t.Errorf("an assistant's code, swapped as the command line's = %d, want 401", rec.Code)
	}
	once := code()
	if rec := swap(srv, chatGPT, once, nil); rec.Code != http.StatusOK {
		t.Fatalf("its own code = %d, want 200: %s", rec.Code, rec.Body)
	}
	if rec := swap(srv, chatGPT, once, nil); rec.Code != http.StatusBadRequest {
		t.Errorf("a code used twice = %d, want 400", rec.Code)
	}
}

// A sign-in's cookie can be planted by a neighboring site, so where a code
// goes is checked again before it's sent.
// docqet:verifies capability:connect-an-assistant
func TestACodeNeverGoesElsewhere(t *testing.T) {
	h := NewAuthHandler(slog.New(slog.DiscardHandler), nil, nil)
	rec := httptest.NewRecorder()
	h.back(rec, httptest.NewRequest(http.MethodGet, "/auth/callback", nil), assistantRequest{Redirect: "https://evil.example.com/callback"}, url.Values{"code": {"secret"}})
	if rec.Code != http.StatusBadRequest || rec.Header().Get("Location") != "" {
		t.Errorf("a code for another site = %d to %q, want 400 and nowhere", rec.Code, rec.Header().Get("Location"))
	}
}

// docqet:verifies capability:connect-an-assistant mechanism:oidc-authentication
func TestTheEndpointTakesOnlyDocqetsTokens(t *testing.T) {
	provider := oidctest.New(t)
	srv := assistantServer(t, provider, "")
	for name, mod := range map[string]func(*http.Request){
		"no token":                nil,
		"a browser's cookie":      cookie(person(provider)),
		"the provider's token":    bearer(person(provider)),
		"a token it never issued": bearer("dqt_made-up"),
	} {
		rec := serve(srv, http.MethodPost, "/mcp", mod)
		if rec.Code != http.StatusUnauthorized || !strings.Contains(rec.Header().Get("WWW-Authenticate"), `resource_metadata="`+testPublicURL+`/.well-known/oauth-protected-resource/mcp"`) {
			t.Errorf("with %s = %d, %q, want 401 and where to sign in", name, rec.Code, rec.Header().Get("WWW-Authenticate"))
		}
	}
}

// docqet:verifies capability:connect-an-assistant
func TestAnAssistantFindsHowToSignIn(t *testing.T) {
	srv := assistantServer(t, oidctest.New(t), "")
	for _, at := range []string{"/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"} {
		var got ProtectedResourceResource
		if err := json.Unmarshal(serve(srv, http.MethodGet, at, nil).Body.Bytes(), &got); err != nil || got.Resource != testResource || len(got.AuthorizationServers) != 1 || got.AuthorizationServers[0] != testPublicURL {
			t.Errorf("%s = %+v, want %s, signed in to at %s", at, got, testResource, testPublicURL)
		}
	}
	var got AuthorizationServerResource
	if err := json.Unmarshal(serve(srv, http.MethodGet, "/.well-known/oauth-authorization-server", nil).Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Issuer != testPublicURL || got.AuthorizationEndpoint != testPublicURL+"/auth/authorize" || got.TokenEndpoint != testPublicURL+"/auth/assistant-token" || got.RevocationEndpoint != testPublicURL+"/auth/assistant-sign-out" || !got.ClientIDMetadataDocumentSupported || !got.AuthorizationResponseIssParameterSupported {
		t.Errorf("how to sign in = %+v", got)
	}
}

// docqet:verifies capability:connect-an-assistant
func TestSigningOutOfAnAssistantEndsItsToken(t *testing.T) {
	provider := oidctest.New(t)
	srv := assistantServer(t, provider, "")
	connected := func() string {
		at := connect(t, srv, provider, connecting(claudeCode, "http://localhost:3118/callback"), "change", map[string]any{"sub": "ada", "aud": oidctest.ClientID})
		var got AssistantTokenResource
		if err := json.Unmarshal(swap(srv, claudeCode, at.Query().Get("code"), nil).Body.Bytes(), &got); err != nil || got.AccessToken == "" {
			t.Fatalf("no token: %v", err)
		}
		return got.AccessToken
	}
	reaches := func(token string) int { return serve(srv, http.MethodPost, "/mcp", bearer(token)).Code }
	signOut := func(form url.Values) int { return post(srv, "/auth/assistant-sign-out", "", form).Code }

	mine, other := connected(), connected()
	for _, tt := range []struct {
		name string
		form url.Values
		want int
	}{
		{"no token", url.Values{}, http.StatusBadRequest},
		{"one that isn't a token", url.Values{"token": {"dqt_made-up"}}, http.StatusOK},
		{"its own", url.Values{"token": {mine}, "token_type_hint": {"access_token"}, "client_id": {claudeCode}}, http.StatusOK},
		{"its own, again", url.Values{"token": {mine}}, http.StatusOK},
	} {
		if got := signOut(tt.form); got != tt.want {
			t.Errorf("signing out with %s = %d, want %d", tt.name, got, tt.want)
		}
	}
	if got := reaches(mine); got != http.StatusUnauthorized {
		t.Errorf("reaching /mcp once signed out = %d, want 401", got)
	}
	if got := reaches(other); got != http.StatusOK {
		t.Errorf("the person's other assistant = %d, want it left alone", got)
	}
}
