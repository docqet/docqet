---
docqet: gap
id: no-organization-runs-on-platform
name: Leaving out the organization runs on platform
kind: technical
on: [mechanism:row-level-security]
impact: damaging
likelihood: unlikely
reach: all
description: >-
  `X-Organization-ID` is optional, so anyone signed in can leave it out and
  run on `api_platform`. Holding no platform role, they hold no permissions
  and `authz.Require` refuses them, so nothing crosses today, but Bounds are
  all that stand in the way. That matters if a query reachable without an
  organization forgets its Bounds.
---
