---
docqet: gap
id: turso-deprecated-driver
name: Turso through its deprecated driver
kind: technical
on: [component:server]
impact: blocking
likelihood: possible
reach: some
description: >-
  The turso provider uses libsql-client-go, which Turso has deprecated, until
  go-libsql, the driver it supports, can be linked by current Go.
---

A change on Turso's side that the old driver doesn't follow, or a fix it
never gets, would leave a server on Turso unable to reach its data until the
driver is replaced.

One already has. Turso's server ends a connection's stream after every
statement outside a transaction, and libsql-client-go refuses anything more
on that connection rather than opening another stream. So
`api/internal/database/turso.go` runs each such statement on a driver connection
of its own (`streamPerStatement`). libSQL's own server keeps streams open,
so the integration test doesn't see it.

Waiting on
[tursodatabase/go-libsql#93](https://github.com/tursodatabase/go-libsql/issues/93):
go-libsql's bundled `libsql_experimental.a` libraries carry LLVM bitcode
sections, which Go 1.26.11 and later refuse to link through `#cgo LDFLAGS`,
with no way to allow them. Staying on Go 1.26.10 isn't an option: 1.26.11
fixes GO-2026-6859 in `net/http`.

Closing it, once go-libsql builds with current Go:

- `api/internal/database/turso.go` opens the database with go-libsql
  (`sql.Open("libsql", url)`, with the token as its `authToken` query
  parameter, which go-libsql drops before it reports anything), without
  `streamPerStatement`, once a run against Turso itself shows go-libsql
  needs nothing like it.
- The image builds with `CGO_ENABLED=1`, on a glibc base such as Debian slim
  rather than Alpine, since go-libsql's libraries need glibc and cover only
  Linux and macOS on amd64 and arm64. Putting it behind a build tag keeps a
  plain `go install` of the CLI free of cgo.
- The integration test, against compose.yml's `libsql` service, stays as it
  is.
