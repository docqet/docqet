---
docqet: feature
id: buying-capacity
name: Buying capacity
description: >-
  Helping clients see what a project might take, buy the capacity for it, and
  follow where it stands.
within: area:capacity
solves:
  - problem: problem:engineering-starts-slowly
    through: [capability:capacity-purchasing]
  - problem: problem:spend-without-visible-progress
    through: [capability:capacity-purchasing, capability:client-home]
  - problem: problem:requests-go-unheard
    through: [capability:client-home]
  - problem: problem:budgeting-blind
    through: [capability:estimates]
  - problem: problem:quoting-takes-a-long-sitting
    through: [capability:estimates]
---
