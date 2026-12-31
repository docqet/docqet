---
docqet: feature
id: sharing
name: Sharing
description: >-
  One shared picture on a server of the team's own: the main
  branch's state applied there after each push, and an API to build on it.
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
  - problem: problem:product-re-explained-to-assistants
    how: >-
      The assistant someone already uses reads the product's docs itself, as
      the team's server last had them.
    through: [capability:connect-an-assistant]
  - problem: problem:feedback-unseen-until-someone-looks
    how: >-
      The server tells the tools the team already watches as soon as feedback
      arrives.
    through: [capability:send-events-to-other-tools]
---
