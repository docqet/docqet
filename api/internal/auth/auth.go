// Package auth lets people and tools in to the server through OIDC, as the
// oidc-authentication mechanism describes: it verifies tokens that OIDC
// issuers signed against the allow rules, and runs the sign-in exchanges with
// the team's identity provider. It keeps nothing: the tokens Docqet issues
// itself are the services' TokenService's.
package auth

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"
)

var (
	// ErrUnauthenticated is a token that isn't a valid one from a trusted
	// issuer for this server: missing, malformed, expired, signed by
	// another key, or meant for another audience.
	ErrUnauthenticated = errors.New("auth: no valid token")
	// ErrNotAllowed is a valid token the allow rules don't let in.
	ErrNotAllowed = errors.New("auth: the allow rules don't let it in")
	// ErrRefused is the identity provider refusing an exchange, such as a
	// code that's been used, a verifier that doesn't match, or a refresh
	// token it's revoked.
	ErrRefused = errors.New("auth: the identity provider refused it")
	// ErrUnavailable is the identity provider not answering an exchange, or
	// answering with a failure that says nothing about the person.
	ErrUnavailable = errors.New("auth: the identity provider didn't answer")
)

// httpTimeout bounds each call to an issuer: discovery, its keys, and the
// sign-in exchanges.
const httpTimeout = 10 * time.Second

// googleIssuer is Google's issuer URL.
const googleIssuer = "https://accounts.google.com"

// Config is how the server lets people and tools in. An empty Issuer means
// it doesn't: the server is open.
type Config struct {
	// Issuer is the team's identity provider's issuer URL.
	Issuer string
	// ClientID and ClientSecret are the server's client at the provider.
	ClientID     string
	ClientSecret string
	// PublicURL is the server's address as people reach it. The provider
	// redirects to PublicURL/auth/callback.
	PublicURL string
	// Scopes are those asked for at sign-in.
	Scopes []string
	// TokenAudience is the audience a token a CI or cloud mints must carry.
	// Empty, it's PublicURL.
	TokenAudience string
	// Allow is the allow rules, as JSON.
	Allow string
}

// Access is what a token may do on the server.
type Access string

const (
	// AccessLook only reads.
	AccessLook Access = "look"
	// AccessChange reads, and changes feedback and updates.
	AccessChange Access = "change"
	// AccessAll does all a person can.
	AccessAll Access = "all"
)

// Identity is who a token says it is, and what it may do.
type Identity struct {
	Issuer  string
	Subject string
	Email   string
	Expiry  time.Time
	Nonce   string
	Access  Access
	// TokenID is the ID of the token Docqet issued that the request came
	// with, or empty when it came with an issuer's own.
	TokenID string
}

// identityKey is where a request's context holds its Identity.
type identityKey struct{}

// WithIdentity returns ctx, for a request from id.
func WithIdentity(ctx context.Context, id Identity) context.Context {
	return context.WithValue(ctx, identityKey{}, id)
}

// IdentityFrom returns who a request is from, and false on a server with no
// sign-in, which can't say.
func IdentityFrom(ctx context.Context) (Identity, bool) {
	id, ok := ctx.Value(identityKey{}).(Identity)
	return id, ok
}

// Tokens is what the provider hands the server for a sign-in or a renewal.
type Tokens struct {
	IDToken      string
	RefreshToken string
	Expiry       time.Time
}

// Authenticator verifies tokens and runs sign-in for one server.
type Authenticator struct {
	issuer    string
	audiences []string
	rules     map[string][]Rule
	verifiers map[string]*oidc.IDTokenVerifier
	oauth     oauth2.Config
	offline   bool
	http      *http.Client
	secure    bool
	publicURL string
}

