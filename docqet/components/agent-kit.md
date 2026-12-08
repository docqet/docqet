---
docqet: component
id: agent-kit
name: Agent Kit
description: >-
  The instructions that teach a coding agent to work in a Docqet repository:
  a block for AGENTS.md or CLAUDE.md, and the docqet, docqet-adopt,
  docqet-resolve and docqet-shape skills.
serves:
  - capability:guide-an-agent
  - capability:adopt-a-repository
  - capability:resolve-a-gap-tradeoff-or-decision
  - capability:shape-intention-into-docs
---

Its source is [kit/](../../kit/), plain Markdown that agents read, embedded
into `docqet` by `kit/kit.go`, so each release carries the kit written for its
own commands. The [CLI](cli.md)'s `docqet kit` writes it where each agent
reads it, and the kit's [README](../../kit/README.md) says where that is.

Each skill serves one capability:

| Skill | Capability |
| --- | --- |
| `docqet` | Guide an agent's change, with the always-on block |
| `docqet-adopt` | Adopt a repository |
| `docqet-resolve` | Resolve a gap, tradeoff or decision |
| `docqet-shape` | Shape intention into docs |

Its scope is working with Docqet: reading the intention, keeping the docs
and annotations true, and leaving intention with people. How the work is
done, such as implementing a change or promoting a capability, is left to
each organization's own instructions and skills, as the tradeoff
[The kit informs work and doesn't direct it](../tradeoffs/kit-informs-not-directs.md)
records. A skill belongs in the kit only when it's about Docqet itself.

A new skill is a folder in `kit/skills/` and an entry in `kitSkills`, in
`internal/commands/kit.go`, which installs only the folders it names. A
skill renamed or taken out moves to `retiredKitSkills`, so `docqet kit update`
removes its folder from projects that installed it.

The kit restates the format for agents, and names `docqet`'s commands and
flags. A change to either that changes what an agent writes, reads or runs
changes the kit in the same commit. The rubric is never copied into it:
agents read it with `docqet rubric`.

Whether agents following it write the right type, kind, links and ratings is
measured, not only read: [tests/kiteval/](../../tests/kiteval/) gives an
agent each of a set of situations, in a copy of the hotel bookings example
with the kit installed, and scores the docs it writes against the answer the
kit gives. It's run by hand, with `make eval-kit`, before and after a change
to the kit's guidance, never in CI: it calls an agent, costs money, and its
answers vary from run to run.

The skills show example annotations about the hotel examples, so their
Markdown is left out of the index, in this repository's `.docqetignore` and,
when the kit is installed, in the project's. The block's `{{skills}}` is
replaced by the folder the skills were installed in.
