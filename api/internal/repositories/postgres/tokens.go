package postgres

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
)

// TokenRepository keeps the tokens the server issued in Postgres.
type TokenRepository struct {
	db *sql.DB
}

var _ repositories.TokenRepository = (*TokenRepository)(nil)

// NewTokenRepository returns a TokenRepository on db.
func NewTokenRepository(db *sql.DB) *TokenRepository {
	return &TokenRepository{db: db}
}

// CreateCode stores c.
func (r *TokenRepository) CreateCode(ctx context.Context, c repositories.TokenCode) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO token_codes (hash, challenge, name, access, owner_issuer, owner_subject, owner_email, refresh, created_at, expires_at, token_expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
		c.Hash, c.Challenge, c.Name, c.Access, c.Owner.Issuer, c.Owner.Subject, c.Email, c.Refresh, c.CreatedAt, c.ExpiresAt, c.TokenExpiresAt)
	return err
}

// TakeCode deletes the code with hash and returns it, or
// repositories.ErrNotFound.
func (r *TokenRepository) TakeCode(ctx context.Context, hash string) (repositories.TokenCode, error) {
	var c repositories.TokenCode
	err := on(ctx, r.db).QueryRowContext(ctx, `
		DELETE FROM token_codes WHERE hash = $1
		RETURNING hash, challenge, name, access, owner_issuer, owner_subject, owner_email, refresh, created_at, expires_at, token_expires_at`, hash).
		Scan(&c.Hash, &c.Challenge, &c.Name, &c.Access, &c.Owner.Issuer, &c.Owner.Subject, &c.Email, &c.Refresh, &c.CreatedAt, &c.ExpiresAt, &c.TokenExpiresAt)
	if errors.Is(err, sql.ErrNoRows) {
		return c, repositories.ErrNotFound
	}
	c.CreatedAt, c.ExpiresAt, c.TokenExpiresAt = c.CreatedAt.UTC(), c.ExpiresAt.UTC(), c.TokenExpiresAt.UTC()
	return c, err
}

// tokenColumns are what scanToken reads of a token.
const tokenColumns = `id, hash, name, access, owner_issuer, owner_subject, owner_email, refresh, created_at, expires_at, used_at, checked_at, check_at, checking_until`

// Create stores t.
func (r *TokenRepository) Create(ctx context.Context, t repositories.Token) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO tokens (`+tokenColumns+`)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
		t.ID, t.Hash, t.Name, t.Access, t.Owner.Issuer, t.Owner.Subject, t.Email, t.Refresh,
		t.CreatedAt, t.ExpiresAt, t.UsedAt, t.CheckedAt, t.CheckAt, t.CheckingUntil)
	return err
}

// GetByHash returns the token with hash, or repositories.ErrNotFound.
func (r *TokenRepository) GetByHash(ctx context.Context, hash string) (repositories.Token, error) {
	t, err := scanToken(on(ctx, r.db).QueryRowContext(ctx, `SELECT `+tokenColumns+` FROM tokens WHERE hash = $1`, hash))
	if errors.Is(err, sql.ErrNoRows) {
		return t, repositories.ErrNotFound
	}
	return t, err
}

// List returns owner's tokens, newest first.
func (r *TokenRepository) List(ctx context.Context, owner repositories.TokenOwner) ([]repositories.Token, error) {
	rows, err := on(ctx, r.db).QueryContext(ctx, `
		SELECT `+tokenColumns+` FROM tokens WHERE owner_issuer = $1 AND owner_subject = $2 ORDER BY id DESC`, owner.Issuer, owner.Subject)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var tokens []repositories.Token
	for rows.Next() {
		t, err := scanToken(rows)
		if err != nil {
			return nil, err
		}
		tokens = append(tokens, t)
	}
	return tokens, rows.Err()
}

// SetUsed records when a token was last used.
func (r *TokenRepository) SetUsed(ctx context.Context, id string, at time.Time) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `UPDATE tokens SET used_at = $1 WHERE id = $2`, at, id)
	return err
}

// ClaimCheck sets t's CheckingUntil, and returns whether it did: not when
// another request has claimed or finished the check since t was read.
func (r *TokenRepository) ClaimCheck(ctx context.Context, t repositories.Token, until time.Time) (bool, error) {
	res, err := on(ctx, r.db).ExecContext(ctx, `
		UPDATE tokens SET checking_until = $1 WHERE id = $2 AND check_at = $3 AND checking_until IS NOT DISTINCT FROM $4::timestamptz`,
		until, t.ID, t.CheckAt, t.CheckingUntil)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

// FinishCheck records what a check came to, and lets go of the claim.
func (r *TokenRepository) FinishCheck(ctx context.Context, id string, c repositories.TokenCheck) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		UPDATE tokens SET owner_email = $1, refresh = $2, checked_at = $3, check_at = $4, checking_until = NULL WHERE id = $5`,
		c.Email, c.Refresh, c.CheckedAt, c.CheckAt, id)
	return err
}

// Delete deletes one of owner's tokens, or returns repositories.ErrNotFound.
func (r *TokenRepository) Delete(ctx context.Context, owner repositories.TokenOwner, id string) error {
	res, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM tokens WHERE id = $1 AND owner_issuer = $2 AND owner_subject = $3`, id, owner.Issuer, owner.Subject)
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return errors.Join(err, repositories.ErrNotFound)
	}
	return nil
}

// DeleteExpired deletes every token and code that had expired at now.
func (r *TokenRepository) DeleteExpired(ctx context.Context, now time.Time) error {
	for _, table := range []string{`DELETE FROM tokens WHERE expires_at <= $1`, `DELETE FROM token_codes WHERE expires_at <= $1`} {
		if _, err := on(ctx, r.db).ExecContext(ctx, table, now); err != nil {
			return err
		}
	}
	return nil
}

// scanToken reads tokenColumns.
func scanToken(row interface{ Scan(dest ...any) error }) (repositories.Token, error) {
	var t repositories.Token
	err := row.Scan(&t.ID, &t.Hash, &t.Name, &t.Access, &t.Owner.Issuer, &t.Owner.Subject, &t.Email, &t.Refresh,
		&t.CreatedAt, &t.ExpiresAt, &t.UsedAt, &t.CheckedAt, &t.CheckAt, &t.CheckingUntil)
	for _, at := range []*time.Time{&t.CreatedAt, &t.ExpiresAt, t.UsedAt, &t.CheckedAt, &t.CheckAt, t.CheckingUntil} {
		if at != nil {
			*at = at.UTC()
		}
	}
	return t, err
}
