//go:build integration

package postgres_test

import (
	"database/sql"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/database/postgrestest"
	"github.com/docqet/docqet/api/internal/state"
)

var (
	project = state.ProjectKey{Product: "hotel", Project: "ui"}
	at      = time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
)

// open is a new, migrated database of the test's own.
func open(t *testing.T) *sql.DB {
	t.Helper()
	db, err := database.Open(t.Context(), database.Config{Provider: database.Postgres, URL: postgrestest.New(t)})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, database.Postgres); err != nil {
		t.Fatal(err)
	}
	return db
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
