---
docqet: tradeoff
id: no-selected-context
name: No selected context
kind: technical
on: [mechanism:commands]
description: >-
  There's no `docqet use`, and no current stack or server to switch between.
  Every command says where it reads from.
benefit: Nothing run earlier changes what a command shows.
drawback: >-
  Commands that read the server say so every time they're run.
---
