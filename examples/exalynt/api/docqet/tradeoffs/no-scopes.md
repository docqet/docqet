---
docqet: tradeoff
id: no-scopes
name: Tokens have no scopes
kind: product
on: [capability:access-tokens]
description: >-
  A token can do everything its user can, wherever it works: there are no
  scopes.
drawback: >-
  A script that needs only a little access holds all of its user's. That
  matters when a script's token leaks or the script misbehaves.
---