// New discovers the provider and every issuer the rules name, and returns an
// Authenticator for them. It fails when the configuration is incomplete, the
// rules are invalid, or an issuer can't be discovered, so a server set up
// wrongly never starts.
func New(ctx context.Context, c Config) (*Authenticator, error) {
	switch {
	case c.Issuer == "":
		return nil, errors.New("auth: no issuer")
	case c.ClientID == "" || c.ClientSecret == "" || c.PublicURL == "":
		return nil, errors.New("OIDC_ISSUER needs OIDC_CLIENT_ID, OIDC_CLIENT_SECRET and PUBLIC_URL")
	}
	public, err := url.Parse(c.PublicURL)
	if err != nil || (public.Scheme != "http" && public.Scheme != "https") || public.Host == "" {
		return nil, fmt.Errorf("PUBLIC_URL %q isn't an http or https address", c.PublicURL)
	}
	rules, err := ParseRules(c.Allow, c.Issuer)
	if err != nil {
		return nil, err
	}
	tokenAudience := c.TokenAudience
	if tokenAudience == "" {
		tokenAudience = c.PublicURL
	}

	client := &http.Client{Timeout: httpTimeout}
	ctx = oidc.ClientContext(ctx, client)
	a := &Authenticator{
		issuer:    c.Issuer,
		audiences: []string{c.ClientID, trimSlash(tokenAudience)},
		rules:     map[string][]Rule{},
		verifiers: map[string]*oidc.IDTokenVerifier{},
		http:      client,
		secure:    public.Scheme == "https",
		publicURL: trimSlash(c.PublicURL),
	}
	for _, r := range rules {
		a.rules[r.Issuer()] = append(a.rules[r.Issuer()], r)
	}

	provider, err := oidc.NewProvider(ctx, c.Issuer)
	if err != nil {
		return nil, fmt.Errorf("discovering OIDC_ISSUER %s: %w", c.Issuer, err)
	}
	// The audience is checked against the rules after verifying, since it
	// may be the client ID, the token audience, or a rule's own.
	a.verifiers[c.Issuer] = provider.Verifier(&oidc.Config{SkipClientIDCheck: true})
	var meta struct {
		Scopes []string `json:"scopes_supported"`
	}
	if err := provider.Claims(&meta); err != nil {
		return nil, fmt.Errorf("reading OIDC_ISSUER's discovery document: %w", err)
	}
	a.offline = slices.Contains(meta.Scopes, "offline_access")
	scopes := c.Scopes
	if !slices.Contains(scopes, oidc.ScopeOpenID) {
		scopes = append([]string{oidc.ScopeOpenID}, scopes...)
	}
	a.oauth = oauth2.Config{
		ClientID:     c.ClientID,
		ClientSecret: c.ClientSecret,
		Endpoint:     provider.Endpoint(),
		RedirectURL:  trimSlash(c.PublicURL) + "/auth/callback",
		Scopes:       scopes,
	}

	for iss := range a.rules {
		if iss == c.Issuer {
			continue
		}
		p, err := oidc.NewProvider(ctx, iss)
		if err != nil {
			return nil, fmt.Errorf("discovering %s, which OIDC_ALLOW names: %w", iss, err)
		}
		a.verifiers[iss] = p.Verifier(&oidc.Config{SkipClientIDCheck: true})
	}
	return a, nil
}

// LetsEveryoneIn reports whether no rule names the provider, so everyone it
// signs in is let in.
func (a *Authenticator) LetsEveryoneIn() bool {
	return len(a.rules[a.issuer]) == 0
}

// Issuer is the team's identity provider's issuer URL.
func (a *Authenticator) Issuer() string {
	return a.issuer
}

// PublicURL is the server's address as people reach it, with no slash after it.
func (a *Authenticator) PublicURL() string {
	return a.publicURL
}

// Secure reports whether the server is reached over https, so its cookies
// are sent only over https.
func (a *Authenticator) Secure() bool {
	return a.secure
}

// Verify checks a token: from a trusted issuer, signed by its published keys,
// not expired, meant for this server, and let in by the allow rules. It
// returns ErrUnauthenticated or ErrNotAllowed.
// docqet:implements mechanism:oidc-authentication capability:sign-in capability:programmatic-access
// docqet:tradeoff tradeoff:tokens-verified-locally
func (a *Authenticator) Verify(ctx context.Context, raw string) (Identity, error) {
	iss, err := unverifiedIssuer(raw)
	if err != nil {
		return Identity{}, fmt.Errorf("%w: %w", ErrUnauthenticated, err)
	}
	v, ok := a.verifiers[iss]
	if !ok {
		return Identity{}, fmt.Errorf("%w: %s isn't a trusted issuer", ErrUnauthenticated, iss)
	}
	tok, err := v.Verify(oidc.ClientContext(ctx, a.http), raw)
	if err != nil {
		return Identity{}, fmt.Errorf("%w: %w", ErrUnauthenticated, err)
	}
	var claims map[string]any
	if err := tok.Claims(&claims); err != nil {
		return Identity{}, fmt.Errorf("%w: %w", ErrUnauthenticated, err)
	}
	if err := a.allowed(iss, tok.Audience, claims); err != nil {
		return Identity{}, err
	}
	email, _ := claims["email"].(string)
	return Identity{Issuer: iss, Subject: tok.Subject, Email: email, Expiry: tok.Expiry, Nonce: tok.Nonce, Access: AccessAll}, nil
}

// allowed says whether a verified token is let in. The provider with no rule
// naming it lets in everyone it signs in, for the server's audiences. Any
// other issuer is trusted only through its rules, so a CI's rule never locks
// people out.
func (a *Authenticator) allowed(iss string, aud []string, claims map[string]any) error {
	rules := a.rules[iss]
	if len(rules) == 0 {
		if iss == a.issuer && meantFor(aud, a.audiences) {
			return nil
		}
		return fmt.Errorf("%w: it isn't meant for this server", ErrUnauthenticated)
	}
	for _, r := range rules {
		if r.Matches(aud, claims, a.audiences) {
			return nil
		}
	}
	return ErrNotAllowed
}

// LoginURL is where a browser goes to sign in at the provider.
func (a *Authenticator) LoginURL(state, nonce, verifier string) string {
	return a.oauth.AuthCodeURL(state, oidc.Nonce(nonce), oauth2.S256ChallengeOption(verifier))
}

