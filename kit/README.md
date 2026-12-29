# Agent kit

Instructions that teach any coding agent to work in a Docqet repository: to
read a capability's level, rules, gaps and decisions before changing its code,
to keep the docs and annotations current in the same change, and to leave
decisions about intention with people, asking when it matters and recording an
open decision when it doesn't.

It's about working with Docqet, not about how the work is done. Docqet
informs work: it says what the software is meant to do, at what level, and
what falls short. How to plan, build, test, review or promote is up to each
organization, its engineers and its agents, in their own instructions and
skills, which can read and write Docqet through the kit. So the kit has no
workflows of its own, such as implementing a change or promoting a
capability: where it touches one, it says only what Docqet needs recorded.

It needs the [`docqet` command](../api/cmd/docqet/). Agents use it for everything
the skill asks of them: `docqet touches` before a change, to see what it's
about and what its level allows, `docqet show` and `docqet list` to read docs,
`docqet guide` to decide what to write and how, and `docqet check --changed`
before finishing. The kit doesn't describe how to do any of that by hand, so
an agent without `docqet` asks for it to be installed.

The kit doesn't replace the guide built into `docqet`. The guide is the
authority on what Docqet's words mean, and on deciding what to write:
whether to write a doc at all and which type it is (choosing), how to write
each field and choose its value, such as a gap's impact, likelihood and reach
(writing), and whether a doc still stands (revisiting). The kit says how to
work, and tells agents to run `docqet guide` at each of those decisions,
asking for only the part they need, such as `docqet guide gap --choosing` or
`docqet guide gap impact`.

It isn't written for one agent. It's plain Markdown, in the two forms most
agents now read:

- **`AGENTS.md`**, which Codex, Cursor, GitHub Copilot, Windsurf and Claude
  Code load in every session. The kit's part is short: what Docqet is, and
  the handful of things an agent must always do.
