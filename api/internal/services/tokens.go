package services

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/repositories"
)

var (
	// ErrInvalidToken is returned for a token asked for in a way it can't be
	// issued.
	ErrInvalidToken = errors.New("services: invalid token request")
	// ErrTokenCodeRefused is returned for a code that isn't one, has run out
	// or been used, or that someone else asked for.
	ErrTokenCodeRefused = errors.New("services: token code refused")
	// ErrTokenNotFound is returned for a token someone doesn't have.
	ErrTokenNotFound = errors.New("services: token not found")
	// ErrTokenUnchecked is returned when a token can't be let in because the
	// identity provider can't be asked whether its owner still is.
	ErrTokenUnchecked = errors.New("services: couldn't check the token's owner with the identity provider")
)

const (
	// DefaultTokenDays and MaxTokenDays are how long a token lasts.
	DefaultTokenDays = 90
	MaxTokenDays     = 365
	// maxTokenName is the longest name, in characters.
	maxTokenName = 60

	// tokenPrefix starts every token Docqet issues, so it's never mistaken
	// for an issuer's, and a leaked one can be recognized.
	tokenPrefix = "dqt_"
	// codeTTL is how long a code can be swapped for its token.
	codeTTL = 2 * time.Minute
	// uncheckedTTL is how long a token lasts when the provider gave no
	// refresh token, so its owner can't be asked about again.
	uncheckedTTL = 24 * time.Hour

	// checkEvery is how long the provider's word on an owner holds.
	checkEvery = time.Hour
	// retryAfter is how long until it's asked again when it doesn't answer,
	// and graceFor how long since its last word a token still works meanwhile.
	retryAfter = 5 * time.Minute
	graceFor   = 4 * time.Hour
	// checkTimeout bounds asking it, and waiting for another request that is.
	// claimFor outlasts it, so a claim runs out only when whoever had it died.
	checkTimeout = 30 * time.Second
	claimFor     = 40 * time.Second
	checkPoll    = 100 * time.Millisecond
	// usedEvery is how often a token's last use is written down.
	usedEvery = time.Minute
)

// TokenRequest is a token someone is asked to allow: what it's called, what it
// may do, and for how many days.
type TokenRequest struct {
	Name   string
	Access auth.Access
	Days   int
	// Challenge is the PKCE challenge of whoever will swap the code for it.
	Challenge string
	// Client is the assistant it's for, by its OAuth client ID, or empty for
	// the command line.
	Client string
}

// Check returns r with its name tidied, or ErrInvalidToken.
func (r TokenRequest) Check() (TokenRequest, error) {
	r.Name = strings.TrimSpace(r.Name)
	switch {
	case r.Name == "" || utf8.RuneCountInString(r.Name) > maxTokenName || !utf8.ValidString(r.Name) || strings.ContainsFunc(r.Name, func(c rune) bool { return !unicode.IsPrint(c) }):
		return r, fmt.Errorf("%w: name must be given, in at most %d characters", ErrInvalidToken, maxTokenName)
	case r.Access != auth.AccessLook && r.Access != auth.AccessChange && r.Access != auth.AccessAll:
		return r, fmt.Errorf("%w: access must be look, change or all", ErrInvalidToken)
	case r.Days < 1 || r.Days > MaxTokenDays:
		return r, fmt.Errorf("%w: days must be from 1 to %d", ErrInvalidToken, MaxTokenDays)
	}
	if sum, err := base64.RawURLEncoding.DecodeString(r.Challenge); err != nil || len(sum) != sha256.Size {
		return r, fmt.Errorf("%w: code_challenge must be an S256 PKCE challenge", ErrInvalidToken)
	}
	return r, nil
}

// Refresher asks the identity provider about someone, with their refresh
// token, as auth.Authenticator does.
type Refresher interface {
	Refresh(ctx context.Context, refreshToken string) (auth.Tokens, auth.Identity, error)
}

// TokenService issues Docqet's own tokens, for the command line and for tools
// acting for someone, and says who one is from. The provider still decides
// who's let in: it's asked again about a token's owner as the token is used.
type TokenService struct {
	tokens   repositories.TokenRepository
	provider Refresher
	now      func() time.Time
}

