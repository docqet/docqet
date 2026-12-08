package auth

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
)

// Rule is one allow rule: the claims a token must all carry, including the
// issuer it must come from, `iss`, and optionally the audience it must be
// meant for, `aud`.
type Rule map[string]any

// Issuer is the issuer the rule trusts.
func (r Rule) Issuer() string {
	iss, _ := r["iss"].(string)
	return iss
}

// Matches reports whether a verified token, meant for aud and carrying
// claims, is let in by r. Its audience must be one of audiences, or the
// rule's own `aud`. Every other claim must be equal, or, for a list claim
// such as groups, contain the value.
// docqet:tradeoff tradeoff:allow-rules-match-exact-claims
func (r Rule) Matches(aud []string, claims map[string]any, audiences []string) bool {
	want := audiences
	if a, ok := r["aud"].(string); ok {
		want = []string{trimSlash(a)}
	}
	if !meantFor(aud, want) {
		return false
	}
	for k, v := range r {
		if k == "iss" || k == "aud" {
			continue
		}
		if !claimMatches(claims[k], v) {
			return false
		}
	}
	return true
}

func claimMatches(got, want any) bool {
	if list, ok := got.([]any); ok {
		return slices.Contains(list, want)
	}
	return got == want
}

// ParseRules reads OIDC_ALLOW: a JSON list of claim maps. Every rule names
// `iss`, and every value is a string, boolean or number. A rule naming only
// the issuer is refused for any issuer but provider, the team's identity
// provider: GitHub and Google issue tokens to anyone, with any audience, so
// it would let in every repository or account there.
func ParseRules(allow, provider string) ([]Rule, error) {
	if strings.TrimSpace(allow) == "" {
		return nil, nil
	}
	var rules []Rule
	if err := json.Unmarshal([]byte(allow), &rules); err != nil {
		return nil, fmt.Errorf("OIDC_ALLOW isn't a JSON list of claim maps: %w", err)
	}
	for i, r := range rules {
		if err := checkRule(r, provider); err != nil {
			return nil, fmt.Errorf("OIDC_ALLOW's rule %d: %w", i+1, err)
		}
	}
	return rules, nil
}

func checkRule(r Rule, provider string) error {
	if r.Issuer() == "" {
		return errors.New("it names no issuer: every rule needs iss")
	}
	if a, ok := r["aud"]; ok {
		if s, ok := a.(string); !ok || s == "" {
			return errors.New("aud must be a string")
		}
	}
	claims := 0
	for k, v := range r {
		switch v.(type) {
		case string, bool, float64:
		default:
			return fmt.Errorf("%s must be a string, boolean or number", k)
		}
		if k != "iss" && k != "aud" {
			claims++
		}
	}
	if claims == 0 && r.Issuer() != provider {
		return fmt.Errorf("it names only %s, which would let in anyone that issuer gives a token to: name a claim that says who, such as repository or email", r.Issuer())
	}
	return nil
}
