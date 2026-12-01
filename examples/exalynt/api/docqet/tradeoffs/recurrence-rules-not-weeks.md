---
docqet: tradeoff
id: recurrence-rules-not-weeks
name: Recurrence rules kept, not a weeks column
kind: technical
on: [component:availability]
description: >-
  Availability is stored as recurrence rules, not a `weeks` column. A column
  would do, as the rules are only ever `FREQ=WEEKLY` with an optional `COUNT`,
  but moving off them is an expand/contract migration on a table Capacity
  reads, with nothing to gain for now.
drawback: >-
  The database can't filter by the weeks a rule covers, so `from` on the
  overrides list is widened by 51 weeks and checked in Go, and a page of
  overrides can come back short.
---
