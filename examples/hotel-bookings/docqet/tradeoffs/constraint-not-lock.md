---
docqet: tradeoff
id: constraint-not-lock
name: Database constraint, not an app lock
kind: technical
on: [component:bookings]
description: >-
  The database refuses overlapping bookings with an exclusion constraint,
  rather than the app locking the room while it checks.
benefit: >-
  No two bookings can overlap, however they arrive at once, without the app
  having to get locking right. The check in the app is only there to give
  clerks a clear message first.
drawback: >-
  Bookings need Postgres with `btree_gist`, so they can't move to a database
  without it.
---
