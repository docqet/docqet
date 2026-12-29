package repositories

import (
	"context"
	"time"
)

// TokenOwner is who a token acts for, as the identity provider knows them.
type TokenOwner struct {
	Issuer  string
	Subject string
}

// Token is the record of a token the server issued. The token itself is never
// kept, only its hash.
type Token struct {
	ID     string
	Hash   string
	Name   string
	Access string
	Owner  TokenOwner
	Email  string
	// Refresh is the provider's refresh token, encrypted with a key only the
	// token gives, or nil when the provider gave none.
	Refresh   []byte
	CreatedAt time.Time
	ExpiresAt time.Time
	UsedAt    *time.Time
	// CheckedAt is when the provider last said the owner is still let in, and
	// CheckAt when to ask it again.
	CheckedAt time.Time
	CheckAt   time.Time
	// CheckingUntil is set while a request is asking, to how long any other
	// waits for it.
	CheckingUntil *time.Time
}

// TokenCode is what's kept of a code until it's swapped for a token.
type TokenCode struct {
	Hash           string
	Challenge      string
	Name           string
	Access         string
	Owner          TokenOwner
	Email          string
	Refresh        []byte
	CreatedAt      time.Time
	ExpiresAt      time.Time
	TokenExpiresAt time.Time
}

// TokenCheck is what asking the provider about a token's owner came to.
type TokenCheck struct {
	Email     string
	Refresh   []byte
	CheckedAt time.Time
	CheckAt   time.Time
}

// TokenRepository keeps the tokens the server issued, and the codes that
// become them.
type TokenRepository interface {
	// CreateCode stores c.
	CreateCode(ctx context.Context, c TokenCode) error
	// TakeCode deletes the code with hash and returns it, or ErrNotFound, so
	// only one caller ever gets it.
	TakeCode(ctx context.Context, hash string) (TokenCode, error)
	// Create stores t.
	Create(ctx context.Context, t Token) error
	// GetByHash returns the token with hash, or ErrNotFound.
	GetByHash(ctx context.Context, hash string) (Token, error)
	// List returns owner's tokens, newest first.
	List(ctx context.Context, owner TokenOwner) ([]Token, error)
	// SetUsed records when a token was last used.
	SetUsed(ctx context.Context, id string, at time.Time) error
	// ClaimCheck sets t's CheckingUntil, and returns whether it did: not when
	// another request has claimed or finished the check since t was read.
	ClaimCheck(ctx context.Context, t Token, until time.Time) (bool, error)
	// FinishCheck records what a check came to, and lets go of the claim.
	FinishCheck(ctx context.Context, id string, c TokenCheck) error
	// Delete deletes one of owner's tokens, or returns ErrNotFound.
	Delete(ctx context.Context, owner TokenOwner, id string) error
	// DeleteExpired deletes every token and code that had expired at now.
	DeleteExpired(ctx context.Context, now time.Time) error
}
