package auth_test

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"strings"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
)

const publicURL = "https://docqet.example.com"

func newAuth(t *testing.T, provider *oidctest.Issuer, allow string) (*auth.Authenticator, error) {
	t.Helper()
	return auth.New(context.Background(), auth.Config{
		Issuer:       provider.URL(),
		ClientID:     oidctest.ClientID,
		ClientSecret: oidctest.ClientSecret,
		PublicURL:    publicURL,
		Allow:        allow,
	})
}

// docqet:verifies mechanism:oidc-authentication capability:sign-in capability:programmatic-access
func TestVerify(t *testing.T) {
	provider := oidctest.New(t)
	ci := oidctest.New(t)
	other := oidctest.New(t)

	person := func(extra map[string]any) map[string]any {
		c := map[string]any{"sub": "ada", "aud": oidctest.ClientID, "email": "ada@exalynt.com"}
		maps.Copy(c, extra)
		return c
	}
	job := func(repo string) map[string]any {
		return map[string]any{"iss": ci.URL(), "sub": "repo:" + repo, "aud": publicURL, "repository": repo}
	}
	ciRule := fmt.Sprintf(`{"iss": %q, "repository": "exalynt/api"}`, ci.URL())
	groupRule := fmt.Sprintf(`{"iss": %q, "groups": "docqet-users"}`, provider.URL())

	tests := []struct {
		name  string
		allow string
		token string
		want  error
	}{
		{"the provider with no rules lets in everyone it signs in", "", provider.Token(person(nil)), nil},
		{"adding a CI's rule doesn't lock out the provider's people", "[" + ciRule + "]", provider.Token(person(nil)), nil},
		{"a CI's token matching its rule", "[" + ciRule + "]", ci.Token(job("exalynt/api")), nil},
		{"a CI's token from another repository", "[" + ciRule + "]", ci.Token(job("someone/else")), auth.ErrNotAllowed},
		{"an issuer no rule names", "[" + ciRule + "]", other.Token(job("exalynt/api")), auth.ErrUnauthenticated},
		{"a CI's issuer with no rules isn't trusted", "", ci.Token(job("exalynt/api")), auth.ErrUnauthenticated},
		{"meant for another audience", "", provider.Token(person(map[string]any{"aud": "someone-else"})), auth.ErrUnauthenticated},
		{"expired", "", provider.Token(person(map[string]any{"exp": time.Now().Add(-time.Hour).Unix()})), auth.ErrUnauthenticated},
		{"signed by another key", "", other.Token(person(map[string]any{"iss": provider.URL()})), auth.ErrUnauthenticated},
		{"not a token", "", "not-a-token", auth.ErrUnauthenticated},
		{"a list claim containing the value", "[" + groupRule + "]", provider.Token(person(map[string]any{"groups": []string{"staff", "docqet-users"}})), nil},
		{"a list claim without it", "[" + groupRule + "]", provider.Token(person(map[string]any{"groups": []string{"staff"}})), auth.ErrNotAllowed},
		{"a missing claim", "[" + groupRule + "]", provider.Token(person(nil)), auth.ErrNotAllowed},
		{"the token audience, with a trailing slash", "[" + ciRule + "]", ci.Token(map[string]any{"iss": ci.URL(), "aud": publicURL + "/", "repository": "exalynt/api"}), nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			a, err := newAuth(t, provider, tt.allow)
			if err != nil {
				t.Fatal(err)
			}
			_, err = a.Verify(context.Background(), tt.token)
			if !errors.Is(err, tt.want) || (tt.want == nil && err != nil) {
				t.Fatalf("Verify = %v, want %v", err, tt.want)
			}
		})
	}
}

// docqet:verifies mechanism:oidc-authentication
func TestNewRefusesRulesThatWouldLetInAnyone(t *testing.T) {
	provider := oidctest.New(t)
	ci := oidctest.New(t)
	tests := []struct {
		name  string
		allow string
		want  string
	}{
		{"a rule naming only a CI's issuer", fmt.Sprintf(`[{"iss": %q}]`, ci.URL()), "would let in anyone"},
		{"a rule with no issuer", `[{"repository": "exalynt/api"}]`, "names no issuer"},
		{"JSON that isn't a list of claim maps", `{"iss": "x"}`, "isn't a JSON list"},
		{"a value that's a list", fmt.Sprintf(`[{"iss": %q, "repository": ["a"]}]`, ci.URL()), "string, boolean or number"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := newAuth(t, provider, tt.allow)
			if err == nil || !strings.Contains(err.Error(), tt.want) {
				t.Fatalf("New = %v, want an error saying %q", err, tt.want)
			}
		})
	}

	t.Run("a rule naming only the provider is the same as none", func(t *testing.T) {
		if _, err := newAuth(t, provider, fmt.Sprintf(`[{"iss": %q}]`, provider.URL())); err != nil {
			t.Fatal(err)
		}
	})
}
