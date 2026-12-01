---
docqet: tradeoff
id: setting-per-transaction
name: Tenant set per transaction, not per connection
kind: technical
on: [mechanism:row-level-security]
description: >-
  The organization or partnership is set with `SET LOCAL` in a transaction
  around each statement, a `UnitOfWork`'s or a short one of its own, rather
  than on a connection kept for the request.
drawback: >-
  A statement outside a `UnitOfWork` costs three more round trips, so work
  issuing many belongs in one.
---
