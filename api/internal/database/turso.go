package database

import (
	"context"
	"database/sql"
	"database/sql/driver"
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
	db := sql.OpenDB(streamPerStatement{connector})
	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("opening %s: %w", u.Host, err)
	}
	return db, nil
}

// streamPerStatement is a connector whose connections run each statement
// outside a transaction on a driver connection of its own, and a transaction
// on one they keep until it ends.
//
// Turso's server ends a connection's stream after every statement outside a
// transaction. libsql-client-go doesn't open another: it refuses anything
// more on that connection. database/sql retries a statement on a new
// connection, but not on one it holds, such as the one goose migrates on, so
// there only the first statement would run. A driver connection sends
// nothing until it runs a statement, and closing one whose stream has ended
// sends nothing either, so this costs no requests.
//
// docqet:gap gap:turso-deprecated-driver
type streamPerStatement struct {
	driver.Connector
}

func (c streamPerStatement) Connect(context.Context) (driver.Conn, error) {
	return &tursoConn{connector: c.Connector}, nil
}

// tursoDriverConn is what libsql-client-go's connections do, and all a
// tursoConn needs of them.
type tursoDriverConn interface {
	driver.Conn
	driver.ExecerContext
	driver.QueryerContext
	driver.ConnBeginTx
}

type tursoConn struct {
	connector driver.Connector
	// tx is the driver connection the open transaction runs on, if any.
	tx tursoDriverConn
}

// conn is the open transaction's driver connection or, outside one, a new
// one, with what to do once the statement is done with it.
func (c *tursoConn) conn(ctx context.Context) (tursoDriverConn, func(), error) {
	if c.tx != nil {
		return c.tx, func() {}, nil
	}
	conn, err := c.connect(ctx)
	if err != nil {
		return nil, nil, err
	}
	return conn, func() { _ = conn.Close() }, nil
}

func (c *tursoConn) connect(ctx context.Context) (tursoDriverConn, error) {
	conn, err := c.connector.Connect(ctx)
	if err != nil {
		return nil, err
	}
	tc, ok := conn.(tursoDriverConn)
	if !ok {
		_ = conn.Close()
		return nil, fmt.Errorf("the Turso driver's %T connections can't run statements as the server needs", conn)
	}
	return tc, nil
}

func (c *tursoConn) ExecContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Result, error) {
	conn, done, err := c.conn(ctx)
	if err != nil {
		return nil, err
	}
	defer done()
	return conn.ExecContext(ctx, query, args)
}

func (c *tursoConn) QueryContext(ctx context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	conn, done, err := c.conn(ctx)
	if err != nil {
		return nil, err
	}
	rows, err := conn.QueryContext(ctx, query, args)
	if err != nil {
		done()
		return nil, err
	}
	return closingRows{Rows: rows, done: done}, nil
}

// Ping runs a statement, since libsql-client-go's connections have no ping
// of their own that database/sql calls. So the database is reached, and the
// token checked, when the server starts and on every readiness check.
func (c *tursoConn) Ping(ctx context.Context) error {
	_, err := c.ExecContext(ctx, "SELECT 1", nil)
	return err
}

func (c *tursoConn) BeginTx(ctx context.Context, opts driver.TxOptions) (driver.Tx, error) {
	if c.tx != nil {
		return nil, errors.New("a transaction is already open on this connection")
	}
	conn, err := c.connect(ctx)
	if err != nil {
		return nil, err
	}
	tx, err := conn.BeginTx(ctx, opts)
	if err != nil {
		_ = conn.Close()
		return nil, err
	}
	c.tx = conn
	return tursoTx{Tx: tx, conn: c}, nil
}

func (c *tursoConn) Begin() (driver.Tx, error) {
	return c.BeginTx(context.Background(), driver.TxOptions{})
}

// Prepare refuses: a statement prepared on one stream can't run on the next.
// Nothing in the server prepares statements.
func (c *tursoConn) Prepare(string) (driver.Stmt, error) {
	return nil, errors.New("the turso provider doesn't prepare statements")
}

func (c *tursoConn) Close() error {
	c.endTx()
	return nil
}

func (c *tursoConn) endTx() {
	if c.tx != nil {
		_ = c.tx.Close()
		c.tx = nil
	}
}

// tursoTx gives its driver connection back once it commits or rolls back.
type tursoTx struct {
	driver.Tx
	conn *tursoConn
}

func (t tursoTx) Commit() error {
	defer t.conn.endTx()
	return t.Tx.Commit()
}

func (t tursoTx) Rollback() error {
	defer t.conn.endTx()
	return t.Tx.Rollback()
}

// closingRows closes the statement's own driver connection with the rows.
type closingRows struct {
	driver.Rows
	done func()
}

func (r closingRows) Close() error {
	defer r.done()
	return r.Rows.Close()
}
