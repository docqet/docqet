---
docqet: tradeoff
id: postgres-writes-one-at-a-time
name: Postgres writes one at a time
kind: technical
on: [component:server]
description: >-
  On Postgres, each unit of work waits for the one before, across every server
  on the database, rather than running side by side.
benefit: >-
  No change is lost when two people change the same thing at once, and nothing
  has to be retried.
drawback: >-
  One slow write, such as a large state, holds up every other, for every project
  on the server.
---

The services read something, change it and write it back whole. SQLite has one
connection, so two never overlap there. On Postgres they would, and the second
would undo the first. Removing a project could also delete a state while
another project was being applied with it.

Two alternatives were weighed:

- **Serializable transactions**, which Postgres stops when they conflict. Every
  unit of work would have to be safe to run again.
- **Locking only the rows being changed.** Each service would have to say what
  it's about to change, and one that forgot would lose changes silently.

Reading waits for nothing. Look again when writes are seen waiting on each
other.
