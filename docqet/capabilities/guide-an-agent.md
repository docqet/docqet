---
docqet: capability
id: guide-an-agent
name: "Guide an agent's change"
description: >-
  Coding agents read a capability's level, rules, gaps and decisions before
  changing its code, and keep its docs and annotations current in the same
  change.
stability: prototype
within: feature:agents
included-in: [initiative:mvp]
solves: [problem:agents-guess-intention, problem:docs-slow-every-change]
follows: [rule:nothing-only-an-agent-can-do, rule:inferred-intent-needs-a-person]
---

The kit is in [kit/](../../kit/).

## Includes

- Installing the kit with `docqet kit`, where each agent the project uses
  reads it: its two skills, `docqet` and `docqet-adopt`, in `.agents/skills/`
  and its block in `AGENTS.md` for most agents, and the skills in
  `.claude/skills/` and the block in `CLAUDE.md` for Claude Code.
- Adding and removing agents, updating the kit, and removing it entirely.
- Listing the agents it supports, with `docqet kit agents`.
- Adding the skill's folders to the project's `.docqetignore`, since the
  kit's example annotations would otherwise be read as the project's own.
- Seeing which agents it's installed for, and whether it's the installed
  `docqet`'s, with `docqet kit status`.
- `docqet kit check`, for CI.
