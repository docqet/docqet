# Docqet's parts

_Docqet is planned as three parts: the format, the agent kit, and `docqet`,
one Go program that does everything else. [Where it is today](#where-it-is-today)
says what's built._

**Contents:** [Overview](#overview) · [Agent development kit](#agent-development-kit) · [Format](#format) · [`docqet`](#docqet) · [Where it is today](#where-it-is-today) · [Open questions](#open-questions)

## Overview

```mermaid
flowchart LR
  kit["Agent<br/>development kit"]
  repo[("Repository<br/>intention and evidence")]
  ci["CI<br/>on any host"]
  people(["People<br/>and agents"])

  subgraph image["docqet: one Go binary, one image"]
    cli["CLI<br/>index, check, read"]
    server["Server<br/>docqet serve"]
    ui["UI<br/>embedded"]
  end

  kit -- "keeps current" --> repo
  repo -- "read by" --> cli
  ci -- "runs" --> cli
  cli -- "apply states,<br/>send results" --> server
  server -- "API" --> ui
  ui --> people
  server -- "API" --> people
```

Agents use the **kit** to keep a repository's intention and evidence current
as they build. The **`docqet` CLI** reads the repository, on a laptop or in
CI, and sends each commit's state and its test results to the **server**,
which combines every project's state and shows it to everyone with a stake in
the software. The CLI and the server are the same program.

## Agent development kit

Tooling, skills and rules that let agents understand a project through
Docqet, and take part in applying software engineering discipline to it:
reading a capability's level and rules before changing it, writing docs and
annotations in the same change as the code, and recording gaps and decisions
as they're made.

It's optional. Docqet works without agents, and the kit is how they make the
most of it. It's written for any agent, as an `AGENTS.md` block and an Agent
Skills skill, and each project adds its own instructions beside it. Agents do
the work through the `docqet` command, so the kit tells them which command
answers each question, rather than how to answer it by hand. `docqet kit`
installs it into a project and keeps it up to date. See [`kit/`](../kit/).

## Format

_A better name will come._ The format is how a repository declares the state
of its software, in docs, frontmatter and annotations, and the shape of the
state worked out from it. It's defined by Docqet's own concept docs, starting
from the [Intent as code](../docqet/areas/intent-as-code.md) area. The
[stability rubric](../api/internal/rubric/rubric.yml), which says what each
stability level means, is built into `docqet`. The format belongs to no one
tool: `docqet` is one program that reads it, and anyone can write another.

## `docqet`

One Go program that owns all of Docqet's logic, shipped as a single binary
and a single container image. The same binary is the CLI and the server,
which serves the UI.

- **Go owns everything Docqet works out.** Indexing, checking, combining
  projects, maturity, readiness, risk and exposure are each written once. The
  CLI, the server and the UI can never disagree.
- **As a CLI**, engineers, agents and CI use it to index and check a
  repository's docs, ask what a change touches, list gaps, and send states
  and test and QA results to the server. It works on any repository host and
  in any CI. Every read can come from the working tree or the server. Its commands are drafted in
  [`api/cmd/docqet/`](../api/cmd/docqet/).
- **As the server**, with `docqet serve`, it's where projects come together.
  It holds each project's applied state at every commit on its main branch,
  with the results sent for each, and combines projects into one view of the
  product, each doc as the project that declares it wrote it, with what the
  others contribute. It offers an API for the UI,
  agents and other tools, and serves the UI. Each client gets a server of
  their own, kept in SQLite, Turso or Postgres. It lets people and tools in through the
  client's identity provider, as
  [OIDC authentication](../docqet/mechanisms/oidc-authentication.md) says,
  and anyone who can reach it until that's set up.
  [Setting up authentication](authentication.md) says how to set it up.
- **To preview work**, the same image runs the same server on an engineer's
  own machine, and `docqet preview` sends it the working tree, so anyone can
  see their work the way the team's server will show it.
- **The UI only shows things.** It gets everything from the API, derived
  figures included, and works nothing out itself.
- **One image runs it all.** It runs `docqet serve` unless told to run
  another command, so the same image deploys the server and runs
  `docqet apply` in CI. The binary is also released on its own.

The CLI reconciles each project with the server, much as infrastructure as
code does: `docqet apply` sends each new commit on the main branch, so the
server reflects the repository.

The repository owns intention, and the server owns what was observed. The
server is never edited directly, and what it holds can always be rebuilt from
git, except two prototypes: [feedback](../docqet/features/feedback.md), which
comes from an app's users and is sorted in the UI, and
[updates](../docqet/features/updates.md), which the team writes for them.

[How `docqet` is built](architecture/) plans its code: where its logic
lives, how the CLI and the server share it, and the API the UI reads.

## Where it is today

| Part                  | Today                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Format                | A draft for review, defined by Docqet's concept docs, starting from the [Intent as code](../docqet/areas/intent-as-code.md) area, with example projects in [`examples/`](../examples/).                                                                                                                                                                                     |
| `docqet`              | Sets up a project and installs the kit, indexes and checks it, answers what a change touches, shows and lists its docs and the rubric, and applies its states to the server, which keeps them in SQLite, Turso or Postgres. The rest of the commands drafted in [`api/cmd/docqet/`](../api/cmd/docqet/) exist with their flags, and say they aren't built yet. The examples' `state.json` files are written by hand. |
| UI                    | An early UI in TypeScript that reads only the server's API, and the code places are on straight from the repository. See [`ui/`](../ui/).                                                                                                                                                                                                                                                                                            |
| Agent development kit | For any agent: an `AGENTS.md` block and a `docqet` skill, installed with `docqet kit`, and used to build Docqet itself. Every command it names is built, over the working tree, but none reads the rest of the product or the server yet. See [`kit/`](../kit/).                                                                                                 |

## Open questions

What we haven't decided is written down as open decisions in Docqet's own
docs, on the area or capability each is about, such as
[what to call the format](../docqet/capabilities/write-docs.md)
and [which commits the server keeps](../docqet/capabilities/apply-states.md).
`docqet check` at the root of this repository indexes them, and the UI shows
them.
