---
docqet: gap
id: no-timeout-on-provider-calls
name: No timeout on payment provider calls
kind: technical
on: [component:payments]
affects: [outcome:reliability/beta/fails-clearly]
impact: inconvenient
likelihood: expected
reach: all
description: >-
  Calls to the payment provider have no timeout, so a slow provider holds the
  request open until the platform gives up on it.
---
