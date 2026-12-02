---
docqet: gap
id: claude-reads-skill-by-instruction
name: Claude Code reads the skill only when told to
kind: product
on: [capability:guide-an-agent]
impact: inconvenient
likelihood: possible
reach: some
description: >-
  In a project where the kit isn't installed for Claude Code, Claude Code
  doesn't load the skill from `.agents/skills/` itself: it reads it only
  because the block in `AGENTS.md` says to, can miss it, and can't be asked
  for it with `/docqet`. `docqet kit install --agent claude` writes it where
  Claude Code reads it.
---
