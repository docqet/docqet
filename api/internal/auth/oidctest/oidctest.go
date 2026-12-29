// Package oidctest is a fake OIDC issuer for tests: its discovery document,
// its keys, a token endpoint that checks PKCE and the client, refreshing and
// revoking, and tokens signed as it would sign them.
package oidctest

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"maps"
	"math/big"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"
)

// Client is the client the fake issuer accepts at its token endpoint.
const (
	ClientID     = "docqet"
	ClientSecret = "test-secret"
)

// Issuer is a running fake issuer.
type Issuer struct {
	t      testing.TB
	server *httptest.Server
	key    *rsa.PrivateKey

	mu      sync.Mutex
	codes   map[string]grant
	refresh map[string]map[string]any
	// Down is whether redeeming a code or a refresh token fails, as it does
	// when the provider is having trouble.
	Down bool
	// Rotate is whether redeeming a refresh token hands out a new one and
	// stops the old one working.
	Rotate bool
	// Refreshes is how many times a refresh token was redeemed.
	Refreshes int
}

type grant struct {
	challenge string
	claims    map[string]any
}

// New starts a fake issuer, stopped when the test ends.
func New(t testing.TB) *Issuer {
	t.Helper()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	i := &Issuer{t: t, key: key, codes: map[string]grant{}, refresh: map[string]map[string]any{}}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /.well-known/openid-configuration", i.discovery)
	mux.HandleFunc("GET /keys", i.keys)
	mux.HandleFunc("POST /token", i.token)
	i.server = httptest.NewServer(mux)
	t.Cleanup(i.server.Close)
	return i
}

// URL is the issuer's URL, its `iss`.
func (i *Issuer) URL() string { return i.server.URL }

// Token signs a token with claims, filling in iss, iat and an exp an hour
// away when claims doesn't give them.
func (i *Issuer) Token(claims map[string]any) string {
	i.t.Helper()
	c := map[string]any{"iss": i.URL(), "iat": time.Now().Unix(), "exp": time.Now().Add(time.Hour).Unix()}
	maps.Copy(c, claims)
	header, _ := json.Marshal(map[string]string{"alg": "RS256", "typ": "JWT", "kid": "k1"})
	payload, err := json.Marshal(c)
	if err != nil {
		i.t.Fatal(err)
	}
	signing := b64(header) + "." + b64(payload)
	sum := sha256.Sum256([]byte(signing))
	sig, err := rsa.SignPKCS1v15(rand.Reader, i.key, crypto.SHA256, sum[:])
	if err != nil {
		i.t.Fatal(err)
	}
	return signing + "." + b64(sig)
}

// Code is a code the issuer gives back after a person signs in, as if they
// had at its authorization endpoint with the PKCE challenge given, and the
// claims their ID token will carry, such as nonce, aud and sub.
func (i *Issuer) Code(challenge string, claims map[string]any) string {
	i.mu.Lock()
	defer i.mu.Unlock()
	code := rand.Text()
	i.codes[code] = grant{challenge: challenge, claims: claims}
	return code
}

// SetClaims changes the claims the next ID token a refresh token is redeemed
// for will carry, as if the person had changed at the provider.
func (i *Issuer) SetClaims(refreshToken string, claims map[string]any) {
	i.mu.Lock()
	defer i.mu.Unlock()
	i.refresh[refreshToken] = claims
}

// Remove is a person removed at the provider: no refresh token of theirs works
// any more.
func (i *Issuer) Remove(subject string) {
	i.mu.Lock()
	defer i.mu.Unlock()
	maps.DeleteFunc(i.refresh, func(_ string, claims map[string]any) bool { return claims["sub"] == subject })
}

func (i *Issuer) discovery(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"issuer":                                i.URL(),
		"authorization_endpoint":                i.URL() + "/authorize",
		"token_endpoint":                        i.URL() + "/token",
		"jwks_uri":                              i.URL() + "/keys",
		"scopes_supported":                      []string{"openid", "email", "profile", "offline_access"},
		"id_token_signing_alg_values_supported": []string{"RS256"},
		"response_types_supported":              []string{"code"},
		"subject_types_supported":               []string{"public"},
	})
}

func (i *Issuer) keys(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"keys": []map[string]string{{
		"kty": "RSA", "kid": "k1", "alg": "RS256", "use": "sig",
		"n": b64(i.key.N.Bytes()), "e": b64(big.NewInt(int64(i.key.E)).Bytes()),
	}}})
}

func (i *Issuer) token(w http.ResponseWriter, r *http.Request) {
	id, secret, ok := r.BasicAuth()
	if !ok {
		id, secret = r.PostFormValue("client_id"), r.PostFormValue("client_secret")
	}
	if id != ClientID || secret != ClientSecret {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid_client"})
		return
	}
	i.mu.Lock()
	defer i.mu.Unlock()
	if i.Down {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "temporarily_unavailable"})
		return
	}
	var claims map[string]any
	switch r.PostFormValue("grant_type") {
	case "authorization_code":
		g, ok := i.codes[r.PostFormValue("code")]
		delete(i.codes, r.PostFormValue("code"))
		sum := sha256.Sum256([]byte(r.PostFormValue("code_verifier")))
		if !ok || b64(sum[:]) != g.challenge {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_grant"})
			return
		}
		claims = g.claims
	case "refresh_token":
		c, ok := i.refresh[r.PostFormValue("refresh_token")]
		if !ok {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_grant"})
			return
		}
		i.Refreshes++
		claims = c
		if !i.Rotate {
			writeJSON(w, http.StatusOK, map[string]any{"access_token": "at", "token_type": "Bearer", "expires_in": 3600, "id_token": i.Token(claims)})
			return
		}
		delete(i.refresh, r.PostFormValue("refresh_token"))
	default:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "unsupported_grant_type"})
		return
	}
	refresh := rand.Text()
	i.refresh[refresh] = claims
	writeJSON(w, http.StatusOK, map[string]any{"access_token": "at", "token_type": "Bearer", "expires_in": 3600, "id_token": i.Token(claims), "refresh_token": refresh})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func b64(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }
