---
docqet: gap
id: gemini-needs-a-setting
name: Gemini CLI needs a setting to read AGENTS.md
kind: product
on: [capability:agent-guidance]
impact: inconvenient
likelihood: expected
reach: few
description: >-
  Gemini CLI reads `GEMINI.md` unless its `context.fileName` setting includes
  `AGENTS.md`, so until someone sets it, it only finds the skill when the work
  calls for it, not the kit's always-on part.
---
