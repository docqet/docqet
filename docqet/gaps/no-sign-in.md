---
docqet: gap
id: no-sign-in
name: No sign-in
kind: product
on: [capability:apply-states, capability:view-personas, capability:view-problems, capability:view-problems-at-a-glance, capability:view-concepts]
affects: [outcome:security/alpha/access]
impact: damaging
likelihood: possible
reach: all
description: >-
  Anyone who can reach a server can send it states and read every project on
  it, so a server holding a client's real projects must only be reachable by
  that client's people.
---

Keeping it on a private network, or behind access the team already runs, is one way.
