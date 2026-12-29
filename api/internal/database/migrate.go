package database

import (
	"context"
	"database/sql"
	"embed"
	"errors"
	"io/fs"

	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"
)

//go:embed migrations/sqlite/*.sql migrations/postgres/*.sql
var migrations embed.FS

// ErrNotMigrated is returned when the database's schema is behind this
// version of docqet, so `docqet migrate` needs running first, or `docqet
// serve` needs --migrate.
var ErrNotMigrated = errors.New("the database isn't migrated: run docqet migrate, or serve with --migrate")

// provider is goose over the migrations of the database provider names, in its
// dialect. Postgres has its own. Turso's libSQL is SQLite's, so it runs the
// same files.
func provider(db *sql.DB, name string) (*goose.Provider, error) {
	folder, dialect := SQLite, goose.DialectSQLite3
	var options []goose.ProviderOption
	switch name {
	case Turso:
		dialect = goose.DialectTurso
	case Postgres:
		folder, dialect = Postgres, goose.DialectPostgres
		// Several servers can start on one database at once, each migrating it.
		locker, err := lock.NewPostgresSessionLocker()
		if err != nil {
			return nil, err
		}
		options = append(options, goose.WithSessionLocker(locker))
	}
	sub, err := fs.Sub(migrations, "migrations/"+folder)
	if err != nil {
		return nil, err
	}
	return goose.NewProvider(dialect, db, sub, options...)
}

// Migrate applies every migration not yet applied to db, of the database
// provider names, and returns how many it applied and the version the
// database is at after.
func Migrate(ctx context.Context, db *sql.DB, name string) (applied int, version int64, err error) {
	p, err := provider(db, name)
	if err != nil {
		return 0, 0, err
	}
	results, err := p.Up(ctx)
	if err != nil {
		return 0, 0, err
	}
	version, err = p.GetDBVersion(ctx)
	return len(results), version, err
}

// CheckMigrated returns ErrNotMigrated when a migration hasn't been applied
// to db, of the database provider names.
func CheckMigrated(ctx context.Context, db *sql.DB, name string) error {
	p, err := provider(db, name)
	if err != nil {
		return err
	}
	pending, err := p.HasPending(ctx)
	if err != nil {
		return err
	}
	if pending {
		return ErrNotMigrated
	}
	return nil
}
