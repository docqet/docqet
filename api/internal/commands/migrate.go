package commands

import (
	"context"
	"fmt"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/database"
)

// defaultDatabase is where the server keeps its SQLite database when
// DATABASE_PATH is unset: beside the code for a local run, and ignored by
// git. The image sets /var/lib/docqet/docqet.db, on a volume.
const defaultDatabase = "data/docqet.db"

// databaseFlags are the server's database, for serve and migrate.
func databaseFlags() []cli.Flag {
	return []cli.Flag{
		&cli.StringFlag{
			Name:    "database-provider",
			Usage:   "the `PROVIDER` the server keeps its database in: sqlite, turso or postgres",
			Value:   database.SQLite,
			Sources: cli.EnvVars("DATABASE_PROVIDER"),
		},
		&cli.StringFlag{
			Name:    "database",
			Usage:   "the `PATH` of the server's SQLite database",
			Value:   defaultDatabase,
			Sources: cli.EnvVars("DATABASE_PATH"),
		},
		&cli.StringFlag{
			Name:    "database-url",
			Usage:   "the `URL` of the server's Turso or Postgres database, libsql://<host> or postgres://<user>:<password>@<host>/<database>: set DATABASE_URL rather than pass a password here",
			Sources: cli.EnvVars("DATABASE_URL"),
		},
		&cli.StringFlag{
			Name:    "database-auth-token",
			Usage:   "a `TOKEN` for the server's Turso database: set DATABASE_AUTH_TOKEN rather than pass it here",
			Sources: cli.EnvVars("DATABASE_AUTH_TOKEN"),
		},
	}
}

// databaseConfig is the database databaseFlags name.
func databaseConfig(cmd *cli.Command) database.Config {
	return database.Config{
		Provider:  cmd.String("database-provider"),
		Path:      cmd.String("database"),
		URL:       cmd.String("database-url"),
		AuthToken: cmd.String("database-auth-token"),
	}
}

// MigrateCommand brings the server's database up to this version's schema.
// It's a step of its own, run before `docqet serve`, which refuses to start
// on a database that's behind unless it's run with --migrate.
func MigrateCommand() *cli.Command {
	return &cli.Command{
		Name:         "migrate",
		Category:     serving,
		Usage:        "Bring the server's database up to this version's schema",
		ArgValidator: maxArgs(0),
		Flags:        databaseFlags(),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			c := databaseConfig(cmd)
			db, err := database.Open(ctx, c)
			if err != nil {
				return err
			}
			defer func() { _ = db.Close() }()
			applied, version, err := database.Migrate(ctx, db, c.Provider)
			if err != nil {
				return err
			}
			if cmd.Bool("json") {
				writeJSON(cmd.Root().Writer, map[string]any{"database": c.Name(), "applied": applied, "version": version})
				return nil
			}
			_, _ = fmt.Fprintf(cmd.Root().Writer, "%s is at version %d (%d migrations applied now).\n", c.Name(), version, applied)
			return nil
		},
	}
}
