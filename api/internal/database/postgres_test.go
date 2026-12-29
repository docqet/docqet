//go:build integration

package database_test

import (
	"errors"
	"sync"
	"testing"

	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/database/postgrestest"
)

// Servers that start on one new database at once, each migrating it, all
// succeed, and only one applies each migration.
func TestPostgresMigratesOnceAcrossServers(t *testing.T) {
	ctx := t.Context()
	config := database.Config{Provider: database.Postgres, URL: postgrestest.New(t)}
	db, err := database.Open(ctx, config)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if err := database.CheckMigrated(ctx, db, config.Provider); !errors.Is(err, database.ErrNotMigrated) {
		t.Fatalf("CheckMigrated on a new database = %v, want ErrNotMigrated", err)
	}

	const servers = 3
	var (
		wg      sync.WaitGroup
		applied [servers]int
		version [servers]int64
		errs    [servers]error
	)
	for i := range servers {
		wg.Go(func() {
			server, err := database.Open(ctx, config)
			if err != nil {
				errs[i] = err
				return
			}
			defer func() { _ = server.Close() }()
			applied[i], version[i], errs[i] = database.Migrate(ctx, server, config.Provider)
		})
	}
	wg.Wait()

	var total int
	for i := range servers {
		if errs[i] != nil {
			t.Errorf("server %d: Migrate: %v", i, errs[i])
		}
		total += applied[i]
	}
	if !t.Failed() && int64(total) != version[0] {
		t.Errorf("the servers applied %v migrations, want %d in all", applied, version[0])
	}
	if err := database.CheckMigrated(ctx, db, config.Provider); err != nil {
		t.Errorf("CheckMigrated after Migrate: %v", err)
	}
}
