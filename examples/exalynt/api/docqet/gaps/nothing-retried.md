---
docqet: gap
id: nothing-retried
name: Space membership changes never retried
kind: product
on: [capability:conversation-spaces]
impact: damaging
likelihood: unlikely
reach: all
description: >-
  Nothing is retried. If the messaging provider fails to put someone in a
  space, such as an engineer who just joined a client's team, they're asked to
  request access when they open its conversations, until a conversation is
  next started for that client, which puts everyone who belongs in the space.
  If it fails to take someone out, such as an engineer who left the team, they
  stay in the space and can keep reading it until they're taken out by hand.
  Starting a conversation says when it failed, and can be tried again.
---
