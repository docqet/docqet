package database

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"fmt"
	"io"
	"slices"
	"testing"
)

// fakeTurso hands out driver connections that behave as libsql-client-go's
// do against Turso: a stream ends after a statement outside a transaction,
// and the connection then refuses anything more.
type fakeTurso struct {
	conns []*fakeTursoConn
}

func (f *fakeTurso) Connect(context.Context) (driver.Conn, error) {
	c := &fakeTursoConn{}
	f.conns = append(f.conns, c)
	return c, nil
}

func (f *fakeTurso) Driver() driver.Driver { return nil }

type fakeTursoConn struct {
	statements []string
	ended      bool
	inTx       bool
	closed     bool
}

func (c *fakeTursoConn) run(query string) error {
	if c.ended {
		return fmt.Errorf("stream is closed: %w", driver.ErrBadConn)
	}
	c.statements = append(c.statements, query)
	switch query {
	case "BEGIN":
		c.inTx = true
	case "COMMIT", "ROLLBACK":
		c.inTx = false
	}
	if !c.inTx {
		c.ended = true
	}
	return nil
}

func (c *fakeTursoConn) ExecContext(_ context.Context, query string, _ []driver.NamedValue) (driver.Result, error) {
	return driver.RowsAffected(0), c.run(query)
}

func (c *fakeTursoConn) QueryContext(_ context.Context, query string, _ []driver.NamedValue) (driver.Rows, error) {
	return fakeRows{}, c.run(query)
}

func (c *fakeTursoConn) BeginTx(ctx context.Context, _ driver.TxOptions) (driver.Tx, error) {
	return fakeTx{c}, c.run("BEGIN")
}

func (c *fakeTursoConn) Prepare(string) (driver.Stmt, error) { return nil, driver.ErrSkip }
func (c *fakeTursoConn) Begin() (driver.Tx, error) {
	return c.BeginTx(context.Background(), driver.TxOptions{})
}
func (c *fakeTursoConn) Close() error { c.closed = true; return nil }
func (c *fakeTursoConn) ranOnly(statements ...string) bool {
	return slices.Equal(c.statements, statements)
}
func (c *fakeTursoConn) String() string { return fmt.Sprintf("%q, closed %t", c.statements, c.closed) }

type fakeTx struct{ c *fakeTursoConn }

func (t fakeTx) Commit() error   { return t.c.run("COMMIT") }
func (t fakeTx) Rollback() error { return t.c.run("ROLLBACK") }

type fakeRows struct{}

func (fakeRows) Columns() []string         { return []string{"x"} }
func (fakeRows) Close() error              { return nil }
func (fakeRows) Next([]driver.Value) error { return io.EOF }

// On a connection database/sql holds, as goose migrates on, every statement
// outside a transaction runs, each on a stream of its own, and every stream
// is let go.
func TestTursoRunsEachStatementOnAStreamOfItsOwn(t *testing.T) {
	ctx := context.Background()
	turso := &fakeTurso{}
	db := sql.OpenDB(streamPerStatement{turso})
	t.Cleanup(func() { _ = db.Close() })
	conn, err := db.Conn(ctx)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = conn.Close() }()

	if _, err := conn.ExecContext(ctx, "CREATE TABLE a (x)"); err != nil {
		t.Fatalf("first statement: %v", err)
	}
	if err := conn.QueryRowContext(ctx, "SELECT x FROM a").Scan(new(any)); !errors.Is(err, sql.ErrNoRows) {
		t.Fatalf("second statement: %v, want no rows", err)
	}
	if _, err := conn.ExecContext(ctx, "INSERT INTO a VALUES (1)"); err != nil {
		t.Fatalf("third statement: %v", err)
	}

	want := []string{"CREATE TABLE a (x)", "SELECT x FROM a", "INSERT INTO a VALUES (1)"}
	if len(turso.conns) != len(want) {
		t.Fatalf("ran on %d driver connections %v, want %d", len(turso.conns), turso.conns, len(want))
	}
	for i, c := range turso.conns {
		if !c.ranOnly(want[i]) || !c.closed {
			t.Errorf("driver connection %d: %v, want %q, closed", i, c, want[i])
		}
	}
}

// A transaction keeps one stream from BEGIN to COMMIT, and lets it go after.
func TestTursoKeepsATransactionOnOneStream(t *testing.T) {
	ctx := context.Background()
	turso := &fakeTurso{}
	db := sql.OpenDB(streamPerStatement{turso})
	t.Cleanup(func() { _ = db.Close() })

	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, q := range []string{"INSERT INTO a VALUES (1)", "INSERT INTO a VALUES (2)"} {
		if _, err := tx.ExecContext(ctx, q); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	if err := tx.Commit(); err != nil {
		t.Fatal(err)
	}

	if len(turso.conns) != 1 {
		t.Fatalf("ran on %d driver connections %v, want 1", len(turso.conns), turso.conns)
	}
	if c := turso.conns[0]; !c.ranOnly("BEGIN", "INSERT INTO a VALUES (1)", "INSERT INTO a VALUES (2)", "COMMIT") || !c.closed {
		t.Errorf("driver connection: %v, want the transaction's statements, closed", c)
	}
}
