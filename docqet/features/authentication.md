---
docqet: feature
id: authentication
name: Authentication
description: >-
  Who's let in to the team's server: anyone who can reach it, by default, or
  once it's set up, only the people and tools the team's identity provider
  lets in.
within: area:understanding-state
solves:
  - problem: problem:weak-spots-open-to-anyone
    how: >-
      With sign-in set up, only people the team's identity provider lets in
      read what's on the server, and only once they've signed in.
  - problem: problem:leavers-keep-access
    how: >-
      Who's let in is decided where the team already manages its people, so
      removing someone there takes the server from them too, without
      changing anyone else's way in.
    through: [capability:sign-in]
  - problem: problem:tools-use-a-persons-login
    how: >-
      Each tool gets in as itself, or with a way in of its own from the person
      it acts for, and is cut off without touching the other tools or
      anyone's account.
    through:
      - capability:programmatic-access
      - capability:let-a-tool-act-for-you
      - capability:cut-off-a-tool
---
