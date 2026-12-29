package postgres

import (
	"context"
	"database/sql"

	"github.com/docqet/docqet/api/internal/repositories"
)

// querier is what a repository runs its SQL on: the database, or the
// transaction a unit of work carries on the context.
type querier interface {
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
}

type txKey struct{}

// on returns the transaction ctx carries, or db.
func on(ctx context.Context, db *sql.DB) querier {
	if tx, ok := ctx.Value(txKey{}).(*sql.Tx); ok {
		return tx
	}
	return db
}

// writeLock is the advisory lock every unit of work holds. Any number does, as
// long as nothing else in the database takes the same one.
const writeLock = 7_163_625_744_051

// UnitOfWork runs work in one Postgres transaction, one at a time across every
// server on the database.
type UnitOfWork struct {
	db *sql.DB
}

var _ repositories.UnitOfWork = (*UnitOfWork)(nil)

// NewUnitOfWork returns a UnitOfWork on db.
func NewUnitOfWork(db *sql.DB) *UnitOfWork {
	return &UnitOfWork{db: db}
}

// Do runs fn in a transaction, committing it when fn returns nil and rolling
// it back otherwise. The services read something, change it and write it back
// whole, so two at once could lose a change. Each waits for the one before.
//
// It needs read committed isolation, where each statement after the lock sees
// what the unit of work before committed.
// docqet:tradeoff tradeoff:postgres-writes-one-at-a-time
func (u *UnitOfWork) Do(ctx context.Context, fn func(ctx context.Context) error) error {
	tx, err := u.db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return err
	}
	// Postgres lets the lock go when the transaction ends, however it ends.
	if _, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock($1)`, int64(writeLock)); err != nil {
		_ = tx.Rollback()
		return err
	}
	if err := fn(context.WithValue(ctx, txKey{}, tx)); err != nil {
		_ = tx.Rollback()
		return err
	}
	return tx.Commit()
}