- **Seven [Agent Skills](https://agentskills.io) skills**, which agents load
  when the work calls for them:
  - `docqet-docs-maintain` has the details of everyday work: which command to
    run when, what to update when, what to ask, how to decide with
    `docqet guide`, what the format holds for each doc, gap, tradeoff and
    decision, and how to write annotations. The other skills read from it.
  - `docqet-docs-shape` turns what a person has in mind, from one doc to a
    whole area, into Docqet docs. It finds what's already declared, says the
    idea back in Docqet's terms, asks what the story is missing, from who it's
    for and why to what it does and how, and writes only what they accept.
  - `docqet-project-adopt` brings Docqet to code that has no docs yet, when
    someone asks for it. It reviews the repository, or the part it's scoped
    to, with read-only subagents, proposes personas, problems, capabilities,
    rules and the rest in batches, and writes only what a person confirms. A
    memory file, if they want one, carries the work across sessions.
  - `docqet-gap-resolve` helps a person settle what to do about a gap: close
    it, and how, accept it, narrow it, or leave it for now.
  - `docqet-tradeoff-evaluate` helps a person weigh whether a tradeoff still
    stands: keep it, reword it, reverse it, or question it.
  - `docqet-decision-make` helps a person answer an open decision, or make a
    choice that isn't written down yet.
  - `docqet-updates-draft` drafts what an app's users are told has changed. It
    compares what's been committed with the updates on the server, proposes the
    ones users would notice, saves what a person accepts, with a picture where
    one can be taken, and groups them into a release or publishes them when
    they say to.

The three for a gap, a tradeoff and a decision follow the same steps, in `docqet-docs-maintain`'s
`resolving.md`: gather what the item is on and what it affects, lay out the
directions the person could take and what each would change, recommend one,
and once they've chosen, write what it became. They can help plan the
building a choice needs, and stop there. Each skill has only what's
particular to its type, so a step all three share is changed in one place.

```text
kit/
├── AGENTS.md                    # the always-on part, written into a project's AGENTS.md
└── skills/
    ├── docqet-docs-maintain/
    │   ├── SKILL.md             # the commands, before a change, deciding with the guide, keeping it current, what to ask, what to take on, finishing, committing
    │   ├── docs.md              # what every doc keeps to, links, several projects, and which file has each type
    │   ├── placing.md           # the spaces and types, said once, and the words that keep out of each, pointing to the guide
    │   ├── problem-docs.md      # personas and problems: their fields
    │   ├── product-docs.md      # areas, features, capabilities, rules, concepts, entries and initiatives
    │   ├── technical-docs.md    # mechanisms, components, archetypes and technical rules
    │   ├── gaps-and-decisions.md  # gaps, tradeoffs, decisions: where they can be, what affects says, risk, worked ratings
    │   ├── resolving.md         # the steps for choosing what becomes of a gap, tradeoff or decision, shared by the three skills for them
    │   ├── annotations.md       # docqet:implements, verifies, gap and tradeoff
    │   └── stability.md         # levels, what a change may break, the rubric, promoting
    ├── docqet-docs-shape/
    │   └── SKILL.md             # hearing it out, saying it back in Docqet's terms, asking, checking the story, writing
    ├── docqet-project-adopt/
    │   ├── SKILL.md             # scope, resuming, reviewing, proposing in batches, writing what's confirmed
    │   ├── reviewers.md         # the brief for each read-only reviewer, and what it returns
    │   └── memory-file.md       # docqet-adopt.md, which carries an adoption across sessions
    ├── docqet-gap-resolve/
    │   └── SKILL.md             # what a gap asks, its directions, and what to write and delete
    ├── docqet-tradeoff-evaluate/
    │   └── SKILL.md             # the same, for a tradeoff
    ├── docqet-decision-make/
    │   └── SKILL.md             # the same, for a decision, or a choice not written down
    └── docqet-updates-draft/
        └── SKILL.md             # finding what users haven't been told, writing it, pictures, releases, publishing
```

These files are the kit's source. They're built into `docqet`, so each
release of the command carries the kit written for its commands. This
repository installs its own kit too, for Claude Code, with
`docqet kit install --agent claude`, so its copy in `.claude/` is checked
against these files in CI, with `docqet kit check`.

## Naming a skill

**Every skill is named `docqet-<category>-<action>`**, in lowercase letters,
numbers and hyphens, such as `docqet-docs-shape`. All three parts are always
there, so typing `/docqet-` brings up the whole kit, and a skill's name says
what it works on and what it does.

- **One name everywhere.** It's the `name` in the skill's `SKILL.md`, its
  folder here, `skills/docqet-docs-shape/`, its folder in a project, and what
  people type. Skill folders sit side by side, never in a folder for their
  category: agents look for skills one level down, and the
  [Agent Skills](https://agentskills.io/specification) format needs the folder
  and the name to match. It doesn't allow colons, so there's no
  `docqet:docs:shape`.
- **The category is what the skill works on**, a noun. Use one of these where
  it fits, and add one here only when none does:
  - `docs`: writing docs and annotations, and keeping them true.
  - `project`: bringing Docqet to a repository.
  - `gap`, `tradeoff` and `decision`: choosing what becomes of one.
  - `updates`: telling an app's users what's changed.
- **The action is what it does**, one verb, such as `shape` or `resolve`.
- **`go test ./api/internal/commands/` checks the name**, and that the skill's
  folder and its `name` are the same.
- **A renamed skill's old name goes in `retiredKitSkills`**, in
  [`kit.go`](../api/internal/commands/kit.go), so the next `docqet kit update`
  removes the old folder from each project.

## Installing it in a project

Install `docqet` (see [Installing docqet](../docs/installing.md)), then, in
a project with a `docqet.yaml`, install the kit for the agents the project
uses:

```bash
docqet kit install                    # for most agents, through AGENTS.md: the default
docqet kit install --agent claude     # for Claude Code
docqet kit install --agent claude --agent codex   # for both
```

It writes the kit where each agent reads it, to be committed with the
project, so everyone working on it gets it:

| Written                  | When                              | What for                                                                           |
| ------------------------ | --------------------------------- | ---------------------------------------------------------------------------------- |
| `.agents/skills/docqet-*/` | For any agent but Claude Code | The skills, where Codex, Cursor, Gemini CLI, Windsurf and Copilot look for them |
| `.claude/skills/docqet-*/` | For Claude Code               | The skills, where Claude Code looks for them                                      |
| `AGENTS.md`              | For any agent but Claude Code     | The kit's block, between `<!-- docqet-kit:start -->` and `<!-- docqet-kit:end -->` |
| `CLAUDE.md`              | For Claude Code                   | The block, when it's only for Claude Code. With other agents too, `@AGENTS.md`     |
| `CLAUDE.md`              | For other agents, if it exists    | `@AGENTS.md`, since Claude Code reads `AGENTS.md` only without a `CLAUDE.md`       |
| `.agents/docqet.lock`    | Always, or `.claude/` for Claude Code only | What the kit installed, so it removes only that                    |
| `.docqetignore`          | Always                            | Each skill folder, so its example annotations aren't read as the project's own     |

- **The block is written once.** It's in `AGENTS.md` whenever the kit is
  installed for an agent that reads it, and names the skills in
  `.agents/skills/`. Installed only for Claude Code, it's in `CLAUDE.md`, and
  names them in `.claude/skills/`.
- **Each skill folder is a real copy**, not a link, since a committed link
  breaks on checkouts without symlinks, such as Windows'.
- **The project's own text is kept.** The block is added at the end of
  `AGENTS.md` or `CLAUDE.md`, or replaced in place, and other tools can keep
  blocks of their own beside it.

A lock, `.agents/docqet.lock`, or `.claude/docqet.lock` when the kit is
only for Claude Code, records what it installed: the agents' targets, and
whether it added the `@AGENTS.md` line. So `remove` takes out what the kit
wrote and nothing else. A kit installed before the lock is read from the
skill folders there, and gets one on its next `docqet kit update`.

```bash
docqet kit                            # what it's installed for, and whether it's this docqet's
docqet kit install --agent claude     # add an agent
docqet kit remove --agent claude      # remove one, moving the block if it has to
docqet kit remove                     # remove the kit entirely
docqet kit update                     # after updating docqet: rewrite it for every agent it's installed for
docqet kit check                      # exit 1 if it isn't installed, or isn't this docqet's, for CI
docqet kit agents                     # the agents it can be installed for
```

Each reports every file as `added`, `updated`, `removed` or `ok`, and changes
only what's the kit's: its skill folders, which it makes match the kit
exactly, what's between its markers, the lines it adds, and its lock.

Don't hand-edit the skills or the block, since the next `docqet kit update`
overwrites them. To change the kit for every project, change it here. To
change it for one project, see below.

### Supported agents

As each agent's own docs described it on 2026-11-25. `docqet kit agents`
prints the same list.

| Agent                                         | `--agent`  | What it reads                                    | Kit installed in                | Notes                                                                                     |
| --------------------------------------------- | ---------- | ------------------------------------------------ | ------------------------------- | ----------------------------------------------------------------------------------------- |
| Claude Code                                   | `claude`   | `CLAUDE.md`, or `AGENTS.md` without one; `.claude/skills/` | `.claude/skills/`, `CLAUDE.md` | Without `--agent claude`, it reads the skills only because the block says where they are, and typing their names, such as `/docqet-docs-shape`, doesn't invoke them |
| Codex                                         | `codex`    | `AGENTS.md`, `.agents/skills/`                   | `.agents/skills/`, `AGENTS.md`  |                                                                                           |
| Cursor                                        | `cursor`   | `AGENTS.md`, `.agents/skills/`                   | `.agents/skills/`, `AGENTS.md`  |                                                                                           |
| GitHub Copilot (CLI, cloud agent, VS Code)    | `copilot`  | `AGENTS.md`; `.agents/skills/` in the CLI and cloud agent | `.agents/skills/`, `AGENTS.md`  | Copilot in VS Code reads skills only from `.github/skills/`, so it finds the skill through `AGENTS.md` |
| Gemini CLI                                    | `gemini`   | `GEMINI.md`, `.agents/skills/`                   | `.agents/skills/`, `AGENTS.md`  | Add `AGENTS.md` to its `context.fileName` setting, or it won't read the block              |
| Windsurf                                      | `windsurf` | `AGENTS.md`, `.agents/skills/`                   | `.agents/skills/`, `AGENTS.md`  |                                                                                           |
| Any other agent that reads `AGENTS.md`        | `agents`   | `AGENTS.md`                                      | `.agents/skills/`, `AGENTS.md`  | Such as Aider, which reads it when passed with `--read AGENTS.md`, and Zed, where a stray `.rules` file can hide it |

Every name but `claude` installs the same files, so naming several of them is
the same as naming one. An agent that reads neither `AGENTS.md` nor skills can
be pointed at `AGENTS.md` and `.agents/skills/docqet-docs-maintain/SKILL.md` by hand, or
through its own rules file.

## Extending it for a project

The kit says what any Docqet repository needs. Each project says what's
particular to it, in its own instructions, outside the kit's block: the rest
of `AGENTS.md`, `CLAUDE.md`, or its agent's own rules, such as
`.claude/rules/`. The project's instructions win over the kit, with one
exception no project can override: nothing an agent infers counts as declared
until a person confirms it.

Some things a project might say:

```markdown
## Docqet in this project

- Product docs for the Exalynt product are in the API project, `api/`. This
  project has technical docs only, and its components list the API's
  capabilities.
- Our areas are accounts, agreements, billing and capacity. Ask before
  adding another.
- Each acceptance test's Gherkin `Rule:` gets a `docqet:verifies` for the rule
  it checks.
- Agents can add and close decisions on technical docs without asking.
```

The kit leaves conventions, standards and workflows, such as how a project
handles errors, writes its tests or promotes a capability, to the project's
own rules. How the project meets
an expected outcome is a mechanism or component that `meets` it, in
the project's technical docs.

## Keeping it in step with `docqet`

The kit restates the format for agents, and names `docqet`'s commands and
flags. A change to either that changes what an agent writes, reads or runs
changes the kit in the same commit. The rubric and the guide aren't copied
into the kit: both are built into `docqet`, and agents read them with
`docqet rubric` and `docqet guide`. The kit points to the guide wherever an
agent decides what to write, so a change to the guide's choosing, writing or
revisiting doesn't need the kit changed with it, unless it changes a command
or section the kit names.

## Measuring it

Reading the kit doesn't show whether agents follow it. `make eval-kit` does:
it gives an agent each situation in [api/tests/kiteval/scenarios/](../api/tests/kiteval/scenarios/),
in a copy of the hotel bookings example with the kit installed, and scores
the docs it writes against the answer the kit gives: their type, kind, what
they're on and affect, their ratings to within one step, and words product
docs keep out. Run it before and after changing the kit's guidance, and add
a scenario for each mistake agents are seen to make. It calls `claude`, so
it costs money and varies from run to run, and it isn't part of CI.

## Known gaps

The kit's gaps and tradeoffs are on
[Guide an agent's change](../docqet/capabilities/guide-an-agent.md), in Docqet's own
docs, and adopting a repository's are on
[Adopt a repository](../docqet/capabilities/adopt-a-repository.md).
