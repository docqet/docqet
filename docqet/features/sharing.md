---
docqet: feature
id: sharing
name: Sharing
description: >-
  One shared picture on a server of the team's own: each commit's state
  applied there, and an API to build on it.
within: area:understanding-state
solves:
  - problem:knowledge-stuck-in-the-repository
  - problem:teams-accounts-disagree
  - problem: problem:setup-in-someones-head
    how: >-
      How the server is set up is written in a file kept in git, so each change
      is reviewed, people and agents can read and make it, and the same file
      always gives the same server.
    through: [capability:configure-a-server]
---
