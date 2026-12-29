// Package database opens the server's database and keeps its schema up to
// date. Its migrations are in migrations/, a folder for each dialect.
package database

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite" // registers the "sqlite" driver
)

const (
	// SQLite is the provider the server keeps its data in by default: one
	// file, so a server runs with nothing beside it.
	SQLite = "sqlite"
	// Turso keeps the data in a Turso database instead, over the network, so
	// the server keeps nothing on its own disk.
	Turso = "turso"
	// Postgres keeps the data in a Postgres database the team runs.
	Postgres = "postgres"
)

// Config is the database to open: its provider, and where it is.
type Config struct {
	Provider string
	// Path is SQLite's file, created with its folder if it's missing.
	Path string
	// URL is Turso's database, libsql://<host>, or Postgres's,
	// postgres://<user>:<password>@<host>/<database>. AuthToken is a token for
	// Turso's.
	URL       string
	AuthToken string
}

// Name is the database for logs and output: SQLite's path, Turso's host, or
// Postgres's host and database. It never holds the token or a password.
func (c Config) Name() string {
	switch c.Provider {
	case Turso:
	case Postgres:
		return postgresName(c.URL)
	default:
		return c.Path
	}
	if u, err := url.Parse(c.URL); err == nil && u.Host != "" {
		return u.Host
	}
	return "turso"
}

// Open opens the database c names.
func Open(ctx context.Context, c Config) (*sql.DB, error) {
	switch c.Provider {
	case SQLite:
		return openSQLite(ctx, c.Path)
	case Turso:
		if c.URL == "" || c.AuthToken == "" {
			return nil, errors.New("the turso provider needs a database URL and an auth token: set DATABASE_URL and DATABASE_AUTH_TOKEN")
		}
		return openTurso(ctx, c.URL, c.AuthToken)
	case Postgres:
		// Without one, pgx would connect to whatever PGHOST names, or localhost.
		if c.URL == "" {
			return nil, errors.New("the postgres provider needs a database URL: set DATABASE_URL")
		}
		return openPostgres(ctx, c.URL)
	default:
		return nil, fmt.Errorf("database provider %q isn't supported: use %s, %s or %s", c.Provider, SQLite, Turso, Postgres)
	}
}

func openSQLite(ctx context.Context, path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	q := url.Values{}
	q.Add("_pragma", "busy_timeout(5000)")
	q.Add("_pragma", "journal_mode(WAL)")
	q.Add("_pragma", "foreign_keys(1)")
	db, err := sql.Open(SQLite, "file:"+path+"?"+q.Encode())
	if err != nil {
		return nil, err
	}
	// One connection: SQLite writes one at a time anyway, and a transaction
	// never waits on another connection's lock.
	db.SetMaxOpenConns(1)
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("opening %s: %w", path, err)
	}
	return db, nil
}