// NewTokenService returns a TokenService over tokens that asks provider about
// each token's owner.
func NewTokenService(tokens repositories.TokenRepository, provider Refresher) *TokenService {
	return &TokenService{tokens: tokens, provider: provider, now: time.Now}
}

// Allow keeps what someone who has just signed in allowed, and returns the
// code to swap for the token. refreshToken is what the provider gave for
// them, or empty. It returns ErrInvalidToken.
// docqet:implements capability:let-a-tool-act-for-you
func (s *TokenService) Allow(ctx context.Context, req TokenRequest, owner auth.Identity, refreshToken string) (string, error) {
	req, err := req.Check()
	if err != nil {
		return "", err
	}
	now := s.now()
	code := rand.Text() + rand.Text()
	hash := hashCode(code, req.Client)
	refresh, err := seal(code, hash, refreshToken)
	if err != nil {
		return "", err
	}
	if err := s.tokens.DeleteExpired(ctx, now); err != nil {
		return "", err
	}
	return code, s.tokens.CreateCode(ctx, repositories.TokenCode{
		Hash: hash, Challenge: req.Challenge, Name: req.Name, Access: string(req.Access),
		Owner: repositories.TokenOwner{Issuer: owner.Issuer, Subject: owner.Subject}, Email: owner.Email, Refresh: refresh,
		CreatedAt: now, ExpiresAt: now.Add(codeTTL), TokenExpiresAt: now.AddDate(0, 0, req.Days),
	})
}

// Redeem swaps a code for its token, which is returned this once and never
// kept. A code works once, and only with the PKCE verifier it was asked for
// with, by the client it's for. It returns ErrTokenCodeRefused.
// docqet:implements capability:let-a-tool-act-for-you
func (s *TokenService) Redeem(ctx context.Context, code, verifier, client string) (string, repositories.Token, error) {
	c, err := s.tokens.TakeCode(ctx, hashCode(code, client))
	if errors.Is(err, repositories.ErrNotFound) {
		return "", repositories.Token{}, ErrTokenCodeRefused
	}
	if err != nil {
		return "", repositories.Token{}, err
	}
	sum := sha256.Sum256([]byte(verifier))
	if !s.now().Before(c.ExpiresAt) || subtle.ConstantTimeCompare([]byte(base64.RawURLEncoding.EncodeToString(sum[:])), []byte(c.Challenge)) != 1 {
		return "", repositories.Token{}, ErrTokenCodeRefused
	}
	refreshToken, err := unseal(code, c.Hash, c.Refresh)
	if err != nil {
		return "", repositories.Token{}, err
	}

	secret := tokenPrefix + rand.Text() + rand.Text()
	t := repositories.Token{
		ID: newID(), Hash: hashSecret(secret), Name: c.Name, Access: c.Access, Owner: c.Owner, Email: c.Email,
		CreatedAt: c.CreatedAt, ExpiresAt: c.TokenExpiresAt, CheckedAt: c.CreatedAt, CheckAt: c.CreatedAt.Add(checkEvery),
	}
	if refreshToken == "" {
		if last := c.CreatedAt.Add(uncheckedTTL); last.Before(t.ExpiresAt) {
			t.ExpiresAt = last
		}
		t.CheckAt = t.ExpiresAt
	}
	if t.Refresh, err = seal(secret, t.Hash, refreshToken); err != nil {
		return "", t, err
	}
	return secret, t, s.tokens.Create(ctx, t)
}

// Issued reports whether raw is a token Docqet issued, by how it starts,
// rather than an issuer's.
func (s *TokenService) Issued(raw string) bool {
	return strings.HasPrefix(raw, tokenPrefix)
}

