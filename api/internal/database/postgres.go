package database

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
)

// maxPostgresConns bounds how many connections one server holds: plenty for a
// team's use, and a small part of the 100 Postgres allows in all by default.
const maxPostgresConns = 10

// errPostgresURL never quotes the URL, which can hold a password.
var errPostgresURL = errors.New("DATABASE_URL isn't a Postgres URL, such as postgres://<user>:<password>@<host>:5432/<database>")

// openPostgres opens the Postgres database at rawURL.
func openPostgres(ctx context.Context, rawURL string) (*sql.DB, error) {
	config, err := pgx.ParseConfig(rawURL)
	if err != nil {
		return nil, errPostgresURL
	}
	db := stdlib.OpenDB(*config)
	db.SetMaxOpenConns(maxPostgresConns)
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("opening %s: %w", postgresName(rawURL), err)
	}
	return db, nil
}

// postgresName is the host and database rawURL names, and nothing else in it.
func postgresName(rawURL string) string {
	config, err := pgx.ParseConfig(rawURL)
	if err != nil {
		return Postgres
	}
	return config.Host + "/" + config.Database
}
