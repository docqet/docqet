---
docqet: capability
id: adopt-a-repository
name: Adopt a repository
description: >-
  Agents propose the intention of software that's already built from its
  code, tests and docs, in batches a person can check, and it's declared only
  once that person confirms it.
stability: prototype
within: feature:agents
included-in: [initiative:mvp]
solves: [problem:no-record-of-what-it-was-for, problem:agents-guess-intention]
follows: [rule:inferred-intent-needs-a-person]
---

Agents do it with the kit's
[`docqet-adopt` skill](../../kit/skills/docqet-adopt/SKILL.md), when a person
asks for it.

## Includes

- Scoping it to a feature, an area, a capability, some paths, or the whole
  repository, as the person chooses.
- Reviewing the code, tests and existing docs with read-only subagents, or
  one review after another for agents that can't run them: a map pass of
  areas, features and who they serve for a broad scope, then a deep pass of
  each part the person picks.
- Placing every proposal in its space and type, so problems never name the
  software and product docs never name the code.
- Proposing in batches, from personas, problems and constraints to features
  and capabilities, rules, concepts, and gaps and tradeoffs, each with its
  sources, and asking about anything that looks like a bug.
- Writing only what the person confirms, with annotations on the code and
  tests behind it.
- A memory file, `docqet-adopt.md`, when the person wants one, carrying the
  work across sessions. Each session first reviews what changed since the
  file was last committed.
- Technical docs, last, and only when the person wants them.
