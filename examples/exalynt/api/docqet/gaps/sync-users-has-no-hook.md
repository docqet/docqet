---
docqet: gap
id: sync-users-has-no-hook
name: User sync doesn't remove people from spaces
kind: technical
on: [component:spaces]
impact: damaging
likelihood: unlikely
reach: all
description: >-
  `api sync users` has no hook, so a ban or deletion it applies doesn't take
  the user out of the provider's spaces. That matters when it bans or deletes
  someone in a real messaging provider's spaces.
---
