---
docqet: capability
id: let-a-tool-act-for-you
name: Let a tool act for you
description: >-
  Someone on the team gives a script or tool its own way in to the team's
  server, acting for them, and chooses whether it can look, or look and change
  feedback and updates.
stability: prototype
within: feature:authentication
used-by: [persona:engineer, persona:product-engineer]
follows:
  - rule:a-tool-does-only-what-was-allowed
  - rule:a-tool-goes-when-its-person-does
  - rule:a-token-goes-only-where-its-user-said
---

## Includes

- They name it, so they can tell it from their others.
- They choose how long it lasts: 90 days unless they say, and a year at most.
- They sign in through the team's identity provider to do it, and see what
  they're allowing before they do.
