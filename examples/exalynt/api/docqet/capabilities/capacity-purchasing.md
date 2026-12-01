---
docqet: capability
id: capacity-purchasing
name: Capacity purchasing
description: >-
  Clients buy engineering capacity in blocks, charged at once to their
  organization's default payment method on one invoice, to schedule now or
  later.
stability: beta
within: feature:buying-capacity
solves:
  - problem:engineering-starts-slowly
  - problem:spend-without-visible-progress
included-in: [initiative:mvp]
follows:
  - rule:blocks-stay-within-their-organization
  - rule:capacity-types-listed-smallest-first
  - rule:buying-only-defined-capacity-types
  - rule:capacity-is-never-shown-as-hours
  - rule:clients-never-choose-who-works
  - rule:buying-before-having-a-team
  - rule:blocks-are-bought-then-scheduled
  - rule:block-numbers-are-per-organization
  - rule:retrying-a-purchase-never-charges-twice
uses: [concept:capacity-block, concept:capacity-unit, concept:invoice]
---

## Includes

- Clients review an order with its tax, as the payment provider works it out,
  before buying it for that total.
- Clients buy more than one block for the same week, to move separate work
  forward in parallel.
- Clients see every block they've bought in one table, sorted by any column and
  filtered by status, type, engineer, team, and when it was bought, each with
  its type, size, who's on it, its week, when it was bought, and what it needs
  from them next.
- Clients open any block to see it on its own, with its invoice.
