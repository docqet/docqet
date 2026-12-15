---
docqet: component
id: ledger
name: Ledger
description: >-
  Every amount a guest owes or pays, as lines on their bill that are only ever
  added, never changed.
serves: [capability:extra-charges, capability:split-bills, capability:deposits, capability:check-out, capability:direct-billing]
follows: [rule:only-the-ledger-writes-to-a-bill]
meets: [outcome:reliability/beta/data-kept]
---

Everything that changes what a guest owes goes through `post`: room nights,
extras, deposits, payments and corrections. A correction is a new line for
the opposite amount, pointing at the line it corrects with `corrects`.

Amounts are whole cents, never fractions of a unit, so totals add up exactly.
They're converted at the edges, when reading input and showing amounts.

`post` refuses a closed bill, so anything that closes a bill posts everything
first, deposits included.
