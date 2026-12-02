---
docqet: feature
id: authentication
name: Authentication
description: >-
  Who's let in to the team's server: people signing up for an account,
  signing in and out, and those looking after the server managing who has
  one.
within: area:understanding-state
solves:
  - problem: problem:weak-spots-open-to-anyone
    how: >-
      Only people with an account on the team's server read what's on it,
      and only once they've signed in.
  - problem: problem:leavers-keep-access
    how: >-
      Whoever looks after the server sees everyone with an account, and
      removes those who've left without changing anyone else's way in.
    through: [capability:manage-users]
---
