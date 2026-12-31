---
docqet: component
id: cli
name: CLI
description: >-
  The `docqet` command: every subcommand, reading the working tree
  or the server, and the server, and the UI it serves, started with `docqet serve`.
is: archetype:cli
serves:
  - capability:check-for-findings
  - capability:see-what-a-change-touches
  - capability:look-up-a-doc
  - capability:see-what-is-for-no-problem
  - capability:preview-a-change
  - capability:set-up-a-project
  - capability:guide-an-agent
  - capability:view-the-rubric
  - capability:look-up-a-docqet-word
  - capability:decide-what-to-write
  - capability:apply-states
  - capability:remove-a-project
  - capability:index-a-project
  - capability:view-feedback
  - capability:add-feedback
  - capability:categorize-feedback
  - capability:relate-feedback-to-docs
  - capability:group-matching-feedback
  - capability:close-feedback
  - capability:view-updates
  - capability:write-an-update
  - capability:relate-an-update
  - capability:group-updates-into-a-release
  - capability:publish-an-update
  - capability:sign-in
  - capability:sign-out
  - capability:programmatic-access
  - capability:let-a-tool-act-for-you
  - capability:cut-off-a-tool
---

The commands are in `api/internal/commands`, one file each, and `api/cmd/docqet` only
starts them. How every command behaves is the
[commands](../mechanisms/commands.md) mechanism, and each command's flags are
drafted in [api/cmd/docqet](../../api/cmd/docqet/README.md). How they get a token
for the server, and keep a login, is in `api/internal/login`, part of the
[OIDC authentication](../mechanisms/oidc-authentication.md) mechanism.

Each capability it serves is a command, or a few:

| Capability | Commands |
| --- | --- |
| Check for findings | `docqet check` |
| See what a change touches | `docqet touches` |
| Look up a doc | `docqet show` and `docqet list`, the only way agents read the intention |
| Preview a change | `docqet preview`, sending the working tree to a server on this machine |
| Set up a project | `docqet init`, writing `docqet.yaml` and a `docqet/` folder |
| Guide an agent's change | `docqet kit`, with `agents`, `status` and `check` for CI |
| View readiness, find the next step | `docqet status`, the Overview in the terminal |
| View the rubric | `docqet rubric` |
| Look up a Docqet word, decide what to write | `docqet guide` |
| Apply states | `docqet apply` |
| Remove a project | `docqet remove` |
| Index a project | `docqet index` |
| View, add, categorize, relate, group and close feedback | `docqet feedback`, with a subcommand for each job |
| View, write, relate, group and publish updates | `docqet updates`, with a subcommand for each job |
| Sign in, sign out | `docqet login` and `docqet logout` |
| Access the server programmatically | `--token` or `DOCQET_TOKEN`, on any command that talks to a server |
| Let a tool act for you, cut off a tool | `docqet token`, with `create`, `list` and `revoke` |

`docqet apply` sends the last commit alone, and only when something in the
project's own files has changed since the server's last, or another version of
`docqet` indexed that one. With `--from`, it sends every commit
from one on, but indexes one only when it changes something in the project's
folder, and otherwise sends the state of the commit before it. In a repository of
many projects, most commits change one of them. How is in [Indexing](../../docs/architecture/indexing.md#reading-a-project).

`docqet results` will send test results, and says it isn't built yet.

`docqet kit` installs the [agent kit](agent-kit.md) where each agent
reads it: its skills in `.agents/skills/`
and its block in `AGENTS.md` for most agents, and the skills in
`.claude/skills/` and the block in `CLAUDE.md` for Claude Code. It adds the
skills' folders to the project's `.docqetignore`, since their example
annotations would otherwise be read as the project's own.

Where agents fall short of reading it: Claude Code doesn't load skills from
`.agents/skills/` on its own, so `docqet kit install --agent claude` writes
them to `.claude/skills/`. Copilot in VS Code reads skills only from
`.github/skills/`. Gemini CLI reads `GEMINI.md` unless its
`context.fileName` setting includes `AGENTS.md`.