// OfflineLoginURL is LoginURL, asking for a refresh token too, so the server
// can ask the provider later whether the person is still let in.
// access_type=offline is how Google gives one, and other providers ignore it.
// Google gives one only the first time someone consents, unless it's told to
// ask them again. Others aren't, since some then want an admin's consent.
func (a *Authenticator) OfflineLoginURL(state, nonce, verifier string) string {
	c := a.oauth
	if a.offline && !slices.Contains(c.Scopes, oidc.ScopeOfflineAccess) {
		c.Scopes = append(slices.Clone(c.Scopes), oidc.ScopeOfflineAccess)
	}
	opts := []oauth2.AuthCodeOption{oidc.Nonce(nonce), oauth2.S256ChallengeOption(verifier), oauth2.AccessTypeOffline}
	if a.issuer == googleIssuer {
		opts = append(opts, oauth2.ApprovalForce)
	}
	return c.AuthCodeURL(state, opts...)
}

// Exchange swaps a code from the provider for its tokens, with the PKCE
// verifier the code was asked for with, and checks the ID token, its nonce
// and the allow rules. It returns ErrRefused, ErrUnauthenticated or
// ErrNotAllowed.
func (a *Authenticator) Exchange(ctx context.Context, code, verifier, nonce string) (Tokens, Identity, error) {
	tok, err := a.oauth.Exchange(a.ctx(ctx), code, oauth2.VerifierOption(verifier))
	if err != nil {
		return Tokens{}, Identity{}, fmt.Errorf("%w: %w", ErrRefused, err)
	}
	t, id, err := a.idToken(ctx, tok)
	if err != nil {
		return Tokens{}, Identity{}, err
	}
	if id.Nonce == "" || id.Nonce != nonce {
		return Tokens{}, Identity{}, fmt.Errorf("%w: its nonce isn't the one sign-in asked for", ErrUnauthenticated)
	}
	return t, id, nil
}

// Refresh asks the provider for new tokens with a refresh token, and checks
// the new ID token and the allow rules again, which says whether the person is
// still let in. It returns ErrRefused or ErrNotAllowed when they aren't, and
// ErrUnavailable or ErrUnauthenticated when the answer doesn't say.
func (a *Authenticator) Refresh(ctx context.Context, refreshToken string) (Tokens, Identity, error) {
	tok, err := a.oauth.TokenSource(a.ctx(ctx), &oauth2.Token{RefreshToken: refreshToken}).Token()
	if err != nil {
		if refused(err) {
			return Tokens{}, Identity{}, fmt.Errorf("%w: %w", ErrRefused, err)
		}
		return Tokens{}, Identity{}, fmt.Errorf("%w: %w", ErrUnavailable, err)
	}
	return a.idToken(ctx, tok)
}

// refused reports whether err is the provider turning a refresh token away,
// rather than failing, being out of reach, or refusing the server's own
// client, which would be nothing the person did.
func refused(err error) bool {
	var answer *oauth2.RetrieveError
	if !errors.As(err, &answer) || answer.ErrorCode == "" {
		return false
	}
	if answer.Response != nil && (answer.Response.StatusCode >= 500 || answer.Response.StatusCode == http.StatusTooManyRequests) {
		return false
	}
	return !slices.Contains([]string{"invalid_client", "unauthorized_client", "server_error", "temporarily_unavailable", "slow_down"}, answer.ErrorCode)
}

// idToken checks the ID token a token response carries.
func (a *Authenticator) idToken(ctx context.Context, tok *oauth2.Token) (Tokens, Identity, error) {
	raw, _ := tok.Extra("id_token").(string)
	if raw == "" {
		return Tokens{}, Identity{}, fmt.Errorf("%w: the provider sent no ID token", ErrRefused)
	}
	id, err := a.Verify(ctx, raw)
	if err != nil {
		return Tokens{}, Identity{}, err
	}
	return Tokens{IDToken: raw, RefreshToken: tok.RefreshToken, Expiry: id.Expiry}, id, nil
}

// ctx carries the HTTP client for oauth2's calls to the provider.
func (a *Authenticator) ctx(ctx context.Context) context.Context {
	return context.WithValue(ctx, oauth2.HTTPClient, a.http)
}

// unverifiedIssuer reads a JWT's issuer, before it's verified, to choose the
// keys to verify it with.
func unverifiedIssuer(raw string) (string, error) {
	parts := strings.Split(raw, ".")
	if len(parts) != 3 {
		return "", errors.New("not a JWT")
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return "", errors.New("not a JWT")
	}
	var c struct {
		Issuer string `json:"iss"`
	}
	if err := json.Unmarshal(payload, &c); err != nil || c.Issuer == "" {
		return "", errors.New("no issuer")
	}
	return c.Issuer, nil
}

// meantFor reports whether any of a token's audiences is one of want,
// comparing URLs with any trailing slash removed.
func meantFor(aud, want []string) bool {
	for _, a := range aud {
		if slices.Contains(want, trimSlash(a)) {
			return true
		}
	}
	return false
}

func trimSlash(s string) string {
	return strings.TrimRight(s, "/")
}