// Verify says who a token Docqet issued acts for and what it may do, once an
// hour asking the provider whether they're still let in. It returns
// auth.ErrUnauthenticated for a token that isn't one, was cut off, has run
// out, or whose owner is no longer let in, and ErrTokenUnchecked when the
// provider can't be asked and hasn't been able to be for hours.
// docqet:implements mechanism:oidc-authentication rule:a-tool-goes-when-its-person-does
// docqet:tradeoff tradeoff:tokens-only-for-what-acts-for-a-person
func (s *TokenService) Verify(ctx context.Context, secret string) (auth.Identity, error) {
	t, err := s.get(ctx, secret)
	if err != nil {
		return auth.Identity{}, err
	}
	if !s.now().Before(t.CheckAt) {
		if t, err = s.check(ctx, secret, t); err != nil {
			return auth.Identity{}, err
		}
	}
	if now := s.now(); t.UsedAt == nil || now.Sub(*t.UsedAt) >= usedEvery {
		// When it was last used is only for its owner to see, so failing to
		// write it turns nobody away.
		_ = s.tokens.SetUsed(ctx, t.ID, now)
	}
	return auth.Identity{Issuer: t.Owner.Issuer, Subject: t.Owner.Subject, Email: t.Email, Expiry: t.ExpiresAt, Access: auth.Access(t.Access), TokenID: t.ID}, nil
}

// get returns the token secret is, or auth.ErrUnauthenticated.
func (s *TokenService) get(ctx context.Context, secret string) (repositories.Token, error) {
	t, err := s.tokens.GetByHash(ctx, hashSecret(secret))
	if errors.Is(err, repositories.ErrNotFound) {
		return t, fmt.Errorf("%w: it's been cut off, or was never issued", auth.ErrUnauthenticated)
	}
	if err != nil {
		return t, err
	}
	if !s.now().Before(t.ExpiresAt) {
		return t, fmt.Errorf("%w: it's run out", auth.ErrUnauthenticated)
	}
	return t, nil
}

// check asks the provider about t's owner, or waits for another request
// that's asking. Only one asks at a time, on any server sharing the database:
// a provider that replaces a refresh token each time it's used would refuse
// the second. It carries on when the request it's for is given up, since a
// replacement not written down would be lost.
func (s *TokenService) check(ctx context.Context, secret string, t repositories.Token) (repositories.Token, error) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), checkTimeout)
	defer cancel()
	for {
		now := s.now()
		if now.Before(t.CheckAt) {
			return t, nil
		}
		if t.CheckingUntil == nil || !now.Before(*t.CheckingUntil) {
			claimed, err := s.tokens.ClaimCheck(ctx, t, now.Add(claimFor))
			if err != nil {
				return t, err
			}
			if claimed {
				return s.ask(ctx, secret, t)
			}
		}
		select {
		case <-ctx.Done():
			return t, ErrTokenUnchecked
		case <-time.After(checkPoll):
		}
		var err error
		if t, err = s.get(ctx, secret); err != nil {
			return t, err
		}
	}
}

// ask asks the provider about t's owner, and writes down what it says. Someone
// it no longer lets in loses the token for good. When it doesn't answer, the
// token goes on working for a while on its last word.
func (s *TokenService) ask(ctx context.Context, secret string, t repositories.Token) (repositories.Token, error) {
	// However long it waited for its turn, asking gets all its time.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), checkTimeout)
	defer cancel()
	refreshToken, err := unseal(secret, t.Hash, t.Refresh)
	if err != nil {
		return t, err
	}
	fresh, owner, err := s.provider.Refresh(ctx, refreshToken)
	if err == nil && (owner.Issuer != t.Owner.Issuer || owner.Subject != t.Owner.Subject) {
		err = fmt.Errorf("%w: it answered about someone else", auth.ErrRefused)
	}
	if errors.Is(err, auth.ErrRefused) || errors.Is(err, auth.ErrNotAllowed) {
		if gone := s.tokens.Delete(ctx, t.Owner, t.ID); gone != nil && !errors.Is(gone, repositories.ErrNotFound) {
			return t, gone
		}
		return t, fmt.Errorf("%w: its owner is no longer let in: %w", auth.ErrUnauthenticated, err)
	}

	now := s.now()
	c := repositories.TokenCheck{Email: t.Email, Refresh: t.Refresh, CheckedAt: t.CheckedAt, CheckAt: now.Add(retryAfter)}
	unanswered := err
	if err == nil {
		c.Email, c.CheckedAt, c.CheckAt = owner.Email, now, now.Add(checkEvery)
		if fresh.RefreshToken != "" && fresh.RefreshToken != refreshToken {
			if c.Refresh, err = seal(secret, t.Hash, fresh.RefreshToken); err != nil {
				return t, err
			}
		}
	} else if now.Sub(t.CheckedAt) >= graceFor {
		// Past the grace, each request asks again, so the token works as soon
		// as the provider does.
		c.CheckAt = t.CheckAt
	}
	if err := s.tokens.FinishCheck(ctx, t.ID, c); err != nil {
		return t, err
	}
	if unanswered != nil && now.Sub(t.CheckedAt) >= graceFor {
		return t, fmt.Errorf("%w: %w", ErrTokenUnchecked, unanswered)
	}
	t.Email = c.Email
	return t, nil
}

