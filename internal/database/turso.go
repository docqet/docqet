package database

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"

	"github.com/tursodatabase/libsql-client-go/libsql"
)

// openTurso opens the Turso database at rawURL, libsql://<host>, with token.
// libSQL's server enforces foreign keys on every connection already, so
// unlike SQLite's file it needs no pragma, and its pool is left as it is: the
// database runs one write at a time itself.
//
// docqet:gap gap:turso-deprecated-driver
func openTurso(ctx context.Context, rawURL, token string) (*sql.DB, error) {
	u, err := url.Parse(rawURL)
	if err != nil || u.Host == "" {
		return nil, errors.New("DATABASE_URL isn't a database URL, such as libsql://<database>.turso.io")
	}
	// The token goes to the driver alone, never into the URL, so nothing that
	// names the database can carry it.
	connector, err := libsql.NewConnector(rawURL, libsql.WithAuthToken(token))
	if err != nil {
		return nil, fmt.Errorf("opening %s: %w", u.Host, err)
	}
	db := sql.OpenDB(connector)
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("opening %s: %w", u.Host, err)
	}
	return db, nil
}
