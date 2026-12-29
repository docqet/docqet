package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
)

// TokenRepository keeps the tokens the server issued in SQLite.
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
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		c.Hash, c.Challenge, c.Name, c.Access, c.Owner.Issuer, c.Owner.Subject, c.Email, c.Refresh, formatTime(c.CreatedAt), formatTime(c.ExpiresAt), formatTime(c.TokenExpiresAt))
	return err
}

// TakeCode deletes the code with hash and returns it, or
// repositories.ErrNotFound.
func (r *TokenRepository) TakeCode(ctx context.Context, hash string) (repositories.TokenCode, error) {
	var (
		c                              repositories.TokenCode
		created, expires, tokenExpires string
	)
	err := on(ctx, r.db).QueryRowContext(ctx, `
		DELETE FROM token_codes WHERE hash = ?
		RETURNING hash, challenge, name, access, owner_issuer, owner_subject, owner_email, refresh, created_at, expires_at, token_expires_at`, hash).
		Scan(&c.Hash, &c.Challenge, &c.Name, &c.Access, &c.Owner.Issuer, &c.Owner.Subject, &c.Email, &c.Refresh, &created, &expires, &tokenExpires)
	if errors.Is(err, sql.ErrNoRows) {
		return c, repositories.ErrNotFound
	}
	if err != nil {
		return c, err
	}
	return c, parseTimes(map[*time.Time]string{&c.CreatedAt: created, &c.ExpiresAt: expires, &c.TokenExpiresAt: tokenExpires})
}

// tokenColumns are what scanToken reads of a token.
const tokenColumns = `id, hash, name, access, owner_issuer, owner_subject, owner_email, refresh, created_at, expires_at, used_at, checked_at, check_at, checking_until`

// Create stores t.
func (r *TokenRepository) Create(ctx context.Context, t repositories.Token) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO tokens (`+tokenColumns+`)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		t.ID, t.Hash, t.Name, t.Access, t.Owner.Issuer, t.Owner.Subject, t.Email, t.Refresh,
		formatTime(t.CreatedAt), formatTime(t.ExpiresAt), timeOrNull(t.UsedAt), formatTime(t.CheckedAt), formatTime(t.CheckAt), timeOrNull(t.CheckingUntil))
	return err
}

// GetByHash returns the token with hash, or repositories.ErrNotFound.
func (r *TokenRepository) GetByHash(ctx context.Context, hash string) (repositories.Token, error) {
	t, err := scanToken(on(ctx, r.db).QueryRowContext(ctx, `SELECT `+tokenColumns+` FROM tokens WHERE hash = ?`, hash))
	if errors.Is(err, sql.ErrNoRows) {
		return t, repositories.ErrNotFound
	}
	return t, err
}

// List returns owner's tokens, newest first.
func (r *TokenRepository) List(ctx context.Context, owner repositories.TokenOwner) ([]repositories.Token, error) {
	rows, err := on(ctx, r.db).QueryContext(ctx, `
		SELECT `+tokenColumns+` FROM tokens WHERE owner_issuer = ? AND owner_subject = ? ORDER BY id DESC`, owner.Issuer, owner.Subject)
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
	_, err := on(ctx, r.db).ExecContext(ctx, `UPDATE tokens SET used_at = ? WHERE id = ?`, formatTime(at), id)
	return err
}

// ClaimCheck sets t's CheckingUntil, and returns whether it did: not when
// another request has claimed or finished the check since t was read.
func (r *TokenRepository) ClaimCheck(ctx context.Context, t repositories.Token, until time.Time) (bool, error) {
	res, err := on(ctx, r.db).ExecContext(ctx, `
		UPDATE tokens SET checking_until = ? WHERE id = ? AND check_at = ? AND checking_until IS ?`,
		formatTime(until), t.ID, formatTime(t.CheckAt), timeOrNull(t.CheckingUntil))
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

// FinishCheck records what a check came to, and lets go of the claim.
func (r *TokenRepository) FinishCheck(ctx context.Context, id string, c repositories.TokenCheck) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		UPDATE tokens SET owner_email = ?, refresh = ?, checked_at = ?, check_at = ?, checking_until = NULL WHERE id = ?`,
		c.Email, c.Refresh, formatTime(c.CheckedAt), formatTime(c.CheckAt), id)
	return err
}

// Delete deletes one of owner's tokens, or returns repositories.ErrNotFound.
func (r *TokenRepository) Delete(ctx context.Context, owner repositories.TokenOwner, id string) error {
	res, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM tokens WHERE id = ? AND owner_issuer = ? AND owner_subject = ?`, id, owner.Issuer, owner.Subject)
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
	for _, table := range []string{`DELETE FROM tokens WHERE expires_at <= ?`, `DELETE FROM token_codes WHERE expires_at <= ?`} {
		if _, err := on(ctx, r.db).ExecContext(ctx, table, formatTime(now)); err != nil {
			return err
		}
	}
	return nil
}

// scanToken reads tokenColumns.
func scanToken(row interface{ Scan(dest ...any) error }) (repositories.Token, error) {
	var (
		t                                  repositories.Token
		created, expires, checked, checkAt string
		used, checking                     sql.NullString
	)
	err := row.Scan(&t.ID, &t.Hash, &t.Name, &t.Access, &t.Owner.Issuer, &t.Owner.Subject, &t.Email, &t.Refresh,
		&created, &expires, &used, &checked, &checkAt, &checking)
	if err != nil {
		return t, err
	}
	times := map[*time.Time]string{&t.CreatedAt: created, &t.ExpiresAt: expires, &t.CheckedAt: checked, &t.CheckAt: checkAt}
	if used.Valid {
		t.UsedAt = new(time.Time)
		times[t.UsedAt] = used.String
	}
	if checking.Valid {
		t.CheckingUntil = new(time.Time)
		times[t.CheckingUntil] = checking.String
	}
	return t, parseTimes(times)
}

// parseTimes reads each time, as formatTime wrote it, into what points to it.
func parseTimes(times map[*time.Time]string) error {
	for to, text := range times {
		at, err := time.Parse(time.RFC3339Nano, text)
		if err != nil {
			return err
		}
		*to = at
	}
	return nil
}
