---
docqet: feature
id: api-keys
name: API keys
description: >-
  Keys that let CI and other tools reach the team's server without a person
  signing in: created when a tool needs one, and revoked when it no longer
  should.
within: area:understanding-state
solves:
  - problem: problem:tools-use-a-persons-login
    how: >-
      Each tool gets a key of its own, named for it, which is revoked
      without touching the other tools or anyone's account.
---