// List returns the tokens acting for id, newest first, but any that have run
// out.
// docqet:implements capability:cut-off-a-tool
func (s *TokenService) List(ctx context.Context, id auth.Identity) ([]repositories.Token, error) {
	all, err := s.tokens.List(ctx, repositories.TokenOwner{Issuer: id.Issuer, Subject: id.Subject})
	if err != nil {
		return nil, err
	}
	now := s.now()
	live := []repositories.Token{}
	for _, t := range all {
		if now.Before(t.ExpiresAt) {
			live = append(live, t)
		}
	}
	return live, nil
}

// CutOff ends one of the tokens acting for id, at once. It returns
// ErrTokenNotFound for one that isn't theirs.
// docqet:implements capability:cut-off-a-tool
func (s *TokenService) CutOff(ctx context.Context, id auth.Identity, tokenID string) error {
	err := s.tokens.Delete(ctx, repositories.TokenOwner{Issuer: id.Issuer, Subject: id.Subject}, tokenID)
	if errors.Is(err, repositories.ErrNotFound) {
		return ErrTokenNotFound
	}
	return err
}

// hashSecret is how a token or code is looked up. Neither can be guessed, so
// a plain hash is enough.
func hashSecret(secret string) string {
	sum := sha256.Sum256([]byte(secret))
	return hex.EncodeToString(sum[:])
}

// End ends the token secret is, for whoever holds it and is done with it, such
// as an assistant someone signs out of. One that's no token, or has ended
// already, is no error: either way it doesn't work.
// docqet:implements capability:connect-an-assistant
func (s *TokenService) End(ctx context.Context, secret string) error {
	t, err := s.tokens.GetByHash(ctx, hashSecret(secret))
	if err == nil {
		err = s.tokens.Delete(ctx, t.Owner, t.ID)
	}
	if errors.Is(err, repositories.ErrNotFound) {
		return nil
	}
	return err
}

// hashCode is how a code is looked up. It's hashed with the client it's for,
// so to any other client it's no code at all.
func hashCode(code, client string) string {
	if client == "" {
		return hashSecret(code)
	}
	return hashSecret(code + "\n" + client)
}

// seal encrypts a refresh token with a key only secret gives, bound to hash,
// so the database alone can't give it up. It returns nil for none.
func seal(secret, hash, refreshToken string) ([]byte, error) {
	if refreshToken == "" {
		return nil, nil
	}
	aead, err := sealer(secret)
	if err != nil {
		return nil, err
	}
	return aead.Seal(nil, nil, []byte(refreshToken), []byte(hash)), nil
}

// unseal is what seal encrypted, or "" for none.
func unseal(secret, hash string, sealed []byte) (string, error) {
	if len(sealed) == 0 {
		return "", nil
	}
	aead, err := sealer(secret)
	if err != nil {
		return "", err
	}
	plain, err := aead.Open(nil, nil, sealed, []byte(hash))
	if err != nil {
		return "", errors.New("services: a token's refresh token can't be decrypted")
	}
	return string(plain), nil
}

// sealer is AES-256-GCM under a key derived from secret, with random nonces.
func sealer(secret string) (cipher.AEAD, error) {
	key, err := hkdf.Key(sha256.New, []byte(secret), nil, "docqet provider refresh token", 32)
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCMWithRandomNonce(block)
}
