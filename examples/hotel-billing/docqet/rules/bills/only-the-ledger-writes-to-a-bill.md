---
docqet: rule
id: only-the-ledger-writes-to-a-bill
name: Only the ledger writes to a bill
kind: technical
description: >-
  Every change to a bill goes through the ledger's `post`, so no other code
  can change a closed bill or a charge already made.
uses: [concept:bill]
---
