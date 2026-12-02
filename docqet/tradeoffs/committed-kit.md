---
docqet: tradeoff
id: committed-kit
name: The kit is committed to each project
kind: product
on: [capability:guide-an-agent]
description: >-
  Each project commits the kit as the last Docqet to install or update it
  wrote it, rather than agents reading it from the Docqet they have
  installed.
benefit: >-
  Changes to it are reviewed in pull requests, and every agent in the project
  reads the same copy.
drawback: >-
  An agent's Docqet can be older or newer than the committed kit, so the kit
  can name commands it doesn't have. Checking the kit in CI keeps it matching
  CI's Docqet, not every engineer's.
---
