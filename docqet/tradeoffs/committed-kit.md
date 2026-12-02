---
docqet: tradeoff
id: committed-kit
name: The kit is committed to each project
kind: product
on: [capability:guide-an-agent]
description: >-
  Each project commits the kit that whichever `docqet` last ran `docqet kit`
  wrote, rather than agents reading it from the `docqet` they have installed.
benefit: >-
  Changes to it are reviewed in pull requests, and every agent in the project
  reads the same copy.
drawback: >-
  An agent's `docqet` can be older or newer than the committed kit, so the kit
  can name commands it doesn't have. `docqet kit check` in CI keeps the kit
  matching CI's `docqet`, not every engineer's.
---
